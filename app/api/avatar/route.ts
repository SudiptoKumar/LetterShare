import { apiError, getSessionUser, json, publicProfile, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import { checkRateLimit, updateProfile } from "@/lib/store";
import { AVATAR_MAX_BYTES, validateAvatarDataUrl } from "@/lib/validate";
import { normalizeAvatarId } from "@/lib/avatars";

export const dynamic = "force-dynamic";

// Avatar upload. Honest storage: a small validated raster data URL stored
// in the profile avatar_url field (local JSON in demo mode, Neon TEXT in
// production). There is no external object storage; max size is enforced
// server-side and the image magic bytes must match the declared type.
export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to change your avatar.", 401);
  const limit = await checkRateLimit(`avatar:${session.user.id}`, 20, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many avatar changes. Please wait a little.", limit);
  // UI contract: multipart FormData with field "avatar" (a File).
  // JSON { dataUrl } is also accepted for API clients.
  let rawAvatar: unknown = null;
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const file = form?.get("avatar") ?? form?.get("file");
    if (file && typeof file === "object" && "arrayBuffer" in file) {
      const buf = Buffer.from(await (file as File).arrayBuffer());
      rawAvatar = `data:${(file as File).type || "application/octet-stream"};base64,${buf.toString("base64")}`;
    } else if (typeof file === "string") rawAvatar = file;
  } else {
    const body = await readJson(req);
    if ("avatarId" in body) {
      if (body.avatarId !== null && !normalizeAvatarId(body.avatarId))
        return apiError("Unknown preset avatar.", 400);
      const chosen = await updateProfile(session.user.id, {
        avatarId: normalizeAvatarId(body.avatarId),
        ...(body.avatarId ? { avatarUrl: null } : {}),
      });
      if (!chosen) return apiError("Profile not found.", 404);
      return json({ ok: true, avatarId: chosen.avatarId ?? null, avatarUrl: chosen.avatarUrl, profile: publicProfile(chosen) });
    }
    rawAvatar = body.dataUrl ?? body.avatarUrl ?? body.avatar;
  }
  const avatar = validateAvatarDataUrl(rawAvatar);
  if (!avatar.ok) return apiError(avatar.error!, 400, { maxBytes: AVATAR_MAX_BYTES });
  const profile = await updateProfile(session.user.id, { avatarUrl: avatar.value, avatarId: null });
  if (!profile) return apiError("Profile not found.", 404);
  return json({
    ok: true,
    avatarUrl: profile.avatarUrl,
    profile: publicProfile(profile),
    storage: "profile-data-url",
    bytes: avatar.bytes ?? 0,
    maxBytes: AVATAR_MAX_BYTES,
  });
}

export async function DELETE(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to change your avatar.", 401);
  const profile = await updateProfile(session.user.id, { avatarUrl: null, avatarId: null });
  if (!profile) return apiError("Profile not found.", 404);
  return json({ ok: true, avatarUrl: null, avatarId: null, profile: publicProfile(profile) });
}
