"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Copy, Check, Mail, MailOpen, QrCode, Settings, Share2 } from "lucide-react";
import ShareSheet from "@/components/ShareSheet";
import { AvatarDisplay } from "@/components/PresetAvatar";
import { Stamp } from "@/components/Stamp";
import { StampImage } from "@/components/StampPicker";
import { Dakbaksho, toBengaliNumerals } from "@/components/Postcard";
import { useLang } from "@/lib/i18n";
import { resolveTheme } from "@/lib/themes";
import { api, btn, btnGhost, card, chip, input, wrap, C, L, Loading, ErrorBox, Empty, PageHead, Toggle, pickArray, pickObj, senderLabel, useMe, AnyRec } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";

type Tab = "inbox" | "sent" | "drafts";

function timeAgo(v: string | number | undefined, lang: string): string {
  if (!v) return "";
  const then = new Date(v).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (mins < 1) return L(lang, "এইমাত্র", "just now");
  if (mins < 60) return L(lang, `${toBengaliNumerals(mins)} মিনিট আগে`, `${mins}m ago`);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return L(lang, `${toBengaliNumerals(hours)} ঘণ্টা আগে`, `${hours}h ago`);
  const days = Math.floor(hours / 24);
  if (days < 30) return L(lang, `${toBengaliNumerals(days)} দিন আগে`, `${days}d ago`);
  try {
    return new Date(v).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch { return ""; }
}

function groupOf(v: string | number | undefined): "today" | "yesterday" | "older" {
  const d = v ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) return "older";
  const start = new Date(); start.setHours(0, 0, 0, 0);
  if (d.getTime() >= start.getTime()) return "today";
  if (d.getTime() >= start.getTime() - 86400000) return "yesterday";
  return "older";
}

function isUnread(l: AnyRec): boolean {
  return Boolean(l.unread || l.read === false || l.isRead === false || l.readAt === null);
}

export default function MailboxPage() {
  const { lang } = useLang();
  const { me, state, error: meError, reload } = useMe();
  const [tab, setTab] = useState<Tab>("inbox");
  const [letters, setLetters] = useState<AnyRec[]>([]);
  const [unread, setUnread] = useState(0);
  const [paused, setPaused] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const shareActions = useRef<{ downloadLinkCard: () => void } | null>(null);
  const inboxRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(() => {
    if (state !== "in") return;
    setLoading(true); setError("");
    api("/api/mailbox").then((d) => {
      const inbox = pickArray(d, ["inbox", "letters", "received"]);
      const sent = pickArray(d, ["sent"]);
      const drafts = pickArray(d, ["drafts"]);
      setLetters(tab === "inbox" ? inbox : tab === "sent" ? sent : drafts);
      setUnread(d?.unreadCount ?? d?.unread ?? inbox.filter(isUnread).length);
      const box = pickObj(d, ["profile", "mailbox", "settings", "user"]) || {};
      setPaused(Boolean(d?.paused ?? box.paused ?? box.mailboxPaused ?? me?.paused ?? me?.mailboxPaused));
    }).catch((e: any) => setError(e.message)).finally(() => setLoading(false));
  }, [state, tab, me]);
  useEffect(load, [load]);

  const localDrafts = useMemo(() => {
    if (tab !== "drafts" || typeof window === "undefined") return [];
    try { const d = localStorage.getItem("lettershare-draft"); return d ? [JSON.parse(d)] : []; } catch { return []; }
  }, [tab]);
  const shown = useMemo(() => {
    const all = tab === "drafts" && letters.length === 0 ? localDrafts.map((d: AnyRec, i: number) => ({ id: `local-${i}`, subject: d.subject, body: d.body, createdAt: d.savedAt, senderName: L(lang, "আপনার খসড়া", "Your draft") })) : letters;
    const q = query.trim().toLowerCase();
    return q ? all.filter((l) => `${l.subject || ""} ${l.body || ""} ${l.senderName || ""}`.toLowerCase().includes(q)) : all;
  }, [letters, localDrafts, query, tab, lang]);
  const groups = useMemo(() => {
    const g: Record<string, AnyRec[]> = { today: [], yesterday: [], older: [] };
    for (const l of shown as AnyRec[]) g[groupOf(l.createdAt || l.date)].push(l);
    return g;
  }, [shown]);

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const myLink = me?.username ? `${origin}/${me.username}` : "";
  // Break the visible link only after "/" or "." so it never splits mid-word.
  const myLinkParts = myLink.match(/[^/.]+[./]?/g) ?? (myLink ? [myLink] : []);

  async function copyLink() {
    try { await navigator.clipboard.writeText(myLink); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setNotice(L(lang, "কপি হয়নি, লিংকটি নিজে কপি করুন: ", "Copy failed, copy it manually: ") + myLink); }
  }
  async function shareLink() {
    const payload = { text: L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter"), url: myLink };
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try { await navigator.share(payload); return; } catch (e: any) { if (e?.name === "AbortError") return; }
    }
    await copyLink();
  }
  function downloadQr() {
    if (shareActions.current) shareActions.current.downloadLinkCard();
    else setNotice(L(lang, "QR কার্ড তৈরি হচ্ছে, এক মুহূর্ত পরে আবার চেষ্টা করুন।", "QR card is getting ready, try again in a moment."));
  }
  function readThem() {
    setTab("inbox");
    inboxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function togglePause(v: boolean) {
    setPaused(v); setNotice("");
    try { await api("/api/mailbox", { method: "PATCH", body: JSON.stringify({ mailboxPaused: v }) }); setNotice(v ? L(lang, "আপনার লিংক এখন বন্ধ আছে।", "Your link is now paused.") : L(lang, "আপনার লিংক আবার চালু।", "Your link is live again.")); }
    catch (e: any) { setPaused(!v); setError(e.message); }
  }

  const steps = [
    { bn: "উপরের Copy বোতামে আপনার লিংক কপি করুন।", en: "Copy your link with the Copy button above." },
    { bn: "Instagram বা Facebook খুলে নতুন স্টোরি শুরু করুন, পছন্দের ছবি বেছে নিন।", en: "Open Instagram or Facebook and start a new story with a photo you like." },
    { bn: "স্টিকার মেনু থেকে Link স্টিকার যোগ করুন।", en: "Add the Link sticker from the sticker menu." },
    { bn: "কপি করা লিংকটি পেস্ট করুন, তারপর স্টোরি পোস্ট করুন। বন্ধুরা ট্যাপ করেই বেনামী চিঠি লিখতে পারবে।", en: "Paste your copied link, then post the story. Friends tap it and write you an anonymous letter." },
  ];

  function renderRow(l: AnyRec) {
    const unreadRow = tab === "inbox" && isUnread(l);
    const theme = resolveTheme(l.theme);
    const href = tab === "drafts" ? "/compose" : `/letters/${l.id}`;
    return (
      <article key={String(l.id)} className="stamp-row" data-unread={unreadRow ? "true" : "false"}>
        <div className="stamp-thumb" style={{ background: l.stampId ? "#FFFCF2" : theme.accent }} aria-hidden="true">
          {l.stampId ? <StampImage stampId={l.stampId} size={52} lang={lang} /> : <>{unreadRow ? <Mail size={26} /> : <MailOpen size={26} />}<span className="stamp-thumb-price">LETTER<br />SHARE</span></>}
        </div>
        <div className="stamp-row-main">
          <Link href={href}>
            <span className="stamp-row-title">{l.subject || l.title || L(lang, "শিরোনামহীন চিঠি", "Untitled letter")}</span>
          </Link>
          {(l.body || l.preview) && <p className="stamp-row-preview">{l.body || l.preview}</p>}
          <p className="stamp-row-meta">
            {unreadRow && <span className="new-letter-badge">{L(lang, "নতুন চিঠি", "New letter")}</span>}
            <span>{tab === "sent" ? L(lang, "পাঠানো চিঠি", "Sent letter") : senderLabel(l, lang)}</span>
            <span aria-hidden="true">·</span>
            <span>{timeAgo(l.createdAt || l.date, lang)}</span>
          </p>
        </div>
        {unreadRow && (
          <div className="stamp-row-open">
            <Link style={btn} href={href}>{L(lang, "খুলুন", "Open")}</Link>
          </div>
        )}
      </article>
    );
  }

  return (
    <main style={wrap}>
      <PageHead title={L(lang, "আমার ডাকবাক্স", "My mailbox")} subText={me ? (me.displayName || me.name || me.username || "") : undefined} />
      {state === "loading" && <Loading />}
      {state === "out" && (
        <div className="signed-out-prompt signed-out-mailbox">
          <Empty title={L(lang, "আপনার ডাকবাক্স দেখতে সাইন ইন করুন", "Sign in to see your mailbox")}
            body={L(lang, "আপনার চিঠি, খসড়া আর শেয়ার করার লিংক আপনার অ্যাকাউন্টেই থাকে। সাইন ইন করলেই সব এখানে পাবেন।", "Your letters, drafts, and share link live in your account. Sign in and they will all be here.")}
            action={<span className="signed-out-actions" style={{ display: "inline-flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}><Link style={btn} href="/signin?next=%2Fmailbox">{L(lang, "সাইন ইন", "Sign in")}</Link><Link style={btnGhost} href="/register">{L(lang, "অ্যাকাউন্ট খুলুন", "Create account")}</Link></span>} />
        </div>
      )}
      {state === "error" && <ErrorBox message={meError} onRetry={reload} />}
      {state === "in" && me && (
        <>
          <div className="mailbox-username">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              <AvatarDisplay avatarUrl={me.avatarUrl} avatarId={me.avatarId} name={me.displayName || me.username} size={40} />
              <span style={{ minWidth: 0 }}>
                <strong style={{ display: "block", overflowWrap: "anywhere" }}>{me.displayName || me.username}</strong>
                <span className="mailbox-username-handle">@{me.username}</span>
                {me.bio?.trim() ? <span style={{ display: "block", color: C.muted, fontSize: 14, lineHeight: 1.55 }}>{me.bio.trim()}</span> : null}
              </span>
            </span>
            <Link className="mailbox-settings-link" href="/settings">
              <Settings size={17} aria-hidden="true" />
              {L(lang, "সেটিংস", "Settings")}
            </Link>
          </div>

          <section className="unread-hero mailbox-hero" data-has-unread={unread > 0 ? "true" : "false"} aria-label={L(lang, "না পড়া চিঠি", "Unread letters")}>
            <div className="unread-hero-count mailbox-hero-count" aria-hidden="true">{lang === "bn" ? toBengaliNumerals(unread) : unread}</div>
            <div className="unread-hero-text mailbox-hero-text">
              <h2 className="unread-hero-title mailbox-hero-title">
                {unread > 0
                  ? L(lang, `${toBengaliNumerals(unread)}টি নতুন চিঠি আপনার জন্য অপেক্ষা করছে`, `${unread} new ${unread === 1 ? "letter is" : "letters are"} waiting for you`)
                  : L(lang, "এখন কোনো নতুন চিঠি নেই", "No new letters right now")}
              </h2>
              <p className="unread-hero-sub mailbox-hero-sub">
                {unread > 0
                  ? L(lang, "কেউ একজন আপনাকে কিছু বলতে চেয়েছে। পড়ে দেখুন।", "Someone wanted to tell you something. Go read it.")
                  : L(lang, "আপনার লিংক শেয়ার করুন, পরের চিঠি এখানেই আসবে।", "Share your link and the next letter will land here.")}
              </p>
            </div>
            {unread > 0 && (
              <button type="button" className="unread-hero-btn mailbox-hero-action" onClick={readThem}>
                <MailOpen size={19} aria-hidden="true" />
                {L(lang, "পড়ুন", "Read them")}
              </button>
            )}
          </section>

          {notice && <p role="status" className="mailbox-notice" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}
          <div ref={inboxRef} className="mailbox-inbox" style={{ scrollMarginTop: 84 }}>
            <div className="mailbox-tabs" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }} role="tablist" aria-label={L(lang, "ডাকবাক্সের অংশ", "Mailbox sections")}>
              {(["inbox", "sent", "drafts"] as Tab[]).map((t) => (
                <button key={t} className="mailbox-tab" data-tab={t} role="tab" aria-selected={tab === t} type="button" style={chip(tab === t)} onClick={() => setTab(t)}>
                  {t === "inbox" ? `${L(lang, "ইনবক্স", "Inbox")}${unread ? ` (${unread})` : ""}` : t === "sent" ? L(lang, "পাঠানো", "Sent") : L(lang, "খসড়া", "Drafts")}
                </button>
              ))}
            </div>
            <label style={{ display: "block", marginBottom: 16 }}>
              <span style={{ position: "absolute", left: -9999 }}>{L(lang, "চিঠি খুঁজুন", "Search letters")}</span>
              <input style={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={L(lang, "চিঠি খুঁজুন…", "Search letters…")} type="search" />
            </label>
            {error && <ErrorBox message={error} onRetry={load} />}
            {loading ? <Loading /> : shown.length === 0 && tab === "inbox" && !query ? (
              <section className="dakbaksho-empty" aria-label={L(lang, "খালি ডাকবাক্স", "Empty post box")}>
                <Dakbaksho size={118} />
                <h3>{L(lang, "ডাকবাক্স এখনো খালি", "Your post box is still empty")}</h3>
                <p>
                  {L(lang,
                    "আপনার লিংকটি স্টোরিতে বা বায়োতে দিন। প্রথম চিঠি এলে এই লাল ডাকবাক্সেই জমা হবে।",
                    "Put your link in your story or bio. The first letter will land in this red post box.")}
                </p>
                <div className="dakbaksho-empty-actions">
                  <button type="button" style={btn} onClick={copyLink}>
                    {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                    {copied ? L(lang, "কপি হয়েছে", "Copied") : L(lang, "লিংক কপি করুন", "Copy my link")}
                  </button>
                  <Link style={btnGhost} href="/compose">{L(lang, "চিঠি লিখুন", "Write a letter")}</Link>
                </div>
              </section>
            ) : shown.length === 0 ? (
              <Empty title={tab === "inbox" ? L(lang, "এখনো কোনো চিঠি আসেনি", "No letters yet") : tab === "sent" ? L(lang, "এখনো কিছু পাঠাননি", "Nothing sent yet") : L(lang, "কোনো খসড়া নেই", "No drafts")}
                body={query ? L(lang, "খোঁজের সঙ্গে মিলল না।", "Nothing matched your search.") : tab === "inbox" ? L(lang, "আপনার লিংক শেয়ার করুন, চিঠি এখানে আসবে।", "Share your link and letters will land here.") : undefined}
                action={<Link style={btn} href="/compose">{L(lang, "চিঠি লিখুন", "Write a letter")}</Link>} />
            ) : (
              <>
                {(["today", "yesterday", "older"] as const).map((g) =>
                  groups[g].length ? (
                    <section key={g} aria-label={g}>
                      <h3 className="mailbox-group-title">
                        {g === "today" ? L(lang, "আজ", "Today") : g === "yesterday" ? L(lang, "গতকাল", "Yesterday") : L(lang, "আগের চিঠি", "Older")}
                      </h3>
                      {groups[g].map(renderRow)}
                    </section>
                  ) : null,
                )}
              </>
            )}
          </div>
          <section className="postcard-card mailbox-postcard mailbox-share-block" style={{ ...card, marginTop: 24, marginBottom: 20, paddingTop: 28 }} aria-label={L(lang, "আপনার লিংক", "Your link")}>
            <span className="mailbox-postcard-stamp"><img src="/logo-header-128h.png" alt="Letter Share logo" width={54} height={54} style={{objectFit:"contain"}} /></span>
            <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>{L(lang, "আপনার চিঠির লিংক", "Your letter link")}</h2>
            <p style={{ color: C.muted, margin: "0 0 12px", lineHeight: 1.6 }}>{L(lang, "এই লিংক শেয়ার করুন, যে কেউ বেনামী চিঠি পাঠাতে পারবে।", "Share this link and anyone can send you an anonymous letter.")}</p>
            <code className="mailbox-link-url" style={{ display: "block", background: C.canvas, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 14px", wordBreak: "normal", overflowWrap: "normal" }}>{myLinkParts.map((part, i) => <React.Fragment key={i}>{part}<wbr /></React.Fragment>)}</code>
            <div className="link-actions">
              <button type="button" style={btn} onClick={copyLink}>
                {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                {copied ? L(lang, "কপি হয়েছে", "Copied") : L(lang, "কপি", "Copy")}
              </button>
              <button type="button" style={btnGhost} onClick={shareLink}>
                <Share2 size={18} aria-hidden="true" />
                {L(lang, "শেয়ার", "Share")}
              </button>
              <button type="button" style={btnGhost} onClick={downloadQr}>
                <QrCode size={18} aria-hidden="true" />
                QR
              </button>
              <Link style={btnGhost} href="/compose">{L(lang, "চিঠি লিখুন", "Write a letter")}</Link>
            </div>
            <p className="link-hint">
              {L(lang, "লিংকটি স্টোরিতে, বায়োতে বা গ্রুপ চ্যাটে দিন, চিঠি আসতে থাকবে।", "Put this link in your story, your bio, or a group chat and letters will keep coming.")}
              <br />
              {lang === "bn"
                ? "Put this link in your story, your bio, or a group chat."
                : "লিংকটি স্টোরিতে, বায়োতে বা গ্রুপ চ্যাটে দিন।"}
            </p>

            <div className="story-steps">
              <button type="button" className="story-steps-toggle" aria-expanded={stepsOpen} onClick={() => setStepsOpen(!stepsOpen)}>
                <span>{L(lang, "স্টোরিতে যোগ করুন", "Add it to your story")}</span>
                {stepsOpen ? <ChevronUp size={20} aria-hidden="true" /> : <ChevronDown size={20} aria-hidden="true" />}
              </button>
              {stepsOpen && (
                <ol className="story-steps-list">
                  {steps.map((s, i) => (
                    <li key={i} className="story-step">
                      <span className="step-number" aria-hidden="true">{i + 1}</span>
                      <p>
                        {L(lang, s.bn, s.en)}
                        <span className="muted">{lang === "bn" ? s.en : s.bn}</span>
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div style={{ marginTop: 16 }}>
              <ShareSheet title={me.displayName || `@${me.username}`} text={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} url={myLink} lang={lang} cardText={L(lang, "আমাকে বেনামী চিঠি লিখুন", "Write me an anonymous letter")} theme="classic" actionsRef={shareActions} username={me.username} bio={me.bio} avatarUrl={me.avatarUrl} avatarId={me.avatarId} />
            </div>
            <Toggle checked={paused} onChange={togglePause} labelText={L(lang, "লিংক বন্ধ রাখুন (pause)", "Pause my link")} hint={L(lang, "বন্ধ থাকলে নতুন চিঠি আসবে না।", "While paused, no new letters can arrive.")} />
            {notice && <p aria-hidden="true" className="mailbox-notice mailbox-notice-share" style={{ color: C.secondary, fontWeight: 600 }}>{notice}</p>}
          </section>

        </>
      )}
    </main>
  );
}
