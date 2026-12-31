"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, chip, wrap, C, L, Loading, ErrorBox, Empty, PageHead, pickArray, fmtDate, useMe, AnyRec } from "@/components/screens/ui";

type Filter = "all" | "unread" | "read";

// The server stores notification text in English only (notify() call sites in
// app/api/**). Map every known stored sentence to Bangla/English here, fall
// back to the kind, and only show raw stored text for an unknown kind.
const KNOWN_TEXT: Record<string, [string, string]> = {
  "You received a new letter.": ["আপনার ডাকবাক্সে নতুন চিঠি এসেছে।", "A new letter arrived in your mailbox."],
  "You received a reply to a letter.": ["আপনার চিঠির উত্তর এসেছে।", "You received a reply to your letter."],
  "Someone commented on your letter.": ["আপনার চিঠিতে মন্তব্য এসেছে।", "Someone commented on your letter."],
  "Someone replied to your comment.": ["আপনার মন্তব্যের উত্তর এসেছে।", "Someone replied to your comment."],
  "Someone replied in the comments on your letter.": ["আপনার চিঠির মন্তব্যে উত্তর এসেছে।", "Someone replied in the comments on your letter."],
  "Someone reacted to your letter.": ["আপনার চিঠিতে প্রতিক্রিয়া এসেছে।", "Someone reacted to your letter."],
  "Someone reacted to your comment.": ["আপনার মন্তব্যে প্রতিক্রিয়া এসেছে।", "Someone reacted to your comment."],
  "You received a new message.": ["নতুন বার্তা এসেছে।", "You have a new message."],
  "Someone started following your mailbox.": ["কেউ আপনার ডাকবাক্স অনুসরণ শুরু করেছেন।", "Someone started following your mailbox."],
};
function textFor(n: AnyRec, lang: string) {
  const stored = String(n.text || n.message || n.title || "").trim();
  const known = KNOWN_TEXT[stored];
  if (known) return L(lang, known[0], known[1]);
  switch (n.type || n.kind) {
    case "letter": case "new_letter": return L(lang, "আপনার ডাকবাক্সে নতুন চিঠি এসেছে।", "A new letter arrived in your mailbox.");
    case "reply": return L(lang, "আপনার চিঠির উত্তর এসেছে।", "You received a reply to your letter.");
    case "comment": return L(lang, "আপনার পাবলিক চিঠিতে মন্তব্য এসেছে।", "Someone commented on your public letter.");
    case "reaction": return L(lang, "আপনার চিঠিতে প্রতিক্রিয়া এসেছে।", "Someone reacted to your letter.");
    case "message": return L(lang, "নতুন বার্তা এসেছে।", "You have a new message.");
    case "follow": return L(lang, "কেউ আপনার ডাকবাক্স অনুসরণ শুরু করেছেন।", "Someone started following your mailbox.");
    case "comment_reaction": return L(lang, "আপনার মন্তব্যে প্রতিক্রিয়া এসেছে।", "Someone reacted to your comment.");
    case "report": return L(lang, "একটি রিপোর্ট সম্পর্কে খবর আছে।", "There is an update about a report.");
    default: return stored || L(lang, "নতুন খবর আছে।", "You have an update.");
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
    { id: "unread", label: `${L(lang, "না পড়া", "Unread")}${unreadCount ? ` (${unreadCount.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB")})` : ""}` },
    { id: "read", label: L(lang, "পড়া", "Read") },
  ];
  const hasUnread = (unreadCount ?? items.filter(isUnread).length) > 0;

  return (
    <main style={{ ...wrap, maxWidth: 820 }}>
      <PageHead title={L(lang, "খবর", "Notifications")}
        subText={unreadCount ? `${unreadCount.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB")} ${L(lang, "টি না পড়া খবর আছে।", "unread notification(s).")}` : undefined} />
      {state === "loading" && <Loading />}
      {state === "out" && (
        <div className="signed-out-prompt signed-out-notifications">
          <Empty title={L(lang, "খবর দেখতে সাইন ইন করুন", "Sign in to see your notifications")}
            body={L(lang, "নতুন চিঠি, উত্তর আর মন্তব্যের খবর আপনার অ্যাকাউন্টেই আসে। সাইন ইন করলেই সব এখানে পাবেন।", "News about new letters, replies, and comments goes to your account. Sign in and it will all be here.")}
            action={<span className="signed-out-actions" style={{ display: "inline-flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}><Link style={btn} href="/signin?next=%2Fnotifications">{L(lang, "সাইন ইন", "Sign in")}</Link><Link style={btnGhost} href="/register">{L(lang, "অ্যাকাউন্ট খুলুন", "Create account")}</Link></span>} />
        </div>
      )}
      {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
      {state === "in" && (
        <>
          <div className="notifications-toolbar" style={{ display: "flex", gap: 8, flexWrap: "nowrap", alignItems: "stretch", marginBottom: 16 }}>
            <div className="notifications-filters" role="group" aria-label={L(lang, "খবর ছাঁকুন", "Filter notifications")}
              style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, flex: "1 1 auto", minWidth: 0 }}>
              {tabs.map((t) => (
                <button key={t.id} type="button" className="notifications-filter" data-filter={t.id} style={{ ...chip(filter === t.id), width: "100%", minWidth: 0 }} aria-pressed={filter === t.id}
                  onClick={() => setFilter(t.id)}>{t.label}</button>
              ))}
            </div>
            {hasUnread && (
              <button type="button" className="notifications-mark-all" style={{ ...btn, flex: "0 1 auto", opacity: markingAll ? 0.65 : 1 }}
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
              <div key={String(n.id || i)} className="notification-item" data-unread={unread ? "true" : "false"} data-kind={String(n.type || n.kind || "")} style={{ ...card, marginBottom: 10, borderLeft: unread ? `4px solid ${C.primary}` : `1px solid ${C.border}` }}>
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
