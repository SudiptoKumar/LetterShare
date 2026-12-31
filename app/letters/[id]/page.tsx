"use client";
import React, { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import LetterPaper from "@/components/LetterPaper";
import CommentThread from "@/components/CommentThread";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { StampPicker, StampImage } from "@/components/StampPicker";
import { HintCard } from "@/components/HintCard";
import ShareSheet, { createStoryCardBlob, downloadBlob } from "@/components/ShareSheet";
import { Ban, Bookmark, Eye, Flag, Heart, HeartHandshake, ImagePlus, MessageCircle, Pause, Play, Share2, Star, ThumbsUp } from "lucide-react";
import FollowButton from "@/components/FollowButton";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, chip, input, label, narrow, C, L, ErrorBox, Empty, SignInPrompt, pickArray, pickObj, senderLabel, useMe, fmtDate, AnyRec, themeFromApi } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";

interface ReplayEvent { t: number; type: string; text?: string; count?: number; pos?: number; len?: number }

function applyEvents(events: ReplayEvent[], uptoMs: number): string {
  let text = "";
  for (const ev of events) {
    if (ev.t > uptoMs) break;
    const fallbackPos = ev.type === "delete" ? Math.max(0, text.length - (ev.count || ev.len || 1)) : text.length;
    const pos = Math.max(0, Math.min(text.length, Number.isFinite(ev.pos) ? Number(ev.pos) : fallbackPos));
    if (ev.type === "delete") {
      const count = Math.max(1, ev.count || ev.len || 1);
      text = text.slice(0, pos) + text.slice(pos + count);
    } else {
      const inserted = ev.text || "";
      text = text.slice(0, pos) + inserted + text.slice(pos);
    }
  }
  return text;
}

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

export default function LetterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { lang } = useLang();
  const { me } = useMe();
  const [letter, setLetter] = useState<AnyRec | null>(null);
  const [comments, setComments] = useState<AnyRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(0);
  const [notice, setNotice] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyIdentity, setReplyIdentity] = useState<"anonymous" | "visible">("anonymous");
  const [replyStampId, setReplyStampId] = useState("random");
  const [myReactions, setMyReactions] = useState<string[]>([]);
  const [authorFollowing, setAuthorFollowing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareCount, setShareCount] = useState<number | null>(null);
  const [counts, setCounts] = useState<AnyRec>({});
  const [replies, setReplies] = useState<AnyRec[]>([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState("");

  const events: ReplayEvent[] = useMemo(() => {
    const raw = letter?.replayEvents || letter?.replay || [];
    return Array.isArray(raw) ? raw : [];
  }, [letter]);
  const duration = events.length ? Math.max(...events.map((e) => e.t || 0)) : 0;
  const [playing, setPlaying] = useState(false);
  const [replayMs, setReplayMs] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const [storyBusy, setStoryBusy] = useState("");
  const rafRef = useRef<number | null>(null);
  const posRef = useRef(0);
  const lastRef = useRef(0);
  const speedRef = useRef(1);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(() => {
    setLoading(true); setError("");
    api(`/api/letters/${encodeURIComponent(id)}`).then((d) => {
      const l = pickObj(d, ["letter"]);
      setLetter(l);
      setShareCount(typeof l?.shareCount === "number" ? l.shareCount : null);
      setComments(pickArray(d, ["comments"]) .length ? pickArray(d, ["comments"]) : pickArray(l, ["comments"]));
      setSaved(Boolean(d?.saved ?? l?.saved));
      setCounts(d?.reactionCounts || {});
      setReplies(pickArray(d, ["replies"]));
      setMyReactions(Array.isArray(d?.myReactions) ? d.myReactions : []);
      setAuthorFollowing(!!d?.authorFollowing);
    }).catch((e: any) => { setError(e.message); setStatus(e.status); }).finally(() => setLoading(false));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => { if (letter && !letter.isMine && letter.visibility === "private") { api(`/api/letters/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ action: "read" }) }).catch(() => {}); } }, [letter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);
  function stopReplay() {
    setPlaying(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }
  function playReplay() {
    if (!events.length) return;
    if (playing) { stopReplay(); return; }
    posRef.current = replayMs !== null && replayMs < duration ? replayMs : 0;
    setReplayMs(posRef.current);
    setPlaying(true);
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const delta = now - lastRef.current;
      lastRef.current = now;
      posRef.current += delta * speedRef.current;
      if (posRef.current >= duration) {
        posRef.current = duration;
        setReplayMs(duration);
        setPlaying(false);
        rafRef.current = null;
        return;
      }
      setReplayMs(posRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }
  function changeSpeed(v: number) {
    const next = Math.max(0.5, Math.min(4, v));
    setSpeed(next);
    speedRef.current = next;
  }

  async function act(action: string, extra: AnyRec = {}) {
    setBusy(action); setNotice(""); setError("");
    try {
      const res = await api(`/api/letters/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ action, ...extra }) });
      return res;
    } catch (e: any) { setError(e.message); return null; } finally { setBusy(""); }
  }
  async function onReact(kind: string) {
    if (!me) { setNotice(L(lang, "রিঅ্যাক্ট করতে সাইন ইন করুন।", "Sign in to react.")); return; }
    const desired = !myReactions.includes(kind);
    const res = await act("reaction", { kind, desired });
    if (res) {
      if (res.reactionCounts) setCounts(res.reactionCounts);
      setMyReactions(Array.isArray(res.myReactions) ? res.myReactions
        : res.active ? [...new Set([...myReactions, kind])] : myReactions.filter((k) => k !== kind));
    }
  }
  async function onSave() {
    if (!me) { setNotice(L(lang, "সংরক্ষণ করতে সাইন ইন করুন।", "Sign in to save.")); return; }
    const res = await act("save", { desired: !saved });
    if (res) { const now = typeof res.saved === "boolean" ? res.saved : !saved; setSaved(now); setNotice(now ? L(lang, "সংরক্ষিত হয়েছে।", "Saved.") : L(lang, "সংরক্ষণ সরানো হয়েছে।", "Removed from saved.")); }
  }
  async function onReport() {
    const reason = window.prompt(L(lang, "রিপোর্টের কারণ লিখুন", "Why are you reporting this letter?"));
    if (reason === null) return;
    const res = await act("report", { reason });
    if (res) setNotice(L(lang, "রিপোর্ট পাঠানো হয়েছে। ধন্যবাদ।", "Report sent. Thank you."));
  }
  async function onBlock() {
    if (!window.confirm(L(lang, "এই প্রেরককে ব্লক করবেন? তার নতুন চিঠি আর আসবে না।", "Block this sender? Their new letters will no longer reach you."))) return;
    const res = await act("block", {});
    if (res) setNotice(L(lang, "প্রেরক ব্লক করা হয়েছে।", "Sender blocked."));
  }
  async function onReply(e: React.FormEvent) {
    e.preventDefault(); if (!replyText.trim()) return;
    setBusy("reply"); setError(""); setNotice("");
    try {
      await api("/api/reply", { method: "POST", body: JSON.stringify({ letterId: id, body: replyText.trim(), identity: replyIdentity, anonymous: replyIdentity === "anonymous", stampId: replyStampId }) });
      setReplyText(""); setNotice(L(lang, "উত্তর পাঠানো হয়েছে।", "Reply sent."));
    } catch (err: any) { setError(err.message); } finally { setBusy(""); }
  }

  async function recordShare(channel: string) {
    if (!letter || letter.visibility !== "public") return;
    try {
      const d = await api(`/api/letters/${encodeURIComponent(id)}`, { method: "POST", body: JSON.stringify({ action: "share", channel }) });
      if (typeof d?.shareCount === "number") setShareCount(d.shareCount);
    } catch { /* keep last saved total */ }
  }
  async function shareStoryCard(background: "dark" | HTMLImageElement, kind: string) {
    if (!letter) return;
    setStoryBusy(kind); setNotice(""); setError("");
    try {
      const shareUrl = letter.shareToken ? `${canonicalOrigin(window.location.origin)}/share/${letter.shareToken}` : `${canonicalOrigin(window.location.origin)}/letters/${id}`;
      const blob = await createStoryCardBlob({
        title: letter.subject || letter.title || L(lang, "একটি চিঠি", "A letter"),
        url: shareUrl,
        // Body only: sender identity is never drawn on the card.
        cardText: String(letter.body || ""),
        theme: themeFromApi(letter.theme) as any,
        stampId: letter.stampId,
        lang,
        background,
      });
      const file = new File([blob], "letter-share-story.png", { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: L(lang, "একটি চিঠি", "A letter"), files: [file] });
        setNotice(L(lang, "স্টোরি কার্ড শেয়ার করা হয়েছে।", "Story card shared."));
      } else {
        downloadBlob(blob, "letter-share-story.png");
        setNotice(L(lang, "স্টোরি কার্ড নামানো হয়েছে। স্টোরিতে যোগ করুন।", "Story card downloaded. Add it to your story."));
      }
      void recordShare("story-card");
    } catch (e: any) {
      if (e?.name !== "AbortError") setError(L(lang, "স্টোরি কার্ড তৈরি হয়নি। আবার চেষ্টা করুন।", "Could not make the story card. Please try again."));
    } finally { setStoryBusy(""); }
  }
  function onPhotoPicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { shareStoryCard(img, "photo").finally(() => URL.revokeObjectURL(objectUrl)); };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); setError(L(lang, "ছবিটি পড়া যায়নি। অন্য ছবি বেছে নিন।", "That photo could not be read. Pick another one.")); };
    img.src = objectUrl;
  }

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const isPublic = letter?.isPublic || letter?.public || letter?.visibility === "public";
  const anonymous = letter?.anonymous || letter?.isAnonymous || letter?.identity === "anonymous";
  const replayText = replayMs !== null && events.length ? applyEvents(events, replayMs) : null;
  const author = !anonymous ? (letter?.sender || letter?.author || null) : null;
  const authorName = author?.displayName || author?.username || senderLabel(letter || {}, lang);
  const reactionTotal = ["love", "like", "sad", "wow"].reduce((sum, k) => sum + Number(counts[k] || 0), 0);
  const replayPositionSeconds = Math.floor((replayMs ?? duration) / 1000);
  const replayDurationSeconds = Math.ceil(duration / 1000);
  const REACTIONS = [
    { kind: "love", Icon: Heart, bn: "ভালোবাসা", en: "Love" },
    { kind: "like", Icon: ThumbsUp, bn: "পছন্দ", en: "Like" },
    { kind: "sad", Icon: HeartHandshake, bn: "যত্ন", en: "Care" },
    { kind: "wow", Icon: Star, bn: "অবাক", en: "Wow" },
  ];

  return (
    <>
      <main style={narrow}>
        <p><Link href={isPublic ? "/feed" : "/mailbox"} style={{ color: C.primary, fontWeight: 600, display: "inline-flex", minHeight: 44, alignItems: "center" }}>← {isPublic ? L(lang, "চিঠির আসর", "Feed") : L(lang, "ডাকবাক্স", "Mailbox")}</Link></p>
        {loading && (
          <div role="status" aria-label={L(lang, "চিঠি লোড হচ্ছে", "Loading letter")}>
            <div className="feed-head" aria-hidden="true">
              <span className="stable-skeleton" style={{ width: 46, height: 46, borderRadius: "50%", flex: "none", margin: 0 }} />
              <span style={{ flex: 1 }}>
                <span className="stable-skeleton" style={{ display: "block", width: "40%", height: 16, margin: "0 0 8px" }} />
                <span className="stable-skeleton" style={{ display: "block", width: "60%", height: 13, margin: 0 }} />
              </span>
            </div>
            <span className="stable-skeleton" style={{ display: "block", height: 320, margin: 0 }} />
            <span className="stable-skeleton" style={{ display: "block", height: 96, margin: "14px 0 0" }} />
          </div>
        )}
        {!loading && status === 401 && <SignInPrompt next={`/letters/${id}`} />}
        {!loading && error && status !== 401 && <ErrorBox message={error} onRetry={load} />}
        {!loading && !letter && !error && <Empty title={L(lang, "চিঠিটি পাওয়া যায়নি", "Letter not found")} />}
        {letter && (
          <>
            <div className="feed-head social-letter-head">
              {author?.username
                ? <Link href={`/me/${author.username}`} aria-label={authorName} style={{ flex: "none", lineHeight: 0 }}>
                    <AvatarDisplay avatarUrl={author.avatarUrl} avatarId={author.avatarId} name={authorName} size={46} />
                  </Link>
                : <AvatarDisplay avatarUrl={author?.avatarUrl} avatarId={author?.avatarId} name={authorName} size={46} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="author-line1">
                  {author?.username
                    ? <Link className="feed-author" href={`/me/${author.username}`} style={{ color: "inherit" }}>{authorName}</Link>
                    : <span className="feed-author">{authorName}</span>}
                  <span className="feed-meta author-username">
                    {author?.username ? `@${author.username}` : ""}
                  </span>
                </div>
                {author?.bio?.trim() && <p className="feed-author-bio letter-author-bio" title={author.bio.trim()}>{author.bio.trim()}</p>}
              </div>
              {author?.username && !letter.isMine && (
                <FollowButton username={author.username} initialFollowing={authorFollowing}
                  signedIn={!!me} lang={lang} onError={setNotice} iconOnly />
              )}
            </div>
            <LetterPaper theme={themeFromApi(letter.theme) as any} subject={letter.subject || letter.title || ""}
              body={replayText !== null ? replayText : (letter.body || "")}
              senderName={anonymous ? L(lang, "বেনামী", "Anonymous") : senderLabel(letter, lang)} lang={lang}
              replayCursor={replayMs !== null && events.length > 0} stampId={letter.stampId} />

            {events.length > 0 && (
              <div className="replay-player" aria-label={L(lang, "লেখার রিপ্লে প্লেয়ার", "Writing replay player")}>
                <div className="replay-player-head">
                  <div><p className="replay-player-title">{L(lang, "লেখার রিপ্লে", "Writing replay")}</p><p className="replay-player-sub">{L(lang, "চিঠিটি যেভাবে লেখা হয়েছিল সেভাবেই দেখুন", "Watch the letter as it was written")}</p></div>
                  <span className="replay-player-time">{replayPositionSeconds}s / {replayDurationSeconds}s</span>
                </div>
                <div className="replay-player-controls">
                  <button type="button" className="replay-play" onClick={playReplay} aria-label={playing ? L(lang, "থামান", "Pause replay") : L(lang, "ওর টাইপ করা দেখুন", "Watch them type")}>
                    {playing ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
                  </button>
                  <input aria-label={L(lang, "রিপ্লের অবস্থান", "Replay position")} type="range" min={0} max={Math.max(duration, 1)} value={replayMs ?? duration}
                    onChange={(e) => { stopReplay(); const v = Number(e.target.value); posRef.current = v; setReplayMs(v); }} />
                  {replayMs !== null && <button type="button" className="replay-reset" onClick={() => { stopReplay(); setReplayMs(null); posRef.current = 0; }}>{L(lang, "পুরোটা", "Full")}</button>}
                </div>
                <div className="replay-speed-row" role="group" aria-label={L(lang, "রিপ্লের গতি", "Replay speed")}>
                  <span>{L(lang, "গতি", "Speed")}</span>
                  <button type="button" className="replay-speed-step" onClick={() => changeSpeed(speed - 0.5)} aria-label={L(lang, "গতি কমান", "Slow down")}>−</button>
                  {[0.5, 1, 2, 4].map((v) => <button key={v} type="button" className="replay-speed" aria-pressed={speed === v} onClick={() => changeSpeed(v)}>{v}×</button>)}
                  <button type="button" className="replay-speed-step" onClick={() => changeSpeed(speed + 0.5)} aria-label={L(lang, "গতি বাড়ান", "Speed up")}>+</button>
                </div>
              </div>
            )}

            {notice && <p role="status" style={{ color: C.secondary, fontWeight: 600, marginTop: 16 }}>{notice}</p>}
            {error && <div style={{ marginTop: 16 }}><ErrorBox message={error} /></div>}

            <div className="feed-summary" aria-label={L(lang, "চিঠির হিসাব", "Letter activity")}>
              <time dateTime={letter.createdAt} title={fmtDate(letter.createdAt, lang)}>{timeAgo(letter.createdAt, lang)}{isPublic ? ` · ${L(lang, "পাবলিক চিঠি", "Public letter")}` : ""}</time>
              {reactionTotal > 0 && <span><Heart size={15} aria-hidden="true" />{reactionTotal}</span>}
              {isPublic && comments.length > 0 && <span><MessageCircle size={15} aria-hidden="true" />{comments.length}</span>}
              {Number(letter.views || 0) > 0 && <span><Eye size={15} aria-hidden="true" />{Number(letter.views || 0)} {L(lang, "বার পড়া", "reads")}</span>}
            </div>
            <div className="feed-reactions" role="group" aria-label={L(lang, "রিঅ্যাকশন", "Reactions")}>
              {REACTIONS.map(({ kind, Icon, bn, en }) => (
                <button key={kind} type="button" className="feed-action feed-reaction"
                  aria-pressed={myReactions.includes(kind)} disabled={busy === "reaction"}
                  aria-label={`${L(lang, bn, en)} ${counts[kind] || 0}`} onClick={() => onReact(kind)}>
                  <Icon size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, bn, en)}</span>{(counts[kind] || 0) > 0 && <strong>{counts[kind]}</strong>}
                </button>
              ))}
            </div>
            <div className="feed-actions" aria-label={L(lang, "চিঠির কাজ", "Letter actions")}>
              {isPublic && (
                <a className="feed-action feed-icon-action" href="#letter-comments" title={L(lang, "মন্তব্য", "Comments")} aria-label={`${L(lang, "মন্তব্য", "Comments")}${comments.length ? ` ${comments.length}` : ""}`}>
                  <MessageCircle size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "মন্তব্য", "Comments")}</span>{comments.length ? <strong>{comments.length}</strong> : null}
                </a>
              )}
              <button type="button" className="feed-action feed-icon-action" title={L(lang, "শেয়ার", "Share")} aria-label={L(lang, "শেয়ার", "Share")} aria-expanded={shareOpen} onClick={() => setShareOpen(!shareOpen)}>
                <Share2 size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "শেয়ার", "Share")}</span>{isPublic && shareCount ? <strong>{shareCount}</strong> : null}
              </button>
              <button type="button" className="feed-action feed-icon-action" title={saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")} aria-label={saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")} aria-pressed={saved} disabled={busy === "save"} onClick={onSave}>
                <Bookmark size={18} aria-hidden="true" fill={saved ? "currentColor" : "none"} /><span className="feed-action-label">{saved ? L(lang, "সংরক্ষিত", "Saved") : L(lang, "সংরক্ষণ", "Save")}</span>
              </button>
              <button type="button" className="feed-action feed-icon-action" title={L(lang, "রিপোর্ট", "Report")} aria-label={L(lang, "রিপোর্ট", "Report")} disabled={busy === "report"} onClick={onReport}>
                <Flag size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "রিপোর্ট", "Report")}</span>
              </button>
              {!isPublic && <button type="button" className="feed-action feed-icon-action" title={L(lang, "প্রেরক ব্লক", "Block sender")} aria-label={L(lang, "প্রেরক ব্লক", "Block sender")} disabled={busy === "block"} onClick={onBlock}><Ban size={18} aria-hidden="true" /><span className="feed-action-label">{L(lang, "প্রেরক ব্লক", "Block sender")}</span></button>}
            </div>

            <div className="story-share-actions">
              <button type="button" style={btn} disabled={storyBusy !== ""} onClick={() => photoInputRef.current?.click()}>
                <ImagePlus size={18} aria-hidden="true" />
                {storyBusy === "photo" ? L(lang, "তৈরি হচ্ছে…", "Making card…") : L(lang, "ছবির উপর বসান", "On a photo")}
              </button>
              <button type="button" style={btnGhost} disabled={storyBusy !== ""} onClick={() => shareStoryCard("dark", "dark")}>
                <Share2 size={18} aria-hidden="true" />
                {storyBusy === "dark" ? L(lang, "তৈরি হচ্ছে…", "Making card…") : L(lang, "স্টোরিতে শেয়ার করুন", "Share to story")}
              </button>
              <input ref={photoInputRef} type="file" accept="image/*" onChange={onPhotoPicked}
                aria-label={L(lang, "স্টোরি কার্ডের জন্য ছবি বেছে নিন", "Pick a photo for the story card")}
                style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
            </div>

            <div style={{ marginTop: 18 }}>
              {!letter.isMine && letter.visibility === "private" ? <HintCard letterId={letter.id} allowHints={letter.allowHints} /> : null}
              {shareOpen && <ShareSheet title={letter.subject || L(lang, "একটি চিঠি", "A letter")} text={L(lang, "Letter Share-এ একটি চিঠি", "A letter on Letter Share")}
                url={letter.shareToken ? `${origin}/share/${letter.shareToken}` : `${origin}/letters/${id}`} lang={lang}
                cardText={String(letter.body || "").slice(0, 240)} theme={themeFromApi(letter.theme) as any} stampId={letter.stampId} onShared={recordShare} />}
              {anonymous && <p style={{ color: C.muted, fontSize: 13 }}>{L(lang, "স্টোরি কার্ডে প্রেরকের পরিচয় থাকবে না।", "The story card never includes the sender's identity.")}</p>}
            </div>

            {replies.length > 0 && (
              <section style={{ marginTop: 22 }}>
                <h2 style={{ fontSize: 20 }}>{L(lang, "উত্তরের ধারা", "Reply thread")}</h2>
                {replies.map((r, i) => (
                  <div key={String(r.id || i)} style={{ ...card, marginBottom: 10 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      {r.identity === "visible" && r.sender && <AvatarDisplay avatarUrl={r.sender.avatarUrl} avatarId={r.sender.avatarId} name={r.sender.displayName || r.sender.username} size={32} />}
                      <strong>{r.identity === "visible" && r.sender ? (r.sender.displayName || r.sender.username) : L(lang, "বেনামী", "Anonymous")}</strong>
                      {r.identity === "visible" && r.sender?.username && <span style={{ color: C.muted, fontSize: 13 }}>@{r.sender.username}</span>}
                    </span>
                    <span style={{ color: C.muted, fontSize: 13 }}> · {fmtDate(r.createdAt, lang)}</span>
                    <p style={{ margin: "6px 0 0", lineHeight: 1.75, whiteSpace: "pre-wrap" }}>{r.body}</p>
                    {r.stampId && <span style={{ float: "right", marginTop: -44 }}><StampImage stampId={r.stampId} size={48} lang={lang} /></span>}
                  </div>
                ))}
              </section>
            )}
            {(letter.replyAllowed !== false) && !isPublic && (
              <form onSubmit={onReply} style={{ ...card, marginTop: 22 }}>
                <h2 style={{ margin: "0 0 4px", fontSize: 19 }}>{L(lang, "উত্তর দিন", "Reply")}</h2>
                <p style={{ color: C.muted, margin: "0 0 8px", lineHeight: 1.6 }}>{L(lang, "উত্তরেও আপনি বেনামী থাকতে পারেন।", "You can stay anonymous in your reply too.")}</p>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" style={chip(replyIdentity === "anonymous")} aria-pressed={replyIdentity === "anonymous"} onClick={() => setReplyIdentity("anonymous")}>{L(lang, "বেনামী", "Anonymous")}</button>
                  <button type="button" style={chip(replyIdentity === "visible")} aria-pressed={replyIdentity === "visible"} onClick={() => setReplyIdentity("visible")}>{L(lang, "নাম দেখিয়ে", "Show my name")}</button>
                </div>
                <StampPicker value={replyStampId} onChange={setReplyStampId} lang={lang} />
                <label style={label} htmlFor="reply">{L(lang, "আপনার উত্তর", "Your reply")}</label>
                <textarea id="reply" style={{ ...input, minHeight: 120, lineHeight: 1.7 }} value={replyText} onChange={(e) => setReplyText(e.target.value)} required />
                <button type="submit" style={{ ...btn, marginTop: 14 }} disabled={busy === "reply"}>{busy === "reply" ? L(lang, "পাঠাচ্ছি…", "Sending…") : L(lang, "উত্তর পাঠান", "Send reply")}</button>
              </form>
            )}

            {isPublic && (
              <section id="letter-comments" style={{ marginTop: 26 }}>
                <h2 style={{ fontSize: 20 }}>{L(lang, "মন্তব্য", "Comments")} ({comments.length})</h2>
                <CommentThread comments={comments} setComments={setComments} signedIn={!!me} lang={lang}
                  post={async (body, parentId, clientRequestId) => {
                    const res = await act("comment", { body, parentId, clientRequestId });
                    if (!res) throw new Error(error || L(lang, "মন্তব্য পাঠানো যায়নি।", "Comment could not be posted."));
                    return res.comment;
                  }}
                  react={async (commentId, kind, desired) => {
                    const res = await act("comment-reaction", { commentId, kind, desired });
                    if (!res) throw new Error(error || L(lang, "রিঅ্যাকশন সংরক্ষিত হয়নি।", "Reaction was not saved."));
                    return res;
                  }} />
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
