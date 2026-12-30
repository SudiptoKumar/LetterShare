"use client";
import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { firebaseErrorText, resendVerification } from "@/lib/firebase-client";
import { AuthShell } from "@/components/AuthShell";
import { btn, btnGhost, C, L, ErrorBox } from "@/components/screens/ui";

function CheckEmail() {
  const { lang } = useLang();
  const kind = useSearchParams().get("kind") ?? "verify";
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const copy: Record<string, { title: [string, string]; body: [string, string] }> = {
    verify: {
      title: ["আপনার ইমেইল দেখুন", "Check your email"],
      body: [
        "আমরা একটি যাচাই চিঠি পাঠিয়েছি। চিঠির লিংকে চাপ দিলেই আপনার ইমেইল যাচাই হবে, তারপর সাইন ইন করে ডাকবাক্স খুলতে পারবেন। চিঠি না পেলে স্প্যাম ফোল্ডারটাও দেখুন।",
        "We sent a verification letter. Tap the link inside to verify your email, then sign in to open your mailbox. If it is not there, please check your spam folder too.",
      ],
    },
    reset: {
      title: ["রিসেট চিঠি পাঠানো হয়েছে", "Reset letter sent"],
      body: [
        "ওই ইমেইলে অ্যাকাউন্ট থাকলে পাসওয়ার্ড বদলানোর চিঠি পৌঁছে যাবে। লিংকে চাপ দিয়ে নতুন পাসওয়ার্ড বসান।",
        "If an account uses that email, a password reset letter is on its way. Tap the link to set a new password.",
      ],
    },
    link: {
      title: ["সাইন ইন লিংক পাঠানো হয়েছে", "Sign-in link sent"],
      body: [
        "আপনার ইমেইলে একটি সাইন ইন লিংক পাঠিয়েছি। একই ফোন বা ব্রাউজারে লিংকটি খুললেই ঢুকে যাবেন, পাসওয়ার্ড লাগবে না।",
        "We emailed you a sign-in link. Open it on this phone or browser and you are in, no password needed.",
      ],
    },
  };
  const item = copy[kind] ?? copy.verify;

  async function resend() {
    setError(""); setNotice(""); setBusy(true);
    try {
      await resendVerification(lang);
      setNotice(L(lang, "যাচাই চিঠি আবার পাঠানো হয়েছে।", "Verification letter sent again."));
    } catch (err) { setError(firebaseErrorText(err, lang)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title={L(lang, item.title[0], item.title[1])}>
      <p style={{ lineHeight: 1.75, color: C.ink, margin: "4px 0 18px" }}>{L(lang, item.body[0], item.body[1])}</p>
      {error && <ErrorBox message={error} />}
      {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}
      {kind === "verify" && (
        <button type="button" style={{ ...btnGhost, width: "100%", marginBottom: 12 }} onClick={resend} disabled={busy}>
          {L(lang, "যাচাই চিঠি আবার পাঠান", "Resend verification letter")}
        </button>
      )}
      <Link href="/signin" style={{ ...btn, width: "100%" }}>{L(lang, "সাইন ইন করুন", "Sign in")}</Link>
      <Link href="/" style={{ ...btnGhost, width: "100%", marginTop: 12 }}>{L(lang, "হোমে ফিরুন", "Back to home")}</Link>
    </AuthShell>
  );
}

export default function CheckEmailPage() {
  return <Suspense fallback={null}><CheckEmail /></Suspense>;
}
