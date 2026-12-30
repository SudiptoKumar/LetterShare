import {
  apiError, clientKey, createSession, hashPassword, json, readJson, selfView,
  sessionCookieHeader, storageGuard, tooManyRequests,
} from "@/lib/auth";
import { checkRateLimit, createUser, newId, StoreConflictError } from "@/lib/store";
import { stripHtml, validateEmail, validatePassword, validateUsername, LIMITS } from "@/lib/validate";
import type { Profile, User } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const limit = await checkRateLimit(`register:${clientKey(req)}`, 10, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many accounts created from here. Please wait a little.", limit);
  const body = await readJson(req);
  const email = validateEmail(body.email);
  if (!email.ok) return apiError(email.error!, 400);
  const password = validatePassword(body.password);
  if (!password.ok) return apiError(password.error!, 400);
  const username = validateUsername(body.username);
  if (!username.ok) return apiError(username.error!, 400);
  const displayName = stripHtml(body.displayName).slice(0, LIMITS.displayNameMax) || username.value;

  // Uniqueness (email + current/previous username) is checked atomically
  // inside createUser's transaction; no check-then-act race here.
  const now = new Date().toISOString();
  const user: User = {
    id: newId(), email: email.value,
    passwordHash: await hashPassword(String(body.password)),
    role: "user", createdAt: now,
  };
  const profile: Profile = {
    userId: user.id, username: username.value, displayName, bio: "", avatarUrl: null,
    mailboxPaused: false, filterEnabled: true, allowMessages: true,
    createdAt: now, updatedAt: now,
  };
  try {
    await createUser(user, profile);
  } catch (err) {
    if (err instanceof StoreConflictError) return apiError(err.message, 409, { code: err.code });
    throw err;
  }
  const token = await createSession(user.id);
  return json(selfView({ user, profile }), 201, { "set-cookie": sessionCookieHeader(token) });
}
