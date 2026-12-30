"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, Eye, Heart, MessageCircle, PenLine, Search, Share2, Smile, Frown, Sparkles } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { LetterPaper } from "@/components/LetterPaper";
import { AvatarDisplay } from "@/components/PresetAvatar";
import ShareSheet from "@/components/ShareSheet";
import CommentThread from "@/components/CommentThread";
import FollowButton from "@/components/FollowButton";
import { api, btn, wrap, L, ErrorBox, Empty, PageHead, pickArray, fmtDate, AnyRec } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";

function timeAgo(v: string | number | undefined, lang: string): string {
  if (!v) return "";
  const then = new Date(v).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (mins < 1) return L(lang, "এইমাত্র", "just now");
  if (mins < 60) return L(lang, `${String(mins).replace(/\d/g,(d)=>"০১২৩৪৫৬৭৮৯"[Number(d)])} মিনিট আগে`, `${mins}m ago`);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return L(lang, `${String(hours).replace(/\d/g,(d)=>"০১২৩৪৫৬৭৮৯"[Number(d)])} ঘণ্টা আগে`, `${hours}h ago`);
  const days = Math.floor(hours / 24);
  if (days < 30) return L(lang, `${String(days).replace(/\d/g,(d)=>"০১২৩৪৫৬৭৮৯"[Number(d)])} দিন আগে`, `${days}d ago`);
  return fmtDate(v, lang);
}

const REACTIONS = [
  { kind: "love", Icon: Heart, bn: "ভালোবাসা", en: "Love" },
  { kind: "like", Icon: Smile, bn: "পছন্দ", en: "Like" },
  { kind: "sad", Icon: Frown, bn: "কষ্ট", en: "Sad" },
  { kind: "wow", Icon: Sparkles, bn: "অবাক", en: "Wow" },
];

function FeedCard({ letter, lang, signedIn, meUsername }: { letter: AnyRec; lang: string; signedIn: boolean; meUsername?: string }) {
  const [counts, setCounts] = useState<Record<string, number>>(letter.reactionCounts || {});
  const [mine, setMine] = useState<string[]>(letter.myReactions || []);
  const [saved, setSaved] = useState<boolean>(!!letter.saved);
  const [commentCount, setCommentCount] = useState<number>(letter.commentCount || 0);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<AnyRec[] | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [commentError, setCommentError] = useState("");
  const [pendingReactions, setPendingReactions] = useState<string[]>([]);
  const [pendingSave, setPendingSave] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  // Synchronous guards: state updates are async, so a fast double tap could
  // otherwise fire two toggles before the disabled state renders.
  const inFlight = useRef<Set<string>>(new Set());
  const url = typeof window !== "undefined" ? `${canonicalOrigin(window.location.origin)}/letters/${letter.id}` : `/letters/${letter.id}`;
  const author = letter.sender || letter.author || null;
  const authorName = author?.displayName || author?.username || L(lang, "বেনামী প্রেরক", "Anonymous sender");

  async function act(body: AnyRec) {
    return api(`/api/letters/${letter.id}`, { method: "POST", body: JSON.stringify(body) });
  }
  // Desired-state toggles: we send the state we want, never a blind flip, so
  // a retry or double tap can never toggle twice and end up back at start.
  async function react(kind: string) {
    if (!signedIn) { setNotice(L(lang, "রিঅ্যাক্ট করতে সাইন ইন করুন।", "Sign in to react.")); return; }
    const key = `reaction:${kind}`;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    setPendingReactions((p) => [...p, kind]); setNotice("");
    const desired = !mine.includes(kind);
    try {
      const d = await act({ action: "reaction", kind, desired });
      const active = typeof d?.active === "boolean" ? d.active : desired;
      if (d?.reactionCounts) setCounts(d.reactionCounts);
      else setCounts((c) => ({ ...c, [kind]: Math.max(0, (c[kind] || 0) + (active === mine.includes(kind) ? 0 : active ? 1 : -1)) }));
      setMine((m) => active ? [...new Set([...m, kind])] : m.filter((k) => k !== kind));
    } catch (e: any) { setNotice(e.message); }
    finally { inFlight.current.delete(key); setPendingReactions((p) => p.filter((k) => k !== kind)); }
  }
  async function toggleSave() {
    if (!signedIn) { setNotice(L(lang, "সংরক্ষণ করতে সাইন ইন করুন।", "Sign in to save.")); return; }
    if (inFlight.current.has("save")) return;
    inFlight.current.add("save"); setPendingSave(true); setNotice("");
    const desired = !saved;
    try {
      const d = await act({ action: "save", desired });
      setSaved(typeof d?.saved === "boolean" ? d.saved : desired);
    } catch (e: any) { setNotice(e.message); }
    finally { inFlight.current.delete("save"); setPendingSave(false); }
  }
  async function toggleComments() {
    if (loadingComments) return;
    const next = !open; setOpen(next);
    if (next && comments === null) {
      setLoadingComments(true); setCommentError("");
      try {
        const d = await api(`/api/letters/${letter.id}`);
        setComments(d.comments || []); setCommentCount((d.comments || []).length);
      } catch (e: any) { setCommentError(e.message); setComments([]); }
      finally { setLoadingComments(false); }
    }
  }
  async function postComment(body: string, parentId: string | null, clientRequestId: string) {
    const d = await act({ action: "comment", body, parentId, clientRequestId });
    setCommentCount((n) => n + 1);
    return d.comment;
  }
  async function reactComment(commentId: string, kind: string, desired: boolean) {
    return act({ action: "comment-reaction", commentId, kind, desired });
  }

  const reactionTotal = REACTIONS.reduce((sum, r) => sum + (counts[r.kind] || 0), 0);
  const isOwn = !!author?.username && author.username === meUsername;

  return (
    <article className="feed-card">
      <div className="feed-head">
        {author?.username
          ? <Link href={`/${author.username}`} aria-label={authorName} style={{ flex: "none", lineHeight: 0 }}>
              <AvatarDisplay avatarUrl={author?.avatarUrl} avatarId={author?.avatarId} name={authorName} size={46} />
            </Link>
          : <AvatarDisplay avatarUrl={author?.avatarUrl} avatarId={author?.avatarId} name={authorName} size={46} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          {author?.username
            ? <Link className="feed-author" href={`/${author.username}`} style={{ color: "inherit" }}>{authorName}</Link>
            : <span className="feed-author">{authorName}</span>}
          <div className="feed-meta">
            {author?.username ? `@${author.username} · ` : ""}
            <time dateTime={letter.createdAt} title={fmtDate(letter.createdAt, lang)}>{timeAgo(letter.createdAt, lang)}</time>
          </div>
        </div>
        {!isOwn && author?.username && (
          <FollowButton username={author.username} initialFollowing={!!letter.authorFollowing}
            signedIn={signedIn} lang={lang} onError={setNotice} />
        )}
      </div>

      <Link href={`/letters/${letter.id}`} style={{ display: "block", color: "inherit" }} aria-label={letter.subject || "Letter"}>
        <LetterPaper theme={letter.theme || "classic"} lang={lang as "bn" | "en"} compact
          subject={letter.subject} body={letter.body} stampId={letter.stampId} />
      </Link>

      <div className="feed-summary" aria-label={L(lang, "চিঠির হিসাব", "Letter activity")}>
        <span><Heart size={15} aria-hidden="true" />{reactionTotal}</span>
        <span><MessageCircle size={15} aria-hidden="true" />{commentCount}</span>
        <span><Eye size={15} aria-hidden="true" />{Number(letter.views || 0)} {L(lang, "বার পড়া", "reads")}</span>
      </div>

      <div className="feed-reactions" role="group" aria-label={L(lang, "রিঅ্যাকশন", "Reactions")}>
        {REACTIONS.map(({ kind, Icon, bn, en }) => (
          <button key={kind} type="button" className="feed-action feed-reaction" aria-pressed={mine.includes(kind)}
            aria-busy={pendingReactions.includes(kind)} disabled={pendingReactions.includes(kind)}
            aria-label={`${L(lang, bn, en)} ${counts[kind] || 0}`} onClick={() => react(kind)}>
            <Icon size={18} aria-hidden="true" />
            <span className="feed-action-label">{L(lang, bn, en)}</span>
            <strong>{counts[kind] || 0}</strong>
          </button>
        ))}
      </div>

      <div className="feed-actions" aria-label={L(lang, "পোস্টের কাজ", "Post actions")}>
        <button type="button" className="feed-action feed-icon-action" title={L(lang, "মন্তব্য", "Comments")} aria-label={`${L(lang, "মন্তব্য", "Comments")}${commentCount ? ` ${commentCount}` : ""}`} aria-expanded={open} aria-busy={loadingComments} disabled={loadingComments} onClick={toggleComments}>
          <MessageCircle size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "মন্তব্য", "Comments")}</span>{commentCount ? <strong>{commentCount}</strong> : null}
        </button>
        <button type="button" className="feed-action feed-icon-action" title={L(lang, "শেয়ার", "Share")} aria-label={L(lang, "শেয়ার", "Share")} aria-expanded={shareOpen} onClick={() => setShareOpen(!shareOpen)}>
          <Share2 size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "শেয়ার", "Share")}</span>
        </button>
        <button type="button" className="feed-action feed-icon-action" title={saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")} aria-label={saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")} aria-pressed={saved} aria-busy={pendingSave} disabled={pendingSave} onClick={toggleSave}>
          <Bookmark size={18} aria-hidden="true" fill={saved ? "currentColor" : "none"} /><span className="feed-action-label">{saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")}</span>
        </button>
      </div>

      {shareOpen && (
        <ShareSheet title={letter.subject || "Letter Share"} text={L(lang, "Letter Share-এ একটি চিঠি", "A letter on Letter Share")}
          url={url} lang={lang as "bn" | "en"} cardText={(letter.body || "").slice(0, 240)} theme={letter.theme || "classic"} stampId={letter.stampId} />
      )}

      {notice && <p role="status" style={{ marginTop: 10, fontWeight: 600 }}>{notice}</p>}

      {open && (
        <div className="feed-comments">
          {loadingComments || comments === null ? (
            <div role="status" aria-label={L(lang, "মন্তব্য লোড হচ্ছে", "Loading comments")}>
              {[0, 1].map((i) => (
                <div key={i} className="feed-comment" aria-hidden="true">
                  <span className="stable-skeleton" style={{ width: 36, height: 36, borderRadius: "50%", flex: "none", margin: 0 }} />
                  <span className="stable-skeleton" style={{ height: 58, flex: 1, margin: 0 }} />
                </div>
              ))}
            </div>
          )
            : <CommentThread comments={comments} setComments={(next) => { setComments(next); setCommentCount(next.length); }}
                signedIn={signedIn} lang={lang} post={postComment} react={reactComment} />}
          {commentError && <p role="alert" style={{ color: "var(--primary,#A5232C)", fontWeight: 600, lineHeight: 1.6, margin: "10px 0 0" }}>{commentError}</p>}
        </div>
      )}
    </article>
  );
}

export default function FeedPage() {
  const { lang } = useLang();
  const [letters, setLetters] = useState<AnyRec[]>([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"all" | "following" | "trending">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [me, setMe] = useState<AnyRec | null>(null);

  const load = useCallback(() => {
    setLoading(true); setError("");
    const q = query.trim();
    api(`/api/letters?public=1&tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ""}`)
      .then((d) => setLetters(pickArray(d, ["letters", "feed", "publicLetters"])))
      .catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, [tab, query]);
  useEffect(() => {
    const t = window.setTimeout(load, query ? 350 : 0);
    return () => window.clearTimeout(t);
  }, [load, query]);
  useEffect(() => {
    api("/api/auth/me").then((d) => setMe(d?.profile || d?.user || d)).catch(() => setMe(null));
  }, []);

  const tabs = [
    { id: "all" as const, bn: "সব চিঠি", en: "All" },
    { id: "following" as const, bn: "অনুসরণ", en: "Following" },
    { id: "trending" as const, bn: "জনপ্রিয়", en: "Trending" },
  ];

  return (
    <main className="social-feed" style={{ ...wrap, maxWidth: 700, paddingBottom: 24 }}>
      <PageHead title={L(lang, "চিঠির আসর", "The letter feed")} subText={L(lang, "সবার জন্য লেখা চিঠি, সবার পড়ার জন্য।", "Letters written for everyone to read.")} />
      <div className="feed-toolbar">
        <label className="feed-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={L(lang, "চিঠি খুঁজুন…", "Search letters…")} aria-label={L(lang, "চিঠি খুঁজুন", "Search letters")} />
        </label>
        <Link style={btn} className="feed-write" href="/compose?public=1">
          <PenLine size={17} aria-hidden="true" />{L(lang, "চিঠি লিখুন", "Write")}
        </Link>
      </div>
      <div className="feed-tabs" role="tablist" aria-label={L(lang, "চিঠির আসর", "Letter feed")}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={tab === t.id ? "is-active" : ""} onClick={() => setTab(t.id)}>
            {L(lang, t.bn, t.en)}
          </button>
        ))}
      </div>
      {error && <ErrorBox message={error} onRetry={load} />}
      {loading ? (
        <div role="status" aria-label={L(lang, "চিঠি লোড হচ্ছে", "Loading letters")}>
          {[0, 1, 2].map((i) => (
            <article key={i} className="feed-card feed-skeleton" aria-hidden="true">
              <div className="feed-head">
                <span className="stable-skeleton" style={{ width: 46, height: 46, borderRadius: "50%", flex: "none", margin: 0 }} />
                <span style={{ flex: 1 }}>
                  <span className="stable-skeleton" style={{ display: "block", width: "42%", height: 16, margin: "0 0 8px" }} />
                  <span className="stable-skeleton" style={{ display: "block", width: "62%", height: 13, margin: 0 }} />
                </span>
              </div>
              <span className="stable-skeleton" style={{ display: "block", height: 150, margin: 0 }} />
              <span className="stable-skeleton" style={{ display: "block", height: 44, margin: "14px 0 0" }} />
            </article>
          ))}
        </div>
      ) : letters.length === 0 ? (
        <Empty
          title={query ? L(lang, "কিছু মিলল না", "No matches")
            : tab === "following" ? L(lang, "অনুসরণের চিঠি নেই", "No letters from people you follow")
            : L(lang, "এখনো কোনো পাবলিক চিঠি নেই", "No public letters yet")}
          body={tab === "following" && !me
            ? L(lang, "সাইন ইন করে মানুষ অনুসরণ করুন, তাদের চিঠি এখানে আসবে।", "Sign in and follow people. Their letters will appear here.")
            : tab === "following"
              ? L(lang, "মানুষ অনুসরণ করুন, তাদের নতুন চিঠি এখানে আসবে।", "Follow people and their new letters will appear here.")
              : L(lang, "প্রথম চিঠিটি আপনিই লিখুন।", "Be the first to write one.")}
          action={tab === "following"
            ? <Link style={btn} href="/people">{L(lang, "মানুষ খুঁজুন", "Find people")}</Link>
            : <Link style={btn} href="/compose?public=1">{L(lang, "চিঠি লিখুন", "Write a letter")}</Link>} />
      ) : letters.map((l) => (
        <FeedCard key={String(l.id)} letter={l} lang={lang} signedIn={!!me} meUsername={me?.username} />
      ))}
    </main>
  );
}
