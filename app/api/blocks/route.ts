import { apiError, getSessionUser, json, readJson, storageGuard } from "@/lib/auth";
import { deleteBlock, getProfileByPreviousUsername, getProfileByUserId, getProfileByUsername, listBlocks } from "@/lib/store";

export const dynamic = "force-dynamic";

// Blocked senders list. Guest blocks are shown as guest entries only; the
// opaque sender key is never returned to any client.
export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to see blocked senders.", 401);
  const blocks = await listBlocks(session.user.id);
  const views = await Promise.all(blocks.map(async (b) => {
    const profile = b.blockedUserId ? await getProfileByUserId(b.blockedUserId) : null;
    return {
      id: b.id,
      blockedUserId: b.blockedUserId,
      isGuest: !b.blockedUserId,
      username: profile?.username ?? null,
      name: profile?.displayName ?? null,
      displayName: profile?.displayName ?? null,
      createdAt: b.createdAt,
    };
  }));
  return json({ blocked: views, blockedCount: views.length });
}

/** Unblock: DELETE ?id=<blockId|userId> or JSON body { id } / { blockedUserId }. */
export async function DELETE(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to unblock.", 401);
  const url = new URL(req.url);
  const body = await readJson(req).catch(() => ({} as Record<string, unknown>));
  let target = url.searchParams.get("id")
    ?? (typeof body.id === "string" ? body.id : null)
    ?? (typeof body.blockedUserId === "string" ? body.blockedUserId : null)
    ?? (typeof body.blockId === "string" ? body.blockId : null);
  const username = url.searchParams.get("username")
    ?? (typeof body.username === "string" ? body.username : null);
  if (!target && username) {
    const profile = (await getProfileByUsername(username)) ?? (await getProfileByPreviousUsername(username));
    target = profile?.userId ?? null;
  }
  if (!target) return apiError("Choose who to unblock.", 400);
  const removed = await deleteBlock(session.user.id, target);
  if (!removed) return apiError("That block was not found.", 404);
  return json({ ok: true, unblocked: true });
}
