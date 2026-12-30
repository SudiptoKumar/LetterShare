"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User as FirebaseUser } from "firebase/auth";
import { useLang } from "@/lib/i18n";
import {
  exchangeSession, firebaseConfigured, firebaseErrorText, PENDING_USERNAME_KEY,
  signInWithGoogle, signUpWithEmail,
} from "@/lib/firebase-client";
import { AuthShell, FirebaseSetupNotice, GoogleButton, OrDivider, UsernameClaim } from "@/components/AuthShell";
import { api, btn, btnGhost, input, label, C, L, ErrorBox } from "@/components/screens/ui";
import { UsernameField, type UsernameState } from "@/components/UsernameField";

export default function RegisterPage() {
  const { lang } = useLang();
  const router = useRouter();
  const [form, setForm] = useState({ username: "", displayName: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [claimUser, setClaimUser] = useState<FirebaseUser | null>(null);
  const [claimInfo, setClaimInfo] = useState<{ email?: string; name?: string | null }>({});
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });


  async function run(fn: () => Promise<void>) {
    setError(""); setBusy(true);
    try { await fn(); }
    catch (err) { setError(firebaseErrorText(err, lang)); }
    finally { setBusy(false); }
  }

  async function finish(user: FirebaseUser) {
    const result = await exchangeSession(user);
    if (result.needsUsername) {
      setClaimUser(user);
      setClaimInfo({ email: result.email, name: result.name });
      return;
    }
    router.push("/mailbox"); router.refresh();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const u = form.username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/.test(u) || usernameState !== "available") {
      setError(L(lang, "আগে পাওয়া যায় এমন একটি ব্যবহারকারীর নাম বেছে নিন।", "Choose an available username first."));
      return;
    }
    if (form.password.length < 8) {
      setError(L(lang, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।", "Password must be at least 8 characters."));
      return;
    }
    if (!firebaseConfigured) {
      // Temporary legacy sign-up, only until Firebase env values are set.
      void run(async () => {
        await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ username: u, displayName: form.displayName.trim() || u, email: form.email.trim(), password: form.password }),
        });
        router.push("/mailbox"); router.refresh();
      });
      return;
    }
    void run(async () => {
      try { window.localStorage.setItem(PENDING_USERNAME_KEY, u); } catch { /* ignore */ }
      await signUpWithEmail(form.email.trim(), form.password, lang);
      router.push("/auth/check-email?kind=verify");
    });
  }

  if (claimUser) {
    return (
      <AuthShell title={L(lang, "আপনার ডাকবাক্স খুলুন", "Claim your mailbox")}>
        <UsernameClaim email={claimInfo.email} name={claimInfo.name} busy={busy} error={error}
          onClaim={(username, displayName) => void run(async () => {
            const result = await exchangeSession(claimUser, { username, displayName });
            if (!result.needsUsername) { router.push("/mailbox"); router.refresh(); }
          })} />
      </AuthShell>
    );
  }

  return (
    <AuthShell title={L(lang, "আপনার ডাকবাক্স খুলুন", "Claim your mailbox")}
      subtitle={L(lang, "একটি নাম বেছে নিন, আপনার নিজের চিঠির লিংক পেয়ে যান।", "Pick a username and get your own letter link.")}>
      <FirebaseSetupNotice />
      <div className="stable-message-slot">{error && <ErrorBox message={error} />}</div>
      <form onSubmit={submit} className="stable-auth-form">
        <UsernameField id="username" value={form.username} lang={lang} disabled={busy} required
          idleHint={form.username.trim() ? `${L(lang, "আপনার লিংক হবে", "Your link will be")}: /${form.username.trim().toLowerCase().replace(/^@+/, "")}` : L(lang, "আপনার নিজের চিঠির লিংক হবে এই নামে।", "This becomes your own letter link.")}
          onChange={(v) => setForm((f) => ({ ...f, username: v }))} onState={setUsernameState} />
        <label style={label} htmlFor="displayName">{L(lang, "দেখানো নাম", "Display name")}</label>
        <input id="displayName" style={input} value={form.displayName} onChange={set("displayName")} autoComplete="name" />
        <label style={label} htmlFor="email">{L(lang, "ইমেইল", "Email")} *</label>
        <input id="email" style={input} type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        <label style={label} htmlFor="password">{L(lang, "পাসওয়ার্ড", "Password")} *</label>
        <input id="password" style={input} type="password" value={form.password} onChange={set("password")} autoComplete="new-password" required />
        <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy || usernameState !== "available" ? 0.65 : 1 }} disabled={busy || usernameState !== "available"}>
          {busy ? L(lang, "খুলছি…", "Creating…")
            : firebaseConfigured ? L(lang, "অ্যাকাউন্ট খুলুন", "Create account")
            : L(lang, "অস্থায়ী অ্যাকাউন্ট খুলুন", "Create temporary account")}
        </button>
        {firebaseConfigured && (
          <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.65, margin: "14px 0 0" }}>
            {L(lang,
              "আমরা আপনার ইমেইলে একটি যাচাই চিঠি পাঠাব। সেটি খুললেই আপনার নামটি ডাকবাক্সের জন্য নিশ্চিত হবে।",
              "We will email you a verification letter. Open it and your username is confirmed for your mailbox.")}
          </p>
        )}
      </form>
      {firebaseConfigured && (
        <>
          <OrDivider />
          <div style={{ marginTop: 16 }}>
            <GoogleButton busy={busy} onClick={() => void run(async () => finish(await signInWithGoogle(lang)))} />
          </div>
        </>
      )}
      <div style={{ marginTop: 20, borderTop: `1px solid ${C.border}`, paddingTop: 16, color: C.muted, fontSize: 14, lineHeight: 1.7 }}>
        <p style={{ margin: 0 }}>{L(lang, "আগে থেকেই অ্যাকাউন্ট আছে?", "Already have an account?")} <Link href="/signin" style={{ color: C.primary, fontWeight: 700, display: "inline-flex", minHeight: 44, alignItems: "center" }}>{L(lang, "সাইন ইন করুন", "Sign in")}</Link></p>
        <p style={{ margin: 0 }}><Link href="/privacy" style={{ color: C.muted }}>{L(lang, "গোপনীয়তা", "Privacy")}</Link> · <Link href="/terms" style={{ color: C.muted }}>{L(lang, "শর্তাবলি", "Terms")}</Link></p>
      </div>
      <Link href="/" style={{ ...btnGhost, width: "100%", marginTop: 8 }}>{L(lang, "হোমে ফিরুন", "Back to home")}</Link>
    </AuthShell>
  );
}
