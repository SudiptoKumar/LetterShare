// Letter Share session cookie (httpOnly) plus the temporary legacy
// email/password login (scrypt hashes) used only until Firebase env
// values are set. Production login is Firebase Auth: the browser signs
// in with Firebase, POST /api/auth/firebase verifies the ID token and
// issues this same session cookie. Visible identity always comes from
// the session profile, never from client-supplied names.
//
// Server-only module.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Profile, PublicProfile, User } from "./types";
import {
  createSessionRecord, deleteSessionByTokenHash, getProfileByUserId,
  getSessionByTokenHash, getUserById, newId, requireDb, storageStatus,
} from "./store";

const scryptAsync = promisify(scrypt);
export const SESSION_COOKIE = "ls_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = (await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await createSessionRecord({
    id: newId(),
    tokenHash: tokenHash(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString(),
    createdAt: new Date().toISOString(),
  });
  return token;
}

export async function destroySession(token: string | null): Promise<void> {
  if (token) await deleteSessionByTokenHash(tokenHash(token));
}

export function sessionCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86_400}${secure}`;
}
export function clearCookieHeader(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function tokenFromRequest(req: Request): string | null {
  const cookie = req.headers.get("cookie") ?? "";
  for (const part of cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return rest.join("=") || null;
  }
  return null;
}

export interface SessionUser { user: User; profile: Profile }

export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const token = tokenFromRequest(req);
  if (!token) return null;
  const session = await getSessionByTokenHash(tokenHash(token));
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) return null;
  const user = await getUserById(session.userId);
  if (!user) return null;
  const profile = await getProfileByUserId(user.id);
  if (!profile) return null;
  return { user, profile };
}

export { clientKey, clientKeySecretSource } from "./access";

export function publicProfile(profile: Profile): PublicProfile {
  return {
    userId: profile.userId,
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    avatarId: profile.avatarId ?? null,
    mailboxPaused: profile.mailboxPaused,
    updatedAt: profile.updatedAt,
  };
}

/** Safe self view: includes role and settings, never the password hash. */
export function selfView(session: SessionUser) {
  return {
    user: { id: session.user.id, email: session.user.email, role: session.user.role },
    profile: {
      ...publicProfile(session.profile),
      filterEnabled: session.profile.filterEnabled,
      allowMessages: session.profile.allowMessages,
      previousUsernames: session.profile.previousUsernames ?? [],
      usernameChangedAt: session.profile.usernameChangedAt ?? null,
    },
  };
}

// ------------------------------------------------------------- route helpers
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}
export function apiError(message: string, status: number, extra: Record<string, unknown> = {}): Response {
  return json({ error: message, ...extra }, status);
}
export { tooManyRequests, rateLimitHeaders } from "./access";
/**
 * Honest storage gate: when LETTERSHARE_REQUIRE_DB=1 and no DATABASE_URL is
 * configured, APIs fail 503 instead of silently serving demo memory.
 * Returns null when the request may proceed.
 */
export function storageGuard(): Response | null {
  const status = storageStatus();
  if (requireDb() && status.mode === "local")
    return apiError(
      "Production storage is required (LETTERSHARE_REQUIRE_DB=1) but DATABASE_URL is not configured. Nothing was read or written.",
      503, { code: "database_required", storage: status.storage });
  return null;
}
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Honest unavailable-integration response. */
export function notConfigured(feature: string, missing: string[]): Response {
  return apiError(
    `${feature} is not available yet. It needs ${missing.join(", ")} configured on the server (see .env.example). Nothing was sent or changed.`,
    501,
    { code: "not_configured", missing },
  );
}
