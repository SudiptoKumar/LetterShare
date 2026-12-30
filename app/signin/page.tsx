"use client";
import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { User as FirebaseUser } from "firebase/auth";
import { useLang } from "@/lib/i18n";
import {
  exchangeSession, firebaseConfigured, firebaseErrorText, resendVerification,
  sendResetEmail, sendSignInLink, signInWithEmail, signInWithGoogle,
} from "@/lib/firebase-client";
import { AuthShell, AuthSkeleton, FirebaseSetupNotice, GoogleButton, OrDivider, UsernameClaim } from "@/components/AuthShell";
import { api, btn, btnGhost, input, label, C, L, ErrorBox } from "@/components/screens/ui";

type Mode = "password" | "link" | "reset";

function SignInForm() {
  const { lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();
  const initialMode = params.get("mode");
  const [mode, setMode] = useState<Mode>(
    initialMode === "link" || initialMode === "reset" ? initialMode : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [claimUser, setClaimUser] = useState<FirebaseUser | null>(null);
  const [claimInfo, setClaimInfo] = useState<{ email?: string; name?: string | null }>({});
  const [unverified, setUnverified] = useState(false);

  const nextPath = () => {
    const next = params.get("next");
    return next && next.startsWith("/") && !next.startsWith("//") ? next : "/mailbox";
  };
  const goMailbox = () => { router.push(nextPath()); router.refresh(); };

  async function finish(user: FirebaseUser) {
    const result = await exchangeSession(user);
    if (result.needsUsername) {
      setClaimUser(user);
      setClaimInfo({ email: result.email, name: result.name });
      return;
    }
    goMailbox();
  }

  async function run(fn: () => Promise<void>) {
    setError(""); setNotice(""); setUnverified(false); setBusy(true);
    try { await fn(); }
    catch (err) {
      setError(firebaseErrorText(err, lang));
      if ((err as { code?: string })?.code === "email_unverified") setUnverified(true);
    } finally { setBusy(false); }
  }

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseConfigured) {
      void run(async () => {
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: email.trim(), password }) });
        goMailbox();
      });
      return;
    }
    void run(async () => finish(await signInWithEmail(email.trim(), password, lang)));
  };

  const submitLink = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await sendSignInLink(email.trim(), lang);
      router.push("/auth/check-email?kind=link");
    });
  };

  const submitReset = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await sendResetEmail(email.trim(), lang);
      router.push("/auth/check-email?kind=reset");
    });
  };

  const google = () => void run(async () => finish(await signInWithGoogle(lang)));

  const resend = () => void run(async () => {
    await resendVerification(lang);
    setNotice(L(lang, "যাচাই চিঠি আবার পাঠানো হয়েছে। ইনবক্স দেখুন।", "Verification letter sent again. Please check your inbox."));
  });

  if (claimUser) {
    return (
      <AuthShell title={L(lang, "আপনার ডাকবাক্স খুলুন", "Claim your mailbox")}>
        <UsernameClaim email={claimInfo.email} name={claimInfo.name} busy={busy} error={error}
          onClaim={(username, displayName) => void run(async () => {
            const result = await exchangeSession(claimUser, { username, displayName });
            if (!result.needsUsername) goMailbox();
          })} />
      </AuthShell>
    );
  }

  const titles: Record<Mode, [string, string]> = {
    password: ["সাইন ইন করুন", "Sign in"],
    link: ["ইমেইল লিংকে সাইন ইন", "Sign in with an email link"],
    reset: ["পাসওয়ার্ড ভুলে গেছেন?", "Forgot your password?"],
  };

  return (
    <AuthShell title={L(lang, titles[mode][0], titles[mode][1])}
      subtitle={mode === "password"
        ? L(lang, "আপনার ডাকবাক্স আপনার জন্য অপেক্ষা করছে।", "Your mailbox is waiting for you.")
        : mode === "link"
          ? L(lang, "পাসওয়ার্ড ছাড়াই। আমরা ইমেইলে একটি সাইন ইন লিংক পাঠাব, সেটিতে একবার চাপ দিলেই ঢুকতে পারবেন।", "No password needed. We email you a sign-in link; one tap and you are in.")
          : L(lang, "আপনার ইমেইল দিন। আমরা পাসওয়ার্ড বদলানোর একটি চিঠি পাঠাব।", "Enter your email and we will send a letter to reset your password.")}>
      <FirebaseSetupNotice />
      <div className="stable-message-slot">{error && <ErrorBox message={error} />}</div>
      {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600, lineHeight: 1.6 }}>{notice}</p>}
      {unverified && (
        <button type="button" style={{ ...btnGhost, width: "100%", marginBottom: 16 }} onClick={resend} disabled={busy}>
          {L(lang, "যাচাই চিঠি আবার পাঠান", "Resend verification letter")}
        </button>
      )}
      {mode === "password" && (
        <form onSubmit={submitPassword}>
          <label style={label} htmlFor="email">{L(lang, "ইমেইল", "Email")}</label>
          <input id="email" style={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" type="email" required />
          <label style={label} htmlFor="password">{L(lang, "পাসওয়ার্ড", "Password")}</label>
          <input id="password" style={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy ? 0.65 : 1 }} disabled={busy}>
            {busy ? L(lang, "ঢুকছি…", "Signing in…")
              : firebaseConfigured ? L(lang, "সাইন ইন", "Sign in")
              : L(lang, "অস্থায়ী ইমেইল সাইন ইন", "Temporary email sign-in")}
          </button>
          {firebaseConfigured && (
            <p style={{ margin: "12px 0 0", textAlign: "right" }}>
              <button type="button" onClick={() => setMode("reset")}
                style={{ background: "none", border: "none", color: C.primary, fontWeight: 700, cursor: "pointer", minHeight: 44, fontSize: 15 }}>
                {L(lang, "পাসওয়ার্ড ভুলে গেছেন?", "Forgot password?")}
              </button>
            </p>
          )}
        </form>
      )}
      {mode === "link" && firebaseConfigured && (
        <form onSubmit={submitLink}>
          <label style={label} htmlFor="link-email">{L(lang, "ইমেইল", "Email")}</label>
          <input id="link-email" style={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" type="email" required />
          <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy ? 0.65 : 1 }} disabled={busy}>
            {busy ? L(lang, "পাঠাচ্ছি…", "Sending…") : L(lang, "সাইন ইন লিংক পাঠান", "Email me a sign-in link")}
          </button>
          <p style={{ margin: "8px 0 0", textAlign: "center" }}>
            <button type="button" onClick={() => setMode("password")} style={{ background: "none", border: "none", color: C.primary, fontWeight: 700, cursor: "pointer", minHeight: 44, fontSize: 15 }}>
              {L(lang, "← সাইন ইনে ফিরুন", "← Back to sign in")}
            </button>
          </p>
        </form>
      )}
      {mode === "reset" && firebaseConfigured && (
        <form onSubmit={submitReset}>
          <label style={label} htmlFor="reset-email">{L(lang, "ইমেইল", "Email")}</label>
          <input id="reset-email" style={input} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" type="email" required />
          <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy ? 0.65 : 1 }} disabled={busy}>
            {busy ? L(lang, "পাঠাচ্ছি…", "Sending…") : L(lang, "রিসেট চিঠি পাঠান", "Email me a reset letter")}
          </button>
          <p style={{ margin: "8px 0 0", textAlign: "center" }}>
            <button type="button" onClick={() => setMode("password")} style={{ background: "none", border: "none", color: C.primary, fontWeight: 700, cursor: "pointer", minHeight: 44, fontSize: 15 }}>
              {L(lang, "← সাইন ইনে ফিরুন", "← Back to sign in")}
            </button>
          </p>
        </form>
      )}
      {firebaseConfigured && mode === "password" && (
        <>
          <OrDivider />
          <div style={{ marginTop: 16 }}><GoogleButton busy={busy} onClick={google} /></div>
          <p style={{ margin: "8px 0 0", textAlign: "center" }}>
            <button type="button" onClick={() => setMode("link")}
              style={{ background: "none", border: "none", color: C.muted, fontWeight: 600, cursor: "pointer", minHeight: 44, fontSize: 14, textDecoration: "underline" }}>
              {L(lang, "পাসওয়ার্ড ছাড়া ইমেইল লিংকে ঢুকুন", "Sign in with an email link instead")}
            </button>
          </p>
        </>
      )}
      <div style={{ marginTop: 20, borderTop: `1px solid ${C.border}`, paddingTop: 16, color: C.muted, fontSize: 14, lineHeight: 1.7 }}>
        <p style={{ margin: 0 }}>{L(lang, "অ্যাকাউন্ট নেই?", "New here?")} <Link href="/register" style={{ color: C.primary, fontWeight: 700, display: "inline-flex", minHeight: 44, alignItems: "center" }}>{L(lang, "অ্যাকাউন্ট খুলুন", "Create an account")}</Link></p>
      </div>
      <Link href="/" style={{ ...btnGhost, width: "100%", marginTop: 8 }}>{L(lang, "হোমে ফিরুন", "Back to home")}</Link>
    </AuthShell>
  );
}

export default function SignInPage() {
  return <Suspense fallback={<AuthSkeleton />}><SignInForm /></Suspense>;
}
