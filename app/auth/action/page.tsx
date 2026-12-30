"use client";
// Custom Firebase action handler: the page every auth letter opens.
// Handles verifyEmail, resetPassword, signIn (email link) and recoverEmail
// in the old-letter style instead of Firebase's default plain page.
// Set this URL as the action URL in Firebase Console > Authentication >
// Templates, and it is also the continue URL the app sends.
import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { User as FirebaseUser } from "firebase/auth";
import { useLang } from "@/lib/i18n";
import {
  EMAIL_LINK_STORAGE_KEY, exchangeSession, firebaseConfigured,
  firebaseErrorText, getFirebaseAuth,
} from "@/lib/firebase-client";
import { AuthShell, FirebaseSetupNotice, UsernameClaim } from "@/components/AuthShell";
import { btn, btnGhost, input, label, C, L, ErrorBox, Loading } from "@/components/screens/ui";

type Phase = "working" | "done" | "error" | "reset-form" | "link-email" | "claim";

function ActionHandler() {
  const { lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();
  const mode = params.get("mode") ?? "";
  const oobCode = params.get("oobCode") ?? "";
  const [phase, setPhase] = useState<Phase>("working");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const [claimUser, setClaimUser] = useState<FirebaseUser | null>(null);
  const [claimInfo, setClaimInfo] = useState<{ email?: string; name?: string | null }>({});
  const started = useRef(false);

  const titles: Record<string, [string, string]> = {
    verifyEmail: ["ইমেইল যাচাই", "Verify your email"],
    resetPassword: ["নতুন পাসওয়ার্ড বসান", "Set a new password"],
    signIn: ["ইমেইল লিংকে সাইন ইন", "Sign in with your email link"],
    recoverEmail: ["ইমেইল ফিরিয়ে আনা", "Recover your email"],
  };
  const title = titles[mode] ?? ["আপনার চিঠি", "Your letter"];

  async function finish(user: FirebaseUser) {
    const result = await exchangeSession(user);
    if (result.needsUsername) {
      setClaimUser(user);
      setClaimInfo({ email: result.email, name: result.name });
      setPhase("claim");
      return;
    }
    router.push("/mailbox"); router.refresh();
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      if (!firebaseConfigured) { setPhase("error"); return; }
      try {
        const auth = await getFirebaseAuth(lang);
        const fb = await import("firebase/auth");
        if (mode === "verifyEmail" && oobCode) {
          await fb.applyActionCode(auth, oobCode);
          // Refresh the signed-in user so the verified claim is fresh.
          if (auth.currentUser) await auth.currentUser.reload();
          setMessage(L(lang,
            "ধন্যবাদ। আপনার ইমেইল যাচাই হয়েছে। এখন সাইন ইন করে আপনার ডাকবাক্স খুলুন।",
            "Thank you. Your email is verified. Now sign in to open your mailbox."));
          setPhase("done");
        } else if (mode === "resetPassword" && oobCode) {
          await fb.verifyPasswordResetCode(auth, oobCode);
          setPhase("reset-form");
        } else if (mode === "signIn") {
          const href = window.location.href;
          if (!fb.isSignInWithEmailLink(auth, href)) throw Object.assign(new Error("bad link"), { code: "auth/invalid-action-code" });
          let saved = "";
          try { saved = window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY) ?? ""; } catch { /* ignore */ }
          if (saved) {
            const user = (await fb.signInWithEmailLink(auth, saved, href)).user;
            try { window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY); } catch { /* ignore */ }
            await finish(user);
          } else {
            // Link opened on a different device: ask which email it was sent to.
            setPhase("link-email");
          }
        } else if (mode === "recoverEmail" && oobCode) {
          await fb.applyActionCode(auth, oobCode);
          setMessage(L(lang,
            "আপনার আগের ইমেইল ঠিকানা ফিরিয়ে আনা হয়েছে। নিরাপত্তার জন্য পাসওয়ার্ড বদলে নিন।",
            "Your previous email address has been restored. Please change your password to stay safe."));
          setPhase("done");
        } else {
          throw Object.assign(new Error("bad link"), { code: "auth/invalid-action-code" });
        }
      } catch (err) {
        setError(firebaseErrorText(err, lang));
        setPhase("error");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitReset(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (password.length < 8) {
      setError(L(lang, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।", "Password must be at least 8 characters."));
      return;
    }
    if (password !== password2) {
      setError(L(lang, "দুটি পাসওয়ার্ড মিলছে না।", "The two passwords do not match."));
      return;
    }
    setBusy(true);
    try {
      const auth = await getFirebaseAuth(lang);
      const { confirmPasswordReset } = await import("firebase/auth");
      await confirmPasswordReset(auth, oobCode, password);
      setMessage(L(lang, "পাসওয়ার্ড বদলানো হয়েছে। নতুন পাসওয়ার্ড দিয়ে সাইন ইন করুন।",
        "Your password has been changed. Sign in with the new password."));
      setPhase("done");
    } catch (err) { setError(firebaseErrorText(err, lang)); }
    finally { setBusy(false); }
  }

  async function submitLinkEmail(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const auth = await getFirebaseAuth(lang);
      const { signInWithEmailLink } = await import("firebase/auth");
      const user = (await signInWithEmailLink(auth, linkEmail.trim(), window.location.href)).user;
      await finish(user);
    } catch (err) { setError(firebaseErrorText(err, lang)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title={L(lang, title[0], title[1])}
      subtitle={L(lang, "হৃদয়ের ডাকঘর থেকে একটি চিঠি এসেছে।", "A letter has arrived from the post office of the heart.")}>
      <FirebaseSetupNotice />
      {phase === "working" && <Loading text={L(lang, "চিঠিটি খুলছি…", "Opening your letter…")} />}
      {phase === "error" && (
        <>
          {error && <ErrorBox message={error} />}
          <Link href="/signin" style={{ ...btn, width: "100%" }}>{L(lang, "সাইন ইন পাতায় যান", "Go to sign in")}</Link>
          <Link href="/signin?mode=reset" style={{ ...btnGhost, width: "100%", marginTop: 12 }}>
            {L(lang, "নতুন লিংক চান", "Request a new link")}
          </Link>
        </>
      )}
      {phase === "done" && (
        <>
          <p role="status" style={{ lineHeight: 1.75, color: C.ink }}>{message}</p>
          <Link href={mode === "verifyEmail" ? "/auth/claim" : "/signin"} style={{ ...btn, width: "100%" }}>
            {mode === "verifyEmail"
              ? L(lang, "আমার ডাকবাক্স খুলুন", "Open my mailbox")
              : L(lang, "সাইন ইন করুন", "Sign in")}
          </Link>
          <Link href="/" style={{ ...btnGhost, width: "100%", marginTop: 12 }}>{L(lang, "হোমে ফিরুন", "Back to home")}</Link>
        </>
      )}
      {phase === "reset-form" && (
        <form onSubmit={submitReset}>
          {error && <ErrorBox message={error} />}
          <label style={label} htmlFor="new-password">{L(lang, "নতুন পাসওয়ার্ড", "New password")}</label>
          <input id="new-password" style={input} type="password" value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          <label style={label} htmlFor="new-password-2">{L(lang, "নতুন পাসওয়ার্ড আবার", "New password again")}</label>
          <input id="new-password-2" style={input} type="password" value={password2}
            onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" required />
          <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy ? 0.65 : 1 }} disabled={busy}>
            {busy ? L(lang, "বসাচ্ছি…", "Saving…") : L(lang, "নতুন পাসওয়ার্ড বসান", "Set new password")}
          </button>
        </form>
      )}
      {phase === "link-email" && (
        <form onSubmit={submitLinkEmail}>
          <p style={{ lineHeight: 1.7, color: C.muted }}>
            {L(lang, "নিশ্চিত হতে, লিংকটি যে ইমেইলে পাঠানো হয়েছিল সেটি লিখুন।",
              "To be sure it is you, enter the email this link was sent to.")}
          </p>
          {error && <ErrorBox message={error} />}
          <label style={label} htmlFor="link-email">{L(lang, "ইমেইল", "Email")}</label>
          <input id="link-email" style={input} type="email" value={linkEmail}
            onChange={(e) => setLinkEmail(e.target.value)} autoComplete="email" required />
          <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy ? 0.65 : 1 }} disabled={busy}>
            {busy ? L(lang, "ঢুকছি…", "Signing in…") : L(lang, "সাইন ইন করুন", "Sign in")}
          </button>
        </form>
      )}
      {phase === "claim" && claimUser && (
        <UsernameClaim email={claimInfo.email} name={claimInfo.name} busy={busy} error={error}
          onClaim={(username, displayName) => {
            setBusy(true); setError("");
            exchangeSession(claimUser, { username, displayName })
              .then((result) => { if (!result.needsUsername) { router.push("/mailbox"); router.refresh(); } })
              .catch((err) => setError(firebaseErrorText(err, lang)))
              .finally(() => setBusy(false));
          }} />
      )}
    </AuthShell>
  );
}

export default function ActionPage() {
  return <Suspense fallback={null}><ActionHandler /></Suspense>;
}
