import { apiError, clientKey, getSessionUser, json, publicProfile, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import { canInteract, canReadLetter, isDeletedFor, isParticipant } from "@/lib/access";
import {
  checkRateLimit, createBlock, createComment, createReport, deleteBlock, followState, getComment, getLetterById,
  getProfileByUserId, incrementShares, incrementViews, isSaved, listCommentReactions, listComments, listReactions, listReplies,
  newId, notify, revokeShareToken, rotateShareToken, setCommentReaction, setLetterDeletedFor, setReaction,
  setSave, StoreConflictError, toggleCommentReaction, toggleReaction, toggleSave, updateLetter,
} from "@/lib/store";
import { containsAbuse, desiredState, LIMITS, redactLetterForRecipient, stripHtml } from "@/lib/validate";
import type { Letter, ReactionKind } from "@/lib/types";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

async function present(letter: Letter, viewerId: string | null) {
  const [sender, recipient, comments, replies, reactions, commentReactions] = await Promise.all([
    letter.senderId ? getProfileByUserId(letter.senderId) : null,
    letter.recipientId ? getProfileByUserId(letter.recipientId) : null,
    listComments(letter.id),
    listReplies(letter.id),
    listReactions(letter.id),
    listCommentReactions(letter.id),
  ]);
  const participant = isParticipant(letter, viewerId);
  const commentViews = await Promise.all(comments.map(async (c) => {
    const author = await getProfileByUserId(c.authorId);
    const mine = commentReactions.filter((r) => r.commentId === c.id);
    const counts: Record<string, number> = {};
    for (const r of mine) counts[r.kind] = (counts[r.kind] ?? 0) + 1;
    return {
      id: c.id, parentId: c.parentId ?? null, body: c.body, createdAt: c.createdAt,
      author: author ? publicProfile(author) : null,
      reactionCounts: counts,
      myReactions: viewerId ? mine.filter((r) => r.userId === viewerId).map((r) => r.kind) : [],
      replyCount: comments.filter((x) => x.parentId === c.id).length,
    };
  }));
  const replyViews = await Promise.all(replies.map(async (r) => {
    const author = r.identity === "visible" && r.senderId ? await getProfileByUserId(r.senderId) : null;
    return {
      id: r.id, body: r.body, identity: r.identity, stampId: r.stampId ?? null, createdAt: r.createdAt,
      sender: author ? publicProfile(author) : null,
      isMine: !!viewerId && viewerId === r.senderId,
    };
  }));
  const reactionCounts: Record<string, number> = {};
  for (const r of reactions) reactionCounts[r.kind] = (reactionCounts[r.kind] ?? 0) + 1;
  const visibleAuthorId = letter.identity === "visible" ? letter.senderId : null;
  const authorFollow = visibleAuthorId ? await followState(viewerId, visibleAuthorId) : null;
  return {
    letter: redactLetterForRecipient(letter, {
      viewerId,
      senderProfile: sender ? publicProfile(sender) : null,
      recipientProfile: recipient ? publicProfile(recipient) : null,
      includeShareToken: participant,
    }),
    comments: letter.visibility === "public" && letter.status === "published" ? commentViews : [],
    // Replies are a private thread between sender and recipient.
    replies: participant ? replyViews : [],
    reactionCounts,
    reactionTotal: reactions.length,
    commentCount: letter.visibility === "public" && letter.status === "published" ? comments.length : 0,
    myReactions: viewerId ? reactions.filter((r) => r.userId === viewerId).map((r) => r.kind) : [],
    saved: viewerId ? await isSaved(letter.id, viewerId) : false,
    authorFollowing: authorFollow?.following ?? false,
    authorFollowers: authorFollow?.followers ?? 0,
  };
}

export async function GET(req: Request, ctx: Ctx) {
  const guard = storageGuard(); if (guard) return guard;
  const { id } = await ctx.params;
  const letter = await getLetterById(id);
  if (!letter) return apiError("Letter not found.", 404);
  const url = new URL(req.url);
  const session = await getSessionUser(req);
  const share = url.searchParams.get("share");
  const receipt = url.searchParams.get("receipt");
  if (!canReadLetter(letter, session?.user.id ?? null, share, receipt))
    return apiError("This letter is private.", 403);
  if (letter.visibility === "public" && letter.status === "published") await incrementViews(letter.id);
  const view = await present(letter, session?.user.id ?? null);
  // A guest sender holding the receipt may read the reply thread.
  if (receipt && receipt === letter.receiptToken && view.replies.length === 0) {
    const replies = await listReplies(letter.id);
    view.replies = await Promise.all(replies.map(async (r) => {
      const author = r.identity === "visible" && r.senderId ? await getProfileByUserId(r.senderId) : null;
      return { id: r.id, body: r.body, identity: r.identity, stampId: r.stampId ?? null, createdAt: r.createdAt, sender: author ? publicProfile(author) : null, isMine: !!letter.senderId && r.senderId === letter.senderId };
    }));
  }
  return json(view);
}

export async function POST(req: Request, ctx: Ctx) {
  const guard = storageGuard(); if (guard) return guard;
  const { id } = await ctx.params;
  const letter = await getLetterById(id);
  if (!letter || letter.status === "deleted") return apiError("Letter not found.", 404);
  const body = await readJson(req);
  const action = String(body.action ?? "");
  const session = await getSessionUser(req);
  const userId = session?.user.id ?? null;
  const participant = isParticipant(letter, userId);
  const receiptOk = typeof body.receiptToken === "string" && !!body.receiptToken && body.receiptToken === letter.receiptToken;
  // Safety/ownership actions stay available on hidden/draft letters;
  // social interactions do not.
  const ownershipActions = ["delete", "trash", "restore", "undelete", "block", "unblock", "hide", "share-rotate", "rotate-share", "share-revoke", "revoke-share"];
  if (!canInteract(letter) && !ownershipActions.includes(action))
    return apiError("This letter is not available for that right now.", 403);
  if (isDeletedFor(letter, userId) && !["restore", "undelete", "block", "unblock"].includes(action))
    return apiError("This letter is in your trash. Restore it first.", 403);

  switch (action) {
    case "comment": {
      if (!session) return apiError("Sign in to comment.", 401);
      if (!canReadLetter(letter, userId)) return apiError("This letter is private.", 403);
      if (letter.visibility !== "public" && !participant) return apiError("This letter is private.", 403);
      const limit = await checkRateLimit(`comment:${session.user.id}`, 20, 60 * 60_000);
      if (!limit.allowed) return tooManyRequests("Too many comments in a short time. Please wait a little.", limit);
      const text = stripHtml(body.body).slice(0, LIMITS.commentMax);
      if (!text) return apiError("Write a comment first.", 400);
      // Comment moderation: the abuse filter always applies to public
      // comments; on private letters the sender's filter setting decides.
      const senderProfile = letter.senderId ? await getProfileByUserId(letter.senderId) : null;
      if ((letter.visibility === "public" || senderProfile?.filterEnabled) && containsAbuse(text))
        return apiError("This comment was stopped by the word filter. Please reword it kindly.", 422);
      const parentId = typeof body.parentId === "string" && body.parentId ? body.parentId : null;
      const clientRequestId = typeof body.clientRequestId === "string" && body.clientRequestId ? body.clientRequestId.slice(0, 80) : null;
      let comment;
      try {
        comment = await createComment({ id: newId(), letterId: letter.id, authorId: session.user.id, parentId, clientRequestId, body: text, createdAt: new Date().toISOString() });
      } catch (err) {
        if (err instanceof StoreConflictError) return apiError(err.message, 409, { code: err.code });
        throw err;
      }
      const parent = parentId ? await getComment(parentId) : null;
      const notified = new Set<string>();
      if (parent && parent.authorId !== session.user.id) {
        await notify(parent.authorId, "comment", "Someone replied to your comment.", letter.id);
        notified.add(parent.authorId);
      }
      if (letter.senderId && letter.senderId !== session.user.id && !notified.has(letter.senderId))
        await notify(letter.senderId, "comment", parent ? "Someone replied in the comments on your letter." : "Someone commented on your letter.", letter.id);
      return json({ comment: { id: comment.id, parentId: comment.parentId ?? null, body: comment.body, createdAt: comment.createdAt, author: publicProfile(session.profile), reactionCounts: {}, myReactions: [], replyCount: 0 } }, 201);
    }
    case "reaction": {
      if (!session) return apiError("Sign in to react.", 401);
      if (letter.visibility !== "public" || letter.status !== "published")
        return apiError("Reactions are for published public letters.", 400);
      const kind = (["like", "love", "care", "wow", "sad", "touched", "nostalgic"].includes(String(body.kind)) ? body.kind : "love") as ReactionKind;
      const desired = desiredState(body);
      const result = desired === null
        ? await toggleReaction(letter.id, session.user.id, kind)
        : await setReaction(letter.id, session.user.id, kind, desired);
      const reactions = await listReactions(letter.id);
      const reactionCounts: Record<string, number> = {};
      for (const r of reactions) reactionCounts[r.kind] = (reactionCounts[r.kind] ?? 0) + 1;
      if (result.active && letter.senderId && letter.senderId !== session.user.id)
        await notify(letter.senderId, "reaction", "Someone reacted to your letter.", letter.id);
      return json({ kind, active: result.active, reactionCounts, myReactions: reactions.filter((r) => r.userId === session.user.id).map((r) => r.kind) });
    }
    case "comment-reaction": {
      if (!session) return apiError("Sign in to react.", 401);
      if (letter.visibility !== "public" || letter.status !== "published")
        return apiError("Comment reactions are for published public letters.", 400);
      const commentId = typeof body.commentId === "string" ? body.commentId : "";
      const target = commentId ? await getComment(commentId) : null;
      if (!target || target.letterId !== letter.id) return apiError("Comment not found.", 404);
      const kind = (["like", "love", "care", "wow", "sad", "touched", "nostalgic"].includes(String(body.kind)) ? body.kind : "love") as ReactionKind;
      const desired = desiredState(body);
      const result = desired === null
        ? await toggleCommentReaction(target.id, session.user.id, kind)
        : await setCommentReaction(target.id, session.user.id, kind, desired);
      const all = (await listCommentReactions(letter.id)).filter((r) => r.commentId === target.id);
      const counts: Record<string, number> = {};
      for (const r of all) counts[r.kind] = (counts[r.kind] ?? 0) + 1;
      if (result.active && target.authorId !== session.user.id)
        await notify(target.authorId, "comment_reaction", "Someone reacted to your comment.", letter.id);
      return json({ commentId: target.id, kind, active: result.active, reactionCounts: counts, myReactions: all.filter((r) => r.userId === session.user.id).map((r) => r.kind) });
    }
    case "share": {
      // A real share happened (native share completed, link copied, channel
      // chosen, or share card downloaded). Opening the sheet never counts.
      if (letter.visibility !== "public" || letter.status !== "published")
        return apiError("Sharing count is for published public letters.", 400);
      const channel = ["native", "copy", "whatsapp", "facebook", "x", "telegram", "messenger", "email", "story-card", "square-card", "link-card"].includes(String(body.channel))
        ? String(body.channel) : "native";
      const limit = await checkRateLimit(`share:${userId ?? clientKey(req)}:${letter.id}`, 30, 60 * 60_000);
      if (!limit.allowed) return tooManyRequests("Too many shares in a short time. Please wait a little.", limit);
      const shareCount = await incrementShares(letter.id);
      if (shareCount === null) return apiError("Letter not found.", 404);
      return json({ ok: true, channel, shareCount });
    }
    case "save": {
      if (!session) return apiError("Sign in to save letters.", 401);
      if (!canReadLetter(letter, userId)) return apiError("This letter is private.", 403);
      const desired = desiredState(body);
      const result = desired === null
        ? await toggleSave(letter.id, session.user.id)
        : await setSave(letter.id, session.user.id, desired);
      return json({ saved: result.active, active: result.active });
    }
    case "report": {
      if (!canReadLetter(letter, userId, null, receiptOk ? letter.receiptToken : null))
        return apiError("This letter is private.", 403);
      const limit = await checkRateLimit(`report:${userId ?? "guest"}:${letter.id}`, 5, 60 * 60_000);
      if (!limit.allowed) return tooManyRequests("This letter was already reported. Thank you.", limit);
      const reason = stripHtml(body.reason).slice(0, LIMITS.reportReasonMax) || "Reported from letter view.";
      const report = await createReport({
        id: newId(), letterId: letter.id, reporterId: userId, reason,
        status: "open", createdAt: new Date().toISOString(), resolvedAt: null, resolvedBy: null,
      });
      return json({ ok: true, reportId: report.id }, 201);
    }
    case "block": {
      if (!session) return apiError("Sign in to block a sender.", 401);
      if (!participant) return apiError("Only the sender or recipient can block from this letter.", 403);
      const otherId = userId === letter.recipientId ? letter.senderId : letter.recipientId;
      const otherKey = userId === letter.recipientId && !letter.senderId ? letter.senderKey : null;
      if (!otherId && !otherKey) return apiError("There is no sender to block on this letter.", 400);
      const block = await createBlock({
        id: newId(), blockerId: session.user.id,
        blockedUserId: otherId, blockedSenderKey: otherKey,
        createdAt: new Date().toISOString(),
      });
      return json({ ok: true, blocked: true, blockId: block.id });
    }
    case "unblock": {
      if (!session) return apiError("Sign in to unblock.", 401);
      const otherId = userId === letter.recipientId ? letter.senderId : letter.recipientId;
      const target = typeof body.blockId === "string" ? body.blockId : otherId;
      if (!target) return apiError("There is nobody to unblock on this letter.", 400);
      return json({ ok: true, unblocked: await deleteBlock(session.user.id, target) });
    }
    case "read": {
      if (!session || userId !== letter.recipientId) return apiError("Only the recipient can mark this read.", 403);
      const updated = await updateLetter(letter.id, { readAt: new Date().toISOString() });
      return json({ ok: true, readAt: updated?.readAt ?? null });
    }
    case "delete":
    case "trash": {
      if (!session || !participant) return apiError("Only the sender or recipient can delete this letter.", 403);
      // Drafts belong to the sender alone: deleting one deletes it outright.
      // Delivered/published letters trash per-participant only.
      if (letter.status === "draft") {
        await updateLetter(letter.id, { status: "deleted" });
        return json({ ok: true, deleted: true, scope: "draft" });
      }
      await setLetterDeletedFor(letter.id, session.user.id, true);
      return json({ ok: true, deleted: true, deletedForMe: true, scope: "participant", trash: true });
    }
    case "restore":
    case "undelete": {
      if (!session || !participant) return apiError("Only the sender or recipient can restore this letter.", 403);
      await setLetterDeletedFor(letter.id, session.user.id, false);
      return json({ ok: true, restored: true, deletedForMe: false });
    }
    case "share-rotate":
    case "rotate-share": {
      if (!participant && !receiptOk) return apiError("Only the sender or recipient can change the share link.", 403);
      const updated = await rotateShareToken(letter.id);
      return json({ ok: true, shareToken: updated?.shareToken ?? null, revoked: false });
    }
    case "share-revoke":
    case "revoke-share": {
      if (!participant && !receiptOk) return apiError("Only the sender or recipient can change the share link.", 403);
      await revokeShareToken(letter.id);
      return json({ ok: true, shareToken: null, revoked: true });
    }
    case "hide": {
      if (!session || session.user.role !== "admin") return apiError("Admin only.", 403);
      await updateLetter(letter.id, { status: "hidden" });
      return json({ ok: true, hidden: true });
    }
    default:
      return apiError("Unknown action. Use comment, reaction, comment-reaction, save, report, block, unblock, read, delete, restore, share-rotate, share-revoke or hide.", 400);
  }
}

/** DELETE = per-participant trash (same as POST action delete). */
export async function DELETE(req: Request, ctx: Ctx) {
  const guard = storageGuard(); if (guard) return guard;
  const { id } = await ctx.params;
  const letter = await getLetterById(id);
  if (!letter || letter.status === "deleted") return apiError("Letter not found.", 404);
  const session = await getSessionUser(req);
  if (!session || !isParticipant(letter, session.user.id))
    return apiError("Only the sender or recipient can delete this letter.", 403);
  if (letter.status === "draft") {
    await updateLetter(letter.id, { status: "deleted" });
    return json({ ok: true, deleted: true, scope: "draft" });
  }
  await setLetterDeletedFor(letter.id, session.user.id, true);
  return json({ ok: true, deleted: true, deletedForMe: true, scope: "participant", trash: true });
}
