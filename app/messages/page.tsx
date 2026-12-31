"use client";
import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, input, wrap, C, L, Loading, ErrorBox, Empty, PageHead, pickArray, fmtDate, useMe, AnyRec } from "@/components/screens/ui";
import { AvatarDisplay } from "@/components/PresetAvatar";

function MessagesInner() {
  const { lang } = useLang();
  const params = useSearchParams();
  const { me, state, error: meError, reload } = useMe();
  const [conversations, setConversations] = useState<AnyRec[]>([]);
  const [messages, setMessages] = useState<AnyRec[]>([]);
  const [withUser, setWithUser] = useState(params.get("with") || "");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (state !== "in") return;
    setLoading(true); setError("");
    const path = withUser ? `/api/messages?with=${encodeURIComponent(withUser)}` : "/api/messages";
    api(path).then((d) => {
      setConversations(pickArray(d, ["conversations", "threads", "people"]));
      setMessages(pickArray(d, ["messages"]));
    }).catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, [state, withUser]);
  useEffect(load, [load]);

  const partners = useMemo<AnyRec[]>(() => {
    if (conversations.length) return conversations.map((c) => ({
      username: c.other?.username || c.username, displayName: c.other?.displayName || c.displayName,
      avatarUrl: c.other?.avatarUrl || c.avatarUrl, avatarId: c.other?.avatarId || c.avatarId,
      lastMessage: typeof c.lastMessage === "object" ? c.lastMessage?.body : c.lastMessage, unreadCount: c.unreadCount,
    })).filter((c) => c.username);
    const seen = new Map<string, AnyRec>();
    for (const m of messages) {
      const other = m.fromUsername === me?.username ? m.toUsername : (m.fromUsername || m.senderUsername || m.username);
      if (other && !seen.has(other)) seen.set(other, { username: other, displayName: m.fromName || other, lastMessage: m.body || m.text, createdAt: m.createdAt });
    }
    return [...seen.values()];
  }, [conversations, messages, me]);

  const thread = useMemo(() => (withUser ? messages : []), [messages, withUser]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!withUser.trim() || !draft.trim()) return;
    setBusy(true); setError("");
    try {
      const res = await api("/api/messages", { method: "POST", body: JSON.stringify({ to: withUser.trim().replace(/^@/, ""), toUsername: withUser.trim().replace(/^@/, ""), body: draft.trim(), text: draft.trim() }) });
      const msg = res?.message || res;
      if (msg && (msg.body || msg.text)) setMessages([...messages, { ...msg, body: msg.body || draft.trim(), fromUsername: me?.username, toUsername: withUser }]);
      setDraft(""); load();
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <main style={{ ...wrap, maxWidth: 920 }}>
      <PageHead title={L(lang, "বার্তা", "Messages")} subText={L(lang, "সাইন ইন করা মানুষদের মধ্যে সরাসরি কথা।", "Direct messages between signed-in people.")} />
      {state === "loading" && <Loading />}
      {state === "out" && (
        <div className="signed-out-prompt signed-out-messages">
          <Empty title={L(lang, "বার্তা দেখতে সাইন ইন করুন", "Sign in to see your messages")}
            body={L(lang, "সরাসরি বার্তা শুধু সাইন ইন করা মানুষদের মধ্যে হয়। সাইন ইন করলেই আপনার কথোপকথন এখানে পাবেন।", "Direct messages are only between signed-in people. Sign in and your conversations will be here.")}
            action={<span className="signed-out-actions" style={{ display: "inline-flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}><Link style={btn} href="/signin?next=%2Fmessages">{L(lang, "সাইন ইন", "Sign in")}</Link><Link style={btnGhost} href="/register">{L(lang, "অ্যাকাউন্ট খুলুন", "Create account")}</Link></span>} />
        </div>
      )}
      {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
      {state === "in" && (() => {
        const showThreadPanel = Boolean(withUser.trim()) || partners.length > 0;
        return (
        <>
        {error && !withUser.trim() && <ErrorBox message={error} onRetry={load} />}
        <div className={showThreadPanel ? "messages-layout" : "messages-layout messages-layout-single"} style={{ display: "grid", gridTemplateColumns: showThreadPanel ? "repeat(auto-fit,minmax(min(100%,300px),1fr))" : "minmax(0,1fr)", gap: 20, alignItems: "start" }}>
          <section className="messages-list-panel" style={card} aria-label={L(lang, "কথোপকথন", "Conversations")}>
            <label style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 6 }} htmlFor="with">{L(lang, "কার সঙ্গে কথা বলবেন (ব্যবহারকারীর নাম)", "Message someone (username)")}</label>
            <input id="with" style={input} value={withUser} onChange={(e) => setWithUser(e.target.value)} placeholder="@username" />
            <div style={{ marginTop: 14 }}>
              {loading && partners.length === 0 ? <Loading /> : partners.length === 0 ? (
                <div className="messages-empty-state">
                  <p style={{ color: C.muted, lineHeight: 1.7 }}>{L(lang, "এখনো কোনো কথোপকথন নেই। উপরে নাম লিখে শুরু করুন, অথবা", "No conversations yet. Enter a username above, or")} <Link href="/people" style={{ color: C.primary, fontWeight: 700 }}>{L(lang, "মানুষ খুঁজুন", "find people")}</Link>.</p>
                </div>
              ) : partners.map((p) => (
                <button key={String(p.username || p.id)} type="button" onClick={() => setWithUser(p.username || "")}
                  style={{ display: "flex", gap: 12, alignItems: "center", width: "100%", textAlign: "left", minHeight: 56, padding: "10px 12px", borderRadius: 8, border: `1px solid ${withUser === p.username ? C.primary : C.border}`, background: withUser === p.username ? C.canvas : "transparent", cursor: "pointer", marginBottom: 8, fontFamily: "inherit" }}>
                  <AvatarDisplay avatarUrl={p.avatarUrl} avatarId={p.avatarId} name={p.displayName || p.username} size={44} />
                  <span style={{ minWidth: 0 }}>
                  <strong>{p.displayName || p.name || p.username}</strong>
                  <span style={{ color: C.muted }}> @{p.username}</span>
                  {(p.lastMessage || p.preview) && <span style={{ display: "block", color: C.muted, fontSize: 14, marginTop: 2 }}>{p.lastMessage || p.preview}{p.unreadCount ? ` · ${p.unreadCount} ${L(lang, "না পড়া", "unread")}` : ""}</span>}
                  </span>
                </button>
              ))}
            </div>
          </section>
          {showThreadPanel && (
          <section className="messages-thread-panel" style={card} aria-label={L(lang, "কথোপকথন", "Conversation")}>
            {!withUser.trim() ? (
              <Empty title={L(lang, "একটি কথোপকথন বেছে নিন", "Choose a conversation")} body={L(lang, "কাউকে বেছে নিন বা উপরে নাম লিখুন।", "Pick a conversation or type a username above.")} />
            ) : (
              <>
                <h2 style={{ margin: "0 0 14px", fontSize: 19 }}>@{withUser.replace(/^@/, "")}</h2>
                {error && <ErrorBox message={error} onRetry={load} />}
                <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 460, overflowY: "auto", paddingRight: 4 }}>
                  {loading ? <Loading /> : thread.length === 0 ? (
                    <p style={{ color: C.muted, lineHeight: 1.7 }}>{L(lang, "এখনো কোনো বার্তা নেই। প্রথম বার্তাটি পাঠান।", "No messages yet. Send the first one.")}</p>
                  ) : thread.map((m, i) => {
                    const mine = m.isMine ?? m.mine ?? (m.fromUsername === me?.username);
                    return (
                      <div key={String(m.id || i)} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%", background: mine ? C.secondary : C.canvas, color: mine ? "var(--secondary-ink,#F4F8EE)" : C.ink, border: `1px solid ${mine ? C.secondary : C.border}`, borderRadius: 12, padding: "10px 14px" }}>
                        <p style={{ margin: 0, lineHeight: 1.65 }}>{m.body || m.text}</p>
                        <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.75 }}>{fmtDate(m.createdAt, lang)}</p>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={send} style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
                  <input style={{ ...input, flex: "1 1 200px" }} value={draft} onChange={(e) => setDraft(e.target.value)}
                    placeholder={L(lang, "বার্তা লিখুন…", "Write a message…")} aria-label={L(lang, "বার্তা", "Message")} required />
                  <button type="submit" style={btn} disabled={busy}>{busy ? L(lang, "পাঠাচ্ছি…", "Sending…") : L(lang, "পাঠান", "Send")}</button>
                </form>
                <p style={{ marginTop: 12 }}><Link style={btnGhost} href={`/compose?to=${encodeURIComponent(withUser.replace(/^@/, ""))}`}>{L(lang, "চিঠি লিখুন", "Write a letter instead")}</Link></p>
              </>
            )}
          </section>
          )}
        </div>
        </>
        );
      })()}
    </main>
  );
}
export default function MessagesPage() {
  return <><Suspense fallback={null}><MessagesInner /></Suspense></>;
}
