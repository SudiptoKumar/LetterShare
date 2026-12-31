"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

export const C = {
  canvas: "var(--canvas,#FFF8E9)", paper: "var(--paper,#FFFCF2)",
  parchment: "var(--parchment,#E8D7B9)", primary: "var(--primary,#A5232C)",
  secondary: "var(--secondary,#7A3B22)", ink: "var(--ink,#292421)",
  muted: "var(--muted,#75604D)", border: "var(--border,#DFCFB3)",
};
export const serif = "var(--font-serif,'Playfair Display','Noto Serif Bengali',Georgia,serif)";
export const sans = "var(--font-sans,'Hind Siliguri','Noto Sans Bengali',Inter,system-ui,sans-serif)";

export const wrap: React.CSSProperties = { maxWidth: 1120, margin: "0 auto", padding: "24px 16px 64px", fontFamily: sans, color: C.ink };
export const narrow: React.CSSProperties = { ...wrap, maxWidth: 640 };
export const card: React.CSSProperties = { background: C.paper, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 };
export const h1: React.CSSProperties = { fontFamily: serif, fontSize: 32, lineHeight: 1.35, margin: "8px 0 6px", fontWeight: 700 };
export const sub: React.CSSProperties = { color: C.muted, fontSize: 16, lineHeight: 1.6, margin: "0 0 20px" };
export const label: React.CSSProperties = { display: "block", fontSize: 14, fontWeight: 600, margin: "16px 0 6px" };
export const input: React.CSSProperties = { width: "100%", minHeight: 48, boxSizing: "border-box", padding: "12px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.paper, color: C.ink, fontSize: 16, fontFamily: sans };
export const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, minWidth: 44, padding: "12px 20px", borderRadius: 8, border: `1px solid ${C.primary}`, background: C.primary, color: "var(--primary-ink,#FFF8E9)", fontSize: 16, fontWeight: 600, cursor: "pointer", textDecoration: "none", fontFamily: sans, boxSizing: "border-box" };
export const btnGhost: React.CSSProperties = { ...btn, background: "transparent", color: C.primary };
export const btnGreen: React.CSSProperties = { ...btn, background: C.secondary, borderColor: C.secondary };
export const chip = (active: boolean): React.CSSProperties => ({ minHeight: 44, padding: "10px 16px", borderRadius: 8, border: `1px solid ${active ? C.primary : C.border}`, background: active ? C.primary : C.paper, color: active ? "var(--primary-ink,#FFF8E9)" : C.ink, fontWeight: 600, cursor: "pointer", fontFamily: sans, fontSize: 15 });

export function L(lang: string, bn: string, en: string) { return lang === "bn" ? bn : en; }

export interface AnyRec { [k: string]: any }
export interface Me { id?: string; username?: string; displayName?: string; name?: string; email?: string; role?: string; bio?: string; paused?: boolean; mailboxPaused?: boolean; [k: string]: any }

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

async function apiOnce<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", ...(opts.headers || {}) }, ...opts });
  } catch { throw new ApiError("Network error. Please check your connection and try again. / নেটওয়ার্ক সমস্যা, আবার চেষ্টা করুন।", 0); }
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (!res.ok) throw new ApiError(data?.error || data?.message || `Request failed (${res.status})`, res.status);
  return data as T;
}

export async function api<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  try {
    return await apiOnce<T>(path, opts);
  } catch (e) {
    // Serverless memory-store instances can disagree about a session before
    // Neon is connected: profile loads on one instance, a save hits another
    // and returns 401. A 401 means nothing was processed, so recheck the
    // single session source and retry the original request once.
    if (!(e instanceof ApiError) || e.status !== 401 || path.startsWith("/api/auth/")) throw e;
    await new Promise((r) => setTimeout(r, 350));
    const me = await apiOnce<any>("/api/auth/me").catch(() => null);
    if (!me?.user && !me?.profile) throw e;
    return apiOnce<T>(path, opts);
  }
}

export function pickArray(data: any, keys: string[]): AnyRec[] {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  return [];
}
export function pickObj(data: any, keys: string[]): AnyRec | null {
  if (!data || typeof data !== "object") return null;
  for (const k of keys) if (data[k] && typeof data[k] === "object" && !Array.isArray(data[k])) return data[k];
  return data;
}
export function fmtDate(v?: string | number | null, lang = "en") {
  if (!v) return "";
  const d = new Date(v);
  if (isNaN(d.getTime())) return String(v);
  try { return d.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" }); } catch { return d.toDateString(); }
}
export function letterTitle(l: AnyRec, lang: string) { return l.subject || l.title || L(lang, "শিরোনামহীন চিঠি", "Untitled letter"); }
export function senderLabel(l: AnyRec, lang: string) {
  if (l.anonymous || l.isAnonymous || l.identity === "anonymous") return L(lang, "বেনামী প্রেরক", "Anonymous sender");
  return l.senderName || l.sender?.displayName || l.sender?.username || l.authorName || l.author?.displayName || l.author?.username || L(lang, "বেনামী প্রেরক", "Anonymous sender");
}

export function useHealth() {
  const [mode, setMode] = useState<string | null>(null);
  useEffect(() => { api("/api/health").then((d) => setMode(d?.mode || d?.env || null)).catch(() => setMode(null)); }, []);
  return mode;
}
const ME_CACHE_KEY = "lettershare-me-v2";
const ME_EVENT = "lettershare-me-updated";
let meCache: Me | null = null;
/**
 * Single identity cache. Every save writes here and broadcasts, so header,
 * bottom nav, mailbox and other tabs show the latest name, bio, username
 * and avatar immediately instead of a stale copy.
 */
export function cacheMe(me: Me | null) {
  meCache = me;
  try {
    if (me) window.sessionStorage.setItem(ME_CACHE_KEY, JSON.stringify(me));
    else window.sessionStorage.removeItem(ME_CACHE_KEY);
    window.dispatchEvent(new CustomEvent(ME_EVENT, { detail: me }));
  } catch { /* private mode: in-memory cache still works */ }
}
/** Merge a server profile response ({profile} or flat) into the cache. */
export function applyProfileResponse(data: any): Me | null {
  const profile = data?.profile && typeof data.profile === "object" ? data.profile : data;
  if (!profile || typeof profile !== "object" || (!profile.username && !profile.userId)) return readCachedMe();
  const next = { ...(readCachedMe() || {}), ...(data?.user || {}), ...profile } as Me;
  cacheMe(next);
  return next;
}
function readCachedMe(): Me | null {
  if (meCache) return meCache;
  try {
    const raw = window.sessionStorage.getItem(ME_CACHE_KEY);
    if (raw) { meCache = JSON.parse(raw) as Me; return meCache; }
  } catch { /* ignore */ }
  return null;
}
/**
 * Session state with instant cache: a returning signed-in user sees their
 * profile immediately (no loading flash, no options popping in), then the
 * server answer quietly replaces it. Signed-out is only shown after the
 * server confirms it, never guessed from a slow network.
 */
export function useMe() {
  const [me, setMeState] = useState<Me | null>(null);
  const [state, setState] = useState<"loading" | "in" | "out" | "error">("loading");
  const [error, setError] = useState("");
  const setMe = useCallback((next: Me | null) => { cacheMe(next); setMeState(next); }, []);
  useEffect(() => {
    const onUpdate = (e: Event) => {
      const next = (e as CustomEvent<Me | null>).detail;
      setMeState(next);
      setState(next ? "in" : "out");
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== ME_CACHE_KEY) return;
      try { const next = e.newValue ? JSON.parse(e.newValue) as Me : null; meCache = next; setMeState(next); setState(next ? "in" : "out"); } catch { /* ignore */ }
    };
    window.addEventListener(ME_EVENT, onUpdate);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(ME_EVENT, onUpdate); window.removeEventListener("storage", onStorage); };
  }, []);
  const reload = useCallback(() => {
    const cached = readCachedMe();
    if (cached) { setMeState(cached); setState("in"); }
    const check = () => api("/api/auth/me");
    check()
      .catch(async (e: ApiError) => {
        if (e.status !== 401) throw e;
        await new Promise((r) => setTimeout(r, 400));
        return check();
      })
      .then((d) => { const u = { ...(d?.user || {}), ...(d?.profile || {}) }; if (u.username || u.id || u.email) { setMe(u as Me); setState("in"); } else { setMe(null); setState("out"); } })
      .catch((e: ApiError) => {
        if (e.status === 401) { setMe(null); setState("out"); }
        else if (!cached) { setError(e.message); setState("error"); }
      });
  }, [setMe]);
  useEffect(reload, [reload]);
  return { me, state, error, reload, setMe };
}

export function Loading({ text }: { text?: string }) {
  const { lang } = useLang();
  const label = text || L(lang, "পাতা প্রস্তুত হচ্ছে…", "Preparing the page…");
  return (
    <div className="loading-state" role="status" aria-label={label}>
      <span className="loading-postmark" aria-hidden="true"><span /></span>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { lang } = useLang();
  return (
    <div role="alert" style={{ ...card, borderColor: C.primary, color: C.primary, marginBottom: 16 }}>
      <p style={{ margin: "0 0 12px", lineHeight: 1.6 }}>{message}</p>
      {onRetry && <button type="button" style={btnGhost} onClick={onRetry}>{L(lang, "আবার চেষ্টা করুন", "Try again")}</button>}
    </div>
  );
}
export function Empty({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div style={{ ...card, textAlign: "center", padding: "32px 20px" }}>
      <img src="/logo-header-128h.png" alt="" width={72} height={72} style={{objectFit:"contain",margin:"0 auto 10px",display:"block"}} />
      <p style={{ fontFamily: serif, fontSize: 20, margin: "0 0 6px" }}>{title}</p>
      {body && <p style={{ color: C.muted, margin: "0 0 16px", lineHeight: 1.6 }}>{body}</p>}
      {action}
    </div>
  );
}
export function SignInPrompt({ next, title, body }: { next?: string; title?: string; body?: string }) {
  const { lang } = useLang();
  return (
    <div style={{ ...card, textAlign: "center", padding: "40px 20px" }}>
      <img src="/logo-header-128h.png" alt="Letter Share logo" width={76} height={76} style={{objectFit:"contain",margin:"0 auto 8px",display:"block"}} /><p style={{ fontFamily: serif, fontSize: 22, margin: "0 0 8px" }}>{title || L(lang, "প্রথমে সাইন ইন করুন", "Please sign in first")}</p>
      <p style={{ color: C.muted, lineHeight: 1.6, margin: "0 0 18px" }}>{body || L(lang, "এই পাতা দেখতে সাইন ইন করতে হবে।", "You need to be signed in to see this page.")}</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 8, maxWidth: 420, marginInline: "auto" }}>
        <Link style={btn} href={`/signin${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{L(lang, "সাইন ইন", "Sign in")}</Link>
        <Link style={btnGhost} href="/register">{L(lang, "অ্যাকাউন্ট খুলুন", "Create account")}</Link>
      </div>
    </div>
  );
}
export function SkeletonLine({ width = "100%", height = 16 }: { width?: string; height?: number }) {
  return <div aria-hidden="true" className="stable-skeleton" style={{ width, height }} />;
}
/** Profile-shaped skeleton: header card + form card at final size. */
export function ProfileSkeleton() {
  const { lang } = useLang();
  return (
    <div role="status" aria-label={L(lang, "লোড হচ্ছে…", "Loading…")} className="stable-profile">
      <section style={{ ...card, textAlign: "center", padding: "36px 24px", marginBottom: 18 }} className="stable-profile-head">
        <div aria-hidden="true" className="stable-skeleton stable-avatar-skeleton" />
        <SkeletonLine width="46%" height={26} />
        <SkeletonLine width="30%" height={16} />
        <div className="stable-options" aria-hidden="true">
          <SkeletonLine width="30%" height={48} /><SkeletonLine width="30%" height={48} /><SkeletonLine width="30%" height={48} />
        </div>
      </section>
      <section style={card} className="stable-profile-form" aria-hidden="true">
        <SkeletonLine width="34%" height={14} /><SkeletonLine height={48} />
        <SkeletonLine width="34%" height={14} /><SkeletonLine height={90} />
        <SkeletonLine width="44%" height={48} />
      </section>
    </div>
  );
}
export function PageHead({ title, subText }: { title: string; subText?: string }) {
  return (<><h1 style={h1}>{title}</h1>{subText && <p style={sub}>{subText}</p>}</>);
}
export function Toggle({ checked, onChange, labelText, hint }: { checked: boolean; onChange: (v: boolean) => void; labelText: string; hint?: string }) {
  return (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", minHeight: 44, padding: "10px 0", cursor: "pointer" }}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2, accentColor: C.primary, flexShrink: 0 }} />
      <span><span style={{ fontWeight: 600, display: "block" }}>{labelText}</span>
      {hint && <span style={{ color: C.muted, fontSize: 14, lineHeight: 1.55, display: "block" }}>{hint}</span>}</span>
    </label>
  );
}
export function LetterRow({ l, href }: { l: AnyRec; href: string }) {
  const { lang } = useLang();
  const unread = l.unread || l.read === false || l.isRead === false || l.readAt === null;
  return (
    <Link href={href} style={{ ...card, display: "block", textDecoration: "none", color: C.ink, marginBottom: 12, borderLeft: unread ? `4px solid ${C.primary}` : `1px solid ${C.border}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <strong style={{ fontFamily: serif, fontSize: 18 }}>{letterTitle(l, lang)}</strong>
        <span style={{ color: C.muted, fontSize: 13 }}>{fmtDate(l.createdAt || l.date, lang)}</span>
      </div>
      <p style={{ color: C.muted, margin: "6px 0 0", lineHeight: 1.6, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{l.body || l.preview || ""}</p>
      <p style={{ margin: "8px 0 0", fontSize: 14, color: C.secondary, fontWeight: 600 }}>
        {senderLabel(l, lang)}{unread ? ` · ${L(lang, "না পড়া", "Unread")}` : ""}
      </p>
    </Link>
  );
}

/** All 16 paper themes persist end to end. */
export function themeToApi(uiTheme: string): string { return uiTheme; }
export function themeFromApi(apiTheme?: string): string { return apiTheme || "classic"; }
