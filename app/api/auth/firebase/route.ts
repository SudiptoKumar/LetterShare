import {
  apiError, clientKey, createSession, json, readJson, selfView,
  sessionCookieHeader, storageGuard, tooManyRequests,
} from "@/lib/auth";
import {
  decideFirebaseMapping, firebaseProjectId, FirebaseTokenError,
  verifyFirebaseIdToken,
} from "@/lib/firebase-token";
import {
  checkRateLimit, createProfile, createUser, getProfileByUserId, getUserByEmail,
  getUserByFirebaseUid, getUserById, linkFirebaseUid, newId, StoreConflictError,
} from "@/lib/store";
import { stripHtml, validateUsername, LIMITS } from "@/lib/validate";
import type { Profile, User } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Exchange a verified Firebase ID token for the Letter Share session cookie.
 * Firebase proves who you are; Neon keeps the account, profile and letters.
 *
 * Body: { idToken, username?, displayName? }
 * - Known firebase uid (or verified same-email account to link): session.
 * - New identity without a username: { needsUsername: true, email, name }
 *   and no session yet. The client re-sends a fresh ID token with the
 *   chosen username to claim the mailbox and get the session.
 */
export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const projectId = firebaseProjectId();
  if (!projectId)
    return apiError(
      "Firebase sign-in is not set up on the server yet (FIREBASE_PROJECT_ID missing). Nothing was changed.",
      501, { code: "firebase_not_configured", missing: ["FIREBASE_PROJECT_ID"] });
  const limit = await checkRateLimit(`firebase-auth:${clientKey(req)}`, 20, 15 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many sign-in attempts. Wait a few minutes and try again.", limit);

  const body = await readJson(req);
  let claims;
  try {
    claims = await verifyFirebaseIdToken(body.idToken, { projectId });
  } catch (err) {
    if (err instanceof FirebaseTokenError)
      return apiError(err.message, err.code === "jwks_unavailable" ? 503 : 401, { code: err.code });
    throw err;
  }

  try {
    const byUid = await getUserByFirebaseUid(claims.sub);
    const byEmail = byUid ? null : await getUserByEmail(claims.email);
    const decision = decideFirebaseMapping({ claims, byUid, byEmail });
    if (decision.action === "reject")
      return apiError(decision.message, decision.code === "email_unverified" ? 403 : 409, { code: decision.code });

    if (decision.action === "signin" || decision.action === "link") {
      const user = decision.action === "link"
        ? await linkFirebaseUid(decision.userId, claims.sub, claims.emailVerified)
        : await getUserById(decision.userId);
      if (!user) return apiError("This account could not be loaded. Please sign in again.", 500);
      let profile = await getProfileByUserId(user.id);
      if (!profile) {
        const wanted = validateUsername(body.username);
        if (!wanted.ok) {
          if (body.username == null || body.username === "")
            return json({ needsUsername: true, email: claims.email, name: claims.name });
          return apiError(wanted.error!, 400);
        }
        const now = new Date().toISOString();
        profile = await createProfile({
          userId: user.id, username: wanted.value,
          displayName: stripHtml(body.displayName).slice(0, LIMITS.displayNameMax) ||
            (claims.name ? stripHtml(claims.name).slice(0, LIMITS.displayNameMax) : "") || wanted.value,
          bio: "", avatarUrl: null, mailboxPaused: false, filterEnabled: true,
          allowMessages: true, createdAt: now, updatedAt: now,
        });
      }
      const token = await createSession(user.id);
      return json(selfView({ user, profile }), 200, { "set-cookie": sessionCookieHeader(token) });
    }

    // New identity: claim a username, then create Neon user + profile.
    const username = validateUsername(body.username);
    if (!username.ok) {
      if (body.username == null || body.username === "")
        return json({ needsUsername: true, email: claims.email, name: claims.name });
      return apiError(username.error!, 400);
    }
    const displayName =
      stripHtml(body.displayName).slice(0, LIMITS.displayNameMax) ||
      (claims.name ? stripHtml(claims.name).slice(0, LIMITS.displayNameMax) : "") ||
      username.value;
    const now = new Date().toISOString();
    const user: User = {
      id: newId(), email: claims.email, passwordHash: "",
      firebaseUid: claims.sub, emailVerified: claims.emailVerified,
      role: "user", createdAt: now,
    };
    const profile: Profile = {
      userId: user.id, username: username.value, displayName, bio: "",
      avatarUrl: null, mailboxPaused: false, filterEnabled: true,
      allowMessages: true, createdAt: now, updatedAt: now,
    };
    await createUser(user, profile);
    const token = await createSession(user.id);
    return json(selfView({ user, profile }), 201, { "set-cookie": sessionCookieHeader(token) });
  } catch (err) {
    if (err instanceof StoreConflictError) {
      const status = err.code === "firebase_migration_missing" ? 503 : 409;
      return apiError(err.message, status, { code: err.code });
    }
    throw err;
  }
}
