import { apiError, getSessionUser, json, selfView, storageGuard } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Not signed in.", 401);
  return json(selfView(session));
}
