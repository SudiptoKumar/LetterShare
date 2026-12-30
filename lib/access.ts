// Pure letter-access rules. No I/O, so node --test can load this directly.
// The critical invariant: a null viewer is never the sender/recipient, even
// when senderId/recipientId is also null (guest-sent letter). Identity
// comparisons must always require a non-null user id first.
import { createHash, randomBytes } from "node:crypto";
import type { Letter } from "./types";

type LetterAccessFields = Pick<
  Letter, "status" | "visibility" | "senderId" | "recipientId" | "shareToken" | "receiptToken" | "deletedFor"
>;

export function isParticipant(letter: Pick<Letter, "senderId" | "recipientId">, userId: string | null | undefined): boolean {
  return !!userId && (userId === letter.senderId || userId === letter.recipientId);
}

export function isDeletedFor(letter: Pick<Letter, "deletedFor">, userId: string | null | undefined): boolean {
  return !!userId && Array.isArray(letter.deletedFor) && letter.deletedFor.includes(userId);
}

/**
 * Who may read a letter body.
 * - deleted (global): nobody through the letter API (admin reports are separate).
 * - hidden: only the signed-in sender (so they can see it was hidden); no
 *   share/receipt/recipient/public access.
 * - draft: only the signed-in sender.
 * - trashed for this viewer (deletedFor): not readable until restored.
 * - public + published: anyone.
 * - private delivered: signed-in sender/recipient, or holder of the current
 *   (non-revoked) share token, or holder of the receipt token.
 */
export function canReadLetter(
  letter: LetterAccessFields,
  userId: string | null | undefined,
  shareToken?: string | null,
  receiptToken?: string | null,
): boolean {
  if (letter.status === "deleted") return false;
  if (isDeletedFor(letter, userId)) return false;
  if (letter.status === "hidden" || letter.status === "draft")
    return !!userId && userId === letter.senderId;
  if (letter.visibility === "public" && letter.status === "published") return true;
  if (isParticipant(letter, userId)) return true;
  if (shareToken && letter.shareToken && shareToken === letter.shareToken) return true;
  if (receiptToken && letter.receiptToken && receiptToken === letter.receiptToken) return true;
  return false;
}

/** Back-compat name used by the audit task / older call sites. */
export const canRead = canReadLetter;

/** Interactions (comment/react/save/report/reply) need a live, readable letter. */
export function canInteract(letter: LetterAccessFields): boolean {
  return letter.status === "published" || letter.status === "delivered";
}

// ------------------------------------------------------------- client key
/**
 * Opaque key for blocking / rate-limiting a guest sender. Salted hash only.
 * Secret: LETTERSHARE_CLIENT_KEY_SECRET. With it unset, a random per-process ephemeral secret is used (labelled via
 * clientKeySecretSource / health): keys reset on restart and differ per
 * instance, so guest blocks may not survive - never a hardcoded salt that
 * anyone could reproduce from the source.
 */
const g = globalThis as unknown as { __letterShareClientKeySecret?: string };
export function clientKeySecretSource(): "env" | "ephemeral-process" {
  return process.env.LETTERSHARE_CLIENT_KEY_SECRET
    ? "env" : "ephemeral-process";
}
function clientKeySecret(): string {
  const fromEnv = process.env.LETTERSHARE_CLIENT_KEY_SECRET;
  if (fromEnv) return fromEnv;
  if (!g.__letterShareClientKeySecret) g.__letterShareClientKeySecret = randomBytes(32).toString("hex");
  return g.__letterShareClientKeySecret;
}
export function clientKey(req: Request): string {
  // Prefer the platform-set x-real-ip; XFF is only a fallback and must be
  // overwritten by the deployment proxy (Vercel does) to be trustworthy.
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = req.headers.get("x-real-ip") || forwarded || "local";
  return createHash("sha256").update(`${clientKeySecret()}:${ip}`).digest("hex").slice(0, 32);
}

// ------------------------------------------------------------ rate limits
export interface RateLimitResultLike {
  allowed: boolean; retryAfterMs: number; remaining: number; limit: number;
  resetAt: number; backend: "neon" | "memory";
}
/** 429 with standard rate-limit headers; body keeps retryAfterMs for the UI. */
export function tooManyRequests(message: string, limit: RateLimitResultLike): Response {
  return new Response(
    JSON.stringify({ error: message, retryAfterMs: limit.retryAfterMs, rateLimitBackend: limit.backend }),
    {
      status: 429,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "retry-after": String(Math.max(1, Math.ceil(limit.retryAfterMs / 1000))),
        "x-ratelimit-limit": String(limit.limit),
        "x-ratelimit-remaining": String(limit.remaining),
        "x-ratelimit-reset": String(Math.floor(limit.resetAt / 1000)),
        "x-ratelimit-backend": limit.backend,
      },
    },
  );
}
export function rateLimitHeaders(limit: RateLimitResultLike): Record<string, string> {
  return {
    "x-ratelimit-limit": String(limit.limit),
    "x-ratelimit-remaining": String(limit.remaining),
    "x-ratelimit-reset": String(Math.floor(limit.resetAt / 1000)),
    "x-ratelimit-backend": limit.backend,
  };
}
