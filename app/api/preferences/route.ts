import { apiError, getSessionUser, json, readJson, storageGuard } from "@/lib/auth";
import { getPreferences, updatePreferences } from "@/lib/store";
import { LETTER_FONT_IDS, LETTER_THEMES, type UserPreferences } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Per-account preferences in Neon: language, default theme/font/stamp,
 *  hint consent default and replay default survive device and restart. */
export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to see your preferences.", 401);
  return json({ preferences: await getPreferences(session.user.id) });
}

export async function PUT(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to save your preferences.", 401);
  const body = await readJson(req);
  const patch: Partial<Omit<UserPreferences, "userId" | "updatedAt">> = {};
  if (body.language === "bn" || body.language === "en" || body.language === null) patch.language = body.language;
  if (body.defaultTheme === null || (LETTER_THEMES as readonly string[]).includes(body.defaultTheme as string)) patch.defaultTheme = body.defaultTheme as UserPreferences["defaultTheme"];
  if (body.defaultFontId === null || (LETTER_FONT_IDS as readonly string[]).includes(body.defaultFontId as string)) patch.defaultFontId = body.defaultFontId as UserPreferences["defaultFontId"];
  if (typeof body.defaultStampId === "string" || body.defaultStampId === null)
    patch.defaultStampId = body.defaultStampId ? String(body.defaultStampId).slice(0, 80) : null;
  if (typeof body.allowHints === "boolean" || body.allowHints === null) patch.allowHints = body.allowHints;
  if (typeof body.replayOn === "boolean" || body.replayOn === null) patch.replayOn = body.replayOn;
  if (!Object.keys(patch).length) return apiError("Nothing to update.", 400);
  return json({ preferences: await updatePreferences(session.user.id, patch) });
}
