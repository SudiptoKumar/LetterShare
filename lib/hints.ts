// Hint credits for Letter Share. No money anywhere in this module:
// credits are free at signup and earned only through rewarded ads whose
// completion is verified on the server. There is no purchase path.
//
// Privacy model (Karn's decision):
// - New letters default to hints ON, with a clear disclosure to the sender
//   before sending and a per-letter "Turn hints off" switch. That default
//   and disclosure live in the composer; this backend only honours the
//   stored `allowHints` value it is given.
// - A letter with no stored `allowHints` (legacy letters, sent before the
//   disclosure existed) is treated as hints OFF. Consent is never assumed
//   retroactively.
// - A reveal only ever returns coarse, sender-consented facts captured at
//   send time: broad device class, network type, and coarse area (country
//   or division level). Never exact location, IP address, identity,
//   account, username, email, or phone. Precise location is never
//   collected in the first place.
// - If the sender turned hints off, no credit is spent. If the sender
//   allowed hints but nothing coarse was captured, no credit is spent
//   either; the recipient is told honestly.
//
// Storage mirrors lib/store.ts: local JSON (.data/hints.json) when
// DATABASE_URL is absent, Neon Postgres when it is set (schema +
// migrations auto-apply via lib/db.ts before first DB use; failure is
// loud, never a fall back to local/memory storage).
//
// Server-only module: never import from a client component. The pure
// functions at the top have no I/O and are unit-tested directly.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { databasePoolConfig, ensureMigrated, getPool } from "./db.ts";
import { normalizeDeviceModel } from "./device-models.ts";

export { databasePoolConfig };
import type { Letter } from "./types";

// ------------------------------------------------------------------- config
export interface HintConfig {
  /** Free credits granted once, when an account first touches hints. */
  freeCredits: number;
  /** Credits granted per verified rewarded ad. */
  adCredits: number;
  /** Master switch for earning by rewarded ads. */
  adsEnabled: boolean;
  /** Credits to reveal hints for one letter. Fixed at 1 by design. */
  hintCost: 1;
}

function parseCount(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.floor(n)));
}

/**
 * Configurable free/ad mix via environment:
 *   HINT_FREE_CREDITS  (default 2)
 *   HINT_AD_CREDITS    (default 1)
 *   HINT_ADS_ENABLED   (default on; "false" / "0" / "off" turns ads off)
 */
export function hintConfig(env: Record<string, string | undefined> = process.env): HintConfig {
  const adsRaw = (env.HINT_ADS_ENABLED ?? "").trim().toLowerCase();
  return {
    freeCredits: parseCount(env.HINT_FREE_CREDITS, 2),
    adCredits: parseCount(env.HINT_AD_CREDITS, 1),
    adsEnabled: adsRaw !== "false" && adsRaw !== "0" && adsRaw !== "off",
    hintCost: 1,
  };
}

// ------------------------------------------------------- coarse hint values
export type DeviceClass = "phone" | "tablet" | "computer" | "unknown";
export type NetworkType = "wifi" | "mobile-data" | "ethernet";

export type PhonePlatform = "android" | "iphone";
/** In-app browser: display label অ্যাপ/App, value is the app name.
 *  "app" is a known in-app webview whose app name could not be read. */
export type OpenedFromApp = "app" | "whatsapp" | "facebook" | "instagram" | "messenger" | "threads" | "telegram" | "x" | "reddit" | "tiktok" | "snapchat" | "linkedin" | "pinterest" | "youtube" | "discord";
/** Real browser: display label ব্রাউজার/Browser, value is the browser name.
 *  "browser" is the legacy/unknown value: old letters stored only that,
 *  so their exact browser name is honestly not available. */
export type OpenedFromBrowser = "browser" | "chrome" | "safari" | "opera" | "opera-mini" | "firefox" | "edge" | "samsung-internet" | "brave" | "vivaldi" | "yandex" | "uc-browser" | "duckduckgo" | "mi-browser" | "qq-browser" | "arc";
export type OpenedFrom = OpenedFromApp | OpenedFromBrowser;

const OPENED_FROM_APPS: readonly string[] = ["app", "whatsapp", "facebook", "instagram", "messenger", "threads", "telegram", "x", "reddit", "tiktok", "snapchat", "linkedin", "pinterest", "youtube", "discord"];
const OPENED_FROM_BROWSERS: readonly string[] = ["browser", "chrome", "safari", "opera", "opera-mini", "firefox", "edge", "samsung-internet", "brave", "vivaldi", "yandex", "uc-browser", "duckduckgo", "mi-browser", "qq-browser", "arc"];
export type ScreenMode = "dark" | "light";
export interface HintMeta {
  deviceClass?: DeviceClass;
  phonePlatform?: PhonePlatform;
  openedFrom?: OpenedFrom;
  sentAt?: string;
  batteryPercent?: number;
  batteryCharging?: boolean;
  screenMode?: ScreenMode;
  writingSeconds?: number;
  erasedCount?: number;
  networkType?: NetworkType;
  /** Country or division level only, e.g. "BD" or "Dhaka Division". */
  coarseArea?: string;
  country?: string;
  region?: string;
  district?: string;
  city?: string;
  postcode?: string;
  isp?: string;
  timezone?: string;
  mobile?: boolean;
  proxy?: boolean;
  hosting?: boolean;
}

const DEVICE_CLASSES: readonly string[] = ["phone", "tablet", "computer", "unknown"];

/** Broad device class from a user-agent string. No model, no brand. */
export function coarseDevice(userAgent: string | null | undefined): DeviceClass {
  const ua = (userAgent ?? "").toLowerCase();
  if (!ua) return "unknown";
  if (/ipad|tablet|kindle|silk|playbook|nexus 7|nexus 9|sm-t|tab\b/.test(ua)) return "tablet";
  // Android tablets omit the "Mobile" token that Android phones carry.
  if (ua.includes("android") && !ua.includes("mobile")) return "tablet";
  if (/iphone|ipod|windows phone|blackberry|opera mini|mobile/.test(ua)) return "phone";
  if (/windows|macintosh|mac os x|linux|cros/.test(ua)) return "computer";
  return "unknown";
}

/**
 * Broad network type from a client-reported value (for example
 * navigator.connection.type / effectiveType sent at compose time).
 * Carrier names and speeds are never kept.
 */
export function coarseNetwork(raw: string | null | undefined): NetworkType | null {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value) return null;
  if (value === "wifi" || value === "wi-fi" || value === "wimax") return "wifi";
  if (value === "ethernet" || value === "wired") return "ethernet";
  if (["cellular", "mobile", "mobile-data", "4g", "3g", "2g", "slow-2g", "5g", "lte"].includes(value))
    return "mobile-data";
  return null;
}

const COARSE_AREA_RE = /^[A-Za-z][A-Za-z .'-]{1,39}$/;
const PRECISE_WORDS = /\b(street|road|avenue|lane|house|flat|apartment|block|sector|ward|village|union|upazila|thana|post ?code|zip)\b/i;

/**
 * Keep only a broad area label: a 2-letter country code or a plain region
 * name ("Dhaka Division"). Anything with digits (postcodes, coordinates),
 * street-level words, or overlong text is dropped, so a polluted or
 * over-precise value can never leak through a reveal.
 */
export function coarseArea(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!value || value.length > 40) return null;
  if (/^[A-Za-z]{2}$/.test(value)) return value.toUpperCase();
  if (!COARSE_AREA_RE.test(value)) return null;
  if (PRECISE_WORDS.test(value)) return null;
  return value;
}

/**
 * Reduce any stored hint metadata to the three coarse, consented fields.
 * Everything else (IP, coordinates, account ids, names) is dropped here,
 * at the single exit point, whatever was stored.
 */
export function sanitizeHintMeta(raw: unknown): HintMeta {
  if (!raw || typeof raw !== "object") return {};
  const meta = raw as Record<string, unknown>;
  const out: HintMeta = {};
  if (typeof meta.deviceClass === "string" && DEVICE_CLASSES.includes(meta.deviceClass))
    out.deviceClass = meta.deviceClass as DeviceClass;
  const network = coarseNetwork(typeof meta.networkType === "string" ? meta.networkType : null);
  if (network) out.networkType = network;
  const area = coarseArea(typeof meta.coarseArea === "string" ? meta.coarseArea : null);
  if (area) out.coarseArea = area;
  if (meta.phonePlatform === "android" || meta.phonePlatform === "iphone") out.phonePlatform = meta.phonePlatform;
  if ([...OPENED_FROM_APPS, ...OPENED_FROM_BROWSERS].includes(meta.openedFrom as string)) out.openedFrom = meta.openedFrom as OpenedFrom;
  if (typeof meta.sentAt === "string" && Number.isFinite(Date.parse(meta.sentAt))) out.sentAt = new Date(meta.sentAt).toISOString();
  if (typeof meta.batteryPercent === "number" && Number.isFinite(meta.batteryPercent)) out.batteryPercent = Math.max(0, Math.min(100, Math.round(meta.batteryPercent)));
  if (typeof meta.batteryCharging === "boolean") out.batteryCharging = meta.batteryCharging;
  if (meta.screenMode === "dark" || meta.screenMode === "light") out.screenMode = meta.screenMode;
  if (typeof meta.writingSeconds === "number" && Number.isFinite(meta.writingSeconds)) out.writingSeconds = Math.max(0, Math.min(86400, Math.round(meta.writingSeconds)));
  if (typeof meta.erasedCount === "number" && Number.isFinite(meta.erasedCount)) out.erasedCount = Math.max(0, Math.min(100000, Math.round(meta.erasedCount)));
  for (const key of ["country", "region", "district", "city", "postcode", "isp", "timezone"] as const) {
    const value = cleanHintText(meta[key]);
    if (value) out[key] = value;
  }
  for (const key of ["mobile", "proxy", "hosting"] as const) {
    if (typeof meta[key] === "boolean") out[key] = meta[key] as boolean;
  }
  return out;
}

/**
 * Capture coarse hint metadata at send time. Coordinator: call this in the
 * letter-create route only when the sender left hints on, and store the
 * result as letter.hintMeta (null when hints are off). Coarse area comes
 * only from platform geo headers (country level), never from the client,
 * and precise location is never requested or read.
 */
export function phonePlatform(userAgent: string | null | undefined): PhonePlatform | null {
  const ua = (userAgent ?? "").toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "iphone";
  if (ua.includes("android")) return "android";
  return null;
}
export function openedFrom(userAgent: string | null | undefined, referrer: string | null | undefined): OpenedFrom {
  const ua = (userAgent ?? "").toLowerCase();
  const ref = (referrer ?? "").toLowerCase();
  // In-app browser tokens first; Messenger before Facebook because its UA
  // also carries FBAN/FB_IAB. WhatsApp Android/iOS appends WhatsApp/<ver>
  // (older builds WA4A / com.whatsapp), Telegram appends Telegram-Android
  // or org.telegram. Referrer hosts cover Custom Tab opens with a plain UA.
  if (/whatsapp|wa4a|com\.whatsapp/.test(ua) || /(^|\/\/|\.)(whatsapp\.com|wa\.me)\b/.test(ref) || ref.includes("android-app://com.whatsapp")) return "whatsapp";
  if (/messenger|orca|fb_iab\/messenger|fban\/messenger/.test(ua) || /(^|\/\/|\.)(messenger\.com|m\.me)\b/.test(ref)) return "messenger";
  if (/barcelona|threads/.test(ua) || /(^|\/\/|\.)threads\.(net|com)\b/.test(ref)) return "threads";
  if (/telegram|tgandroid|org\.telegram/.test(ua) || /(^|\/\/|\.)(t\.me|telegram\.(me|org))\b/.test(ref) || ref.includes("android-app://org.telegram")) return "telegram";
  if (/twitter|x for|com\.twitter/.test(ua) || /(^|\/\/|\.)(x\.com|twitter\.com|t\.co)\b/.test(ref)) return "x";
  if (/reddit|com\.reddit/.test(ua) || /(^|\/\/|\.)reddit\.com\b/.test(ref) || ref.includes("android-app://com.reddit")) return "reddit";
  if (/tiktok|musical_ly|bytedance|zhiliaoapp/.test(ua) || /(^|\/\/|\.)tiktok\.com\b/.test(ref)) return "tiktok";
  if (/snapchat/.test(ua) || /(^|\/\/|\.)snapchat\.com\b/.test(ref)) return "snapchat";
  if (/linkedin/.test(ua) || /(^|\/\/|\.)linkedin\.com\b/.test(ref)) return "linkedin";
  if (/pinterest/.test(ua) || /(^|\/\/|\.)pinterest\./.test(ref)) return "pinterest";
  if (/youtube|com\.google\.android\.youtube/.test(ua) || /(^|\/\/|\.)(youtube\.com|youtu\.be)\b/.test(ref)) return "youtube";
  if (/discord/.test(ua) || /(^|\/\/|\.)(discord\.com|discord\.gg)\b/.test(ref)) return "discord";
  if (/instagram/.test(ua) || ref.includes("instagram.")) return "instagram";
  if (/fban|fbav|fb_iab|facebook/.test(ua) || ref.includes("facebook.") || ref.includes("fb.")) return "facebook";
  // Known in-app webview, app name unreadable: Android "; wv)" token, an
  // android-app:// referrer, or an iOS webview UA (AppleWebKit + Mobile/
  // with no Safari/ token; real Safari and iOS Chrome/Firefox/Edge/Opera
  // all carry their own token, checked below or above). This must run
  // before the browser names: webview UAs also carry Chrome/ and Safari/.
  if (/;\s*wv[);]/.test(ua) || ref.startsWith("android-app://")) return "app";
  if (/(iphone|ipad|ipod)/.test(ua) && ua.includes("applewebkit") && /mobile\//.test(ua)
    && !/safari\/|crios|fxios|edgios|opios/.test(ua)) return "app";
  // Real browser, exact name. Order matters: Chromium browsers all carry
  // Chrome/ and Safari/ tokens, so their own token is checked first.
  // Client brands (userAgentData / Sec-CH-UA) arrive inside `ua` too,
  // which is how Brave and Microsoft Edge are told apart from Chrome.
  if (/opera mini/.test(ua)) return "opera-mini";
  if (/opr\/|opios|opera/.test(ua)) return "opera";
  if (/edgios|edga|edg\/|microsoft edge/.test(ua)) return "edge";
  if (/samsungbrowser|samsung internet/.test(ua)) return "samsung-internet";
  if (/\bbrave\b/.test(ua)) return "brave";
  if (/vivaldi/.test(ua)) return "vivaldi";
  if (/yabrowser|yandex/.test(ua)) return "yandex";
  if (/ucbrowser|uc browser/.test(ua)) return "uc-browser";
  if (/duckduckgo/.test(ua)) return "duckduckgo";
  if (/miuibrowser|mi browser/.test(ua)) return "mi-browser";
  if (/mqqbrowser|qqbrowser|qq browser/.test(ua)) return "qq-browser";
  if (/\barc\//.test(ua)) return "arc";
  if (/fxios|firefox\//.test(ua)) return "firefox";
  if (/crios|chrome\/|chromium|google chrome|headlesschrome/.test(ua)) return "chrome";
  if (/safari\//.test(ua)) return "safari";
  return "browser";
}

/**
 * Pick the truest opened-from value from the server header and the client
 * signals: a named app from either side wins over any browser name, then
 * a specific browser name (client brands name Brave where the UA only
 * says Chrome), then the legacy unknown "browser".
 */
export function preferOpenedFrom(server: OpenedFrom, client: OpenedFrom | undefined): OpenedFrom {
  if (OPENED_FROM_APPS.includes(server)) return server;
  if (client && OPENED_FROM_APPS.includes(client)) return client;
  if (client && client !== "browser") return client;
  return server;
}
/** Browser-reported automatic signals, sender-consented, strictly sanitized. */
export function sanitizeClientHintSignals(raw: unknown): Partial<HintMeta> {
  if (!raw || typeof raw !== "object") return {};
  const m = raw as Record<string, unknown>;
  const out: Partial<HintMeta> = {};
  const network = coarseNetwork(typeof m.networkType === "string" ? m.networkType : null);
  if (network) out.networkType = network;
  // Client UA/brands catch in-app browsers whose token the server header
  // may strip (WhatsApp Custom Tab); only the coarse app name is kept.
  const clientUa = [m.userAgent, m.brands].filter((v) => typeof v === "string" && v.length <= 600).join(" ");
  const clientRef = typeof m.referrer === "string" && m.referrer.length <= 300 ? m.referrer : null;
  if (clientUa || clientRef) out.openedFrom = openedFrom(clientUa || null, clientRef);
  return { ...out, ...sanitizeHintMeta({
    batteryPercent: m.batteryPercent, batteryCharging: m.batteryCharging,
    screenMode: m.screenMode, writingSeconds: m.writingSeconds, erasedCount: m.erasedCount,
  }) };
}

export function hintMetaFromHeaders(headers: { get(name: string): string | null }): HintMeta {
  const ua = headers.get("user-agent");
  // Sec-CH-UA brands ride along for opened-from only: they name the exact
  // Chromium browser (Brave, Microsoft Edge, Opera) the UA hides as Chrome.
  const openedUa = [ua, headers.get("sec-ch-ua")].filter(Boolean).join(" ");
  const meta: HintMeta = { deviceClass: coarseDevice(ua), openedFrom: openedFrom(openedUa || null, headers.get("referer")), sentAt: new Date().toISOString() };
  const platform = phonePlatform(ua); if (platform) meta.phonePlatform = platform;
  const network = coarseNetwork(headers.get("x-network-type"));
  if (network) meta.networkType = network;
  const area = coarseArea(headers.get("cf-ipcountry") ?? headers.get("x-vercel-ip-country"));
  if (area) meta.coarseArea = area;
  return meta;
}

function cleanHintText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!value || value.length > 80 || /https?:\/|@|\d{1,3}(?:\.\d{1,3}){3}/.test(value)) return null;
  return value;
}

/** Map an ip-api.com response to consented hint fields. IP/lat/lon/zip dropped. */
export function hintMetaFromIpApi(data: unknown): Partial<HintMeta> {
  if (!data || typeof data !== "object") return {};
  const d = data as Record<string, unknown>;
  if (d.status !== "success") return {};
  const out: Partial<HintMeta> = {};
  const country = cleanHintText(d.country); if (country) { out.country = country; out.coarseArea = country; }
  const region = cleanHintText(d.regionName); if (region) out.region = region;
  const district = cleanHintText(d.district); if (district) out.district = district;
  const city = cleanHintText(d.city); if (city) out.city = city;
  const postcode = cleanHintText(d.zip); if (postcode && /^[A-Za-z0-9][A-Za-z0-9 -]{1,11}$/.test(postcode)) out.postcode = postcode;
  const isp = cleanHintText(d.isp); if (isp) out.isp = isp;
  if (typeof d.mobile === "boolean") out.mobile = d.mobile;
  if (typeof d.proxy === "boolean") out.proxy = d.proxy;
  if (typeof d.hosting === "boolean") out.hosting = d.hosting;
  if (out.mobile) out.networkType = "mobile-data";
  return out;
}

function senderIp(headers: { get(name: string): string | null }): string | null {
  const ip = headers.get("x-real-ip") || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  return /^[0-9a-fA-F:.]+$/.test(ip) && ip !== "::1" && !ip.startsWith("127.") ? ip : null;
}

/**
 * Send-time hint capture: header facts plus ip-api.com network/area facts.
 * The IP is used only for this server-side lookup and is never stored,
 * logged, or revealed. Free ip-api is HTTP-only (45/min, non-commercial);
 * set IP_API_KEY for the HTTPS pro endpoint. Failure keeps header facts.
 */
export async function hintMetaAtSend(
  headers: { get(name: string): string | null },
  fetchFn: typeof fetch = fetch,
  clientSignals?: unknown,
): Promise<HintMeta> {
  const client = sanitizeClientHintSignals(clientSignals);
  const headerMeta = hintMetaFromHeaders(headers);
  const meta = { ...headerMeta, ...client };
  // App from either side wins; otherwise the specific browser name wins
  // (client brands name Brave where the server UA only says Chrome).
  meta.openedFrom = preferOpenedFrom(headerMeta.openedFrom ?? "browser", client.openedFrom);
  const ip = senderIp(headers);
  if (!ip) return meta;
  const fields = "status,country,regionName,district,city,zip,isp,mobile,proxy,hosting";
  const key = process.env.IP_API_KEY;
  const url = key
    ? `https://pro.ip-api.com/json/${encodeURIComponent(ip)}?fields=${fields}&key=${encodeURIComponent(key)}`
    : `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=${fields}`;
  try {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return meta;
    const ipMeta = hintMetaFromIpApi(await res.json());
    return { ...meta, ...ipMeta, ...(client.networkType ? { networkType: client.networkType } : {}) };
  } catch {
    return meta;
  }
}

// ------------------------------------------------------------- hint result
export interface HintResult {
  /** True only when the sender stored allowHints === true for this letter. */
  allowed: boolean;
  /** Coarse fields, null where nothing was captured. Null when not allowed. */
  hints: { deviceClass: DeviceClass | null; phonePlatform?: PhonePlatform | null; openedFrom?: OpenedFrom | null; sentAt?: string | null; batteryPercent?: number | null; batteryCharging?: boolean | null; screenMode?: ScreenMode | null; writingSeconds?: number | null; erasedCount?: number | null; networkType: NetworkType | null; coarseArea: string | null; country?: string | null; region?: string | null; district?: string | null; city?: string | null; postcode?: string | null; isp?: string | null; timezone?: string | null; mobile?: boolean | null; proxy?: boolean | null; hosting?: boolean | null; deviceModel?: string | null } | null;
  /** How many of the optional, sender-consented fields actually have a value. */
  available: number;
}

/**
 * The one place a letter becomes a hint reveal. Missing allowHints means
 * the sender never consented under the disclosure (legacy letter), so it
 * is private. Sender identity fields are never read here.
 */
export function hintResult(letter: Pick<Letter, "allowHints" | "hintMeta" | "deviceModel">): HintResult {
  if (letter.allowHints !== true) return { allowed: false, hints: null, available: 0 };
  const meta = sanitizeHintMeta(letter.hintMeta ?? null);
  const deviceModel = normalizeDeviceModel(letter.deviceModel);
  const hints = {
    deviceClass: meta.deviceClass && meta.deviceClass !== "unknown" ? meta.deviceClass : null,
    phonePlatform: meta.phonePlatform ?? null, openedFrom: meta.openedFrom ?? null,
    sentAt: meta.sentAt ?? null, batteryPercent: meta.batteryPercent ?? null,
    batteryCharging: meta.batteryCharging ?? null, screenMode: meta.screenMode ?? null,
    writingSeconds: meta.writingSeconds ?? null, erasedCount: meta.erasedCount ?? null,
    networkType: meta.networkType ?? null,
    coarseArea: meta.coarseArea ?? null,
    country: meta.country ?? null,
    region: meta.region ?? null,
    district: meta.district ?? null,
    city: meta.city ?? null,
    postcode: meta.postcode ?? null,
    isp: meta.isp ?? null,
    mobile: meta.mobile ?? null,
    proxy: meta.proxy ?? null,
    hosting: meta.hosting ?? null,
    ...(deviceModel ? { deviceModel } : {}),
  };
  // False flags (not mobile / not proxy / not charging) are not a hint the
  // recipient can see, so they never make an otherwise empty reveal count.
  const available = Object.values(hints).filter((v) => v !== null && v !== false).length;
  return { allowed: true, hints, available };
}

export const FREE_HINT_DAYS = 30;
export interface HintEntitlement {
  freeUnlimited: boolean;
  accountCreatedAt: string | null;
  freeUntil: string | null;
}
/** Testing rule: first 30 days after account creation, hints are free and unlimited. */
export function hintEntitlement(accountCreatedAt: string | null | undefined, now: string = new Date().toISOString()): HintEntitlement {
  const created = accountCreatedAt ? Date.parse(accountCreatedAt) : NaN;
  const at = Date.parse(now);
  if (!Number.isFinite(created) || !Number.isFinite(at)) return { freeUnlimited: false, accountCreatedAt: accountCreatedAt ?? null, freeUntil: null };
  const freeUntilMs = created + FREE_HINT_DAYS * 24 * 60 * 60 * 1000;
  return { freeUnlimited: at < freeUntilMs, accountCreatedAt: new Date(created).toISOString(), freeUntil: new Date(freeUntilMs).toISOString() };
}

export type RevealPlan = "already" | "sender_private" | "unavailable" | "insufficient" | "spend" | "free";

/**
 * Decide a reveal before any money-like state changes. Consent is checked
 * before balance, so a private letter never spends and never pressures the
 * recipient to earn credits for nothing.
 */
export function planReveal(input: {
  letter: Pick<Letter, "allowHints" | "hintMeta">;
  balance: number;
  alreadyRevealed: boolean;
  config?: HintConfig;
  freeUnlimited?: boolean;
}): { plan: RevealPlan; cost: number; result: HintResult } {
  const cost = (input.config ?? hintConfig()).hintCost;
  const result = hintResult(input.letter);
  if (input.alreadyRevealed && result.allowed) return { plan: "already", cost: 0, result };
  if (!result.allowed) return { plan: "sender_private", cost: 0, result };
  if (result.available === 0) return { plan: "unavailable", cost: 0, result };
  if (input.freeUnlimited) return { plan: "free", cost: 0, result };
  if (input.balance < cost) return { plan: "insufficient", cost, result };
  return { plan: "spend", cost, result };
}

// ------------------------------------------------------------ credit state
export type LedgerKind = "signup" | "ad_reward" | "ad_reward_test" | "hint_spend";

export interface CreditAccount {
  userId: string;
  balance: number;
  signupGrantedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  delta: number;
  balanceAfter: number;
  kind: LedgerKind;
  letterId: string | null;
  providerEventId: string | null;
  note: string;
  createdAt: string;
}

export interface HintReveal {
  id: string;
  userId: string;
  letterId: string;
  createdAt: string;
}

export interface AdReward {
  id: string;
  userId: string;
  provider: string;
  providerEventId: string;
  credits: number;
  createdAt: string;
}

export interface HintState {
  accounts: CreditAccount[];
  ledger: LedgerEntry[];
  reveals: HintReveal[];
  adRewards: AdReward[];
}

export const emptyHintState = (): HintState => ({ accounts: [], ledger: [], reveals: [], adRewards: [] });

type IdGen = () => string;

/**
 * Grant the one-time free signup credits. Idempotent: an account that was
 * already granted (even if it has since spent down to zero) is never
 * granted again. Called lazily on first hint access, so existing accounts
 * get their free credits once too; the coordinator may also call
 * ensureHintAccount() from the register route.
 */
export function grantSignupCredits(
  state: HintState,
  userId: string,
  config: HintConfig = hintConfig(),
  now: string = new Date().toISOString(),
  newId: IdGen = randomUUID,
): { account: CreditAccount; granted: boolean; entry: LedgerEntry | null } {
  let account = state.accounts.find((a) => a.userId === userId);
  if (!account) {
    account = { userId, balance: 0, signupGrantedAt: null, createdAt: now, updatedAt: now };
    state.accounts.push(account);
  }
  if (account.signupGrantedAt) return { account, granted: false, entry: null };
  account.signupGrantedAt = now;
  account.balance += config.freeCredits;
  account.updatedAt = now;
  const entry: LedgerEntry = {
    id: newId(), userId, delta: config.freeCredits, balanceAfter: account.balance,
    kind: "signup", letterId: null, providerEventId: null,
    note: "Free credits for your new account", createdAt: now,
  };
  // A zero free-credit config still records the grant moment above, so
  // raising the config later does not retro-grant old accounts.
  if (config.freeCredits > 0) state.ledger.push(entry);
  return { account, granted: true, entry: config.freeCredits > 0 ? entry : null };
}

/**
 * Credit a verified rewarded ad. The provider event id is the idempotency
 * key: replaying the same completion never credits twice.
 */
export function applyAdReward(
  state: HintState,
  input: { userId: string; provider: string; providerEventId: string; credits: number; testMode?: boolean; config?: HintConfig },
  now: string = new Date().toISOString(),
  newId: IdGen = randomUUID,
): { account: CreditAccount; duplicate: boolean; entry: LedgerEntry | null } {
  const { account } = grantSignupCredits(state, input.userId, input.config ?? hintConfig(), now, newId);
  const seen = state.adRewards.some(
    (r) => r.provider === input.provider && r.providerEventId === input.providerEventId,
  );
  if (seen) return { account, duplicate: true, entry: null };
  state.adRewards.push({
    id: newId(), userId: input.userId, provider: input.provider,
    providerEventId: input.providerEventId, credits: input.credits, createdAt: now,
  });
  account.balance += input.credits;
  account.updatedAt = now;
  const entry: LedgerEntry = {
    id: newId(), userId: input.userId, delta: input.credits, balanceAfter: account.balance,
    kind: input.testMode ? "ad_reward_test" : "ad_reward", letterId: null,
    providerEventId: input.providerEventId,
    note: input.testMode ? "Local test grant (no real ad watched)" : "Rewarded ad",
    createdAt: now,
  };
  state.ledger.push(entry);
  return { account, duplicate: false, entry };
}

/**
 * Spend 1 credit to reveal one letter's hints. Mutates state only on an
 * actual spend; a second view of the same letter is free forever, and a
 * private or empty letter never spends.
 */
export function spendForHint(
  state: HintState,
  input: { userId: string; letter: Pick<Letter, "id" | "allowHints" | "hintMeta">; config?: HintConfig; accountCreatedAt?: string | null },
  now: string = new Date().toISOString(),
  newId: IdGen = randomUUID,
): { plan: RevealPlan; cost: number; balance: number; result: HintResult; entry: LedgerEntry | null } {
  const config = input.config ?? hintConfig();
  const { account } = grantSignupCredits(state, input.userId, config, now, newId);
  const alreadyRevealed = state.reveals.some(
    (r) => r.userId === input.userId && r.letterId === input.letter.id,
  );
  const entitlement = hintEntitlement(input.accountCreatedAt, now);
  const { plan, cost, result } = planReveal({
    letter: input.letter, balance: account.balance, alreadyRevealed, config,
    freeUnlimited: entitlement.freeUnlimited,
  });
  if (plan !== "spend" && plan !== "free") return { plan, cost, balance: account.balance, result, entry: null };
  state.reveals.push({ id: newId(), userId: input.userId, letterId: input.letter.id, createdAt: now });
  if (plan === "free") return { plan, cost: 0, balance: account.balance, result, entry: null };
  account.balance -= cost;
  account.updatedAt = now;
  const entry: LedgerEntry = {
    id: newId(), userId: input.userId, delta: -cost, balanceAfter: account.balance,
    kind: "hint_spend", letterId: input.letter.id, providerEventId: null,
    note: "Hint revealed for one letter", createdAt: now,
  };
  state.ledger.push(entry);
  return { plan, cost, balance: account.balance, result, entry };
}

export function historyFor(state: HintState, userId: string, limit = 50): LedgerEntry[] {
  return state.ledger
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.userId === userId)
    // Newest first; insertion order breaks same-millisecond ties.
    .sort((a, b) => b.entry.createdAt.localeCompare(a.entry.createdAt) || b.index - a.index)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

// -------------------------------------------------- rewarded ad verification
/**
 * Server-verified rewarded ads. The ad provider's server-side verification
 * (SSV) callback, or a small webhook the coordinator controls, signs each
 * completed reward as HMAC-SHA256(AD_REWARD_WEBHOOK_SECRET,
 * "<provider>:<providerEventId>:<userId>") and posts it to
 * POST /api/hints/earn. The browser can never mint this token, so a credit
 * is granted only after a completion the server can verify. Without the
 * secret configured, earning is honestly unavailable (501), never faked.
 */
export function adRewardToken(secret: string, provider: string, providerEventId: string, userId: string): string {
  return createHmac("sha256", secret).update(`${provider}:${providerEventId}:${userId}`).digest("hex");
}

export function verifyAdRewardToken(
  secret: string | undefined,
  provider: string,
  providerEventId: string,
  userId: string,
  presented: string | null | undefined,
): boolean {
  if (!secret || !presented) return false;
  const expected = Buffer.from(adRewardToken(secret, provider, providerEventId, userId), "hex");
  let actual: Buffer;
  try {
    actual = Buffer.from(presented.trim(), "hex");
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function adProviderConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.AD_REWARD_WEBHOOK_SECRET);
}

/** Fixed-window in-memory rate limiter (per server instance; honest limit). */
export function createHintRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string, now: number = Date.now()): { allowed: boolean; retryAfterMs: number } {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, retryAfterMs: windowMs - (now - recent[0]) };
      }
      recent.push(now);
      hits.set(key, recent);
      return { allowed: true, retryAfterMs: 0 };
    },
  };
}

// ------------------------------------------------------------------ storage
// Mirrors lib/store.ts modes: local JSON when DATABASE_URL is absent,
// Neon Postgres when it is set. Hint data lives in its own file/tables so
// this module never edits the main store.
export type HintMode = "local" | "neon";
export function hintMode(): HintMode {
  return process.env.DATABASE_URL ? "neon" : "local";
}
/**
 * Local test grants exist only in local demo mode outside production.
 * They are labelled as test grants in the ledger, the API response, and
 * the UI. Production never fakes a watched ad.
 */
export function isHintTestMode(): boolean {
  return hintMode() === "local" && process.env.NODE_ENV !== "production";
}

// -------------------------------------------------------------- local mode
const hintsPath = () => join(process.cwd(), ".data", "hints.json");
// Same serverless rule as lib/store.ts: read-only filesystem on Vercel,
// so demo hint state lives in memory (globalThis) and resets on cold start.
const isMemoryStore = () =>
  !process.env.DATABASE_URL &&
  (!!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
   process.env.LETTERSHARE_MEMORY_STORE === "1");
const g = globalThis as unknown as { __letterShareHints?: HintState; __letterShareHintsMemoryOnly?: boolean };
let localCache: HintState | null = null;

function loadLocal(): HintState {
  if (localCache) return localCache;
  if (g.__letterShareHints) { localCache = g.__letterShareHints; return localCache; }
  if (isMemoryStore()) {
    localCache = emptyHintState();
    g.__letterShareHints = localCache;
    return localCache;
  }
  const path = hintsPath();
  try {
    if (existsSync(path)) {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<HintState>;
      localCache = {
        accounts: parsed.accounts ?? [], ledger: parsed.ledger ?? [],
        reveals: parsed.reveals ?? [], adRewards: parsed.adRewards ?? [],
      };
    } else localCache = emptyHintState();
  } catch { localCache = emptyHintState(); }
  g.__letterShareHints = localCache;
  persistLocal();
  return localCache;
}
function persistLocal() {
  if (!localCache || isMemoryStore() || g.__letterShareHintsMemoryOnly) return;
  try {
    const path = hintsPath();
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(localCache, null, 2));
    renameSync(tmp, path);
  } catch { g.__letterShareHintsMemoryOnly = true; }
}
function mutateLocal<T>(fn: (state: HintState) => T): T {
  const state = loadLocal();
  const result = fn(state);
  persistLocal();
  return result;
}

// --------------------------------------------------------------- neon mode
// Shared pool + auto-migration from lib/db.ts. withTxn()/dbQuery() await
// ensureMigrated() first, so hint tables exist before any hint query and
// migration failure throws instead of degrading to local storage.
type Row = Record<string, any>;
const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));

async function dbQuery(sql: string, params: unknown[] = []): Promise<Row[]> {
  await ensureMigrated();
  return (await getPool().query(sql, params)).rows as Row[];
}

async function withTxn<T>(fn: (q: (sql: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>): Promise<T> {
  await ensureMigrated();
  const client = await getPool().connect();
  const q = async (sql: string, params: unknown[] = []): Promise<Row[]> =>
    (await client.query(sql, params)).rows as Row[];
  try {
    await q("BEGIN");
    const result = await fn(q);
    await q("COMMIT");
    return result;
  } catch (err) {
    await q("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

type Query = (sql: string, params?: unknown[]) => Promise<Row[]>;

/** Ensure the account row exists and the one-time free grant was applied. */
async function ensureAccountNeon(q: Query, userId: string, config: HintConfig): Promise<CreditAccount> {
  await q(
    `INSERT INTO credit_accounts (user_id, balance, signup_granted_at, created_at, updated_at)
     VALUES ($1, 0, NULL, now(), now()) ON CONFLICT (user_id) DO NOTHING`,
    [userId],
  );
  const rows = await q(`SELECT * FROM credit_accounts WHERE user_id = $1 FOR UPDATE`, [userId]);
  const row = rows[0];
  let balance = Number(row.balance);
  let grantedAt: string | null = row.signup_granted_at ? iso(row.signup_granted_at) : null;
  if (!grantedAt) {
    balance += config.freeCredits;
    const updated = await q(
      `UPDATE credit_accounts SET balance = $2, signup_granted_at = now(), updated_at = now()
       WHERE user_id = $1 RETURNING signup_granted_at`,
      [userId, balance],
    );
    grantedAt = iso(updated[0].signup_granted_at);
    if (config.freeCredits > 0) {
      await q(
        `INSERT INTO credit_ledger (id, user_id, delta, balance_after, kind, note, created_at)
         VALUES ($1,$2,$3,$4,'signup','Free credits for your new account',now())`,
        [randomUUID(), userId, config.freeCredits, balance],
      );
    }
  }
  return {
    userId, balance, signupGrantedAt: grantedAt,
    createdAt: iso(row.created_at), updatedAt: iso(row.updated_at),
  };
}

const mapLedger = (r: Row): LedgerEntry => ({
  id: r.id, userId: r.user_id, delta: Number(r.delta), balanceAfter: Number(r.balance_after),
  kind: r.kind, letterId: r.letter_id ?? null, providerEventId: r.provider_event_id ?? null,
  note: r.note ?? "", createdAt: iso(r.created_at),
});

// -------------------------------------------------------------- public API
export interface HintAccountView {
  entitlement: HintEntitlement;
  balance: number;
  history: LedgerEntry[];
  config: HintConfig;
  mode: HintMode;
  /** True when labelled local test grants are available (never production). */
  testMode: boolean;
  adProviderConfigured: boolean;
}

async function accountCreatedAt(userId: string, q?: Query): Promise<string | null> {
  if (hintMode() === "neon") {
    const rows = q
      ? await q(`SELECT created_at FROM "user" WHERE id = $1`, [userId])
      : await dbQuery(`SELECT created_at FROM "user" WHERE id = $1`, [userId]);
    return rows[0]?.created_at ? iso(rows[0].created_at) : null;
  }
  const store = await import("./store.ts");
  const user = await store.getUserById(userId);
  return user?.createdAt ?? null;
}

/** Balance + credit history, granting the free signup credits once. */
export async function getHintAccountView(userId: string): Promise<HintAccountView> {
  const config = hintConfig();
  const base = {
    config, mode: hintMode(), testMode: isHintTestMode(),
    adProviderConfigured: adProviderConfigured(),
  };
  if (hintMode() === "local") {
    const entitlement = hintEntitlement(await accountCreatedAt(userId));
    return mutateLocal((state) => {
      const { account } = grantSignupCredits(state, userId, config);
      return { ...base, entitlement, balance: account.balance, history: historyFor(state, userId) };
    });
  }
  return withTxn(async (q) => {
    const account = await ensureAccountNeon(q, userId, config);
    const entitlement = hintEntitlement(await accountCreatedAt(userId, q));
    const rows = await q(
      `SELECT * FROM credit_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [userId],
    );
    return { ...base, entitlement, balance: account.balance, history: rows.map(mapLedger) };
  });
}

/** Coordinator hook for the register route; safe to call more than once. */
export async function ensureHintAccount(userId: string): Promise<{ balance: number }> {
  const view = await getHintAccountView(userId);
  return { balance: view.balance };
}

export interface HintLetterStatus {
  letterId: string;
  allowHints: boolean;
  alreadyRevealed: boolean;
  /** Present only when already revealed and the sender allowed hints. */
  hints: HintResult["hints"];
  available: number;
}

async function loadLetter(letterId: string): Promise<Letter | null> {
  // Dynamic import keeps this module loadable by node --test for the pure
  // functions above (the store uses bundler-style extensionless imports).
  const store = await import("./store.ts");
  const letter = await store.getLetterById(letterId);
  if (!letter) return null;
  if (hintMode() === "neon" && letter.allowHints === undefined) {
    // Until the coordinator maps allow_hints/hint_meta in lib/store.ts,
    // read them directly. Missing columns mean no consent was stored.
    // No try/catch: with DATABASE_URL set, a DB/migration failure must
    // surface loudly, not masquerade as "no hint consent stored".
    const rows = await dbQuery(
      `SELECT allow_hints, hint_meta, device_model FROM letters WHERE id = $1`, [letterId],
    );
    if (rows[0]) {
      letter.allowHints = rows[0].allow_hints === true;
      letter.hintMeta = rows[0].hint_meta ?? null;
      letter.deviceModel = rows[0].device_model ?? null;
    } else {
      letter.allowHints = false;
      letter.hintMeta = null;
      letter.deviceModel = null;
    }
  }
  return letter;
}

async function hasRevealed(userId: string, letterId: string): Promise<boolean> {
  if (hintMode() === "local")
    return loadLocal().reveals.some((r) => r.userId === userId && r.letterId === letterId);
  const rows = await dbQuery(
    `SELECT id FROM hint_reveals WHERE user_id = $1 AND letter_id = $2`, [userId, letterId],
  );
  return rows.length > 0;
}

/** Hint status for one letter, or null when the viewer is not its recipient. */
export async function getHintLetterStatus(
  userId: string, letterId: string,
): Promise<HintLetterStatus | null> {
  const letter = await loadLetter(letterId);
  if (!letter || letter.recipientId !== userId || letter.status !== "delivered") return null;
  const result = hintResult(letter);
  const alreadyRevealed = result.allowed && (await hasRevealed(userId, letterId));
  return {
    letterId,
    allowHints: result.allowed,
    alreadyRevealed,
    hints: alreadyRevealed ? result.hints : null,
    available: result.available,
  };
}

export type RevealCode =
  | "revealed" | "already_revealed" | "sender_private"
  | "unavailable" | "insufficient_credits" | "not_found" | "not_recipient";

export interface RevealOutcome {
  entitlement: HintEntitlement;
  code: RevealCode;
  /** Credits actually spent by this call (0 or 1). */
  spent: number;
  balance: number;
  allowHints: boolean;
  hints: HintResult["hints"];
  available: number;
}

/**
 * Reveal hints for one letter. Recipient only. Consent is checked before
 * any spend; a private letter, an empty hint set, and a repeat view all
 * cost nothing.
 */
export async function revealHintForLetter(userId: string, letterId: string): Promise<RevealOutcome> {
  const config = hintConfig();
  const letter = await loadLetter(letterId);
  const view = await getHintAccountView(userId);
  if (!letter) return { entitlement: view.entitlement, code: "not_found", spent: 0, balance: view.balance, allowHints: false, hints: null, available: 0 };
  if (letter.recipientId !== userId)
    return { entitlement: view.entitlement, code: "not_recipient", spent: 0, balance: view.balance, allowHints: false, hints: null, available: 0 };
  if (letter.status !== "delivered")
    return { entitlement: view.entitlement, code: "not_found", spent: 0, balance: view.balance, allowHints: false, hints: null, available: 0 };

  const planToCode: Record<RevealPlan, RevealCode> = {
    already: "already_revealed", sender_private: "sender_private",
    unavailable: "unavailable", insufficient: "insufficient_credits", spend: "revealed", free: "revealed",
  };

  if (hintMode() === "local") {
    // Re-read the letter at spend time: consent/status may have changed
    // since the pre-check above. Local store objects are shared references,
    // and mutateLocal is synchronous, so this is the current stored state.
    const fresh = await loadLetter(letterId);
    if (!fresh || fresh.recipientId !== userId || fresh.status !== "delivered")
      return { entitlement: view.entitlement, code: "not_found", spent: 0, balance: view.balance, allowHints: false, hints: null, available: 0 };
    return mutateLocal((state) => {
      const out = spendForHint(state, { userId, letter: fresh, config, accountCreatedAt: view.entitlement.accountCreatedAt });
      return {
        entitlement: view.entitlement,
        code: planToCode[out.plan], spent: out.plan === "spend" ? out.cost : 0,
        balance: out.balance, allowHints: out.result.allowed,
        hints: out.plan === "spend" || out.plan === "free" || out.plan === "already" ? out.result.hints : null,
        available: out.result.available,
      };
    });
  }

  return withTxn(async (q) => {
    const account = await ensureAccountNeon(q, userId, config);
    const entitlement = hintEntitlement(await accountCreatedAt(userId, q));
    // Recheck consent + status INSIDE the spend transaction, row-locked:
    // a letter hidden / hints turned off after the pre-check must not spend.
    const letterRows = await q(
      `SELECT recipient_id, status, allow_hints, hint_meta, device_model FROM letters WHERE id = $1 FOR UPDATE`, [letterId],
    );
    const row = letterRows[0];
    if (!row || row.recipient_id !== userId || row.status !== "delivered")
      return { entitlement, code: "not_found" as RevealCode, spent: 0, balance: account.balance, allowHints: false, hints: null, available: 0 };
    const freshLetter = { id: letterId, allowHints: row.allow_hints === true, hintMeta: row.hint_meta ?? null, deviceModel: row.device_model ?? null };
    const revealRows = await q(
      `SELECT id FROM hint_reveals WHERE user_id = $1 AND letter_id = $2`, [userId, letterId],
    );
    const { plan, cost, result } = planReveal({
      letter: freshLetter, balance: account.balance, alreadyRevealed: revealRows.length > 0, config,
      freeUnlimited: entitlement.freeUnlimited,
    });
    let balance = account.balance;
    let spent = 0;
    if (plan === "spend" || plan === "free") {
      const inserted = await q(
        `INSERT INTO hint_reveals (id, user_id, letter_id, created_at) VALUES ($1,$2,$3,now())
         ON CONFLICT (user_id, letter_id) DO NOTHING RETURNING id`,
        [randomUUID(), userId, letterId],
      );
      if (inserted.length > 0 && plan === "spend") {
        balance -= cost;
        spent = cost;
        await q(
          `UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1`,
          [userId, balance],
        );
        await q(
          `INSERT INTO credit_ledger (id, user_id, delta, balance_after, kind, letter_id, note, created_at)
           VALUES ($1,$2,$3,$4,'hint_spend',$5,'Hint revealed for one letter',now())`,
          [randomUUID(), userId, -cost, balance, letterId],
        );
      }
    }
    return {
      entitlement,
      code: spent > 0 || plan === "free" ? "revealed" : plan === "spend" ? "already_revealed" : planToCode[plan],
      spent, balance, allowHints: result.allowed,
      hints: plan === "spend" || plan === "free" || plan === "already" ? result.hints : null,
      available: result.available,
    };
  });
}

export interface EarnOutcome {
  balance: number;
  credits: number;
  duplicate: boolean;
  testMode: boolean;
}

/**
 * Credit one rewarded-ad completion. Callers must verify the completion
 * first (verifyAdRewardToken); this only records it, idempotently by
 * provider event id. Test grants are labelled and local-only.
 */
export async function earnHintCredit(
  userId: string,
  input: { provider: string; providerEventId: string; testMode?: boolean },
): Promise<EarnOutcome> {
  const config = hintConfig();
  const credits = config.adCredits;
  if (hintMode() === "local") {
    return mutateLocal((state) => {
      const out = applyAdReward(state, { userId, ...input, credits, config });
      return { balance: out.account.balance, credits: out.duplicate ? 0 : credits, duplicate: out.duplicate, testMode: !!input.testMode };
    });
  }
  return withTxn(async (q) => {
    const account = await ensureAccountNeon(q, userId, config);
    const inserted = await q(
      `INSERT INTO ad_rewards (id, user_id, provider, provider_event_id, credits, created_at)
       VALUES ($1,$2,$3,$4,$5,now()) ON CONFLICT (provider, provider_event_id) DO NOTHING RETURNING id`,
      [randomUUID(), userId, input.provider, input.providerEventId, credits],
    );
    if (inserted.length === 0)
      return { balance: account.balance, credits: 0, duplicate: true, testMode: !!input.testMode };
    const balance = account.balance + credits;
    await q(`UPDATE credit_accounts SET balance = $2, updated_at = now() WHERE user_id = $1`, [userId, balance]);
    await q(
      `INSERT INTO credit_ledger (id, user_id, delta, balance_after, kind, provider_event_id, note, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,now())`,
      [randomUUID(), userId, credits, balance,
       input.testMode ? "ad_reward_test" : "ad_reward", input.providerEventId,
       input.testMode ? "Local test grant (no real ad watched)" : "Rewarded ad"],
    );
    return { balance, credits, duplicate: false, testMode: !!input.testMode };
  });
}
