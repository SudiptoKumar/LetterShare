import { getSessionUser, json, storageGuard } from "@/lib/auth";
import { checkUsernameAvailability } from "@/lib/store";
import { RESERVED_USERNAMES, validateUsername } from "@/lib/validate";
import { usernameCooldownUntil } from "@/lib/profile";
export const dynamic = "force-dynamic";

// Live instant availability. One server truth for register, claim, profile
// and settings: Neon profiles + username_claims, current and previous,
// reserved names, normalised (@, spaces, case) before any lookup.
export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const name = new URL(req.url).searchParams.get("check") ?? "";
  const v = validateUsername(name);
  if (!v.ok) {
    const reserved = RESERVED_USERNAMES.has(v.value);
    return json({
      available: false, status: reserved ? "reserved" : "invalid",
      username: v.value, reason: v.error, suggestions: [],
    });
  }
  try {
    const session = await getSessionUser(req).catch(() => null);
    const mine = session?.profile;
    const cooldownUntil = mine ? usernameCooldownUntil(mine.usernameChangedAt) : null;
    const result = await checkUsernameAvailability(v.value, mine?.userId ?? session?.user?.id ?? null);
    if (result.status === "current")
      return json({ available: false, current: true, status: "current", username: v.value, reason: "This is your current username.", suggestions: [], cooldownUntil });
    const suggestions: string[] = [];
    if (!result.available) {
      const base = v.value.slice(0, 22).replace(/[._-]+$/, "");
      const candidates = [`${base}.chithi`, `${base}_dak`, `priyo.${base}`, `${base}bd`, `${base}.letter`, `${base}2`, `${base}.bd`];
      for (const c of candidates) {
        const cv = validateUsername(c);
        if (!cv.ok || suggestions.includes(cv.value)) continue;
        // Suggestions are checked with the same server truth, never guessed.
        if ((await checkUsernameAvailability(cv.value)).available) suggestions.push(cv.value);
        if (suggestions.length >= 3) break;
      }
    }
    return json({
      available: result.available,
      status: result.status === "own-previous" ? "available" : result.status,
      username: v.value, suggestions, cooldownUntil,
      reason: result.status === "taken" ? "That username is taken. Choose another."
        : result.status === "previous" ? "That username was used before and still redirects. Choose another."
        : null,
    });
  } catch {
    return json({
      available: false, status: "error", username: v.value,
      reason: "Could not check right now. Try again.", suggestions: [],
    }, 503);
  }
}
