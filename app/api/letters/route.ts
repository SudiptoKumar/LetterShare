import { apiError, clientKey, getSessionUser, json, publicProfile, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import {
  checkRateLimit, createLetter, followState, getProfileByUserId, getProfileByPreviousUsername, getProfileByUsername, isBlocked,
  isSaved, listComments, listFollowingIds, listPublicLetters, listReactions, newId, newToken, notify,
} from "@/lib/store";
import { containsAbuse, redactLetterForRecipient, validateLetterInput } from "@/lib/validate";
import type { Letter } from "@/lib/types";
import { hintMetaAtSend } from "@/lib/hints";
import { resolveDeviceModelName } from "@/lib/device-model-lookup";
import { resolveStampId } from "@/lib/stamps";
import { normalizeDeviceModel } from "@/lib/device-models";

export const dynamic = "force-dynamic";
// Anonymous sending: 10 letters per hour per client. Signed-in sending gets
// a higher ceiling. DB-backed when Neon is configured, memory in demo mode.

async function withProfiles(letter: Letter, viewerId: string | null) {
  const [sender, recipient] = await Promise.all([
    letter.senderId ? getProfileByUserId(letter.senderId) : null,
    letter.recipientId ? getProfileByUserId(letter.recipientId) : null,
  ]);
  return redactLetterForRecipient(letter, {
    viewerId,
    senderProfile: sender ? publicProfile(sender) : null,
    recipientProfile: recipient ? publicProfile(recipient) : null,
  });
}

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? "";
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));
  const session = await getSessionUser(req);
  const viewerId = session?.user.id ?? null;
  const tab = ["following", "trending"].includes(url.searchParams.get("tab") ?? "")
    ? url.searchParams.get("tab")! : "all";
  const followingIds = viewerId ? new Set(await listFollowingIds(viewerId)) : new Set<string>();
  // Trending ranks by real views + reactions + comments, so read a wider
  // window first, then cut to the requested limit after ranking.
  const letters = await listPublicLetters(q, tab === "trending" ? 100 : limit, viewerId);
  const views = await Promise.all(letters.map(async (l) => {
    const [base, comments, reactions] = await Promise.all([
      withProfiles(l, viewerId), listComments(l.id), listReactions(l.id),
    ]);
    const reactionCounts: Record<string, number> = {};
    for (const r of reactions) reactionCounts[r.kind] = (reactionCounts[r.kind] ?? 0) + 1;
    const authorId = l.identity === "visible" ? l.senderId : null;
    const follow = authorId ? await followState(viewerId, authorId) : null;
    return {
      ...base, reactionCounts, commentCount: comments.length,
      reactionTotal: reactions.length,
      myReactions: viewerId ? reactions.filter((r) => r.userId === viewerId).map((r) => r.kind) : [],
      saved: viewerId ? await isSaved(l.id, viewerId) : false,
      authorFollowing: !!authorId && followingIds.has(authorId),
      authorFollowers: follow?.followers ?? 0,
      _authorId: authorId,
    };
  }));
  const shown = tab === "following"
    ? views.filter((v) => v._authorId && followingIds.has(v._authorId))
    : tab === "trending"
      ? [...views].sort((a, b) =>
          (Number(b.views || 0) + b.reactionTotal * 3 + b.commentCount * 2)
          - (Number(a.views || 0) + a.reactionTotal * 3 + a.commentCount * 2)
          || String(b.createdAt).localeCompare(String(a.createdAt)))
      : views;
  return json({
    tab,
    letters: shown.slice(0, limit).map(({ _authorId, ...v }) => v),
  });
}

export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const body = await readJson(req);
  const { ok, errors, value } = validateLetterInput(body);
  if (!ok) return apiError(errors[0], 400, { errors });
  const session = await getSessionUser(req);

  if (value.draft && !session) return apiError("Sign in to save a draft.", 401);
  if (value.visibility === "public" && !value.draft && !session)
    return apiError("Sign in to publish a public letter. You can still send a private letter without an account.", 401);
  if (value.identity === "visible" && !session)
    return apiError("Visible identity needs a signed-in profile, so nobody can fake another person's name. Choose anonymous or sign in.", 401);

  const key = clientKey(req);
  const limit = session
    ? await checkRateLimit(`letter-user:${session.user.id}`, 60, 60 * 60_000)
    : await checkRateLimit(`letter-anon:${key}`, 10, 60 * 60_000);
  if (!limit.allowed)
    return tooManyRequests("You have sent many letters in a short time. Please wait before sending another.", limit);

  let recipientId: string | null = null;
  if (value.visibility === "private" && value.recipientUsername) {
    const recipient = (await getProfileByUsername(value.recipientUsername)) ?? (await getProfileByPreviousUsername(value.recipientUsername));
    if (!recipient) return apiError("No mailbox with that username. Check the name and try again.", 404);
    recipientId = recipient.userId;
    if (!value.draft) {
      if (session && session.user.id === recipientId)
        return apiError("This is your own mailbox. Share your link so others can write to you.", 400);
      if (recipient.mailboxPaused)
        return apiError("This mailbox is paused right now and is not receiving letters.", 403);
      if (await isBlocked(recipientId, session?.user.id ?? null, session ? null : key))
        return apiError("This letter could not be delivered.", 403);
      if (recipient.filterEnabled && containsAbuse(`${value.subject} ${value.salutation ?? ""} ${value.body} ${value.signOff ?? ""}`))
        return apiError("This letter was stopped by the recipient's word filter. Please reword it kindly.", 422);
    }
  }

  const now = new Date().toISOString();
  const letter: Letter = {
    id: newId(),
    visibility: value.visibility,
    senderId: session?.user.id ?? null,
    senderKey: session ? null : key,
    recipientId,
    subject: value.subject,
    salutation: value.salutation, body: value.body, signOff: value.signOff,
    theme: value.theme,
    fontId: value.fontId,
    stampId: resolveStampId(value.stampId),
    deletedFor: [],
    identity: value.identity,
    replyAllowed: value.replyAllowed,
    allowHints: value.allowHints,
    hintMeta: value.allowHints ? await hintMetaAtSend(req.headers, fetch, body.hintSignals) : null,
    deviceModel: value.allowHints ? await resolveDeviceModelName(normalizeDeviceModel(body.deviceModel || req.headers.get("sec-ch-ua-model")?.replace(/"/g, ""), req.headers.get("user-agent"))) : null,
    replayEnabled: value.replayEnabled,
    replayEvents: value.replayEvents,
    shareToken: newToken(),
    receiptToken: newToken(),
    status: value.draft ? "draft" : value.visibility === "public" ? "published" : "delivered",
    clientRequestId: typeof body.clientRequestId === "string" && body.clientRequestId ? body.clientRequestId.slice(0, 80) : null,
    tags: value.tags,
    views: 0,
    shareCount: 0,
    readAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const created = await createLetter(letter);
  if (created.id === letter.id && created.status === "delivered" && recipientId)
    await notify(recipientId, "letter", "You received a new letter.", created.id);

  // The sender (signed in or guest) gets the receipt token once, here, so a
  // guest can return for replies. It is never shown to the recipient.
  const safe = await withProfiles(created, session?.user.id ?? null);
  return json(
    { letter: { ...safe, shareToken: created.shareToken, receiptToken: created.receiptToken } },
    201,
  );
}
