"use client";
// Username claim after first Firebase login (for example right after
// opening the verification letter, when no session exists yet).
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User as FirebaseUser } from "firebase/auth";
import { useLang } from "@/lib/i18n";
import { currentFirebaseUser, exchangeSession, firebaseConfigured, firebaseErrorText } from "@/lib/firebase-client";
import { AuthShell, FirebaseSetupNotice, UsernameClaim } from "@/components/AuthShell";
import { btn, L, ErrorBox, Loading } from "@/components/screens/ui";

export default function ClaimPage() {
  const { lang } = useLang();
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "out">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!firebaseConfigured) { setState("out"); return; }
    let alive = true;
    currentFirebaseUser(lang).then(async (found) => {
      if (!alive) return;
      if (!found) { setState("out"); return; }
      setUser(found);
      // Already claimed? Exchange quietly and go to the mailbox.
      try {
        const result = await exchangeSession(found);
        if (!alive) return;
        if (!result.needsUsername) { router.push("/mailbox"); router.refresh(); return; }
      } catch (err) {
        if (alive) setError(firebaseErrorText(err, lang));
      }
      if (alive) setState("ready");
    }).catch(() => { if (alive) setState("out"); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function claim(username: string, displayName: string) {
    if (!user) return;
    setError(""); setBusy(true);
    try {
      const result = await exchangeSession(user, { username, displayName });
      if (!result.needsUsername) { router.push("/mailbox"); router.refresh(); }
    } catch (err) { setError(firebaseErrorText(err, lang)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title={L(lang, "আপনার ডাকবাক্স খুলুন", "Claim your mailbox")}>
      <FirebaseSetupNotice />
      {state === "loading" && <Loading />}
      {state === "out" && (
        <>
          <p style={{ lineHeight: 1.7 }}>
            {L(lang, "আগে সাইন ইন করুন, তারপর আপনার ডাকবাক্সের নাম বেছে নিতে পারবেন।",
              "Please sign in first, then you can choose your mailbox name.")}
          </p>
          <Link href="/signin" style={{ ...btn, width: "100%" }}>{L(lang, "সাইন ইন করুন", "Sign in")}</Link>
        </>
      )}
      {state === "ready" && user && (
        <>
          {error && <ErrorBox message={error} />}
          <UsernameClaim email={user.email ?? undefined} name={user.displayName} busy={busy} error=""
            onClaim={(u, d) => void claim(u, d)} />
        </>
      )}
    </AuthShell>
  );
}
