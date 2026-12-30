import { apiError, clientKey, getSessionUser, json, publicProfile, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import {
  checkRateLimit, createReply, getLetterById, getLetterByReceiptToken, getProfileByUserId,
  isBlocked, newId, notify,
} from "@/lib/store";
import { containsAbuse, LIMITS, stripHtml } from "@/lib/validate";
import type { Identity } from "@/lib/types";
import { resolveStampId } from "@/lib/stamps";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const body = await readJson(req);
  const text = stripHtml(body.body).slice(0, LIMITS.bodyMax);
  if (!text) return apiError("Write your reply first.", 400);
  const identity: Identity = body.identity === "visible" ? "visible" : "anonymous";
  const session = await getSessionUser(req);
  if (identity === "visible" && !session)
    return apiError("Visible identity needs a signed-in profile. Choose anonymous or sign in.", 401);

  const letter = typeof body.receiptToken === "string" && body.receiptToken
    ? await getLetterByReceiptToken(body.receiptToken)
    : typeof body.letterId === "string" ? await getLetterById(body.letterId) : null;
  if (!letter || letter.status === "deleted" || letter.status === "draft" || letter.status === "hidden")
    return apiError("Letter not found.", 404);

  const viaReceipt = typeof body.receiptToken === "string" && body.receiptToken === letter.receiptToken;
  const isSender = viaReceipt || (!!session && session.user.id === letter.senderId);
  const isRecipient = !!session && session.user.id === letter.recipientId;
  if (!isSender && !isRecipient)
    return apiError("Only the sender (with the receipt code) or the recipient can reply here.", 403);
  // The sender chose whether replies are allowed; that binds the recipient.
  // The sender may always add a follow-up with their receipt/session.
  if (isRecipient && !letter.replyAllowed)
    return apiError("The sender did not allow replies to this letter.", 403);

  const myKey = session ? null : clientKey(req);
  if (session && (letter.deletedFor ?? []).includes(session.user.id))
    return apiError("This letter is in your trash. Restore it before replying.", 403);
  // Blocking binds both directions, by account and by guest sender key.
  const otherPartyId = isRecipient ? letter.senderId : letter.recipientId;
  if (otherPartyId && await isBlocked(otherPartyId, session?.user.id ?? null, myKey))
    return apiError("This reply could not be delivered.", 403);
  if (session && otherPartyId && await isBlocked(session.user.id, otherPartyId, null))
    return apiError("You have blocked this person. Unblock them before replying.", 403);
  if (session && !letter.senderId && letter.senderKey && await isBlocked(session.user.id, null, letter.senderKey))
    return apiError("You have blocked this sender. Unblock them before replying.", 403);

  const limit = await checkRateLimit(`reply:${session?.user.id ?? clientKey(req)}`, 20, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many replies in a short time. Please wait a little.", limit);

  const otherId = isRecipient ? letter.senderId : letter.recipientId;
  if (otherId) {
    const other = await getProfileByUserId(otherId);
    if (other?.filterEnabled && containsAbuse(text))
      return apiError("This reply was stopped by the other person's word filter. Please reword it kindly.", 422);
  }

  const reply = await createReply({
    id: newId(), letterId: letter.id,
    senderId: session?.user.id ?? null,
    senderKey: session ? null : clientKey(req),
    body: text, identity, stampId: resolveStampId(typeof body.stampId === "string" ? body.stampId : "random"), createdAt: new Date().toISOString(),
  });
  await notify(otherId, "reply", "You received a reply to a letter.", letter.id);
  return json({
    reply: {
      id: reply.id, letterId: reply.letterId, body: reply.body,
      identity: reply.identity, stampId: reply.stampId ?? null, createdAt: reply.createdAt,
      sender: identity === "visible" && session ? publicProfile(session.profile) : null,
      isMine: true,
    },
  }, 201);
}
