"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TemplatePicker from "@/components/TemplatePicker";
import { useLang } from "@/lib/i18n";
import { firebaseSignOut } from "@/lib/firebase-client";
import { api, applyProfileResponse, btn, btnGhost, card, chip, input, label, narrow, C, L, Loading, ErrorBox, SignInPrompt, PageHead, Toggle, pickArray, useMe, AnyRec } from "@/components/screens/ui";
import { UsernameField, type UsernameState } from "@/components/UsernameField";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { BIO_MAX, DISPLAY_NAME_MAX } from "@/lib/profile";

export default function SettingsPage() {
  const { lang, setLang } = useLang();
  const router = useRouter();
  const { me, state, error: meError, reload } = useMe();
  const [displayName, setDisplayName] = useState(""); const [newUsername, setNewUsername] = useState(""); const [usernameState, setUsernameState] = useState<UsernameState>("idle"); const dirty = useRef(false); const loadedFor = useRef("");
  const [bio, setBio] = useState("");
  const [paused, setPaused] = useState(false);
  const [filterOn, setFilterOn] = useState(true);
  const [theme, setTheme] = useState<any>("classic");
  const [blocked, setBlocked] = useState<AnyRec[]>([]);
  const [blockedState, setBlockedState] = useState<"loading" | "ready" | "error">("loading");
  const [blockedError, setBlockedError] = useState("");
  const [unblocking, setUnblocking] = useState<string | null>(null);
  const unblockGuard = useRef<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadBlocked = useCallback(async () => {
    setBlockedState("loading"); setBlockedError("");
    try {
      const d = await api("/api/blocks");
      setBlocked(pickArray(d, ["blocked", "blockedUsers", "blocks", "items"]));
      setBlockedState("ready");
    } catch (e: any) {
      // Fall back to the mailbox payload only if it actually carries a list;
      // otherwise say so honestly instead of showing an empty list.
      try {
        const d = await api("/api/mailbox");
        const list = pickArray(d, ["blocked", "blockedUsers", "blocks"]);
        if (list.length || Array.isArray(d?.blocked)) { setBlocked(list); setBlockedState("ready"); return; }
        throw e;
      } catch { setBlockedError(e.message); setBlockedState("error"); }
    }
  }, []);

  useEffect(() => {
    if (!me) return;
    if (!(loadedFor.current === me.username && dirty.current)) {
      loadedFor.current = me.username || "";
      setDisplayName(me.displayName || me.name || ""); setBio(me.bio || ""); setNewUsername(me.username || "");
    }
    setPaused(Boolean(me.paused ?? me.mailboxPaused));
    setFilterOn(me.filterEnabled !== false && me.profanityFilter !== false);
    if (me.defaultTheme || me.theme) setTheme(me.defaultTheme || me.theme);
    api("/api/preferences").then((d) => {
      const pref = d?.preferences;
      if (pref?.defaultTheme) setTheme(pref.defaultTheme);
    }).catch(() => { /* device theme still applies */ });
    loadBlocked();
    api("/api/mailbox").then((d) => { if (d?.paused !== undefined) setPaused(Boolean(d.paused)); }).catch(() => { /* optional */ });
  }, [me, loadBlocked]);

  async function patch(payload: AnyRec, okText: string) {
    setBusy(true); setError(""); setNotice("");
    try { const data = await api("/api/mailbox", { method: "PATCH", body: JSON.stringify(payload) }); applyProfileResponse(data); dirty.current = false; setNotice(okText); return true; }
    catch (e: any) {
      setError(e?.status === 401
        ? L(lang, "সেশন যাচাই করা যায়নি। আবার চেষ্টা করুন, প্রয়োজনে আবার সাইন ইন করুন।", "Your session could not be verified. Try again, or sign in again if needed.")
        : e.message);
      return false;
    } finally { setBusy(false); }
  }
  function blockedPerson(b: AnyRec): AnyRec { return b.blocked || b.user || b.profile || b; }
  async function unblock(b: AnyRec) {
    const person = blockedPerson(b);
    const username = person.username || b.username;
    const id = person.id || b.blockedId || b.id;
    const key = String(username || id || "");
    if (!key || unblockGuard.current.has(key)) return;
    unblockGuard.current.add(key); setUnblocking(key); setError(""); setNotice("");
    try {
      const qs = username ? `?username=${encodeURIComponent(username)}` : `?id=${encodeURIComponent(String(id))}`;
      await api(`/api/blocks${qs}`, { method: "DELETE", body: JSON.stringify({ username, id, blockedUsername: username, blockedId: id }) });
      setBlocked((list) => list.filter((x) => x !== b));
      setNotice(L(lang, "ব্লক সরানো হয়েছে।", "Unblocked."));
    } catch (e: any) { setError(e.message); }
    finally { unblockGuard.current.delete(key); setUnblocking(null); }
  }
  async function signOut() {
    try { await firebaseSignOut(lang); await api("/api/auth/logout", { method: "POST", body: "{}" }); router.push("/"); router.refresh(); }
    catch (e: any) { setError(e.message); }
  }

  return (
    <>
      <main style={narrow}>
        <PageHead title={L(lang, "সেটিংস", "Settings")} />
        {state === "loading" && <Loading />}
        {state === "out" && <SignInPrompt next="/settings" />}
        {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
        {state === "in" && me && (
          <>
            {error && <ErrorBox message={error} />}
            {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}

            <section style={{ ...card, marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 4px", fontSize: 19 }}>{L(lang, "প্রোফাইল", "Profile")}</h2>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                <AvatarDisplay avatarUrl={me.avatarUrl} avatarId={me.avatarId} name={me.displayName || me.username} size={52} />
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", overflowWrap: "anywhere" }}>{me.displayName || me.username}</strong>
                  <span style={{ color: C.muted }}>@{me.username} · /{me.username}</span>
                  {me.bio?.trim() ? <span style={{ display: "block", color: C.muted, fontSize: 14, lineHeight: 1.55 }}>{me.bio.trim()}</span> : null}
                </span>
              </div>
              <div className="username-status-plain">
                <UsernameField id="un" value={newUsername} lang={lang} disabled={busy}
                  currentUsername={me.username} usernameChangedAt={me.usernameChangedAt}
                  onChange={(v) => { dirty.current = true; setNewUsername(v); }} onState={setUsernameState} />
              </div>
              <button type="button" className="settings-action settings-action--full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48 }} disabled={busy || usernameState !== "available"}
                onClick={async () => { const ok = await patch({ username: newUsername.trim().toLowerCase() }, L(lang, "ব্যবহারকারীর নাম বদলেছে। পুরোনো লিংক নতুন লিংকে পাঠাবে।", "Username changed. Old link redirects to the new one.")); if (ok) loadedFor.current = newUsername.trim().toLowerCase(); }}>
                {L(lang, "নাম বদলান", "Change username")}
              </button>
              <label style={label} htmlFor="dn">{L(lang, "দেখানো নাম", "Display name")}</label>
              <input id="dn" style={input} value={displayName} onChange={(e) => { dirty.current = true; setDisplayName(e.target.value); }} maxLength={DISPLAY_NAME_MAX} />
              <label style={label} htmlFor="bio">{L(lang, "নিজের সম্পর্কে", "Bio")}</label>
              <textarea id="bio" style={{ ...input, minHeight: 90, lineHeight: 1.7 }} value={bio} onChange={(e) => { dirty.current = true; setBio(e.target.value); }} maxLength={BIO_MAX} placeholder={L(lang, "খালি রাখলেও চলবে", "You can leave it empty")} />
              <button type="button" className="settings-action settings-action--full" style={{ ...btn, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48, marginTop: 16 }} disabled={busy}
                onClick={() => patch({ displayName: displayName.trim(), name: displayName.trim(), bio: bio.trim() }, L(lang, "প্রোফাইল সংরক্ষিত হয়েছে।", "Profile saved."))}>
                {L(lang, "সংরক্ষণ করুন", "Save")}
              </button>
            </section>

            <section style={{ ...card, marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: 19 }}>{L(lang, "ভাষা", "Language")}</h2>
              <div className="settings-button-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gridAutoRows: "1fr", gap: 8 }}>
                <button type="button" className="settings-action" style={{ ...chip(lang === "bn"), width: "100%", height: "100%", minHeight: 48, boxSizing: "border-box" }} aria-pressed={lang === "bn"} onClick={() => setLang("bn" as any)}>বাংলা</button>
                <button type="button" className="settings-action" style={{ ...chip(lang === "en"), width: "100%", height: "100%", minHeight: 48, boxSizing: "border-box" }} aria-pressed={lang === "en"} onClick={() => setLang("en" as any)}>English</button>
              </div>
              <h2 style={{ margin: "24px 0 10px", fontSize: 19 }}>{L(lang, "পছন্দের কাগজের থিম", "Default paper theme")}</h2>
              <TemplatePicker value={theme} onChange={async (t: any) => {
                setTheme(t);
                try { localStorage.setItem("lettershare-theme", t); } catch {}
                try {
                  await api("/api/preferences", { method: "PUT", body: JSON.stringify({ defaultTheme: t }) });
                  setNotice(L(lang, "থিম আপনার অ্যাকাউন্টে সংরক্ষিত হয়েছে।", "Theme saved to your account."));
                } catch {
                  setNotice(L(lang, "থিম এই ডিভাইসে সংরক্ষিত হয়েছে।", "Theme saved on this device."));
                }
              }} lang={lang} />
            </section>

            <section style={{ ...card, marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 6px", fontSize: 19 }}>{L(lang, "ডাকবাক্সের গোপনীয়তা", "Mailbox privacy")}</h2>
              <Toggle checked={paused} onChange={async (v) => { setPaused(v); const ok = await patch({ mailboxPaused: v }, v ? L(lang, "লিংক বন্ধ করা হয়েছে।", "Link paused.") : L(lang, "লিংক চালু হয়েছে।", "Link is live.")); if (!ok) setPaused(!v); }}
                labelText={L(lang, "আমার লিংক বন্ধ রাখুন", "Pause my link")} hint={L(lang, "বন্ধ থাকলে নতুন চিঠি আসবে না।", "While paused, no new letters can arrive.")} />
              <Toggle checked={filterOn} onChange={async (v) => { setFilterOn(v); const ok = await patch({ filterEnabled: v }, L(lang, "ফিল্টার সেটিং সংরক্ষিত হয়েছে।", "Filter setting saved.")); if (!ok) setFilterOn(!v); }}
                labelText={L(lang, "খারাপ ভাষার ফিল্টার", "Profanity filter")} hint={L(lang, "বাংলা ও ইংরেজি আপত্তিকর ভাষা আটকানোর চেষ্টা করে।", "Tries to block abusive language in Bangla and English.")} />
              <p style={{ color: C.muted, fontSize: 14, lineHeight: 1.7 }}>
                {L(lang, "বেনামী মানে প্রাপক প্রেরককে দেখেন না, কিন্তু সার্ভিস অপব্যবহার রোধে রেকর্ড রাখতে পারে। বিস্তারিত", "Anonymous means the recipient cannot see the sender, but the service may keep records to prevent abuse. See the")}{" "}
                <Link href="/privacy" style={{ color: C.primary, fontWeight: 700 }}>{L(lang, "গোপনীয়তা নীতিতে", "privacy policy")}</Link>.
              </p>
            </section>

            <section style={{ ...card, marginBottom: 18 }}>
              <h2 style={{ margin: "0 0 10px", fontSize: 19 }}>{L(lang, "ব্লক করা প্রেরক", "Blocked senders")}</h2>
              {blockedState === "loading" ? (
                <div role="status" aria-label={L(lang, "তথ্য প্রস্তুত হচ্ছে", "Preparing information")} className="stable-skeleton" style={{ height: 28, margin: 0 }} />
              ) : blockedState === "error" ? (
                <>
                  <p role="alert" style={{ color: C.primary, lineHeight: 1.65, margin: "0 0 10px" }}>
                    {L(lang, "ব্লকের তালিকা আনা যায়নি।", "The blocked list could not be loaded.")} {blockedError}
                  </p>
                  <button type="button" className="settings-action settings-action--full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48 }} onClick={loadBlocked}>{L(lang, "আবার চেষ্টা করুন", "Try again")}</button>
                </>
              ) : blocked.length === 0 ? (
                <p style={{ color: C.muted, lineHeight: 1.7, margin: 0 }}>
                  {L(lang, "কাউকে ব্লক করা হয়নি। কোনো চিঠি থেকে প্রেরককে ব্লক করা যায়।", "No one is blocked. You can block a sender from any letter.")}
                </p>
              ) : blocked.map((b, i) => {
                const person = blockedPerson(b);
                const key = String(person.username || person.id || b.id || i);
                const pending = unblocking === key;
                return (
                  <div key={key} className="settings-blocked-row" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 10, padding: "12px 0", borderTop: i ? `1px solid ${C.border}` : "none" }}>
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      {person.displayName || person.username || L(lang, "বেনামী প্রেরক", "Anonymous sender")}
                      {person.username ? <span style={{ color: C.muted }}> @{person.username}</span> : null}
                      {(b.createdAt || b.blockedAt) ? <span style={{ color: C.muted, display: "block", fontSize: 13 }}>{new Date(b.createdAt || b.blockedAt).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB")}</span> : null}
                    </span>
                    <button type="button" className="settings-action settings-action--full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48, opacity: pending ? 0.6 : 1 }} disabled={pending} aria-busy={pending} onClick={() => unblock(b)}>
                      {pending ? L(lang, "সরাচ্ছি…", "Unblocking…") : L(lang, "ব্লক সরান", "Unblock")}
                    </button>
                  </div>
                );
              })}
            </section>

            <div className="settings-actions-stack" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 10 }}>
              <Link className="settings-action settings-action--full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48 }} href="/profile">{L(lang, "প্রোফাইল", "Profile")}</Link>
              <button type="button" className="settings-action settings-action--full settings-sign-out sign-out-full" style={{ ...btnGhost, display: "flex", width: "100%", boxSizing: "border-box", minHeight: 48 }} onClick={signOut}>{L(lang, "সাইন আউট", "Sign out")}</button>
            </div>
          </>
        )}
      </main>
    </>
  );
}
