"use client";
import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import LetterPaper from "@/components/LetterPaper";
import TemplatePicker from "@/components/TemplatePicker";
import { StampPicker } from "@/components/StampPicker";
import ShareSheet from "@/components/ShareSheet";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, chip, input, label, wrap, C, L, ErrorBox, Toggle, PageHead, useMe, themeToApi } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";
import { normalizeDeviceModel } from "@/lib/device-models";

interface ReplayEvent { t: number; type: "insert" | "delete"; text?: string; count?: number; pos?: number }
const FONTS = [
  { id: "galada", name: "Galada", family: "'Galada','Noto Serif Bengali',cursive" },
  { id: "caveat", name: "Caveat", family: "'Caveat','Galada',cursive" },
  { id: "kalam", name: "Kalam", family: "'Kalam','Hind Siliguri',cursive" },
  { id: "serif", name: "Serif", family: "'Playfair Display','Noto Serif Bengali',Georgia,serif" },
];
// Drafts and consent choices are per person: on a shared device one user's
// draft must never surface for another user or for a guest. The old shared
// "lettershare-draft" key is deliberately not read, because its owner is
// unknown.
function draftKeyFor(owner: string) { return `lettershare-draft:${owner}`; }
function prefsKeyFor(owner: string) { return `lettershare-compose-prefs:${owner}`; }

// Record the smallest changed range at its real caret position. This keeps
// Bangla IME edits, cursor edits and deletions replayable without dumping the
// complete body at the last second.
function diffEvents(prev: string, next: string, t: number): ReplayEvent[] {
  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) start++;
  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (prevEnd > start && nextEnd > start && prev[prevEnd - 1] === next[nextEnd - 1]) { prevEnd--; nextEnd--; }
  const out: ReplayEvent[] = [];
  if (prevEnd > start) out.push({ t, type: "delete", pos: start, count: prevEnd - start });
  if (nextEnd > start) out.push({ t, type: "insert", pos: start, text: next.slice(start, nextEnd) });
  return out;
}

function Composer({ initialTo = "" }: { initialTo?: string }) {
  const { lang } = useLang();
  const params = useSearchParams();
  const { me, state } = useMe();
  const [to, setTo] = useState(params.get("to") || initialTo);
  const [isPublic, setIsPublic] = useState(params.get("public") === "1");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [theme, setTheme] = useState<any>("classic");
  const [fontId, setFontId] = useState("galada");
  const [stampId, setStampId] = useState("random");
  const [identity, setIdentity] = useState<"anonymous" | "visible">("anonymous");
  const [replyAllowed, setReplyAllowed] = useState(true); const [allowHints, setAllowHints] = useState(true);
  const [replayOn, setReplayOn] = useState(true);
  const [mobileTab, setMobileTab] = useState<"write" | "preview">("write");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [draftSaved, setDraftSaved] = useState("");
  const eventsRef = useRef<ReplayEvent[]>([]);
  const startRef = useRef<number>(0);
  const prevBodyRef = useRef("");
  const composingRef = useRef(false);
  const compositionBeforeRef = useRef("");
  const restoredKeyRef = useRef<string | null>(null);
  // One idempotency key per send attempt: a retry after a network drop
  // returns the same letter from the server instead of posting twice.
  const sendRequestIdRef = useRef<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  // Identity comes from /api/auth/me (via useMe); until it resolves we do not
  // read or write any draft, so nothing lands in the wrong person's key.
  const owner = state === "in" && me ? `user:${me.id || me.username}` : state === "out" ? "guest" : null;
  const draftKey = owner ? draftKeyFor(owner) : null;

  function persistPrefs(next: { allowHints?: boolean; replayOn?: boolean }) {
    if (!owner) return;
    try {
      const raw = localStorage.getItem(prefsKeyFor(owner));
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem(prefsKeyFor(owner), JSON.stringify({ ...prev, ...next }));
    } catch { /* storage full */ }
    // Account copy in Neon, so the choice follows the person across devices.
    if (state === "in") api("/api/preferences", { method: "PUT", body: JSON.stringify(next) }).catch(() => { /* device copy kept */ });
  }
  function draftPayload() {
    return { to, subject, body, theme, fontId, stampId, font: fontId, isPublic, identity, replyAllowed, allowHints, replayOn, replayEvents: replayOn ? eventsRef.current.slice(-2000) : [], savedAt: new Date().toISOString() };
  }

  useEffect(() => {
    if (!owner || !draftKey || restoredKeyRef.current === draftKey) return;
    restoredKeyRef.current = draftKey;
    startRef.current = Date.now();
    try {
      // Saved consent choices first (hint consent + replay), then the draft
      // itself overrides them, because the draft is the newer decision.
      const prefsRaw = localStorage.getItem(prefsKeyFor(owner));
      if (prefsRaw) {
        const prefs = JSON.parse(prefsRaw);
        if (typeof prefs.allowHints === "boolean") setAllowHints(prefs.allowHints);
        if (typeof prefs.replayOn === "boolean") setReplayOn(prefs.replayOn);
      }
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if ((d.body || d.subject) && !body && !subject) {
          setSubject(d.subject || ""); setBody(d.body || ""); prevBodyRef.current = d.body || "";
          if (!params.get("to") && d.to) setTo(d.to);
          if (typeof d.isPublic === "boolean" && params.get("public") === null) setIsPublic(d.isPublic);
          if (d.theme) setTheme(d.theme);
          if (typeof d.stampId === "string") setStampId(d.stampId);
          const savedFont = d.fontId || d.font;
          if (savedFont && FONTS.some((f) => f.id === savedFont)) setFontId(savedFont);
          if (d.identity === "anonymous" || d.identity === "visible") setIdentity(d.identity);
          if (typeof d.replyAllowed === "boolean") setReplyAllowed(d.replyAllowed);
          if (typeof d.allowHints === "boolean") setAllowHints(d.allowHints);
          if (typeof d.replayOn === "boolean") setReplayOn(d.replayOn);
          eventsRef.current = d.replayOn === false ? [] : (Array.isArray(d.replayEvents) ? d.replayEvents : []);
          setDraftSaved(L(lang, "আগের খসড়া ফিরিয়ে আনা হয়েছে।", "Your earlier draft was restored."));
        }
      }
    } catch { /* ignore broken draft */ }
    setDraftReady(true);
    if (state === "in") {
      api("/api/preferences").then((d) => {
        const pref = d?.preferences;
        if (!pref) return;
        // Server defaults fill only what this device has not decided.
        try {
          if (!localStorage.getItem(prefsKeyFor(owner))) {
            if (typeof pref.allowHints === "boolean") setAllowHints(pref.allowHints);
            if (typeof pref.replayOn === "boolean") setReplayOn(pref.replayOn);
          }
          if (!localStorage.getItem(draftKey)) {
            if (pref.defaultTheme) setTheme(pref.defaultTheme);
            if (pref.defaultFontId && FONTS.some((f) => f.id === pref.defaultFontId)) setFontId(pref.defaultFontId);
            if (pref.defaultStampId) setStampId(pref.defaultStampId);
          }
        } catch { /* ignore */ }
      }).catch(() => { /* device defaults apply */ });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, draftKey]);

  useEffect(() => {
    if (receipt || !draftReady || !draftKey) return;
    const id = setTimeout(() => {
      try {
        if (body || subject) {
          localStorage.setItem(draftKey, JSON.stringify(draftPayload()));
          setDraftSaved(L(lang, "খসড়া সংরক্ষিত", "Draft saved"));
        }
      } catch { /* storage full */ }
    }, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, subject, body, theme, fontId, stampId, isPublic, identity, replyAllowed, allowHints, replayOn, receipt, lang, draftReady, draftKey]);

  function recordBody(next: string, previous = prevBodyRef.current) {
    if (!startRef.current) startRef.current = Date.now();
    if (replayOn && eventsRef.current.length < 5000 && previous !== next) {
      eventsRef.current.push(...diffEvents(previous, next, Date.now() - startRef.current));
    }
    prevBodyRef.current = next;
    setBody(next);
  }
  function onBody(next: string) {
    // React may emit interim onChange values while a Bangla IME is composing.
    // Keep those values visible, then record one final composition event.
    if (composingRef.current) { prevBodyRef.current = next; setBody(next); return; }
    recordBody(next);
  }
  function onCompositionStart() {
    composingRef.current = true;
    compositionBeforeRef.current = prevBodyRef.current;
  }
  function onCompositionEnd(e: React.CompositionEvent<HTMLTextAreaElement>) {
    composingRef.current = false;
    recordBody(e.currentTarget.value, compositionBeforeRef.current);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!isPublic && !to.trim()) { setError(L(lang, "কার কাছে পাঠাবেন, তার ব্যবহারকারীর নাম লিখুন অথবা পাবলিক করুন।", "Enter the recipient username, or make it a public letter.")); return; }
    if (!body.trim()) { setError(L(lang, "চিঠির লেখা খালি রাখা যাবে না।", "The letter body cannot be empty.")); return; }
    if (identity === "visible" && state !== "in") { setError(L(lang, "নাম দেখিয়ে পাঠাতে সাইন ইন করতে হবে, যাতে কেউ অন্যের নাম ভান করতে না পারে। বেনামীভাবে অ্যাকাউন্ট ছাড়াই পাঠানো যায়।", "Visible identity needs sign-in, so nobody can fake another person's name. Anonymous sending works without an account.")); return; }
    setBusy(true);
    let deviceModel: string | null = null;
    if (allowHints && typeof navigator !== "undefined") {
      try {
        const uaData = (navigator as any).userAgentData;
        const high = uaData?.getHighEntropyValues ? await uaData.getHighEntropyValues(["model"]) : null;
        deviceModel = normalizeDeviceModel(high?.model, navigator.userAgent);
      } catch { deviceModel = normalizeDeviceModel(null, navigator.userAgent); }
    }
    sendRequestIdRef.current = sendRequestIdRef.current ?? (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    try {
      const res = await api("/api/letters", {
        method: "POST",
        body: JSON.stringify({
          to: isPublic ? undefined : to.trim().replace(/^@/, ""),
          recipientUsername: isPublic ? undefined : to.trim().replace(/^@/, ""),
          isPublic, public: isPublic, visibility: isPublic ? "public" : "private",
          subject: subject.trim(), body, theme: themeToApi(theme), fontId, font: fontId, stampId,
          identity, anonymous: identity === "anonymous",
          replyAllowed, allowHints, replay: replayOn, replayEnabled: replayOn,
          replayEvents: replayOn ? eventsRef.current : [],
          deviceModel,
          clientRequestId: sendRequestIdRef.current,
          lang,
        }),
      });
      sendRequestIdRef.current = null;
      setReceipt(res?.letter || res);
      try { if (draftKey) localStorage.removeItem(draftKey); } catch { /* noop */ }
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  async function saveDraft() {
    setError("");
    try {
      if (draftKey) localStorage.setItem(draftKey, JSON.stringify(draftPayload()));
    } catch { /* storage full */ }
    if (state !== "in") { setDraftSaved(L(lang, "খসড়া এই ডিভাইসে সংরক্ষিত। সাইন ইন করলে ডাকবাক্সেও রাখা যাবে।", "Draft saved on this device. Sign in to keep drafts in your mailbox too.")); return; }
    setBusy(true);
    try {
      await api("/api/letters", { method: "POST", body: JSON.stringify({
        draft: true, recipientUsername: isPublic ? undefined : to.trim().replace(/^@/, "") || undefined,
        visibility: isPublic ? "public" : "private", subject: subject.trim(), body,
        theme: themeToApi(theme), fontId, font: fontId, stampId, identity, replyAllowed, allowHints, replayEnabled: replayOn,
        replayEvents: replayOn ? eventsRef.current : [],
      }) });
      setDraftSaved(L(lang, "খসড়া ডাকবাক্সে সংরক্ষিত হয়েছে।", "Draft saved to your mailbox."));
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const shareUrl = receipt ? (receipt.shareUrl || (receipt.shareToken ? `${origin}/share/${receipt.shareToken}` : receipt.id ? `${origin}/letters/${receipt.id}` : "")) : "";
  const senderName = identity === "visible" && me ? (me.displayName || me.username || "") : L(lang, "বেনামী", "Anonymous");
  const fontFamily = FONTS.find((f) => f.id === fontId)?.family;

  if (receipt) {
    return (
      <main style={{ ...wrap, maxWidth: 720 }}>
        <div style={{ ...card, textAlign: "center", padding: "44px 24px" }}>
          <div aria-hidden style={{ fontSize: 44 }}>✉</div>
          <h1 style={{ fontSize: 28, margin: "10px 0 8px" }}>{L(lang, "চিঠি পৌঁছেছে", "Your letter is on its way")}</h1>
          <p style={{ color: C.muted, lineHeight: 1.7 }}>
            {isPublic ? L(lang, "আপনার পাবলিক চিঠি প্রকাশিত হয়েছে।", "Your public letter is published.")
              : `${L(lang, "চিঠি পাঠানো হয়েছে", "Delivered to")} @${to.replace(/^@/, "")}.`}
            {receipt.receiptToken ? <> {L(lang, "রসিদ কোড (উত্তর দেখতে রাখুন)", "Receipt code (keep it to read replies)")}: <strong style={{ wordBreak: "break-all" }}>{receipt.receiptToken}</strong></> : null}
          </p>
          {!isPublic && <p style={{ color: C.muted, lineHeight: 1.7 }}>{allowHints
            ? L(lang, "ইঙ্গিত চালু আছে: প্রাপক অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড, পরে ১ ক্রেডিট দিয়ে ডিভাইসের মডেল, নেটওয়ার্কের ধরন, মোবাইল/প্রক্সি/হোস্টিং, ISP, সংস্থা, শহর, অঞ্চল, দেশ ও সময় অঞ্চল জানতে পারবেন।", "Hints are on: the receiver may unlock free and unlimited during their first 30 days, then with 1 credit, device model, network type, mobile/proxy/hosting, ISP, organisation, city, region, country and timezone.")
            : L(lang, "ইঙ্গিত বন্ধ আছে: প্রাপক কোনো ইঙ্গিত পাবেন না।", "Hints are off: the receiver cannot unlock any hint for this letter.")}</p>}
          {shareUrl && (
            <>
              <code style={{ display: "block", background: C.canvas, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, wordBreak: "break-all", margin: "16px 0" }}>{shareUrl}</code>
              <ShareSheet title={subject || L(lang, "একটি চিঠি", "A letter")} text={L(lang, "আপনার জন্য একটি চিঠি", "A letter for you")} url={shareUrl} lang={lang} cardText={body.slice(0, 240)} theme={theme} />
            </>
          )}
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
            {receipt.id && <Link style={btn} href={`/letters/${receipt.id}`}>{L(lang, "চিঠিটি দেখুন", "View letter")}</Link>}
            <Link style={btnGhost} href="/mailbox">{L(lang, "ডাকবাক্স", "Mailbox")}</Link>
            <button type="button" style={btnGhost} onClick={() => { setReceipt(null); setBody(""); setSubject(""); prevBodyRef.current = ""; eventsRef.current = []; startRef.current = Date.now(); }}>{L(lang, "আরেকটি লিখুন", "Write another")}</button>
          </div>
        </div>
      </main>
    );
  }

  const editor = (
    <form onSubmit={send} style={card}>
      {error && <ErrorBox message={error} />}
      <div className="compose-toggle-row"><Toggle checked={isPublic} onChange={setIsPublic} labelText={L(lang, "পাবলিক চিঠি", "Public letter")} hint={L(lang, "পাবলিক হলে সবাই ফিডে পড়তে পারবেন। বন্ধ থাকলে নির্দিষ্ট মানুষের ডাকবাক্সে যাবে।", "Public letters appear in the feed for everyone. Otherwise it goes to one person's mailbox.")} /></div>
      {!isPublic && (
        <>
          <label style={label} htmlFor="to">{L(lang, "কার কাছে (ব্যবহারকারীর নাম)", "To (username)")} *</label>
          <input id="to" style={input} value={to} onChange={(e) => setTo(e.target.value)} placeholder="@username" autoComplete="off" />
        </>
      )}
      <label style={label} htmlFor="subject">{L(lang, "বিষয়", "Subject")}</label>
      <input id="subject" style={input} value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
      <label style={label} htmlFor="body">{L(lang, "আপনার চিঠি", "Your letter")} *</label>
      <div className="compose-letter-field" style={{ position: "relative", minWidth: 0 }}>
        <textarea id="body" className="compose-letter-textarea" value={body} onChange={(e) => onBody(e.target.value)} onCompositionStart={onCompositionStart} onCompositionEnd={onCompositionEnd} rows={12} maxLength={6000}
          style={{ ...input, display: "block", width: "100%", boxSizing: "border-box", minHeight: 260, lineHeight: 1.8, fontFamily, fontSize: 19, resize: "vertical", padding: "18px 18px 44px", borderRadius: 12, backgroundColor: "#FFFCF2", backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 33px, rgba(166,58,46,.14) 33px, rgba(166,58,46,.14) 34px)", backgroundPosition: "0 18px", boxShadow: "inset 0 1px 0 rgba(255,255,255,.9), inset 0 0 0 1px rgba(201,177,131,.25), 0 10px 24px rgba(90,58,28,.08)" }}
          placeholder={L(lang, "প্রিয়…", "Dear…")} />
        <span className="compose-letter-counter" aria-live="polite" style={{ position: "absolute", right: 12, bottom: 10, pointerEvents: "none", background: "rgba(255,252,242,.92)", border: `1px solid ${C.border}`, borderRadius: 999, padding: "2px 9px", color: C.muted, fontSize: 12.5, lineHeight: 1.5 }}>{body.length} / 6000</span>
      </div>
      {draftSaved ? <p className="compose-draft-status" style={{ color: C.muted, fontSize: 13, margin: "6px 0 0" }}>{draftSaved}</p> : null}

      <details className="compose-advanced">
        <summary className="compose-advanced-summary" style={{ display: "flex", alignItems: "center", flexWrap: "nowrap", gap: 10, minWidth: 0 }}>
          <span className="compose-advanced-title" style={{ flex: "none", whiteSpace: "nowrap" }}>{L(lang, "আরও সেটিংস", "More settings")}</span>
          <span className="compose-advanced-hint" style={{ flex: "1 1 auto", minWidth: 0, marginInlineStart: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", textAlign: "right" }}>{L(lang, "পরিচয়, উত্তর ও সাজসজ্জা", "Identity, replies and styling")}</span>
          <span className="compose-advanced-plus" aria-hidden="true" style={{ flex: "none", marginInlineStart: "auto", alignSelf: "center", display: "grid", placeItems: "center", width: 28, height: 28, lineHeight: 1, fontSize: 22, fontWeight: 500, color: C.primary }}>+</span>
        </summary>
        <div className="compose-advanced-body">
          <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>{L(lang, "আপনার পরিচয়", "Your identity")}</legend>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" style={chip(identity === "anonymous")} aria-pressed={identity === "anonymous"} onClick={() => setIdentity("anonymous")}>{L(lang, "বেনামী", "Anonymous")}</button>
              <button type="button" style={chip(identity === "visible")} aria-pressed={identity === "visible"} onClick={() => setIdentity("visible")}>{L(lang, "নাম দেখিয়ে", "Show my name")}</button>
            </div>
            {identity === "visible" && state !== "in" && (
              <p style={{ color: C.primary, fontSize: 14, lineHeight: 1.6 }}>{L(lang, "নাম দেখাতে সাইন ইন লাগবে।", "Showing your name needs sign-in.")} <Link href="/signin?next=/compose" style={{ color: C.primary, fontWeight: 700 }}>{L(lang, "সাইন ইন করুন", "Sign in")}</Link></p>
            )}
          </fieldset>
          <div className="compose-toggle-row"><Toggle checked={replyAllowed} onChange={setReplyAllowed} labelText={L(lang, "উত্তর দেওয়ার অনুমতি", "Allow a reply")} hint={L(lang, "প্রাপক চাইলে উত্তর দিতে পারবেন।", "The recipient can reply if they choose.")} /></div>
          <div className="compose-toggle-row"><Toggle checked={allowHints} onChange={(v) => { setAllowHints(v); persistPrefs({ allowHints: v }); }} labelText={L(lang, "ডিভাইস ইঙ্গিত", "Device hints")} hint={L(lang, "চালু থাকলে প্রাপক অ্যাকাউন্ট খোলার প্রথম ৩০ দিন ফ্রি আনলিমিটেড, পরে ১ ক্রেডিটে ডিভাইসের মডেল, নেটওয়ার্কের ধরন, মোবাইল/প্রক্সি/হোস্টিং, ISP, সংস্থা, শহর, অঞ্চল, দেশ ও সময় অঞ্চল জানতে পারবেন।", "When on, the receiver may unlock free and unlimited during their first 30 days, then with 1 credit, device model, network type, mobile/proxy/hosting, ISP, organisation, city, region, country and timezone.")} /></div>
          <div className="compose-toggle-row"><Toggle checked={replayOn} onChange={(v) => { setReplayOn(v); persistPrefs({ replayOn: v }); if (!v) eventsRef.current = []; startRef.current = Date.now(); }}
            labelText={L(lang, "লেখার রিপ্লে", "Writing replay")} hint={L(lang, "প্রাপক লেখাটি তৈরি হতে দেখতে পারবেন।", "Let the recipient watch the letter being written.")} /></div>
          <p style={{ ...label, marginTop: 8 }}>{L(lang, "কাগজের থিম", "Paper theme")}</p>
          <TemplatePicker value={theme} onChange={setTheme} lang={lang} />
          <StampPicker value={stampId} onChange={setStampId} lang={lang} multiple />
          <p style={{ ...label, marginTop: 20 }}>{L(lang, "হাতের লেখার ফন্ট", "Handwriting font")}</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {FONTS.map((f) => (
              <button key={f.id} type="button" aria-pressed={fontId === f.id} onClick={() => setFontId(f.id)}
                style={{ ...chip(fontId === f.id), fontFamily: f.family, fontSize: 18 }}>{f.name}</button>
            ))}
          </div>
        </div>
      </details>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 26 }}>
        <button type="button" style={{ ...btnGhost, flex: "1 1 160px" }} disabled={busy} onClick={saveDraft}>
          {L(lang, "খসড়া সংরক্ষণ", "Save draft")}
        </button>
      </div>
      <button type="submit" style={{ ...btn, width: "100%", marginTop: 12, opacity: busy ? 0.65 : 1 }} disabled={busy}>
        {busy ? L(lang, "পাঠাচ্ছি…", "Sending…") : isPublic ? L(lang, "প্রকাশ করুন", "Publish letter") : L(lang, "চিঠি পাঠান", "Send letter")}
      </button>
    </form>
  );

  const preview = (
    <div style={{ position: "sticky", top: 16 }}>
      <p style={{ fontWeight: 600, margin: "0 0 10px" }}>{L(lang, "প্রাপক যেমন দেখবেন", "As the recipient will see it")}</p>
      <div className="ls-font-preview compose-preview-card" style={{ fontFamily }}>
        <style>{`.ls-font-preview .letter-subject,.ls-font-preview .letter-body,.ls-font-preview .letter-signoff{font-family:${fontFamily} !important}`}</style>
        <LetterPaper theme={theme} subject={subject} body={body || L(lang, "এখানে আপনার চিঠি দেখা যাবে…", "Your letter will appear here…")} senderName={senderName} lang={lang} stampId={stampId === "random" ? undefined : stampId} />
      </div>
    </div>
  );

  return (
    <main style={wrap}>
      <PageHead title={L(lang, "চিঠি লিখুন", "Write a letter")} subText={L(lang, "কিছু কথা চিঠিতেই সুন্দর।", "Some words deserve a letter.")} />
      <div className="ls-compose-tabs" style={{ display: "flex", gap: 8, marginBottom: 16, width: "100%", boxSizing: "border-box" }}>
        <button type="button" style={{ ...chip(mobileTab === "write"), flex: "1 1 0", minWidth: 0 }} aria-pressed={mobileTab === "write"} onClick={() => setMobileTab("write")}>{L(lang, "লিখুন", "Write")}</button>
        <button type="button" style={{ ...chip(mobileTab === "preview"), flex: "1 1 0", minWidth: 0 }} aria-pressed={mobileTab === "preview"} onClick={() => setMobileTab("preview")}>{L(lang, "প্রিভিউ", "Preview")}</button>
      </div>
      <div className="ls-compose-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,420px),1fr))", gap: 24, alignItems: "start", width: "100%", boxSizing: "border-box" }}>
        <div className={mobileTab === "preview" ? "ls-hide-mobile" : ""}>{editor}</div>
        <div className={mobileTab === "write" ? "ls-hide-mobile" : ""}>{preview}</div>
      </div>
      <style>{`@media (max-width:900px){.ls-hide-mobile{display:none!important}} @media (min-width:901px){.ls-compose-tabs{display:none!important}} .compose-toggle-row>label{align-items:center!important} .compose-toggle-row>label>input{margin-top:0!important;flex:none} .compose-advanced summary::after{content:none!important} .compose-advanced[open] .compose-advanced-plus{transform:rotate(45deg)} @media (max-width:480px){.compose-advanced summary{flex-wrap:nowrap!important;align-items:center!important}.compose-advanced-hint{width:auto!important}}`}</style>
    </main>
  );
}

export default function ComposePage({ initialTo = "" }: { initialTo?: string }) {
  return <><Suspense fallback={null}><Composer initialTo={initialTo} /></Suspense></>;
}
