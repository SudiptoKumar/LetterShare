import { clearCookieHeader, destroySession, json, tokenFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  await destroySession(tokenFromRequest(req));
  return json({ ok: true }, 200, { "set-cookie": clearCookieHeader() });
}
