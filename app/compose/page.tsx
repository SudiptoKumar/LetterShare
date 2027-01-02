"use client";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import ShareSheet from "@/components/ShareSheet";
import { useLang } from "@/lib/i18n";
import { api, btn, btnGhost, card, wrap, C, L, ErrorBox, useMe, themeToApi } from "@/components/screens/ui";
import { canonicalOrigin } from "@/lib/site";
import { normalizeDeviceModel } from "@/lib/device-models";
import { THEMES, getTheme } from "@/lib/themes";
import { SendFeatherIcon } from "@/components/FeatherIcon";
import { PostBoxMenuIcon } from "@/components/BengaliMenuIcons";
import { STAMPS, bnDigits, getStamp } from "@/lib/stamps";
import {
  diffEvents, ensureFinal, replayDuration,
  type ReplayEvent, type ReplayField,
} from "@/lib/replay";

// Karn 2027-01-02, Design B Envelope Flap: no toggle buttons at all.
// One rule for everyone, stated in Terms and Privacy: anonymous identity,
// reply allowed, device hints on, writing replay on.
const IDENTITY = "anonymous" as const;
const REPLY_ALLOWED = true;
const ALLOW_HINTS = true;
const REPLAY_ON = true;
const FONT_ID = "galada";
const FONT_FAMILY = "'Galada','Noto Serif Bengali',cursive";

// Theme circle designs, exact icon paths from the approved preview.
const THEME_ICONS: Record<string, React.ReactNode> = {
  classic: <><path d="M5 21V9.5A4.5 4.5 0 0 1 9.5 5h5A4.5 4.5 0 0 1 19 9.5V21" /><path d="M3.5 21h17M7.5 10.5h9" /><path d="m12 13.2 2.2 2.3-2.2 2.3-2.2-2.3Z" /><circle cx="12" cy="15.5" r=".7" fill="currentColor" stroke="none" /></>,
  alpana: <path d="M12 20c-5 0-8.5-3-9.5-7.5C5.5 12 8 13 9.7 15 9 11.5 9.7 7.5 12 4c2.3 3.5 3 7.5 2.3 11C16 13 18.5 12 21.5 12.5 20.5 17 17 20 12 20Z" />,
  shapla: <><path d="M12 14c-2.2-2.8-2.2-6.5 0-10 2.2 3.5 2.2 7.2 0 10Z" /><path d="M12 14c-3.5-.4-6-2.4-7-5.5 3-.3 5.5.8 7 3.5 1.5-2.7 4-3.8 7-3.5-1 3.1-3.5 5.1-7 5.5Z" /><path d="M3 19c2-1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 6 0" /></>,
  monsoon: <><path d="M7 15a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 8 3.8 3.8 0 0 1 17.5 15Z" /><path d="M8 18l-1 3M12.5 18l-1 3M17 18l-1 3" /></>,
  midnight: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  love: <path d="M12 20.5S4 15.5 4 9.8A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7Z" />,
  ruled: <><path d="M5 4h14v16H5z" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
  torn: <><path d="M6 3h9l4 5v13H6Z" /><path d="M15 3v5h4M9 13h6M9 17h4" /></>,
  airmail: <><path d="M12 3l7 9-7 9-7-9Z" /><path d="M12 8l3.5 4L12 16 8.5 12Z" /></>,
  cream: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4" /></>,
  yellow: <><path d="M5 4h14v10l-5 6H5Z" /><path d="M19 14h-5v6" /></>,
  eid: <><path d="M19 15A8 8 0 1 1 9 5a6.5 6.5 0 0 0 10 10Z" /><path d="m17.5 4 .7 1.8L20 6.5l-1.8.7-.7 1.8-.7-1.8L15 6.5l1.8-.7Z" /></>,
  birthday: <><path d="M4 21h16M5 21v-6h14v6M5 15c2 1.6 4 1.6 7 0s5-1.6 7 0" /><path d="M12 11V8M12 5.5a1.6 1.6 0 1 0 0 .01" /></>,
  thanks: <><path d="M12 21c-5-3-7-7-7-12 4 0 6 2 7 5 1-3 3-5 7-5 0 5-2 9-7 12Z" /><path d="M12 21v-7" /></>,
  sorry: <path d="M12 3.5S6 10 6 14a6 6 0 0 0 12 0c0-4-6-10.5-6-10.5Z" />,
  inland: <><path d="M4 7l8-3 8 3v10l-8 3-8-3Z" /><path d="M4 7l8 3 8-3M12 10v10" /></>,
  congrats: <><path d="M12 4l1.8 4.6L18.5 10l-4.7 1.4L12 16l-1.8-4.6L5.5 10l4.7-1.4Z" /><path d="M19 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z" /></>,
};

function Icon({ children, size = 22 }: { children: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const SALUTATIONS = [
  ["প্রিয় তুমি,", "Dear you,"],
  ["প্রিয় বন্ধু,", "Dear friend,"],
  ["স্নেহের তুমি,", "Dearest you,"],
  ["মায়ার মানুষ,", "Dear heart,"],
  ["প্রিয়জন,", "Dear one,"],
  ["হৃদয়ের মানুষ,", "Dear soul,"],
] as const;

const SIGN_OFFS = [
  ["ভালোবাসায়,\nবেনামী", "With love,\nAnonymous"],
  ["মায়ায়,\nতোমারই", "With affection,\nYours"],
  ["যত্নে,\nএকজন শুভাকাঙ্ক্ষী", "With care,\nA well-wisher"],
  ["স্নেহে,\nতোমার বন্ধু", "Warmly,\nYour friend"],
  ["দোয়ায়,\nনামহীন", "In prayer,\nNameless"],
  ["হৃদয় থেকে,\nতোমারই কেউ", "From the heart,\nSomeone yours"],
] as const;

function draftKeyFor(owner: string) { return `lettershare-draft:${owner}`; }

function randomStamps(exclude: string[], count = 9) {
  const pool = STAMPS.filter((s) => !exclude.includes(s.id));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((s) => s.id);
}

function Composer({ initialTo = "" }: { initialTo?: string }) {
  const { lang } = useLang();
  const params = useSearchParams();
  const { me, state } = useMe();
  const [to, setTo] = useState(params.get("to") || initialTo);
  const [publicChoice, setPublicChoice] = useState(params.get("public") === "1");
  const [subject, setSubject] = useState("");
  const [salutation, setSalutation] = useState<string>(lang === "en" ? SALUTATIONS[0][1] : SALUTATIONS[0][0]);
  const [customSalutation, setCustomSalutation] = useState(false);
  const [body, setBody] = useState("");
  const [themeId, setThemeId] = useState("alpana");
  const [signOff, setSignOff] = useState<string>(SIGN_OFFS[0][0]);
  const [customSign, setCustomSign] = useState(false);
  const [stampId, setStampId] = useState("random");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetSet, setSheetSet] = useState<string[]>([]);
  // Karn stamp flow: the stamp on the paper is a default. The first pick
  // in the sheet REPLACES it; later picks add, up to 3.
  const [replacePending, setReplacePending] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [draftSaved, setDraftSaved] = useState("");
  const eventsRef = useRef<ReplayEvent[]>([]);
  const firstWriteRef = useRef<number>(0);
  const erasedRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const prevBodyRef = useRef("");
  const prevSubjectRef = useRef("");
  const prevSalutationRef = useRef<string>(lang === "en" ? SALUTATIONS[0][1] : SALUTATIONS[0][0]);
  const salutationInputRef = useRef<HTMLInputElement | null>(null);
  const lastCaretRef = useRef<{ field: ReplayField; pos: number } | null>(null);
  const restoredKeyRef = useRef<string | null>(null);
  const sendRequestIdRef = useRef<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const owner = state === "in" && me ? `user:${me.id || me.username}` : state === "out" ? "guest" : null;
  // Guests write private letters only: no Private/Public/Draft clutter.
  const signedIn = state === "in" && !!me;
  const isPublic = signedIn && publicChoice;
  const draftKey = owner ? draftKeyFor(owner) : null;
  const theme = getTheme(themeId);
  const selectedIds = useMemo(
    () => (stampId === "random" ? [] : stampId.split(/[|,]/).map((id) => id.trim()).filter(Boolean).slice(0, 3)),
    [stampId],
  );
  const shownStamps = selectedIds.length ? selectedIds : ["bd-51-1972"];

  function draftPayload() {
    return {
      to, subject, salutation, body, signOff, theme: themeId, fontId: FONT_ID, stampId, isPublic,
      identity: IDENTITY, replyAllowed: REPLY_ALLOWED, allowHints: ALLOW_HINTS, replayOn: REPLAY_ON,
      replayEvents: finalReplayEvents(), savedAt: new Date().toISOString(),
    };
  }

  useEffect(() => {
    if (!owner || !draftKey || restoredKeyRef.current === draftKey) return;
    restoredKeyRef.current = draftKey;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if ((d.body || d.subject || d.salutation) && !body && !subject) {
          setSubject(d.subject || ""); setBody(d.body || "");
          if (typeof d.salutation === "string" && d.salutation) {
            setSalutation(d.salutation); prevSalutationRef.current = d.salutation;
            setCustomSalutation(!SALUTATIONS.some(([bn, en]) => d.salutation === bn || d.salutation === en));
          }
          if (typeof d.signOff === "string" && d.signOff) setSignOff(d.signOff);
          prevBodyRef.current = d.body || ""; prevSubjectRef.current = d.subject || "";
          if (!params.get("to") && d.to) setTo(d.to);
          if (typeof d.isPublic === "boolean" && params.get("public") === null) setPublicChoice(d.isPublic);
          if (d.theme) setThemeId(getTheme(d.theme).id);
          if (typeof d.stampId === "string" && d.stampId !== "random") setStampId(d.stampId);
          eventsRef.current = Array.isArray(d.replayEvents) ? d.replayEvents : [];
          if (eventsRef.current.length) {
            startRef.current = Date.now() - replayDuration(eventsRef.current);
            firstWriteRef.current = startRef.current;
          }
          setDraftSaved(L(lang, "আগের খসড়া ফিরিয়ে আনা হয়েছে।", "Your earlier draft was restored."));
        }
      }
    } catch { /* ignore broken draft */ }
    setDraftReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, draftKey]);

  // A real stamp sits on the paper from the start: one random single stamp,
  // exactly what will be sent unless the writer taps it and chooses.
  useEffect(() => {
    if (draftReady && stampId === "random") {
      setStampId(STAMPS[Math.floor(Math.random() * STAMPS.length)].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftReady]);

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
  }, [to, subject, salutation, body, signOff, themeId, stampId, isPublic, receipt, lang, draftReady, draftKey]);

  function replayNow() {
    if (!startRef.current) startRef.current = Date.now();
    if (!firstWriteRef.current) firstWriteRef.current = startRef.current;
    return Date.now() - startRef.current;
  }
  function recordField(field: ReplayField, next: string, previous: string) {
    if (previous === next) return;
    const diffs = diffEvents(previous, next, 0, field);
    erasedRef.current += diffs.filter((e) => e.type === "delete").reduce((n, e) => n + (e.count || 0), 0);
    if (eventsRef.current.length < 20000) {
      const t = replayNow();
      eventsRef.current.push(...diffEvents(previous, next, t, field));
      const last = eventsRef.current[eventsRef.current.length - 1];
      lastCaretRef.current = { field, pos: (last.pos || 0) + (last.type === "insert" ? (last.text || "").length : 0) };
    }
  }
  function recordCaret(field: ReplayField, pos: number) {
    if (!startRef.current) return;
    const last = lastCaretRef.current;
    if (last && last.field === field && last.pos === pos) return;
    lastCaretRef.current = { field, pos };
    if (eventsRef.current.length < 20000) {
      eventsRef.current.push({ t: Date.now() - startRef.current, type: "caret", field, pos });
    }
  }
  function finalReplayEvents() {
    const end = startRef.current ? Date.now() - startRef.current : replayDuration(eventsRef.current);
    return ensureFinal(eventsRef.current, body, subject.trim(), end, salutation);
  }
  function onSubject(next: string) {
    recordField("subject", next, prevSubjectRef.current);
    prevSubjectRef.current = next;
    setSubject(next);
  }
  function onSalutation(next: string) {
    // Seed the default that was already on the paper, so replay edits
    // apply to the exact starting salutation instead of an empty field.
    if (!eventsRef.current.some((e) => e.field === "salutation") && prevSalutationRef.current) {
      eventsRef.current.push(...diffEvents("", prevSalutationRef.current, 0, "salutation"));
    }
    recordField("salutation", next, prevSalutationRef.current);
    prevSalutationRef.current = next;
    setSalutation(next);
  }
  function onBody(next: string) {
    recordField("body", next, prevBodyRef.current);
    prevBodyRef.current = next;
    setBody(next);
  }

  function openSheet() {
    setSheetSet((prev) => (prev.length ? prev : randomStamps(selectedIds)));
    setSheetOpen(true);
  }
  function shuffleSheet() {
    // Every click: all 9 completely different, zero overlap with last set.
    setSheetSet((prev) => randomStamps(prev));
  }
  function pickStamp(id: string) {
    if (replacePending) {
      // First select replaces the default stamp on the paper.
      setReplacePending(false);
      setStampId(id);
      return;
    }
    const next = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id].slice(0, 3);
    if (next.length) { setStampId(next.join(",")); return; }
    // Never leave the paper stampless: a fresh default takes its place,
    // and the next pick replaces that default again.
    setReplacePending(true);
    setStampId(randomStamps([id], 1)[0]);
  }
  function removeStamp(id: string) {
    setReplacePending(false);
    const next = selectedIds.filter((x) => x !== id);
    if (next.length) { setStampId(next.join(",")); return; }
    setReplacePending(true);
    setStampId(randomStamps([id], 1)[0]);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (!isPublic && !to.trim()) { setError(signedIn ? L(lang, "কার কাছে পাঠাবেন, তার ব্যবহারকারীর নাম লিখুন অথবা পাবলিক করুন।", "Enter the recipient username, or make it a public letter.") : L(lang, "কার কাছে পাঠাবেন, তার ব্যবহারকারীর নাম লিখুন।", "Enter the recipient username.")); return; }
    if (!body.trim()) { setError(L(lang, "চিঠির লেখা খালি রাখা যাবে না।", "The letter body cannot be empty.")); return; }
    setBusy(true);
    let deviceModel: string | null = null;
    let hintSignals: Record<string, unknown> | null = null;
    if (typeof navigator !== "undefined") {
      const conn = (navigator as any).connection;
      let batteryPercent: number | undefined; let batteryCharging: boolean | undefined;
      try {
        const battery = await (navigator as any).getBattery?.();
        if (battery) { batteryPercent = Math.round(battery.level * 100); batteryCharging = !!battery.charging; }
      } catch { /* battery unavailable */ }
      hintSignals = {
        networkType: conn?.type || undefined,
        referrer: document.referrer || undefined,
        userAgent: navigator.userAgent || undefined,
        brands: (navigator as any).userAgentData?.brands?.map((b: any) => b.brand).join(" ") || undefined,
        batteryPercent, batteryCharging,
        screenMode: window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light",
        writingSeconds: firstWriteRef.current ? Math.round((Date.now() - firstWriteRef.current) / 1000) : 0,
        erasedCount: erasedRef.current,
      };
      try {
        const uaData = (navigator as any).userAgentData;
        const high = uaData?.getHighEntropyValues ? await uaData.getHighEntropyValues(["model", "platform", "platformVersion"]) : null;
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
          subject: subject.trim(), salutation, body, signOff, theme: themeToApi(themeId), fontId: FONT_ID, font: FONT_ID, stampId,
          identity: IDENTITY, anonymous: true,
          replyAllowed: REPLY_ALLOWED, allowHints: ALLOW_HINTS, replay: REPLAY_ON, replayEnabled: REPLAY_ON,
          replayEvents: finalReplayEvents(),
          deviceModel, hintSignals,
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
    if (state !== "in") { setDraftSaved(L(lang, "খসড়া এই ডিভাইসে সংরক্ষিত।", "Draft saved on this device.")); return; }
    setBusy(true);
    try {
      await api("/api/letters", { method: "POST", body: JSON.stringify({
        draft: true, recipientUsername: isPublic ? undefined : to.trim().replace(/^@/, "") || undefined,
        visibility: isPublic ? "public" : "private", subject: subject.trim(), salutation, body, signOff,
        theme: themeToApi(themeId), fontId: FONT_ID, font: FONT_ID, stampId,
        identity: IDENTITY, replyAllowed: REPLY_ALLOWED, allowHints: ALLOW_HINTS, replayEnabled: REPLAY_ON,
        replayEvents: finalReplayEvents(),
      }) });
      setDraftSaved(L(lang, "খসড়া ডাকবাক্সে সংরক্ষিত হয়েছে।", "Draft saved to your mailbox."));
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }

  const origin = typeof window !== "undefined" ? canonicalOrigin(window.location.origin) : "";
  const shareUrl = receipt ? (receipt.shareUrl || (receipt.shareToken ? `${origin}/share/${receipt.shareToken}` : receipt.id ? `${origin}/letters/${receipt.id}` : "")) : "";

  if (receipt) {
    return (
      <main style={{ ...wrap, maxWidth: 720 }}>
        <div style={{ ...card, textAlign: "center", padding: "44px 24px" }}>
          <div aria-hidden style={{ display: "flex", justifyContent: "center", color: C.primary }}><PostBoxMenuIcon size={52} /></div>
          <h1 style={{ fontSize: 28, margin: "10px 0 8px" }}>{L(lang, "চিঠি পৌঁছেছে", "Your letter is on its way")}</h1>
          <p style={{ color: C.muted, lineHeight: 1.7 }}>
            {isPublic ? L(lang, "আপনার পাবলিক চিঠি প্রকাশিত হয়েছে।", "Your public letter is published.")
              : `${L(lang, "চিঠি পাঠানো হয়েছে", "Delivered to")} @${to.replace(/^@/, "")}.`}
            {receipt.receiptToken ? <> {L(lang, "রসিদ কোড (উত্তর দেখতে রাখুন)", "Receipt code (keep it to read replies)")}: <strong style={{ wordBreak: "break-all" }}>{receipt.receiptToken}</strong></> : null}
          </p>
          {shareUrl && (
            <>
              <code style={{ display: "block", background: C.canvas, border: `1px solid ${C.border}`, borderRadius: 8, padding: 12, wordBreak: "break-all", margin: "16px 0" }}>{shareUrl}</code>
              <ShareSheet title={subject || L(lang, "একটি চিঠি", "A letter")} text={L(lang, "আপনার জন্য একটি চিঠি", "A letter for you")} url={shareUrl} lang={lang} cardText={[salutation, body, signOff].filter(Boolean).join("\n\n").slice(0, 240)} theme={theme.id} />
            </>
          )}
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
            {receipt.id && <Link style={btn} href={`/letters/${receipt.id}`}>{L(lang, "চিঠিটি দেখুন", "View letter")}</Link>}
            <Link style={btnGhost} href="/mailbox">{L(lang, "ডাকবাক্স", "Mailbox")}</Link>
            <button type="button" style={btnGhost} onClick={() => { const first = lang === "en" ? SALUTATIONS[0][1] : SALUTATIONS[0][0]; setReceipt(null); setBody(""); setSubject(""); setSalutation(first); setCustomSalutation(false); prevBodyRef.current = ""; eventsRef.current = []; startRef.current = 0; firstWriteRef.current = 0; erasedRef.current = 0; prevSubjectRef.current = ""; prevSalutationRef.current = first; lastCaretRef.current = null; }}>{L(lang, "আরেকটি লিখুন", "Write another")}</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="compose-b">
      <form id="compose-b-form" onSubmit={send} className="compose-b-form">
        <header className="compose-b-flap">
          <div className="compose-b-flaprow">
            <Link href="/mailbox" className="compose-b-iconbtn compose-b-iconbtn-light">
              <Icon><path d="m15 18-6-6 6-6" /></Icon>
              {L(lang, "ফিরুন", "Back")}
            </Link>
            <div className="compose-b-recipient">
              {isPublic ? (
                <>
                  <i aria-hidden="true"><PostBoxMenuIcon size={22} /></i>
                  <span>{L(lang, "পাবলিক চিঠি", "Public letter")}</span>
                </>
              ) : (
                <>
                  <span className="compose-b-at" aria-hidden="true">@</span>
                  <input id="to" value={to.replace(/^@+/, "")} onChange={(e) => setTo(e.target.value.replace(/^@+/, ""))}
                    placeholder="username" autoComplete="off"
                    aria-label={L(lang, "কার কাছে (ব্যবহারকারীর নাম)", "To (username)")} />
                </>
              )}
            </div>
            <span className="compose-b-themename">{lang === "bn" ? theme.nameBn : theme.nameEn}</span>
          </div>
          {signedIn ? (<div className="compose-b-moderow" role="group" aria-label={L(lang, "চিঠির ধরন", "Letter type")}>
            <button type="button" className={`compose-b-iconbtn compose-b-iconbtn-light${!isPublic ? " is-on" : ""}`}
              aria-pressed={!isPublic} onClick={() => setPublicChoice(false)}>
              <Icon><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Icon>
              {L(lang, "ব্যক্তিগত", "Private")}
            </button>
            <button type="button" className={`compose-b-iconbtn compose-b-iconbtn-light${isPublic ? " is-on" : ""}`}
              aria-pressed={isPublic} onClick={() => setPublicChoice(true)}>
              <Icon><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" /></Icon>
              {L(lang, "পাবলিক", "Public")}
            </button>
            <button type="button" className="compose-b-iconbtn compose-b-iconbtn-light" disabled={busy} onClick={saveDraft}>
              <Icon><path d="M6 3h12v18l-6-4-6 4Z" /></Icon>
              {L(lang, "খসড়া", "Draft")}
            </button>
          </div>) : null}
        </header>


        <nav className="compose-b-arc" aria-label={L(lang, "চিঠির কাগজ", "Letter paper")}>
          {THEMES.map((t) => (
            <span key={t.id} className="compose-b-chipwrap">
              <button type="button" className={`compose-b-chip${themeId === t.id ? " is-on" : ""}`}
                style={{ background: t.paper, color: t.accent, borderColor: t.border }}
                aria-pressed={themeId === t.id}
                aria-label={lang === "bn" ? t.nameBn : t.nameEn}
                title={lang === "bn" ? t.nameBn : t.nameEn}
                onClick={() => setThemeId(t.id)}>
                <Icon size={26}>{THEME_ICONS[t.id]}</Icon>
              </button>
              <span>{lang === "bn" ? t.nameBn : t.nameEn}</span>
            </span>
          ))}
        </nav>

        {error && <div className="compose-b-error"><ErrorBox message={error} /></div>}

        <section className="letter-paper compose-b-paper" data-theme-id={theme.id}
          style={{
            background: theme.paper, color: theme.ink, borderTopColor: theme.border,
            ["--letter-paper" as any]: theme.paper,
            ["--letter-ink" as any]: theme.ink,
            ["--letter-accent" as any]: theme.accent,
            ["--letter-border" as any]: theme.border,
          }}>
<button type="button" className="compose-b-stamp" onClick={openSheet}
          aria-label={L(lang, "ডাকটিকিট বাছুন", "Choose a stamp")} title={L(lang, "ডাকটিকিট বাছুন", "Choose a stamp")}>
          {shownStamps.map((id) => {
            const s = getStamp(id);
            return s ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={id} src={s.image} alt={s.nameBn} loading="lazy" decoding="async" />
            ) : null;
          })}
        </button>
          <input id="subject" className="compose-b-subject" value={subject}
            onChange={(e) => onSubject(e.target.value)}
            onSelect={(e) => recordCaret("subject", e.currentTarget.selectionStart ?? 0)}
            maxLength={120} placeholder={L(lang, "বিষয়", "Subject")}
            aria-label={L(lang, "বিষয়", "Subject")} style={{ color: theme.accent }} />
          <input id="salutation" ref={salutationInputRef} className="compose-b-salut" value={salutation}
            onChange={(e) => { setCustomSalutation(true); onSalutation(e.target.value); }}
            onSelect={(e) => recordCaret("salutation", e.currentTarget.selectionStart ?? 0)}
            maxLength={120} style={{ fontFamily: FONT_FAMILY, color: theme.ink }}
            placeholder={L(lang, "প্রিয় তুমি,", "Dear you,")}
            aria-label={L(lang, "সম্বোধন", "Salutation")} />
          <div className="compose-b-signopts compose-b-salutopts" role="group" aria-label={L(lang, "সম্বোধন", "Salutation")}>
            {SALUTATIONS.map(([bn, en]) => {
              const value = lang === "bn" ? bn : en;
              return (<button key={bn} type="button" aria-pressed={!customSalutation && salutation === value}
                className={!customSalutation && salutation === value ? "is-on" : ""}
                onClick={() => { setCustomSalutation(false); onSalutation(value); }}>{value}</button>);
            })}
            <button type="button" aria-pressed={customSalutation} className={customSalutation ? "is-on" : ""}
              onClick={() => { setCustomSalutation(true); salutationInputRef.current?.focus(); salutationInputRef.current?.select(); }}>{L(lang, "নিজে লিখুন", "Write your own")}</button>
          </div>
          <textarea id="body" className="compose-b-body" value={body}
            onChange={(e) => onBody(e.target.value)}
            onSelect={(e) => recordCaret("body", e.currentTarget.selectionStart ?? 0)}
            rows={5} maxLength={6000} style={{ fontFamily: FONT_FAMILY, color: theme.ink }}
            placeholder={L(lang, "কিছু অনুভূতি কখনো মুখে বলা হয় না…", "Some feelings are never spoken…")}
            aria-label={L(lang, "আপনার চিঠি", "Your letter")} />
          <div className="compose-b-sign" style={{ fontFamily: FONT_FAMILY, whiteSpace: "pre-line" }}>{signOff}</div>
          <div className="compose-b-signopts" role="group" aria-label={L(lang, "শেষের লেখা", "Sign-off")}>
            {SIGN_OFFS.map(([bn, en]) => {
              const value = lang === "bn" ? bn : en;
              return (<button key={bn} type="button" aria-pressed={!customSign && signOff === value}
                className={!customSign && signOff === value ? "is-on" : ""}
                onClick={() => { setCustomSign(false); setSignOff(value); }}>{value.replace("\n", " ")}</button>);
            })}
            <button type="button" aria-pressed={customSign} className={customSign ? "is-on" : ""}
              onClick={() => setCustomSign(true)}>{L(lang, "নিজে লিখুন", "Write your own")}</button>
          </div>
          {customSign ? (
            <textarea className="compose-b-signcustom" value={signOff} maxLength={120} rows={2}
              onChange={(e) => setSignOff(e.target.value)} style={{ fontFamily: FONT_FAMILY, color: theme.ink }}
              placeholder={L(lang, "ভালোবাসায়,\nতোমার নাম", "With love,\nYour name")}
              aria-label={L(lang, "নিজের শেষের লেখা", "Your sign-off")} />
          ) : null}
          <span className="compose-b-counter" aria-live="polite">{body.length} / 6000</span>
        </section>

        {draftSaved ? <p className="compose-b-draftstatus">{draftSaved}</p> : null}

        <button type="submit" className="compose-b-send" disabled={busy}>
          <SendFeatherIcon size={30} />
          {busy ? L(lang, "পাঠাচ্ছি…", "Sending…") : isPublic ? L(lang, "প্রকাশ করুন", "Publish") : L(lang, "পাঠান", "Send")}
        </button>
      </form>

      {sheetOpen && typeof document !== "undefined" && createPortal(
        <div className="compose-b-sheetwrap" onClick={() => setSheetOpen(false)}>
          <section className="compose-b-sheet" role="dialog" aria-modal="true"
            aria-label={L(lang, "ডাকটিকিট", "Stamps")} onClick={(e) => e.stopPropagation()}>
            <div className="compose-b-sheethead">
              <b>{L(lang, "ডাকটিকিট", "Stamps")}</b>
              <button type="button" className="compose-b-random" onClick={shuffleSheet}
                aria-label={L(lang, "এলোমেলো ডাকটিকিট", "Random stamps")}
                title={L(lang, "এলোমেলো ডাকটিকিট", "Random stamps")}>
                <Icon size={25}><path d="M2 18h4l10.5-12H21" /><path d="m17.5 3 3.5 3-3.5 3" /><path d="M2 6h4l2.6 3.2" /><path d="m13.4 14.8 2.6 3.2h5" /><path d="m17.5 15 3.5 3-3.5 3" /></Icon>
              </button>
              <button type="button" className="compose-b-close" onClick={() => setSheetOpen(false)}
                aria-label={L(lang, "বন্ধ", "Close")} title={L(lang, "বন্ধ", "Close")}>
                <Icon><path d="M18 6 6 18M6 6l12 12" /></Icon>
              </button>
            </div>
            <div className="compose-b-added">
              <h3>{L(lang, "বাছাই করা ডাকটিকিট", "Chosen stamps")} ({bnDigits(selectedIds.length)}/{bnDigits(3)})</h3>
              <div className="compose-b-addedrow">
                {selectedIds.map((id) => {
                  const s = getStamp(id);
                  if (!s) return null;
                  return (
                    <span key={id} className="compose-b-addedstamp">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image} alt={s.nameBn} loading="lazy" decoding="async" />
                      <button type="button" className="compose-b-addedremove" onClick={() => removeStamp(id)}
                        aria-label={L(lang, "সরান", "Remove")} title={L(lang, "সরান", "Remove")}>
                        <Icon size={15}><path d="M18 6 6 18M6 6l12 12" /></Icon>
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="compose-b-stampgrid">
              {sheetSet.map((id, i) => {
                const s = getStamp(id);
                if (!s) return null;
                const on = selectedIds.includes(id);
                return (
                  <button key={`${id}-${sheetSet.join(",")}`} type="button"
                    className={`compose-b-stampcard${on ? " is-on" : ""}`}
                    style={{ animationDelay: `${i * 45}ms` }}
                    aria-pressed={on} title={`${s.nameBn} · ${bnDigits(s.year)}`}
                    onClick={() => pickStamp(id)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.image} alt={s.nameBn} loading="lazy" decoding="async" />
                    <span>{s.nameBn}</span>
                    <small>{bnDigits(s.year)}</small>
                  </button>
                );
              })}
            </div>
          </section>
        </div>,
        document.body,
      )}
    </main>
  );
}

export default function ComposePage({ initialTo = "" }: { initialTo?: string }) {
  return <><Suspense fallback={null}><Composer initialTo={initialTo} /></Suspense></>;
}
