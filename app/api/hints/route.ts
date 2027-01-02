import { apiError, getSessionUser, json, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import { checkRateLimit } from "@/lib/store";
import {
  getHintAccountView, getHintLetterStatus, revealHintForLetter,
} from "@/lib/hints";
import { resolveDeviceModelName } from "@/lib/device-model-lookup";

export const dynamic = "force-dynamic";

// Reveals are cheap but personal; cap runaway clients per instance.


/**
 * GET /api/hints[?letterId=...]
 * Balance, credit history, and the free/ad config. With letterId, also
 * this letter's hint status for the recipient (already-revealed hints are
 * returned free; unrevealed hints are never included).
 */
export async function GET(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to see your hint credits.", 401);
  const view = await getHintAccountView(session.user.id);
  const letterId = new URL(req.url).searchParams.get("letterId");
  const letter = letterId ? await getHintLetterStatus(session.user.id, letterId) : null;
  if (letter?.hints?.deviceModel) letter.hints.deviceModel = await resolveDeviceModelName(letter.hints.deviceModel);
  return json({ ...view, ...(letterId ? { letter } : {}) });
}

/**
 * POST /api/hints  { letterId }
 * Reveal hints for one letter for 1 credit. Recipient only. If the sender
 * turned hints off (or the letter predates hint consent), nothing is
 * spent and the response explains the sender kept it private. A repeat
 * view of an already-revealed letter is free.
 */
export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const session = await getSessionUser(req);
  if (!session) return apiError("Sign in to use hint credits.", 401);
  const body = await readJson(req);
  const letterId = typeof body.letterId === "string" ? body.letterId.trim() : "";
  if (!letterId) return apiError("Choose a letter first.", 400);

  const limit = await checkRateLimit(`hints-use:${session.user.id}`, 60, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many hint requests. Please wait a little.", limit);

  const outcome = await revealHintForLetter(session.user.id, letterId);
  if (outcome.hints?.deviceModel) outcome.hints.deviceModel = await resolveDeviceModelName(outcome.hints.deviceModel);
  switch (outcome.code) {
    case "not_found":
      return apiError("That letter could not be found.", 404, { code: outcome.code, balance: outcome.balance });
    case "not_recipient":
      return apiError("Hints are only for the person this letter was sent to.", 403,
        { code: outcome.code, balance: outcome.balance });
    case "insufficient_credits":
      return apiError("You need 1 hint credit for this letter. Watch a rewarded ad to earn one, free.",
        402, { ...outcome });
    default:
      // revealed / already_revealed / sender_private / unavailable.
      // Private and unavailable are honest 200s: no credit was spent.
      return json(outcome);
  }
}
