// Firebase ID token verification, server side, without a service account.
//
// Firebase Auth is the login provider only; all app data stays in Neon.
// The browser signs in with the Firebase client SDK and sends the ID token
// here. We verify it against Google's public JWKS for securetoken, check
// aud / iss / exp / iat / sub, and only then map the Firebase uid to a
// Neon user and issue the existing Letter Share session cookie.
//
// No service-account secret is needed: ID tokens are RS256 JWTs signed by
// Google, and the public keys are published at the JWKS URL below.
import { createPublicKey, verify as cryptoVerify } from "node:crypto";

export const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export interface FirebaseClaims {
  /** Firebase uid. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
  /** e.g. "password", "google.com", "emailLink" (firebase.sign_in_provider). */
  provider: string | null;
  authTime: number;
  issuedAt: number;
  expiresAt: number;
}

export class FirebaseTokenError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const b64urlJson = (part: string): Record<string, unknown> => {
  try {
    const parsed = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") throw new Error("not an object");
    return parsed as Record<string, unknown>;
  } catch {
    throw new FirebaseTokenError("malformed_token", "Sign-in token is malformed.");
  }
};

/**
 * Pure claim checks (aud, iss, exp, iat, auth_time, sub, email).
 * Signature verification happens in verifyFirebaseIdToken before this is
 * trusted. Exported for unit tests with mock tokens.
 */
export function validateFirebaseClaims(
  payload: Record<string, unknown>,
  projectId: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): FirebaseClaims {
  const skew = 300; // 5 minutes of clock skew, same as Google's guidance.
  if (payload.aud !== projectId)
    throw new FirebaseTokenError("wrong_audience", "Sign-in token was issued for a different app.");
  if (payload.iss !== `https://securetoken.google.com/${projectId}`)
    throw new FirebaseTokenError("wrong_issuer", "Sign-in token issuer is not Firebase for this app.");
  const exp = Number(payload.exp);
  if (!Number.isFinite(exp) || exp <= nowSeconds - skew)
    throw new FirebaseTokenError("token_expired", "Sign-in token has expired. Please sign in again.");
  const iat = Number(payload.iat);
  if (!Number.isFinite(iat) || iat > nowSeconds + skew)
    throw new FirebaseTokenError("token_not_yet_valid", "Sign-in token is not valid yet.");
  const authTime = Number(payload.auth_time);
  if (!Number.isFinite(authTime) || authTime > nowSeconds + skew)
    throw new FirebaseTokenError("token_not_yet_valid", "Sign-in token is not valid yet.");
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub || sub.length > 128)
    throw new FirebaseTokenError("missing_subject", "Sign-in token has no user id.");
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    throw new FirebaseTokenError("missing_email", "This sign-in method did not provide an email address.");
  const firebase = (payload.firebase ?? {}) as Record<string, unknown>;
  return {
    sub,
    email,
    emailVerified: payload.email_verified === true,
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : null,
    picture: typeof payload.picture === "string" && payload.picture ? payload.picture : null,
    provider: typeof firebase.sign_in_provider === "string" ? firebase.sign_in_provider : null,
    authTime,
    issuedAt: iat,
    expiresAt: exp,
  };
}

export interface Jwk {
  kid?: string;
  kty?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
  [key: string]: unknown;
}

export type JwksFetcher = () => Promise<{ keys: Jwk[]; maxAgeSeconds: number }>;

let jwksCache: { keys: Jwk[]; expiresAtMs: number } | null = null;

export const fetchGoogleJwks: JwksFetcher = async () => {
  const res = await fetch(FIREBASE_JWKS_URL, { cache: "no-store" });
  if (!res.ok) throw new FirebaseTokenError("jwks_unavailable", "Could not reach Google to verify sign-in. Try again.");
  const body = (await res.json()) as { keys?: Jwk[] };
  const cacheControl = res.headers.get("cache-control") ?? "";
  const maxAge = Number(/max-age=(\d+)/.exec(cacheControl)?.[1] ?? 3600);
  return { keys: Array.isArray(body.keys) ? body.keys : [], maxAgeSeconds: maxAge };
};

async function keysForKid(kid: string, fetcher: JwksFetcher): Promise<Jwk[]> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAtMs > now && jwksCache.keys.some((k) => k.kid === kid))
    return jwksCache.keys;
  const fresh = await fetcher();
  jwksCache = { keys: fresh.keys, expiresAtMs: now + Math.max(60, fresh.maxAgeSeconds) * 1000 };
  return fresh.keys;
}

/** Test hook: forget cached Google keys. */
export function clearJwksCache(): void {
  jwksCache = null;
}

export async function verifyFirebaseIdToken(
  token: unknown,
  options: { projectId: string; fetcher?: JwksFetcher; nowSeconds?: number },
): Promise<FirebaseClaims> {
  if (typeof token !== "string" || token.length < 20 || token.length > 8192)
    throw new FirebaseTokenError("malformed_token", "Sign-in token is missing or malformed.");
  const parts = token.split(".");
  if (parts.length !== 3)
    throw new FirebaseTokenError("malformed_token", "Sign-in token is malformed.");
  const header = b64urlJson(parts[0]);
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid)
    throw new FirebaseTokenError("unsupported_token", "Sign-in token type is not supported.");
  const keys = await keysForKid(header.kid, options.fetcher ?? fetchGoogleJwks);
  const jwk = keys.find((k) => k.kid === header.kid && k.kty === "RSA");
  if (!jwk)
    throw new FirebaseTokenError("unknown_key", "Sign-in token key is not recognised. Please sign in again.");
  let signatureOk = false;
  try {
    const publicKey = createPublicKey({ key: jwk as never, format: "jwk" });
    signatureOk = cryptoVerify(
      "RSA-SHA256",
      Buffer.from(`${parts[0]}.${parts[1]}`, "utf8"),
      publicKey,
      Buffer.from(parts[2], "base64url"),
    );
  } catch {
    signatureOk = false;
  }
  if (!signatureOk)
    throw new FirebaseTokenError("bad_signature", "Sign-in token signature is invalid.");
  return validateFirebaseClaims(b64urlJson(parts[1]), options.projectId, options.nowSeconds);
}

// ------------------------------------------------------------ uid mapping

export interface MappableUser {
  id: string;
  email: string;
  firebaseUid?: string | null;
}

export type FirebaseMapping =
  | { action: "signin"; userId: string }
  | { action: "link"; userId: string }
  | { action: "needs-username" }
  | { action: "reject"; code: string; message: string };

/**
 * Decide how a verified Firebase identity maps to Neon users.
 * - Same firebase uid already stored: sign in as that user.
 * - No uid yet, but a Neon account with the same email exists (for example
 *   an older email/password account): link only when Firebase says the
 *   email is verified, so nobody can claim another person's mailbox by
 *   registering their address unverified.
 * - Brand new identity: the person must claim a username first.
 * - Unverified email/password identities never get a session; they must
 *   open the verification letter first. Google and email-link sign-ins
 *   arrive verified from Firebase.
 */
export function decideFirebaseMapping(input: {
  claims: FirebaseClaims;
  byUid: MappableUser | null;
  byEmail: MappableUser | null;
}): FirebaseMapping {
  const { claims, byUid, byEmail } = input;
  if (!claims.emailVerified)
    return {
      action: "reject",
      code: "email_unverified",
      message: "Please verify your email first. Open the verification letter we sent, then sign in again.",
    };
  if (byUid) return { action: "signin", userId: byUid.id };
  if (byEmail) {
    if (byEmail.firebaseUid && byEmail.firebaseUid !== claims.sub)
      return {
        action: "reject",
        code: "email_linked_elsewhere",
        message: "This email is already linked to a different sign-in. Use the method you used before.",
      };
    return { action: "link", userId: byEmail.id };
  }
  return { action: "needs-username" };
}

export function firebaseProjectId(env: Record<string, string | undefined> = process.env): string | null {
  return env.FIREBASE_PROJECT_ID?.trim() || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || null;
}
