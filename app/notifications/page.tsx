"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, chip, wrap, C, L, Loading, ErrorBox, Empty, SignInPrompt, PageHead, pickArray, fmtDate, useMe, AnyRec } from "@/components/screens/ui";

type Filter = "all" | "unread" | "read";

function textFor(n: AnyRec, lang: string) {
  if (n.text || n.message || n.title) return n.text || n.message || n.title;
  switch (n.type || n.kind) {
    case "letter": case "new_letter": return L(lang, "আপনার ডাকবাক্সে নতুন চিঠি এসেছে।", "A new letter arrived in your mailbox.");
    case "reply": return L(lang, "আপনার চিঠির উত্তর এসেছে।", "You received a reply to your letter.");
    case "comment": return L(lang, "আপনার পাবলিক চিঠিতে মন্তব্য এসেছে।", "Someone commented on your public letter.");
    case "reaction": return L(lang, "আপনার চিঠিতে প্রতিক্রিয়া এসেছে।", "Someone reacted to your letter.");
    case "message": return L(lang, "নতুন বার্তা এসেছে।", "You have a new message.");
    case "follow": return L(lang, "কেউ আপনার ডাকবাক্স অনুসরণ শুরু করেছেন।", "Someone started following your mailbox.");
    case "comment_reaction": return L(lang, "আপনার মন্তব্যে প্রতিক্রিয়া এসেছে।", "Someone reacted to your comment.");
    default: return L(lang, "নতুন খবর আছে।", "You have an update.");
  }
}
function hrefFor(n: AnyRec) {
  if (n.href || n.url) return n.href || n.url;
  if (n.letterId) return `/letters/${n.letterId}`;
  if ((n.type || n.kind) === "message") return "/messages";
  if ((n.type || n.kind) === "follow") return "/people";
  return "/mailbox";
}
function isUnread(n: AnyRec): boolean {
  if (typeof n.unread === "boolean") return n.unread;
  if (typeof n.read === "boolean") return !n.read;
  return !n.readAt;
}

export default function NotificationsPage() {
  const { lang } = useLang();
  const { state, error: meError, reload } = useMe();
  const [items, setItems] = useState<AnyRec[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const guard = useRef<Set<string>>(new Set());

  const load = useCallback((f: Filter = filter) => {
    if (state !== "in") return;
    setLoading(true); setError("");
    const path = f === "all" ? "/api/notifications" : `/api/notifications?state=${f}`;
    api(path).then((d) => {
      const list = pickArray(d, ["notifications", "items"]);
      // If an older API ignores ?state=, filter here so the tabs never lie.
      setItems(f === "all" ? list : list.filter((n) => (f === "unread") === isUnread(n)));
      const count = d?.unreadCount ?? d?.count?.unread ?? d?.counts?.unread;
      if (typeof count === "number") setUnreadCount(count);
      else if (f === "all") setUnreadCount(list.filter(isUnread).length);
    }).catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, [state, filter]);
  useEffect(() => { load(filter); }, [load, filter]);

  async function markAll() {
    if (guard.current.has("all")) return;
    guard.current.add("all"); setMarkingAll(true); setNotice(""); setError("");
    try {
      await api("/api/notifications", { method: "PATCH", body: JSON.stringify({ all: true }) });
      setUnreadCount(0);
      setItems((list) => filter === "unread" ? [] : list.map((n) => ({ ...n, read: true, unread: false, readAt: n.readAt || new Date().toISOString() })));
      setNotice(L(lang, "সব পড়া হয়েছে বলে চিহ্নিত।", "All marked as read."));
    } catch (e: any) { setError(e.message); }
    finally { guard.current.delete("all"); setMarkingAll(false); }
  }

  async function markOne(n: AnyRec) {
    const id = String(n.id || "");
    if (!id || guard.current.has(id)) return;
    guard.current.add(id); setMarkingId(id); setError("");
    try {
      await api("/api/notifications", { method: "PATCH", body: JSON.stringify({ ids: [n.id] }) });
      setUnreadCount((c) => (c === null ? c : Math.max(0, c - 1)));
      setItems((list) => filter === "unread"
        ? list.filter((x) => String(x.id) !== id)
        : list.map((x) => String(x.id) === id ? { ...x, read: true, unread: false, readAt: x.readAt || new Date().toISOString() } : x));
    } catch (e: any) { setError(e.message); }
    finally { guard.current.delete(id); setMarkingId(null); }
  }

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: L(lang, "সব", "All") },
    { id: "unread", label: `${L(lang, "না পড়া", "Unread")}${unreadCount ? ` (${unreadCount})` : ""}` },
    { id: "read", label: L(lang, "পড়া", "Read") },
  ];
  const hasUnread = (unreadCount ?? items.filter(isUnread).length) > 0;

  return (
    <main style={{ ...wrap, maxWidth: 820 }}>
      <PageHead title={L(lang, "খবর", "Notifications")}
        subText={unreadCount ? `${unreadCount} ${L(lang, "টি না পড়া খবর আছে।", "unread notification(s).")}` : undefined} />
      {state === "loading" && <Loading />}
      {state === "out" && <SignInPrompt next="/notifications" />}
      {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
      {state === "in" && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }} role="group" aria-label={L(lang, "খবর ছাঁকুন", "Filter notifications")}>
            {tabs.map((t) => (
              <button key={t.id} type="button" style={chip(filter === t.id)} aria-pressed={filter === t.id}
                onClick={() => setFilter(t.id)}>{t.label}</button>
            ))}
            {hasUnread && (
              <button type="button" style={{ ...btn, marginLeft: "auto", opacity: markingAll ? 0.65 : 1 }}
                disabled={markingAll} aria-busy={markingAll} onClick={markAll}>
                {markingAll ? L(lang, "চিহ্নিত করছি…", "Marking…") : L(lang, "সব পড়া চিহ্নিত করুন", "Mark all as read")}
              </button>
            )}
          </div>
          {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}
          {error && <ErrorBox message={error} onRetry={() => load(filter)} />}
          {loading ? <Loading /> : items.length === 0 ? (
            <Empty
              title={filter === "unread" ? L(lang, "না পড়া খবর নেই", "No unread notifications")
                : filter === "read" ? L(lang, "পড়া খবর নেই", "No read notifications yet")
                : L(lang, "কোনো খবর নেই", "Nothing here yet")}
              body={L(lang, "নতুন চিঠি বা উত্তর এলে এখানে দেখা যাবে।", "New letters and replies will show up here.")}
              action={<Link style={btn} href="/mailbox">{L(lang, "ডাকবাক্স", "Mailbox")}</Link>} />
          ) : items.map((n, i) => {
            const unread = isUnread(n);
            const pending = markingId === String(n.id || "");
            return (
              <div key={String(n.id || i)} style={{ ...card, marginBottom: 10, borderLeft: unread ? `4px solid ${C.primary}` : `1px solid ${C.border}` }}>
                <Link href={hrefFor(n)} style={{ display: "block", textDecoration: "none", color: C.ink }}>
                  <span style={{ lineHeight: 1.65, fontWeight: unread ? 600 : 400 }}>{textFor(n, lang)}</span>
                  <span style={{ display: "block", color: C.muted, fontSize: 13, marginTop: 4 }}>
                    {fmtDate(n.createdAt, lang)} · {unread ? L(lang, "না পড়া", "Unread") : L(lang, "পড়া", "Read")}
                  </span>
                </Link>
                {unread && n.id && (
                  <button type="button" style={{ ...btnGhost, minHeight: 44, marginTop: 10, opacity: pending ? 0.6 : 1 }}
                    disabled={pending} aria-busy={pending} onClick={() => markOne(n)}>
                    {pending ? L(lang, "চিহ্নিত করছি…", "Marking…") : L(lang, "পড়া চিহ্নিত করুন", "Mark as read")}
                  </button>
                )}
              </div>
            );
          })}
        </>
      )}
    </main>
  );
}
