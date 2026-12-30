import { apiError, getSessionUser, json, readJson, storageGuard } from "@/lib/auth";
import {
  listNotifications, markNotificationsRead, markNotificationsUnread, notificationCounts,
  type NotificationState,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to see notifications.", 401);
  const raw = new URL(req.url).searchParams.get("state")
    ?? new URL(req.url).searchParams.get("filter") ?? "all";
  const state: NotificationState = raw === "unread" || raw === "read" ? raw : "all";
  const [notifications, counts] = await Promise.all([
    listNotifications(session.user.id, state),
    notificationCounts(session.user.id),
  ]);
  return json({
    notifications,
    state,
    unreadCount: counts.unread,
    readCount: counts.read,
    totalCount: counts.total,
    counts,
  });
}

export async function PATCH(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to update notifications.", 401);
  const body = await readJson(req);
  const ids = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === "string") : undefined;
  if (body.unread === true || body.state === "unread") {
    if (!ids?.length) return apiError("Choose which notifications to mark unread.", 400);
    await markNotificationsUnread(session.user.id, ids);
  } else {
    await markNotificationsRead(session.user.id, body.all === true ? undefined : ids);
  }
  const counts = await notificationCounts(session.user.id);
  return json({ ok: true, unreadCount: counts.unread, readCount: counts.read, totalCount: counts.total });
}
