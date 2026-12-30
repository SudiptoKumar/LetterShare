import { apiError, json, publicProfile, storageGuard } from "@/lib/auth";
import { getLetterByShareToken, getProfileByUserId, incrementViews } from "@/lib/store";
import { isValidToken, redactLetterForRecipient } from "@/lib/validate";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ token: string }> };

// Public shared-letter view. Contains only the chosen letter: no sender
// identity for anonymous letters, no receipt token, no reply token, and the
// share token itself is not echoed back.
export async function GET(_req: Request, ctx: Ctx) {
  const guard = storageGuard(); if (guard) return guard;
  const { token } = await ctx.params;
  if (!isValidToken(token)) return apiError("This share link is not valid.", 404);
  const letter = await getLetterByShareToken(token);
  if (!letter || letter.status === "draft" || letter.status === "deleted" || letter.status === "hidden")
    return apiError("This shared letter is no longer available.", 404);
  const sender = letter.identity === "visible" && letter.senderId
    ? await getProfileByUserId(letter.senderId) : null;
  await incrementViews(letter.id);
  return json({
    letter: redactLetterForRecipient(letter, {
      senderProfile: sender ? publicProfile(sender) : null,
    }),
  });
}
