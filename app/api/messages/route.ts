import { apiError, getSessionUser, json, publicProfile, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import {
  checkRateLimit, createMessage, getConversation, getMessage, getOrCreateConversation,
  getProfileByUserId, getProfileByUsername, isBlocked, listConversations, listMessages,
  markMessagesRead, newId, notify, setConversationDeletedFor, setMessageDeletedFor,
} from "@/lib/store";
import { LIMITS, stripHtml } from "@/lib/validate";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to read messages.", 401);
  const url = new URL(req.url);
  const withUsername = url.searchParams.get("with");
  const conversationId = url.searchParams.get("conversationId");

  if (withUsername || conversationId) {
    let conversation = conversationId ? await getConversation(conversationId) : null;
    if (withUsername) {
      const other = await getProfileByUsername(withUsername);
      if (!other) return apiError("No person with that username.", 404);
      conversation = await getOrCreateConversation(session.user.id, other.userId);
    }
    if (!conversation || !conversation.participantIds.includes(session.user.id))
      return apiError("Conversation not found.", 404);
    const otherId = conversation.participantIds.find((id) => id !== session.user.id)!;
    const [other, messages] = await Promise.all([getProfileByUserId(otherId), listMessages(conversation.id, session.user.id)]);
    await markMessagesRead(conversation.id, session.user.id);
    return json({
      conversation: { id: conversation.id, other: other ? publicProfile(other) : null },
      messages: messages.map((m) => ({
        id: m.id, body: m.body, createdAt: m.createdAt, readAt: m.readAt,
        isMine: m.senderId === session.user.id,
      })),
    });
  }

  const conversations = await listConversations(session.user.id);
  const views = await Promise.all(conversations.map(async (c) => {
    const otherId = c.participantIds.find((id) => id !== session.user.id)!;
    const [other, messages] = await Promise.all([getProfileByUserId(otherId), listMessages(c.id, session.user.id)]);
    const last = messages[messages.length - 1] ?? null;
    return {
      id: c.id,
      other: other ? publicProfile(other) : null,
      // Flat aliases for list UIs.
      username: other?.username ?? "",
      displayName: other?.displayName ?? "",
      name: other?.displayName ?? "",
      preview: last?.body ?? "",
      lastMessage: last ? { body: last.body, createdAt: last.createdAt, isMine: last.senderId === session.user.id } : null,
      unreadCount: messages.filter((m) => m.senderId !== session.user.id && !m.readAt).length,
      updatedAt: c.updatedAt,
    };
  }));
  return json({ conversations: views });
}

export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to send messages.", 401);
  const body = await readJson(req);
  const text = stripHtml(body.body).slice(0, LIMITS.messageMax);
  if (!text) return apiError("Write a message first.", 400);

  let conversation = typeof body.conversationId === "string" ? await getConversation(body.conversationId) : null;
  let otherId: string | null = null;
  if (conversation) {
    if (!conversation.participantIds.includes(session.user.id))
      return apiError("Conversation not found.", 404);
    otherId = conversation.participantIds.find((id) => id !== session.user.id) ?? null;
  } else if (typeof body.toUsername === "string") {
    const other = await getProfileByUsername(body.toUsername);
    if (!other) return apiError("No person with that username.", 404);
    if (other.userId === session.user.id) return apiError("You cannot message yourself.", 400);
    if (!other.allowMessages) return apiError("This person is not accepting messages right now.", 403);
    otherId = other.userId;
    conversation = await getOrCreateConversation(session.user.id, other.userId);
  } else {
    return apiError("Choose who this message is for.", 400);
  }
  if (!conversation || !otherId) return apiError("Conversation not found.", 404);
  if (await isBlocked(otherId, session.user.id, null))
    return apiError("This message could not be delivered.", 403);
  if (await isBlocked(session.user.id, otherId, null))
    return apiError("You have blocked this person. Unblock them before messaging.", 403);

  const limit = await checkRateLimit(`message:${session.user.id}`, 120, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many messages in a short time. Please wait a little.", limit);
  const message = await createMessage({
    id: newId(), conversationId: conversation.id, senderId: session.user.id,
    body: text, readAt: null, createdAt: new Date().toISOString(),
  });
  await notify(otherId, "message", "You received a new message.", null);
  return json({
    message: { id: message.id, body: message.body, createdAt: message.createdAt, isMine: true },
    conversationId: conversation.id,
  }, 201);
}

/**
 * Per-participant delete/trash: { messageId } or { conversationId },
 * restore with { restore: true }. The other participant keeps their copy.
 */
export async function DELETE(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to delete messages.", 401);
  const url = new URL(req.url);
  const body = await readJson(req).catch(() => ({} as Record<string, unknown>));
  const messageId = (typeof body.messageId === "string" ? body.messageId : url.searchParams.get("messageId")) ?? "";
  const conversationId = (typeof body.conversationId === "string" ? body.conversationId : url.searchParams.get("conversationId")) ?? "";
  const deleted = body.restore !== true;
  if (messageId) {
    const message = await getMessage(messageId);
    if (!message) return apiError("Message not found.", 404);
    const conversation = await getConversation(message.conversationId);
    if (!conversation || !conversation.participantIds.includes(session.user.id))
      return apiError("Message not found.", 404);
    await setMessageDeletedFor(messageId, session.user.id, deleted);
    return json({ ok: true, deletedForMe: deleted, scope: "message" });
  }
  if (conversationId) {
    const conversation = await getConversation(conversationId);
    if (!conversation || !conversation.participantIds.includes(session.user.id))
      return apiError("Conversation not found.", 404);
    await setConversationDeletedFor(conversationId, session.user.id, deleted);
    return json({ ok: true, deletedForMe: deleted, scope: "conversation" });
  }
  return apiError("Choose a message or conversation to delete.", 400);
}
