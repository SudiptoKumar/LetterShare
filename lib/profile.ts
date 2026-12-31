// Shared profile identity rules. Pure module: client, server and tests use
// the same validation so a name saved in one place reads the same everywhere.
export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 280;
export const USERNAME_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

function cleanText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function validateDisplayName(raw: unknown): { ok: boolean; value: string; error?: string } {
  const value = cleanText(raw).replace(/\s+/g, " ");
  if (!value) return { ok: false, value, error: "Display name cannot be empty." };
  if (Array.from(value).length > DISPLAY_NAME_MAX)
    return { ok: false, value, error: `Display name must be at most ${DISPLAY_NAME_MAX} characters.` };
  return { ok: true, value };
}

export function validateBio(raw: unknown): { ok: boolean; value: string; error?: string } {
  const value = cleanText(raw);
  if (Array.from(value).length > BIO_MAX)
    return { ok: false, value, error: `Bio must be at most ${BIO_MAX} characters.` };
  return { ok: true, value };
}

/** Next moment a username may change, or null when a change is allowed now. */
export function usernameCooldownUntil(
  usernameChangedAt: string | null | undefined,
  now: number = Date.now(),
): string | null {
  if (!usernameChangedAt) return null;
  const last = Date.parse(usernameChangedAt);
  if (!Number.isFinite(last)) return null;
  const until = last + USERNAME_COOLDOWN_MS;
  return until > now ? new Date(until).toISOString() : null;
}

/**
 * Cache-busting version for profile share/OG URLs. Any identity edit bumps
 * updatedAt in Neon, so the version changes and crawlers fetch the new card
 * instead of serving a stale name, bio or avatar.
 */
export function profileVersion(updatedAt: string | null | undefined): string {
  const t = updatedAt ? Date.parse(updatedAt) : NaN;
  return Number.isFinite(t) ? String(Math.floor(t / 1000)) : "1";
}

/** Previous names after a change: old current joins, reclaimed name leaves. */
export function nextPreviousUsernames(
  previous: string[] | null | undefined,
  current: string,
  wanted: string,
): string[] {
  return Array.from(new Set([...(previous ?? []), current].map((x) => x.toLowerCase())))
    .filter((x) => x !== wanted.toLowerCase());
}

/** One-line social preview. The full bio remains editable and private to the profile. */
export function profileBioPreview(raw: unknown, maxWords = 20): string {
  const value = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (!value) return "";
  return value.split(" ").slice(0, maxWords).join(" ");
}
