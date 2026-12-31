import { apiError, getSessionUser, json, publicProfile, readJson, storageGuard } from "@/lib/auth";
import { redactLetterForRecipient } from "@/lib/validate";
import {
  followState, getProfileByPreviousUsername, getProfileByUsername, listFollowingIds, listPublicLettersBySender,
  notify, searchProfiles, setFollow, StoreConflictError,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const url = new URL(req.url);
  const session = await getSessionUser(req);
  const viewerId = session?.user.id ?? null;
  const q = (url.searchParams.get("q") ?? "").trim();
  if (url.searchParams.get("username")) {
    const wanted = url.searchParams.get("username")!;
    const profile = await getProfileByUsername(wanted);
    if (profile) {
      const profileView = publicProfile(profile);
      const publicLetters = (await listPublicLettersBySender(profile.userId, 50, viewerId))
        .map((letter) => redactLetterForRecipient(letter, { senderProfile: profileView }));
      return json({ profile: profileView, publicLetters, ...(await followState(viewerId, profile.userId)) });
    }
    const moved = await getProfileByPreviousUsername(wanted);
    if (moved) {
      const profileView = publicProfile(moved);
      const publicLetters = (await listPublicLettersBySender(moved.userId, 50, viewerId))
        .map((letter) => redactLetterForRecipient(letter, { senderProfile: profileView }));
      return json({ profile: profileView, publicLetters, redirectTo: moved.username, movedFrom: wanted.trim().toLowerCase(), ...(await followState(viewerId, moved.userId)) });
    }
    return json({ profile: null }, 404);
  }
  const people = await searchProfiles(q, 20);
  const followingIds = viewerId ? new Set(await listFollowingIds(viewerId)) : new Set<string>();
  return json({
    people: await Promise.all(people.map(async (p) => ({
      ...publicProfile(p),
      following: followingIds.has(p.userId),
      followers: (await followState(viewerId, p.userId)).followers,
    }))),
  });
}

/** Follow / unfollow a person. Desired-state, so retries never flip twice. */
export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to follow people.", 401);
  const body = await readJson(req);
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!username) return apiError("Choose a person to follow.", 400);
  const target = (await getProfileByUsername(username)) ?? (await getProfileByPreviousUsername(username));
  if (!target) return apiError("No mailbox with that username.", 404);
  const desired = typeof body.desired === "boolean" ? body.desired
    : typeof body.active === "boolean" ? body.active : null;
  const before = await followState(session.user.id, target.userId);
  let result;
  try {
    result = await setFollow(session.user.id, target.userId, desired ?? !before.following);
  } catch (err) {
    if (err instanceof StoreConflictError) return apiError(err.message, 400, { code: err.code });
    throw err;
  }
  if (result.active && !before.following)
    await notify(target.userId, "follow", "Someone started following your mailbox.", null);
  const after = await followState(session.user.id, target.userId);
  return json({ username: target.username, following: result.active, followers: after.followers, followingCount: after.followingCount });
}
