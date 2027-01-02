// Pure validation / safety logic. No I/O, no framework imports, so it can be
// unit-tested directly with `node --test` (Node strips the types).
import type { Identity, Letter, LetterFontId, LetterTheme, PublicProfile, ReplayEvent, Visibility } from "./types";
import { ensureFinal, normalizeReplayEvents, replayDuration, REPLAY_EVENTS_MAX } from "./replay.ts";

// Kept in sync with LETTER_THEMES in lib/types.ts (duplicated so this module
// has no runtime imports and node --test can load it directly).
const LETTER_THEMES: readonly LetterTheme[] = ["classic","inland","alpana","shapla","monsoon","midnight","love","ruled","torn","airmail","cream","yellow","eid","birthday","thanks","sorry","congrats"];
// Kept in sync with LETTER_FONT_IDS in lib/types.ts (composer font ids).
export const LETTER_FONT_IDS: readonly LetterFontId[] = ["galada", "caveat", "kalam", "serif"];
export function validateThemeId(raw: unknown): LetterTheme {
  return (LETTER_THEMES as readonly string[]).includes(String(raw)) ? (raw as LetterTheme) : "classic";
}
export function validateFontId(raw: unknown): LetterFontId {
  return (LETTER_FONT_IDS as readonly string[]).includes(String(raw)) ? (raw as LetterFontId) : "galada";
}
/** Desired-state boolean for idempotent toggles; null = legacy toggle. */
export function desiredState(body: Record<string, unknown>): boolean | null {
  for (const k of ["active", "desired", "saved", "value"]) if (typeof body[k] === "boolean") return body[k] as boolean;
  return null;
}

export const LIMITS = {
  usernameMin: 3,
  usernameMax: 30,
  displayNameMax: 60,
  bioMax: 280,
  subjectMax: 120,
  bodyMax: 6000,
  commentMax: 1000,
  messageMax: 2000,
  reportReasonMax: 500,
  replayEventsMax: REPLAY_EVENTS_MAX,
  tagsMax: 5,
} as const;

export const RESERVED_USERNAMES = new Set([
  "admin", "api", "app", "help", "support", "lettershare", "letter-share",
  "mailbox", "inbox", "sent", "drafts", "write", "compose", "people",
  "messages", "notifications", "settings", "login", "register", "share",
  "letter", "letters", "public", "about", "privacy", "terms", "safety",
  "signin","feed","profile","auth","stamps","claim","check-email","action","opengraph-image","twitter-image","icon","manifest","robots","sitemap",
]);

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOKEN_RE = /^[A-Za-z0-9_-]{32,}$/;

export function isValidToken(token: unknown): boolean {
  return typeof token === "string" && TOKEN_RE.test(token);
}

export const AVATAR_MAX_BYTES = 256 * 1024;
const AVATAR_TYPES: Record<string, number[][]> = {
  "image/png": [[0x89,0x50,0x4e,0x47]], "image/jpeg": [[0xff,0xd8,0xff]],
  "image/webp": [[0x52,0x49,0x46,0x46]], "image/gif": [[0x47,0x49,0x46,0x38]],
};
/**
 * Avatar upload validation. Only a small raster data URL is accepted; the
 * decoded magic bytes must match the declared type, so an SVG/HTML payload
 * cannot be stored and later rendered as an avatar. Storage is the profile
 * avatar_url column (local JSON / Neon TEXT) - honest, no object store.
 */
export function validateAvatarDataUrl(raw: unknown): { ok: boolean; value: string | null; error?: string; bytes?: number } {
  if (raw === null) return { ok: true, value: null, bytes: 0 };
  if (typeof raw !== "string") return { ok: false, value: null, error: "Send the avatar as an image data URL." };
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(raw.trim());
  if (!m) return { ok: false, value: null, error: "Avatar must be a PNG, JPEG, WebP or GIF image." };
  const b64 = m[2].replace(/\s/g, "");
  if (b64.length % 4 !== 0) return { ok: false, value: null, error: "Avatar image data is damaged." };
  const bytes = Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
  if (bytes <= 0 || bytes > AVATAR_MAX_BYTES)
    return { ok: false, value: null, error: `Avatar image must be at most ${Math.floor(AVATAR_MAX_BYTES/1024)} KB. Crop or shrink it first.` };
  // Decode only the header for the magic-byte check (atob is global in Node 16+).
  let head: number[] = [];
  try { head = [...atob(b64.slice(0, 16))].map((c) => c.charCodeAt(0)); } catch { return { ok: false, value: null, error: "Avatar image data is damaged." }; }
  const magicOk = (AVATAR_TYPES[m[1]] ?? []).some((sig) => sig.every((b, i) => head[i] === b));
  if (!magicOk) return { ok: false, value: null, error: "Avatar file contents do not match its image type." };
  return { ok: true, value: `data:${m[1]};base64,${b64}`, bytes };
}

export function normalizeUsername(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase().replace(/^@+/, "").replace(/\s+/g, "") : "";
}
export function validateUsername(raw: unknown): { ok: boolean; value: string; error?: string } {
  const value = normalizeUsername(raw);
  if (value.length < LIMITS.usernameMin || value.length > LIMITS.usernameMax)
    return { ok: false, value, error: "Username must be 3-30 characters." };
  if (!USERNAME_RE.test(value))
    return { ok: false, value, error: "Username may use lowercase letters, numbers, dot, dash and underscore." };
  if (RESERVED_USERNAMES.has(value))
    return { ok: false, value, error: "That username is reserved." };
  return { ok: true, value };
}

export function validateEmail(raw: unknown): { ok: boolean; value: string; error?: string } {
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(value) || value.length > 254)
    return { ok: false, value, error: "Enter a valid email address." };
  return { ok: true, value };
}

export function validatePassword(raw: unknown): { ok: boolean; error?: string } {
  if (typeof raw !== "string" || raw.length < 8)
    return { ok: false, error: "Password must be at least 8 characters." };
  if (raw.length > 200) return { ok: false, error: "Password is too long." };
  return { ok: true };
}

/**
 * Store plain text only. Removes tags (and script/style bodies), decodes the
 * few entities a paste might carry, and normalises whitespace. Rendering is
 * then safe as text; clients must still render as text, never as HTML.
 */
export function stripHtml(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Small owner-toggleable abuse filter (English + Bangla). Deliberately short:
// it catches obvious abuse, it is not a moderation system. Owners can turn it
// off; reporting and blocking remain available either way.
export const ABUSE_WORDS: readonly string[] = [
  "fuck", "fucking", "bitch", "bastard", "asshole", "whore", "slut",
  "harami", "khanki", "magi", "baler",
  "হারামি", "খানকি", "মাগি", "বালের", "চোদা", "শালা কুত্তা",
];

function normaliseForFilter(text: string): string {
  return text
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/0/g, "o")
    .replace(/1|!/g, "i")
    .replace(/3/g, "e")
    .replace(/[^a-z\u0980-\u09FF\s]/g, " ");
}

export function containsAbuse(text: string): boolean {
  const normalised = ` ${normaliseForFilter(text).replace(/\s+/g, " ")} `;
  return ABUSE_WORDS.some((word) => {
    const w = normaliseForFilter(word).trim();
    // Latin words match on word boundaries; Bangla matches as a substring
    // because suffixes attach directly to the stem.
    return /[a-z]/.test(w) ? normalised.includes(` ${w} `) : normalised.includes(w);
  });
}

export function validateReplayEvents(raw: unknown): ReplayEvent[] {
  // Exact text: never trim an insert, or typed spaces vanish and playback
  // runs words together. Only NUL bytes and complete tags are removed,
  // matching how the stored letter body itself is sanitised.
  return normalizeReplayEvents(raw, (s) => s.replace(/\u0000/g, "").replace(/<[^>]*>/g, ""));
}

export interface LetterInput {
  visibility: Visibility;
  recipientUsername: string | null;
  subject: string;
  salutation: string | null;
  body: string;
  signOff: string | null;
  theme: LetterTheme;
  fontId: LetterFontId;
  /** Stamp choice: a stamp id, or "random" (default). Resolved at send. */
  stampId: string;
  identity: Identity;
  replyAllowed: boolean;
  allowHints: boolean;
  replayEnabled: boolean;
  replayEvents: ReplayEvent[];
  tags: string[];
  draft: boolean;
}

export function validateLetterInput(
  raw: Record<string, unknown>,
): { ok: boolean; errors: string[]; value: LetterInput } {
  const errors: string[] = [];
  const visibility: Visibility = raw.visibility === "public" ? "public" : "private";
  const draft = raw.draft === true;
  const body = stripHtml(raw.body);
  const subject = stripHtml(raw.subject).slice(0, LIMITS.subjectMax);
  if (!draft && body.length === 0) errors.push("Write something in the letter first.");
  if (body.length > LIMITS.bodyMax) errors.push(`Letter is too long (max ${LIMITS.bodyMax} characters).`);

  let recipientUsername: string | null = null;
  if (visibility === "private" && !draft) {
    const check = validateUsername(raw.recipientUsername);
    // Recipient may be a seeded/reserved name (e.g. the local demo admin),
    // so only the shape is enforced here, not the reserved list.
    if (!check.value || !USERNAME_RE.test(check.value)) errors.push("Choose who this letter is for.");
    else recipientUsername = check.value;
  } else if (typeof raw.recipientUsername === "string" && raw.recipientUsername.trim()) {
    recipientUsername = raw.recipientUsername.trim().toLowerCase();
  }

  const theme = validateThemeId(raw.themeId ?? raw.theme);
  const identity: Identity = raw.identity === "visible" ? "visible" : "anonymous";
  const replayEnabled = raw.replayEnabled === true;
  const capturedReplay = replayEnabled ? validateReplayEvents(raw.replayEvents) : [];
  const tags = Array.isArray(raw.tags)
    ? [...new Set(raw.tags.map((t) => stripHtml(t).toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, LIMITS.tagsMax)
    : [];

  return {
    ok: errors.length === 0,
    errors,
    value: {
      visibility,
      recipientUsername,
      subject,
      salutation: stripHtml(raw.salutation).slice(0, 120) || null,
      body,
      signOff: stripHtml(raw.signOff).slice(0, 120) || null,
      theme,
      fontId: validateFontId(raw.fontId ?? raw.font),
      stampId: typeof raw.stampId === "string" && raw.stampId.trim() ? raw.stampId.trim().slice(0, 64) : "random",
      identity,
      replyAllowed: raw.replyAllowed !== false,
      allowHints: raw.allowHints === true,
      replayEnabled,
      // Playback must end on the exact stored subject/body, even if capture
      // missed an edit or the stored text was trimmed.
      replayEvents: replayEnabled
        ? ensureFinal(capturedReplay, body, subject, replayDuration(capturedReplay), stripHtml(raw.salutation).slice(0, 120))
        : [],
      tags,
      draft,
    },
  };
}

export interface RedactOptions {
  viewerId?: string | null;
  /** Sender's public profile, attached only when identity is visible. */
  senderProfile?: PublicProfile | null;
  recipientProfile?: PublicProfile | null;
  /** Include the share token (only for the sender/recipient who may share). */
  includeShareToken?: boolean;
  /** Include the receipt token (only in the direct response to the sender). */
  includeReceiptToken?: boolean;
}

/**
 * The one place a stored Letter becomes a client-safe letter.
 * - Anonymous letters never carry senderId or a sender profile.
 * - senderKey is never exposed to anyone.
 * - receiptToken only when explicitly requested for the sender.
 * - replay events only when the sender enabled replay for this letter.
 */
export function redactLetterForRecipient(letter: Letter, opts: RedactOptions = {}) {
  const isSender = !!opts.viewerId && opts.viewerId === letter.senderId;
  const visible = letter.identity === "visible";
  return {
    id: letter.id,
    visibility: letter.visibility,
    subject: letter.subject,
    salutation: letter.salutation ?? null,
    body: letter.body,
    signOff: letter.signOff ?? null,
    theme: letter.theme,
    fontId: validateFontId(letter.fontId),
    font: validateFontId(letter.fontId),
    stampId: letter.stampId ?? null,
    deletedForMe: !!opts.viewerId && Array.isArray(letter.deletedFor) && letter.deletedFor.includes(opts.viewerId),
    identity: letter.identity,
    replyAllowed: letter.replyAllowed,
    allowHints: letter.allowHints === true,
    replayEnabled: letter.replayEnabled,
    replayEvents: letter.replayEnabled ? letter.replayEvents : [],
    status: letter.status,
    tags: letter.tags,
    views: letter.views,
    shareCount: Number(letter.shareCount ?? 0),
    readAt: letter.readAt,
    createdAt: letter.createdAt,
    updatedAt: letter.updatedAt,
    isMine: isSender,
    sender: visible && opts.senderProfile ? opts.senderProfile : null,
    recipient: opts.recipientProfile ?? null,
    ...(opts.includeShareToken || isSender ? { shareToken: letter.shareToken } : {}),
    ...(opts.includeReceiptToken ? { receiptToken: letter.receiptToken } : {}),
  };
}

export type SafeLetter = ReturnType<typeof redactLetterForRecipient>;

/** Fixed-window in-memory rate limiter (per server instance; honest limit). */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string, now: number = Date.now()): { allowed: boolean; retryAfterMs: number; remaining: number; limit: number; resetAt: number } {
      const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, retryAfterMs: windowMs - (now - recent[0]), remaining: 0, limit, resetAt: recent[0] + windowMs };
      }
      recent.push(now);
      hits.set(key, recent);
      return { allowed: true, retryAfterMs: 0, remaining: Math.max(0, limit - recent.length), limit, resetAt: recent[0] + windowMs };
    },
  };
}
