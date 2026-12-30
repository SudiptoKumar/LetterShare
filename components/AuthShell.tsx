"use client";
// Old-letter shell for every auth screen: cream paper, red stamp logo,
// postage stamp, circular postmark and a wax seal. Mobile first, clean.
import React, { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { firebaseConfigured, firebaseMissingEnv, PENDING_USERNAME_KEY } from "@/lib/firebase-client";
import { btn, btnGhost, card, input, label, narrow, sub, h1, C, L, ErrorBox } from "@/components/screens/ui";
import { Stamp } from "@/components/Stamp";
import { UsernameField, type UsernameState } from "@/components/UsernameField";
import { WaxSeal } from "@/components/WaxSeal";

export function Postmark({ text = "ঢাকা · DHAKA" }: { text?: string }) {
  return (
    <svg width="92" height="92" viewBox="0 0 100 100" aria-hidden="true" focusable="false"
      style={{ display: "block", transform: "rotate(-12deg)", opacity: 0.55 }}>
      <circle cx="50" cy="50" r="44" fill="none" stroke="#6B3A24" strokeWidth="2" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="#6B3A24" strokeWidth="1.2" />
      <text x="50" y="44" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#6B3A24">{text}</text>
      <text x="50" y="60" textAnchor="middle" fontSize="9" fill="#6B3A24">হৃদয়ের ডাকঘর</text>
      <path d="M6 78 q8 -5 16 0 t16 0 t16 0" fill="none" stroke="#6B3A24" strokeWidth="1.6" />
    </svg>
  );
}

export function AuthShell({ title, subtitle, children }: {
  title: string; subtitle?: string; children: React.ReactNode;
}) {
  return (
    <main style={narrow} className="stable-auth">
      <div className="stable-auth-card" style={{ ...card, padding: "30px 24px 28px", marginTop: 20, position: "relative", overflow: "hidden" }}>
        <div aria-hidden="true" style={{ position: "absolute", top: 10, right: 12, display: "flex", alignItems: "flex-start" }}>
          <div style={{ marginRight: -18, marginTop: 6 }}><Postmark /></div>
          <Stamp size={52} />
        </div>
        <img src="/logo-header-256h.png" alt="Letter Share logo" width={84} height={84}
          style={{ objectFit: "contain", display: "block", margin: "0 0 4px" }} />
        <p style={{ color: C.primary, fontWeight: 700, margin: 0 }}>হৃদয়ের ডাকঘর</p>
        <h1 style={{ ...h1, maxWidth: "78%" }}>{title}</h1>
        <p style={{ ...sub, maxWidth: "88%", minHeight: 52 }}>{subtitle || "\u00a0"}</p>
        {children}
        <div aria-hidden="true" style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
          <WaxSeal size={54} />
        </div>
      </div>
    </main>
  );
}

/** Honest message when Firebase env values are missing. */
export function FirebaseSetupNotice() {
  const { lang } = useLang();
  if (firebaseConfigured) return null;
  return (
    <div role="note" style={{ ...card, borderColor: C.primary, marginBottom: 16, padding: 16 }}>
      <p style={{ margin: "0 0 6px", fontWeight: 700, color: C.primary }}>
        {L(lang, "Firebase সাইন ইন এখনো সেটআপ হয়নি", "Firebase sign-in is not set up yet")}
      </p>
      <p style={{ margin: 0, lineHeight: 1.65, color: C.muted, fontSize: 14 }}>
        {L(lang,
          "সার্ভারে এই মানগুলো বসাতে হবে: ",
          "These values still need to be set on the server: ")}
        <code style={{ wordBreak: "break-all" }}>{firebaseMissingEnv.join(", ")}</code>
        {L(lang,
          "। ততদিন নিচের অস্থায়ী ইমেইল সাইন ইন ব্যবহার করুন।",
          ". Until then, please use the temporary email sign-in below.")}
      </p>
    </div>
  );
}

export function OrDivider() {
  const { lang } = useLang();
  return (
    <div aria-hidden="true" style={{ display: "flex", alignItems: "center", gap: 12, margin: "20px 0 4px", color: C.muted, fontSize: 14 }}>
      <span style={{ flex: 1, borderTop: `1px solid ${C.border}` }} />
      {L(lang, "অথবা", "or")}
      <span style={{ flex: 1, borderTop: `1px solid ${C.border}` }} />
    </div>
  );
}

export function GoogleButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  const { lang } = useLang();
  return (
    <button type="button" onClick={onClick} disabled={busy}
      style={{ ...btnGhost, width: "100%", color: C.ink, opacity: busy ? 0.65 : 1 }}>
      <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z" />
      </svg>
      {L(lang, "Google দিয়ে চালিয়ে যান", "Continue with Google")}
    </button>
  );
}


/**
 * Username claim after first Firebase login. The mailbox link is only
 * claimed here, once, so nobody can reserve a name with an unverified
 * email. onClaim receives the chosen username + display name.
 */
export function UsernameClaim({ email, name, busy, error, onClaim }: {
  email?: string; name?: string | null; busy: boolean; error: string;
  onClaim: (username: string, displayName: string) => void;
}) {
  const { lang } = useLang();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState(name ?? "");
  const [usernameState, setUsernameState] = useState<UsernameState>("idle");
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    try {
      const pending = window.localStorage.getItem(PENDING_USERNAME_KEY);
      if (pending) setUsername(pending);
    } catch { /* ignore */ }
  }, []);


  function submit(e: React.FormEvent) {
    e.preventDefault(); setLocalError("");
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/.test(u) || usernameState !== "available") {
      setLocalError(L(lang, "আগে পাওয়া যায় এমন একটি ব্যবহারকারীর নাম বেছে নিন।", "Choose an available username first."));
      return;
    }
    onClaim(u, displayName.trim() || u);
  }

  return (
    <>
      <p style={{ ...sub, marginBottom: 8 }}>
        {L(lang, "আর এক ধাপ। আপনার ডাকবাক্সের নাম বেছে নিন।", "One last step. Choose your mailbox name.")}
        {email ? <> {L(lang, "সাইন ইন হয়েছে:", "Signed in as:")} <strong>{email}</strong></> : null}
      </p>
      {(localError || error) && <ErrorBox message={localError || error} />}
      <form onSubmit={submit}>
        <UsernameField id="claim-username" value={username} lang={lang} disabled={busy} required
          idleHint={username.trim() ? `${L(lang, "আপনার লিংক হবে", "Your link will be")}: /${username.trim().toLowerCase().replace(/^@+/, "")}` : L(lang, "আপনার নিজের চিঠির লিংক হবে এই নামে।", "This becomes your own letter link.")}
          onChange={setUsername} onState={setUsernameState} />
        <label style={label} htmlFor="claim-display">{L(lang, "দেখানো নাম", "Display name")}</label>
        <input id="claim-display" style={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" />
        <button type="submit" style={{ ...btn, width: "100%", marginTop: 24, opacity: busy || usernameState !== "available" ? 0.65 : 1 }} disabled={busy || usernameState !== "available"}>
          {busy ? L(lang, "খুলছি…", "Opening…") : L(lang, "আমার ডাকবাক্স খুলুন", "Open my mailbox")}
        </button>
      </form>
    </>
  );
}

/** Same final auth card box while the form chunk loads: no jump, no pop. */
export function AuthSkeleton({ title }: { title?: string }) {
  const { lang } = useLang();
  return (
    <AuthShell title={title || L(lang, "সাইন ইন", "Sign in")} subtitle=" ">
      <div role="status" aria-label={L(lang, "লোড হচ্ছে…", "Loading…")} className="stable-auth-form" aria-hidden="true">
        <div className="stable-skeleton" style={{ width: "32%", height: 14 }} />
        <div className="stable-skeleton" style={{ height: 48 }} />
        <div className="stable-skeleton" style={{ width: "32%", height: 14 }} />
        <div className="stable-skeleton" style={{ height: 48 }} />
        <div className="stable-skeleton" style={{ height: 48, marginTop: 24 }} />
        <div className="stable-skeleton" style={{ height: 48, marginTop: 28 }} />
      </div>
    </AuthShell>
  );
}
