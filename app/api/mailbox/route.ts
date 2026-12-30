import { apiError, getSessionUser, json, publicProfile, readJson, selfView, storageGuard } from "@/lib/auth";
import { getProfileByPreviousUsername, getProfileByUserId, getProfileByUsername, listBlocks, listDrafts, listInbox, listSent, listTrash, StoreConflictError, updateProfile } from "@/lib/store";
import { redactLetterForRecipient, validateAvatarDataUrl, validateUsername } from "@/lib/validate";
import { nextPreviousUsernames, usernameCooldownUntil, validateBio, validateDisplayName } from "@/lib/profile";
import type { Letter, Profile } from "@/lib/types";
import { normalizeAvatarId } from "@/lib/avatars";

export const dynamic = "force-dynamic";

async function present(letter: Letter, viewerId: string) {
  const [sender, recipient] = await Promise.all([
    letter.senderId ? getProfileByUserId(letter.senderId) : null,
    letter.recipientId ? getProfileByUserId(letter.recipientId) : null,
  ]);
  return redactLetterForRecipient(letter, {
    viewerId,
    senderProfile: sender ? publicProfile(sender) : null,
    recipientProfile: recipient ? publicProfile(recipient) : null,
    includeShareToken: true,
  });
}

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to open your mailbox.", 401);
  const [inbox, sent, drafts, blocks, trash] = await Promise.all([
    listInbox(session.user.id), listSent(session.user.id),
    listDrafts(session.user.id), listBlocks(session.user.id), listTrash(session.user.id),
  ]);
  // Blocked list without ever exposing the guest sender key.
  const blocked = await Promise.all(blocks.map(async (b) => {
    const profile = b.blockedUserId ? await getProfileByUserId(b.blockedUserId) : null;
    return {
      id: b.id, blockedUserId: b.blockedUserId, isGuest: !b.blockedUserId,
      username: profile?.username ?? null, displayName: profile?.displayName ?? null,
      createdAt: b.createdAt,
    };
  }));
  const presentAll = (letters: Letter[]) => Promise.all(letters.map((l) => present(l, session.user.id)));
  return json({
    ...selfView(session),
    inbox: await presentAll(inbox),
    sent: await presentAll(sent),
    drafts: await presentAll(drafts),
    trash: await presentAll(trash),
    blocked,
    unreadCount: inbox.filter((l) => !l.readAt).length,
    blockedCount: blocks.length,
  });
}

export async function PATCH(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to change mailbox settings.", 401);
  const body = await readJson(req);
  const patch: Partial<Profile> = {};
  if (typeof body.mailboxPaused === "boolean") patch.mailboxPaused = body.mailboxPaused;
  if (typeof body.filterEnabled === "boolean") patch.filterEnabled = body.filterEnabled;
  if (typeof body.allowMessages === "boolean") patch.allowMessages = body.allowMessages;
  if (typeof body.displayName === "string" || typeof body.name === "string") {
    const name = validateDisplayName(body.displayName ?? body.name);
    if (!name.ok) return apiError(name.error!, 400);
    patch.displayName = name.value;
  }
  if (typeof body.bio === "string") {
    const bio = validateBio(body.bio);
    if (!bio.ok) return apiError(bio.error!, 400);
    patch.bio = bio.value;
  }
  if ("avatarId" in body) {
    if (body.avatarId !== null && !normalizeAvatarId(body.avatarId))
      return apiError("Unknown preset avatar.", 400);
    patch.avatarId = normalizeAvatarId(body.avatarId);
    if (patch.avatarId) patch.avatarUrl = null;
  }
  if ("avatarUrl" in body) {
    const avatar = validateAvatarDataUrl(body.avatarUrl);
    if (!avatar.ok) return apiError(avatar.error!, 400);
    patch.avatarUrl = avatar.value;
    if (avatar.value) patch.avatarId = null;
  }
  if (typeof body.username === "string") {
    const v = validateUsername(body.username);
    if (!v.ok) return apiError(v.error!, 400);
    const current = session.profile;
    if (v.value !== current.username) {
      const cooldownUntil = usernameCooldownUntil(current.usernameChangedAt);
      if (cooldownUntil)
        return apiError("Username can change once every 30 days.", 429, { code: "username_cooldown", cooldownUntil });
      const owner = await getProfileByUsername(v.value);
      if (owner && owner.userId !== session.user.id) return apiError("That username is taken. Choose another.", 409);
      const prevOwner = await getProfileByPreviousUsername(v.value);
      if (prevOwner && prevOwner.userId !== session.user.id) return apiError("That username was used before and still redirects. Choose another.", 409);
      patch.username = v.value;
      patch.previousUsernames = nextPreviousUsernames(current.previousUsernames, current.username, v.value);
      patch.usernameChangedAt = new Date().toISOString();
    }
  }
  if (Object.keys(patch).length === 0) return apiError("Nothing to update.", 400);
  let profile;
  try {
    profile = await updateProfile(session.user.id, patch);
  } catch (err) {
    if (err instanceof StoreConflictError) return apiError(err.message, 409, { code: err.code });
    throw err;
  }
  if (!profile) return apiError("Profile not found.", 404);
  return json(selfView({ user: session.user, profile }));
}
