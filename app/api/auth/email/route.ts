import { apiError, clientKey, json, readJson, tooManyRequests } from "@/lib/auth";
import { sendCustomAuthEmail, type AuthEmailKind } from "@/lib/auth-email";
import { checkRateLimit } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Send a custom themed auth letter (verify / reset / email-link).
 * Body: { kind, email, lang?, name?, idToken? }
 * Always answers 200 { sent, via } for a well-formed request so the
 * client can fall back to plain Firebase mail when via is "fallback",
 * and so the response never reveals whether an account exists.
 */
export async function POST(req: Request) {
  const limit = await checkRateLimit(`auth-email:${clientKey(req)}`, 10, 60 * 60_000);
  if (!limit.allowed)
    return tooManyRequests("Too many letters requested. Wait a little and try again.", limit);

  const body = await readJson(req);
  const kind = body?.kind as AuthEmailKind;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const lang = body?.lang === "en" ? "en" : "bn";
  const name = typeof body?.name === "string" ? body.name.slice(0, 80) : null;
  const idToken = typeof body?.idToken === "string" ? body.idToken.slice(0, 4096) : null;
  if (!["verify", "reset", "email-link"].includes(kind) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return apiError("kind and a valid email are required.", 400, { code: "invalid_request" });

  const result = await sendCustomAuthEmail({ kind, email, lang, name, idToken });
  return json({ sent: result.sent, via: result.via });
}
