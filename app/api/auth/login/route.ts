import {
  apiError, clientKey, createSession, json, readJson, selfView, sessionCookieHeader,
  storageGuard, tooManyRequests, verifyPassword,
} from "@/lib/auth";
import { checkRateLimit, getProfileByUserId, getUserByEmail } from "@/lib/store";
import { validateEmail } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const limit = await checkRateLimit(`login:${clientKey(req)}`, 10, 15 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many sign-in attempts. Wait a few minutes and try again.", limit);
  const body = await readJson(req);
  const email = validateEmail(body.email);
  if (!email.ok || typeof body.password !== "string")
    return apiError("Enter your email and password.", 400);
  const user = await getUserByEmail(email.value);
  // Same message either way so accounts cannot be probed.
  if (!user || !(await verifyPassword(body.password, user.passwordHash)))
    return apiError("Email or password is not correct.", 401);
  const profile = await getProfileByUserId(user.id);
  if (!profile) return apiError("This account has no profile yet. Contact support.", 500);
  const token = await createSession(user.id);
  return json(selfView({ user, profile }), 200, { "set-cookie": sessionCookieHeader(token) });
}
