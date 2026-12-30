import { apiError, getSessionUser, json, notConfigured, readJson, storageGuard, tooManyRequests } from "@/lib/auth";
import {
  adProviderConfigured, earnHintCredit, hintConfig,
  isHintTestMode, verifyAdRewardToken,
} from "@/lib/hints";
import { checkRateLimit, getUserById } from "@/lib/store";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

// Rewarded ads are occasional by nature; cap completions per instance.


const PROVIDER_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const EVENT_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/**
 * POST /api/hints/earn
 *
 * Earn hint credits from a rewarded ad. There is no way to buy credits.
 *
 * Production: the credit is granted only for a completion verified on the
 * server. The ad provider's server-side verification (SSV) callback, or a
 * small webhook the owner controls that first verifies the provider's own
 * signature, signs the completion as
 * HMAC-SHA256(AD_REWARD_WEBHOOK_SECRET, "<provider>:<providerEventId>:<userId>")
 * and posts { provider, providerEventId, userId, verificationToken } here
 * (the token may also arrive as the x-ad-reward-token header). That
 * callback has no user session, so the signed userId in the body names
 * whose account is credited; the token binds it, and the browser cannot
 * mint the token, so "I watched the ad" from a client is never enough.
 * A signed-in client may also relay the same signed payload, in which
 * case the session user is credited and any body userId is ignored.
 * Without AD_REWARD_WEBHOOK_SECRET configured this returns an honest 501;
 * it never fakes a watched ad.
 *
 * Local demo mode only: a signed-in { test: true } grants a clearly
 * labelled test credit so the flow can be previewed. Test grants are
 * recorded as ad_reward_test in the ledger and flagged testMode.
 */
export async function POST(req: Request) {
  const guard = storageGuard(); if (guard) return guard;
  const config = hintConfig();
  if (!config.adsEnabled)
    return apiError("Earning credits with rewarded ads is turned off right now.", 403,
      { code: "ads_disabled" });
  if (config.adCredits <= 0)
    return apiError("Rewarded ads do not grant credits right now.", 403, { code: "ads_disabled" });

  const session = await getSessionUser(req);
  const body = await readJson(req);

  if (isHintTestMode()) {
    if (!session) return apiError("Sign in to earn hint credits.", 401);
    if (body.test !== true)
      return apiError(
        "Local demo mode: send { test: true } for a labelled test grant. No real ad exists here.",
        400, { code: "test_grant_only", testMode: true },
      );
    const limit = await checkRateLimit(`hints-earn:${session.user.id}`, 30, 60 * 60_000);
    if (!limit.allowed) return tooManyRequests("Too many ad rewards in a short time. Please wait a little.", limit);
    const outcome = await earnHintCredit(session.user.id, {
      provider: "local-test",
      providerEventId: `test-${randomUUID()}`,
      testMode: true,
    });
    return json({
      ...outcome,
      label: "Local test grant. No real ad was watched, and this never happens in production.",
    });
  }

  if (!adProviderConfigured())
    return notConfigured("Rewarded ads", ["AD_REWARD_WEBHOOK_SECRET"]);

  const provider = typeof body.provider === "string" ? body.provider.trim() : "";
  const providerEventId = typeof body.providerEventId === "string" ? body.providerEventId.trim() : "";
  if (!PROVIDER_RE.test(provider) || !EVENT_RE.test(providerEventId))
    return apiError("A verified ad completion needs a provider and its event id.", 400,
      { code: "missing_provider_event" });

  // Session user wins; otherwise the signed body userId (SSV callback).
  const userId = session?.user.id ??
    (typeof body.userId === "string" ? body.userId.trim() : "");
  if (!userId)
    return apiError("Sign in, or send the signed user id from the ad callback.", 401);

  const limit = await checkRateLimit(`hints-earn:${userId}`, 30, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests("Too many ad rewards in a short time. Please wait a little.", limit);

  const presented =
    req.headers.get("x-ad-reward-token") ??
    (typeof body.verificationToken === "string" ? body.verificationToken : null);
  const verified = verifyAdRewardToken(
    process.env.AD_REWARD_WEBHOOK_SECRET, provider, providerEventId, userId, presented,
  );
  if (!verified)
    return apiError(
      "That ad completion could not be verified on the server, so no credit was granted.",
      403, { code: "unverified_ad_reward" },
    );
  if (!session && !(await getUserById(userId)))
    return apiError("That ad completion names an account that does not exist.", 404,
      { code: "unknown_user" });

  const outcome = await earnHintCredit(userId, { provider, providerEventId });
  return json(outcome);
}
