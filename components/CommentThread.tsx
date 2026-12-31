"use client";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Frown, Heart, Reply, Send, Smile, Sparkles } from "lucide-react";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { btn, input, L, fmtDate, type AnyRec } from "@/components/screens/ui";

function newRequestId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

const KINDS = [
  { kind: "love", Icon: Heart, bn: "ভালোবাসা", en: "Love" },
  { kind: "like", Icon: Smile, bn: "পছন্দ", en: "Like" },
  { kind: "sad", Icon: Frown, bn: "যত্ন", en: "Care" },
  { kind: "wow", Icon: Sparkles, bn: "অবাক", en: "Wow" },
];

/**
 * Comment thread with replies and reactions. Every write is desired-state
 * or clientRequestId-idempotent on the server, so a retry never duplicates
 * a comment and never flips a reaction twice.
 */
export default function CommentThread({ comments, setComments, signedIn, lang, post, react }: {
  comments: AnyRec[];
  setComments: (next: AnyRec[]) => void;
  signedIn: boolean;
  lang: string;
  post: (body: string, parentId: string | null, clientRequestId: string) => Promise<AnyRec>;
  react: (commentId: string, kind: string, desired: boolean) => Promise<AnyRec>;
}) {
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState("");
  const requestIds = useRef<Record<string, string>>({});

  const ordered = useMemo(() => {
    const byId = new Map(comments.map((c) => [String(c.id), c]));
    const depth = (c: AnyRec): number => {
      let d = 0; let cur: AnyRec | undefined = c;
      while (cur?.parentId && byId.has(String(cur.parentId)) && d < 4) { d += 1; cur = byId.get(String(cur.parentId)); }
      return d;
    };
    // Stable thread order: roots in time order, each followed by its replies.
    const roots = comments.filter((c) => !c.parentId || !byId.has(String(c.parentId)));
    const out: { c: AnyRec; depth: number }[] = [];
    const seen = new Set<string>();
    const walk = (c: AnyRec) => {
      if (seen.has(String(c.id))) return;
      seen.add(String(c.id));
      out.push({ c, depth: depth(c) });
      comments.filter((x) => String(x.parentId) === String(c.id)).forEach(walk);
    };
    roots.forEach(walk);
    comments.forEach(walk);
    return out;
  }, [comments]);

  async function submit(parentId: string | null) {
    const text = (parentId ? replyDraft : draft).trim();
    if (!text || pending) return;
    if (!signedIn) { setError(L(lang, "মন্তব্য করতে সাইন ইন করুন।", "Sign in to comment.")); return; }
    const key = parentId ?? "root";
    // One idempotency key per draft: a failed send retried by hand reuses
    // it, so the server returns the same comment instead of a duplicate.
    requestIds.current[key] = requestIds.current[key] ?? newRequestId();
    setPending(key); setError("");
    try {
      const created = await post(text, parentId, requestIds.current[key]);
      delete requestIds.current[key];
      if (created?.id && !comments.some((c) => String(c.id) === String(created.id)))
        setComments([...comments, created]);
      if (parentId) { setReplyDraft(""); setReplyTo(null); } else setDraft("");
    } catch (e: any) {
      setError(e?.message || L(lang, "মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।", "Comment could not be posted. Try again."));
    } finally { setPending(""); }
  }

  async function onReact(c: AnyRec, kind: string) {
    if (!signedIn) { setError(L(lang, "রিঅ্যাক্ট করতে সাইন ইন করুন।", "Sign in to react.")); return; }
    const key = `react:${c.id}:${kind}`;
    if (pending === key) return;
    setPending(key); setError("");
    const desired = !(c.myReactions || []).includes(kind);
    try {
      const d = await react(String(c.id), kind, desired);
      setComments(comments.map((x) => String(x.id) === String(c.id)
        ? { ...x, reactionCounts: d.reactionCounts || x.reactionCounts, myReactions: d.myReactions || x.myReactions }
        : x));
    } catch (e: any) { setError(e?.message || ""); }
    finally { setPending(""); }
  }

  const composer = (parentId: string | null) => (
    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
      <input style={{ ...input, flex: 1 }} value={parentId ? replyDraft : draft}
        disabled={pending === (parentId ?? "root")}
        onChange={(e) => parentId ? setReplyDraft(e.target.value) : setDraft(e.target.value)}
        placeholder={signedIn
          ? parentId ? L(lang, "উত্তর লিখুন…", "Write a reply…") : L(lang, "মন্তব্য লিখুন…", "Write a comment…")
          : L(lang, "মন্তব্য করতে সাইন ইন করুন", "Sign in to comment")}
        aria-label={parentId ? L(lang, "উত্তর লিখুন", "Write a reply") : L(lang, "মন্তব্য লিখুন", "Write a comment")}
        onKeyDown={(e) => { if (e.key === "Enter") submit(parentId); }} />
      <button type="button" style={btn} disabled={pending === (parentId ?? "root") || !(parentId ? replyDraft : draft).trim()}
        onClick={() => submit(parentId)} aria-label={L(lang, "পাঠান", "Post")}>
        <Send size={17} aria-hidden="true" />
      </button>
      {parentId && (
        <button type="button" style={{ ...btn, background: "transparent", color: "inherit" }}
          onClick={() => { setReplyTo(null); setReplyDraft(""); }}>
          {L(lang, "বাতিল", "Cancel")}
        </button>
      )}
    </div>
  );

  return (
    <div>
      {ordered.length === 0
        ? <p style={{ color: "var(--muted)" }}>{L(lang, "এখনো কোনো মন্তব্য নেই। প্রথমটি লিখুন।", "No comments yet. Write the first.")}</p>
        : ordered.map(({ c, depth }) => (
          <div key={String(c.id)} className="feed-comment" style={{ marginLeft: Math.min(depth, 2) * 24 }}>
            <AvatarDisplay avatarUrl={c.author?.avatarUrl} avatarId={c.author?.avatarId}
              name={c.author?.displayName || c.author?.username} size={36} />
            <div className="feed-comment-body" style={{ flex: 1, minWidth: 0 }}>
              <span className="feed-comment-author">
                {c.author?.username
                  ? <Link href={`/me/${c.author.username}`} style={{ color: "inherit" }}><strong>{c.author?.displayName || c.author.username}</strong></Link>
                  : <strong>{c.author?.displayName || L(lang, "পাঠক", "Reader")}</strong>}
                {c.author?.username && <span className="feed-meta"> @{c.author.username}</span>}
                <span className="feed-meta"> · {fmtDate(c.createdAt, lang)}</span>
              </span>
              <p style={{ margin: "3px 0 0", lineHeight: 1.6 }}>{c.body}</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {KINDS.map(({ kind, Icon, bn, en }) => {
                  const active = (c.myReactions || []).includes(kind);
                  const count = c.reactionCounts?.[kind] || 0;
                  return (
                    <button key={kind} type="button" className="feed-action comment-reaction" aria-pressed={active}
                      disabled={pending === `react:${c.id}:${kind}`}
                      aria-label={`${L(lang, bn, en)} ${count}`} onClick={() => onReact(c, kind)}>
                      <Icon size={15} aria-hidden="true" /><span className="feed-action-label">{L(lang, bn, en)}</span>{count ? ` ${count}` : ""}
                    </button>
                  );
                })}
                <button type="button" className="feed-action" aria-expanded={replyTo === String(c.id)}
                  onClick={() => { setReplyTo(replyTo === String(c.id) ? null : String(c.id)); setReplyDraft(""); }}>
                  <Reply size={15} aria-hidden="true" />{L(lang, "উত্তর দিন", "Reply")}{(c.replyCount ?? comments.filter((x) => String(x.parentId) === String(c.id)).length) ? ` (${c.replyCount ?? comments.filter((x) => String(x.parentId) === String(c.id)).length})` : ""}
                </button>
              </div>
              {replyTo === String(c.id) && composer(String(c.id))}
            </div>
          </div>
        ))}
      {error && <p role="alert" style={{ color: "var(--primary,#A5232C)", fontWeight: 600, lineHeight: 1.6, margin: "10px 0 0" }}>{error}</p>}
      {composer(null)}
    </div>
  );
}
