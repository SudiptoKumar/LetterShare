import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adRewardToken, applyAdReward, coarseArea, coarseDevice, coarseNetwork,
  createHintRateLimiter, emptyHintState, grantSignupCredits, hintConfig,
  hintEntitlement, hintMetaAtSend, hintMetaFromHeaders, hintMetaFromIpApi, hintResult, historyFor, openedFrom, phonePlatform, planReveal, preferOpenedFrom, sanitizeClientHintSignals, sanitizeHintMeta,
  spendForHint, verifyAdRewardToken,
} from "../lib/hints.ts";

const NOW = "2026-12-30T00:00:00.000Z";
let seq = 0;
const ids = () => `id-${++seq}`;
const cfg = (over = {}) => ({ freeCredits: 2, adCredits: 1, adsEnabled: true, hintCost: 1, ...over });

const allowedLetter = {
  id: "letter-1", allowHints: true,
  hintMeta: { deviceClass: "phone", networkType: "wifi", coarseArea: "BD" },
  senderId: "user-secret", senderKey: "key-secret",
};

test("config defaults and env switches", () => {
  assert.deepEqual(hintConfig({}), { freeCredits: 2, adCredits: 1, adsEnabled: true, hintCost: 1 });
  assert.equal(hintConfig({ HINT_FREE_CREDITS: "5" }).freeCredits, 5);
  assert.equal(hintConfig({ HINT_FREE_CREDITS: "0" }).freeCredits, 0);
  assert.equal(hintConfig({ HINT_AD_CREDITS: "3" }).adCredits, 3);
  assert.equal(hintConfig({ HINT_ADS_ENABLED: "false" }).adsEnabled, false);
  assert.equal(hintConfig({ HINT_ADS_ENABLED: "off" }).adsEnabled, false);
  assert.equal(hintConfig({ HINT_ADS_ENABLED: "true" }).adsEnabled, true);
  // Junk and abuse values fall back or clamp, never go negative.
  assert.equal(hintConfig({ HINT_FREE_CREDITS: "lots" }).freeCredits, 2);
  assert.equal(hintConfig({ HINT_FREE_CREDITS: "-4" }).freeCredits, 0);
  assert.equal(hintConfig({ HINT_AD_CREDITS: "9999" }).adCredits, 100);
});

test("coarseDevice returns broad classes only", () => {
  assert.equal(coarseDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148"), "phone");
  assert.equal(coarseDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit Mobile Safari"), "phone");
  assert.equal(coarseDevice("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari"), "tablet");
  assert.equal(coarseDevice("Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit Safari"), "tablet");
  assert.equal(coarseDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120"), "computer");
  assert.equal(coarseDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Safari"), "computer");
  assert.equal(coarseDevice(""), "unknown");
  assert.equal(coarseDevice(null), "unknown");
  assert.equal(coarseDevice("curl/8.0"), "unknown");
});

test("coarseNetwork keeps type, drops carrier and speed detail", () => {
  assert.equal(coarseNetwork("wifi"), "wifi");
  assert.equal(coarseNetwork("Wi-Fi"), "wifi");
  assert.equal(coarseNetwork("cellular"), "mobile-data");
  assert.equal(coarseNetwork("4g"), "mobile-data");
  assert.equal(coarseNetwork("slow-2g"), "mobile-data");
  assert.equal(coarseNetwork("ethernet"), "ethernet");
  assert.equal(coarseNetwork("Grameenphone"), null);
  assert.equal(coarseNetwork(""), null);
  assert.equal(coarseNetwork(undefined), null);
});

test("coarseArea keeps country/division, drops anything precise", () => {
  assert.equal(coarseArea("bd"), "BD");
  assert.equal(coarseArea("Dhaka Division"), "Dhaka Division");
  assert.equal(coarseArea("Chattogram"), "Chattogram");
  assert.equal(coarseArea("1212"), null); // postcode
  assert.equal(coarseArea("23.8103, 90.4125"), null); // coordinates
  assert.equal(coarseArea("House 12 Road 5 Dhanmondi"), null);
  assert.equal(coarseArea("Mirpur Section 10"), null);
  assert.equal(coarseArea(""), null);
  assert.equal(coarseArea(null), null);
});

test("sanitizeHintMeta drops identity, IP and precise fields", () => {
  const clean = sanitizeHintMeta({
    deviceClass: "phone", networkType: "4g", coarseArea: "BD",
    ip: "203.0.113.7", lat: 23.81, lng: 90.41, senderId: "user-secret",
    username: "someone", email: "a@b.example", phone: "+8801000000000",
  });
  assert.deepEqual(clean, { deviceClass: "phone", networkType: "mobile-data", coarseArea: "BD" });
  assert.deepEqual(sanitizeHintMeta(null), {});
  assert.deepEqual(sanitizeHintMeta("junk"), {});
  assert.deepEqual(sanitizeHintMeta({ deviceClass: "Pixel 8 Pro" }), {});
});

test("hintMetaFromHeaders captures coarse send-time facts only", () => {
  const headers = new Map([
    ["user-agent", "Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36"],
    ["x-network-type", "cellular"],
    ["cf-ipcountry", "BD"],
    ["x-forwarded-for", "203.0.113.7"],
  ]);
  const meta = hintMetaFromHeaders({ get: (n) => headers.get(n) ?? null });
  assert.equal(meta.deviceClass, "phone"); assert.equal(meta.networkType, "mobile-data");
  assert.equal(meta.coarseArea, "BD"); assert.equal(meta.phonePlatform, "android");
  assert.equal(meta.openedFrom, "chrome"); assert.ok(Number.isFinite(Date.parse(meta.sentAt)));
  assert.ok(!JSON.stringify(meta).includes("203.0.113.7"));
});

test("hintResult: missing allowHints is private (legacy, no retroactive consent)", () => {
  for (const letter of [
    { hintMeta: { deviceClass: "phone" } },
    { allowHints: undefined, hintMeta: { deviceClass: "phone" } },
    { allowHints: false, hintMeta: { deviceClass: "phone", coarseArea: "BD" } },
    { allowHints: "yes", hintMeta: { deviceClass: "phone" } },
  ]) {
    const result = hintResult(letter);
    assert.equal(result.allowed, false);
    assert.equal(result.hints, null);
    assert.equal(result.available, 0);
  }
});

test("hintResult: allowed letter reveals coarse fields and nothing else", () => {
  const result = hintResult(allowedLetter);
  assert.equal(result.allowed, true);
  assert.equal(result.hints.deviceClass, "phone"); assert.equal(result.hints.networkType, "wifi"); assert.equal(result.hints.coarseArea, "BD");
  assert.equal(result.available, 3);
  const serialised = JSON.stringify(result);
  assert.ok(!serialised.includes("user-secret"));
  assert.ok(!serialised.includes("key-secret"));
});

test("hintResult: allowed but nothing captured is honestly empty", () => {
  for (const hintMeta of [null, undefined, {}, { deviceClass: "unknown" }]) {
    const result = hintResult({ allowHints: true, hintMeta });
    assert.equal(result.allowed, true);
    assert.equal(result.available, 0);
    assert.equal(result.hints.deviceClass, null); assert.equal(result.hints.isp, null);
  }
  const partial = hintResult({ allowHints: true, hintMeta: { deviceClass: "computer" } });
  assert.equal(partial.available, 1);
  assert.equal(partial.hints.networkType, null);
});

test("planReveal checks consent before balance", () => {
  const privateLetter = { allowHints: false, hintMeta: { deviceClass: "phone" } };
  assert.equal(planReveal({ letter: privateLetter, balance: 0, alreadyRevealed: false }).plan, "sender_private");
  assert.equal(planReveal({ letter: privateLetter, balance: 9, alreadyRevealed: false }).cost, 0);
  assert.equal(planReveal({ letter: { allowHints: true, hintMeta: null }, balance: 9, alreadyRevealed: false }).plan, "unavailable");
  assert.equal(planReveal({ letter: allowedLetter, balance: 0, alreadyRevealed: false }).plan, "insufficient");
  assert.equal(planReveal({ letter: allowedLetter, balance: 1, alreadyRevealed: false }).plan, "spend");
  const again = planReveal({ letter: allowedLetter, balance: 0, alreadyRevealed: true });
  assert.equal(again.plan, "already");
  assert.equal(again.cost, 0);
});

test("signup grant: 2 free credits, once only", () => {
  const state = emptyHintState();
  const first = grantSignupCredits(state, "user-1", cfg(), NOW, ids);
  assert.equal(first.granted, true);
  assert.equal(first.account.balance, 2);
  assert.equal(first.entry.kind, "signup");
  assert.equal(first.entry.delta, 2);

  const second = grantSignupCredits(state, "user-1", cfg(), NOW, ids);
  assert.equal(second.granted, false);
  assert.equal(second.account.balance, 2);
  assert.equal(historyFor(state, "user-1").length, 1);

  // Spending down to zero never re-grants.
  state.accounts[0].balance = 0;
  assert.equal(grantSignupCredits(state, "user-1", cfg(), NOW, ids).account.balance, 0);
});

test("signup grant honours configured free amount, including zero", () => {
  const five = emptyHintState();
  assert.equal(grantSignupCredits(five, "u", cfg({ freeCredits: 5 }), NOW, ids).account.balance, 5);
  const zero = emptyHintState();
  const out = grantSignupCredits(zero, "u", cfg({ freeCredits: 0 }), NOW, ids);
  assert.equal(out.account.balance, 0);
  assert.equal(out.entry, null);
  assert.ok(out.account.signupGrantedAt); // marked, so no later retro-grant
  assert.equal(historyFor(zero, "u").length, 0);
});

test("spend: 1 credit reveals, second view free, history records both sides", () => {
  const state = emptyHintState();
  const first = spendForHint(state, { userId: "user-1", letter: allowedLetter, config: cfg() }, NOW, ids);
  assert.equal(first.plan, "spend");
  assert.equal(first.cost, 1);
  assert.equal(first.balance, 1); // 2 free - 1
  assert.equal(first.result.hints.deviceClass, "phone");

  const second = spendForHint(state, { userId: "user-1", letter: allowedLetter, config: cfg() }, NOW, ids);
  assert.equal(second.plan, "already");
  assert.equal(second.cost, 0);
  assert.equal(second.balance, 1);

  const history = historyFor(state, "user-1");
  assert.deepEqual(history.map((e) => [e.kind, e.delta]), [["hint_spend", -1], ["signup", 2]]);
  assert.equal(history[0].letterId, "letter-1");
  assert.equal(history[0].balanceAfter, 1);
});

test("spend: private, legacy and empty letters never spend", () => {
  const state = emptyHintState();
  grantSignupCredits(state, "user-1", cfg(), NOW, ids);
  for (const letter of [
    { id: "a", allowHints: false, hintMeta: { deviceClass: "phone" } },
    { id: "b", hintMeta: { deviceClass: "phone" } }, // legacy: no field
    { id: "c", allowHints: true, hintMeta: null },
  ]) {
    const out = spendForHint(state, { userId: "user-1", letter, config: cfg() }, NOW, ids);
    assert.notEqual(out.plan, "spend");
    assert.equal(out.balance, 2);
    assert.equal(out.entry, null);
  }
  assert.equal(state.reveals.length, 0);
  assert.equal(historyFor(state, "user-1").length, 1); // signup only
});

test("spend: insufficient balance spends nothing until an ad is earned", () => {
  const state = emptyHintState();
  grantSignupCredits(state, "user-1", cfg({ freeCredits: 0 }), NOW, ids);
  const blocked = spendForHint(state, { userId: "user-1", letter: allowedLetter, config: cfg() }, NOW, ids);
  assert.equal(blocked.plan, "insufficient");
  assert.equal(blocked.balance, 0);
  assert.equal(state.reveals.length, 0);

  applyAdReward(state, { userId: "user-1", provider: "admob", providerEventId: "evt-1", credits: 1, config: cfg() }, NOW, ids);
  const ok = spendForHint(state, { userId: "user-1", letter: allowedLetter, config: cfg() }, NOW, ids);
  assert.equal(ok.plan, "spend");
  assert.equal(ok.balance, 0);
});

test("ad reward: credited once per provider event, replays are duplicates", () => {
  const state = emptyHintState();
  const first = applyAdReward(state,
    { userId: "user-1", provider: "admob", providerEventId: "evt-9", credits: 1, config: cfg() }, NOW, ids);
  assert.equal(first.duplicate, false);
  assert.equal(first.account.balance, 3); // 2 free + 1 ad
  assert.equal(first.entry.kind, "ad_reward");

  const replay = applyAdReward(state,
    { userId: "user-1", provider: "admob", providerEventId: "evt-9", credits: 1, config: cfg() }, NOW, ids);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.account.balance, 3);

  const otherProvider = applyAdReward(state,
    { userId: "user-1", provider: "unity", providerEventId: "evt-9", credits: 1, config: cfg() }, NOW, ids);
  assert.equal(otherProvider.duplicate, false);
  assert.equal(otherProvider.account.balance, 4);
});

test("ad reward: local test grants are labelled in the ledger", () => {
  const state = emptyHintState();
  const out = applyAdReward(state,
    { userId: "user-1", provider: "local-test", providerEventId: "test-1", credits: 1, testMode: true, config: cfg() },
    NOW, ids);
  assert.equal(out.entry.kind, "ad_reward_test");
  assert.match(out.entry.note, /test/i);
});

test("ad reward token: only the server secret can mint a valid token", () => {
  const secret = "test-secret-value";
  const token = adRewardToken(secret, "admob", "evt-1", "user-1");
  assert.equal(verifyAdRewardToken(secret, "admob", "evt-1", "user-1", token), true);
  // Wrong user, wrong event, wrong secret, junk, and missing secret all fail.
  assert.equal(verifyAdRewardToken(secret, "admob", "evt-1", "user-2", token), false);
  assert.equal(verifyAdRewardToken(secret, "admob", "evt-2", "user-1", token), false);
  assert.equal(verifyAdRewardToken("other-secret", "admob", "evt-1", "user-1", token), false);
  assert.equal(verifyAdRewardToken(secret, "admob", "evt-1", "user-1", "deadbeef"), false);
  assert.equal(verifyAdRewardToken(secret, "admob", "evt-1", "user-1", null), false);
  assert.equal(verifyAdRewardToken(undefined, "admob", "evt-1", "user-1", token), false);
});

test("rate limiter fixed window", () => {
  const limiter = createHintRateLimiter(2, 1000);
  assert.equal(limiter.check("k", 0).allowed, true);
  assert.equal(limiter.check("k", 100).allowed, true);
  assert.equal(limiter.check("k", 200).allowed, false);
  assert.equal(limiter.check("k", 1101).allowed, true);
  assert.equal(limiter.check("other", 200).allowed, true);
});

test("ip-api mapping keeps network/area, drops IP and coordinates", () => {
  const meta = hintMetaFromIpApi({ status: "success", country: "Bangladesh", regionName: "Dhaka Division", district: "Dhaka District", city: "Dhaka", isp: "Example ISP", org: "Example Org", timezone: "Asia/Dhaka", mobile: true, proxy: false, hosting: false, query: "203.0.113.7", lat: 23.8, lon: 90.4, zip: "1212" });
  assert.equal(meta.city, "Dhaka"); assert.equal(meta.isp, "Example ISP");
  assert.equal(meta.networkType, "mobile-data"); assert.equal(meta.mobile, true);
  assert.ok(!JSON.stringify(meta).includes("203.0.113.7"));
  assert.ok(!("lat" in meta) && !("lon" in meta) && !("zip" in meta) && !("org" in meta));
  assert.ok(!("org" in hintResult({ allowHints: true, hintMeta: { isp: "Example ISP", org: "Example Org" } }).hints));
  assert.equal(meta.district, "Dhaka District"); assert.equal(meta.postcode, "1212");
});

test("SIM mobile network: carrier ISP + area kept, missing fields stay null, no fake", async () => {
  // ip-api on a SIM connection: mobile flag + carrier name in isp.
  const sim = hintMetaFromIpApi({ status: "success", country: "Bangladesh", regionName: "Dhaka Division", city: "Dhaka", isp: "Grameenphone", mobile: true, proxy: false, hosting: false });
  assert.equal(sim.networkType, "mobile-data"); assert.equal(sim.isp, "Grameenphone");
  assert.equal(sim.city, "Dhaka"); assert.equal(sim.country, "Bangladesh");
  // Missing pieces are absent, never invented: no isp/city/postcode keys.
  const sparse = hintMetaFromIpApi({ status: "success", country: "Bangladesh", mobile: true });
  assert.equal(sparse.networkType, "mobile-data");
  assert.ok(!("isp" in sparse) && !("city" in sparse) && !("postcode" in sparse));
  assert.deepEqual(hintMetaFromIpApi({ status: "fail" }), {});
  assert.deepEqual(hintMetaFromIpApi(null), {});
  // Reveal: missing network/ISP/area are null (card hides those rows), and
  // false flags alone never count as an available hint.
  const empty = hintResult({ allowHints: true, hintMeta: { mobile: false, proxy: false, hosting: false, batteryCharging: false } });
  assert.equal(empty.available, 0);
  assert.equal(empty.hints.networkType, null); assert.equal(empty.hints.isp, null); assert.equal(empty.hints.coarseArea, null);
  // Device-reported Wi-Fi wins over the IP mobile flag (SIM router case);
  // with no device type, the mobile flag alone gives mobile-data.
  const headers = new Map([
    ["user-agent", "Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36"],
    ["x-forwarded-for", "203.0.113.7"],
  ]);
  const fetchFn = async () => ({ ok: true, json: async () => ({ status: "success", country: "Bangladesh", city: "Dhaka", isp: "Grameenphone", mobile: true, proxy: false, hosting: false }) });
  const wifi = await hintMetaAtSend({ get: (n) => headers.get(n) ?? null }, fetchFn, { networkType: "wifi" });
  assert.equal(wifi.networkType, "wifi"); assert.equal(wifi.isp, "Grameenphone");
  const cell = await hintMetaAtSend({ get: (n) => headers.get(n) ?? null }, fetchFn, { networkType: "cellular" });
  assert.equal(cell.networkType, "mobile-data");
  const noType = await hintMetaAtSend({ get: (n) => headers.get(n) ?? null }, fetchFn, {});
  assert.equal(noType.networkType, "mobile-data");
  // Lookup failure keeps header facts only; nothing is guessed.
  const failed = await hintMetaAtSend({ get: (n) => headers.get(n) ?? null }, async () => { throw new Error("down"); }, {});
  assert.equal(failed.networkType, undefined); assert.equal(failed.isp, undefined);
});

test("30-day free unlimited: entitlement boundary and no credit spend", () => {
  const created = "2027-01-01T00:00:00.000Z";
  assert.equal(hintEntitlement(created, "2027-01-30T23:59:59.000Z").freeUnlimited, true);
  assert.equal(hintEntitlement(created, "2027-01-31T00:00:00.000Z").freeUnlimited, false);
  assert.equal(hintEntitlement(created, created).freeUntil, "2027-01-31T00:00:00.000Z");
  const state = emptyHintState();
  grantSignupCredits(state, "new-user", cfg({ freeCredits: 0 }), created, ids);
  const out = spendForHint(state, { userId: "new-user", letter: allowedLetter, config: cfg(), accountCreatedAt: created }, "2027-01-15T00:00:00.000Z", ids);
  assert.equal(out.plan, "free"); assert.equal(out.cost, 0); assert.equal(out.balance, 0);
  assert.equal(state.reveals.length, 1);
  assert.equal(state.ledger.filter((e) => e.kind === "hint_spend").length, 0);
  const old = spendForHint(state, { userId: "new-user", letter: { ...allowedLetter, id: "letter-2" }, config: cfg(), accountCreatedAt: created }, "2027-02-01T00:00:00.000Z", ids);
  assert.equal(old.plan, "insufficient");
});

test("browser signals: platform, opened-from, battery, screen, writing sanitized", () => {
  assert.equal(phonePlatform("Mozilla iPhone Mobile"), "iphone");
  assert.equal(phonePlatform("Mozilla Android Mobile"), "android");
  assert.equal(openedFrom("Mozilla FBAN/FB4A", null), "facebook");
  assert.equal(openedFrom("Mozilla Instagram 300", null), "instagram");
  assert.equal(openedFrom("Mozilla Chrome", "https://www.facebook.com/"), "facebook");
  assert.equal(openedFrom("Mozilla Chrome/120.0", null), "chrome");
  // Karn WhatsApp in-app browser + every Meta/social app, UA and referrer.
  const samples = [
    ["Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36 WhatsApp/2.24.1.78", null, "whatsapp"],
    ["Mozilla/5.0 (iPhone) AppleWebKit WhatsApp/24.1", null, "whatsapp"],
    ["Mozilla Chrome", "https://wa.me/", "whatsapp"],
    ["Mozilla Chrome", "android-app://com.whatsapp", "whatsapp"],
    ["Mozilla FBAN/FB4A FBAV/440", null, "facebook"],
    ["Mozilla Instagram 300.0 Android", null, "instagram"],
    ["Mozilla FBAN/MessengerForAndroid FBAV/440", null, "messenger"],
    ["Mozilla FB_IAB/MESSENGER", null, "messenger"],
    ["Mozilla Chrome", "https://www.messenger.com/", "messenger"],
    ["Mozilla Barcelona 300.0 Android", null, "threads"],
    ["Mozilla Chrome", "https://www.threads.net/", "threads"],
    ["Mozilla Telegram-Android/10.0", null, "telegram"],
    ["Mozilla Chrome", "https://t.me/", "telegram"],
    ["Mozilla TwitterAndroid/10.0", null, "x"],
    ["Mozilla Chrome", "https://x.com/", "x"],
    ["Mozilla Reddit/2024.1 Android", null, "reddit"],
    ["Mozilla musical_ly_2024 TikTok", null, "tiktok"],
    ["Mozilla Snapchat/12.0 Android", null, "snapchat"],
    ["Mozilla LinkedInApp/4.1 Android", null, "linkedin"],
    ["Mozilla Pinterest/12.0 Android", null, "pinterest"],
    ["Mozilla YouTube/19.0 Android", null, "youtube"],
    ["Mozilla Chrome", "https://youtu.be/", "youtube"],
    ["Mozilla Discord/200 Android", null, "discord"],
    ["Mozilla Chrome", "https://discord.com/channels", "discord"],
  ];
  for (const [ua, ref, want] of samples) assert.equal(openedFrom(ua, ref), want, `${ua} ${ref}`);
  assert.equal(sanitizeClientHintSignals({ userAgent: "Mozilla WhatsApp/2.24" }).openedFrom, "whatsapp");
  assert.equal(hintResult({ allowHints: true, hintMeta: { openedFrom: "whatsapp" } }).hints.openedFrom, "whatsapp");
  const clean = sanitizeClientHintSignals({ networkType: "wifi", batteryPercent: 15, batteryCharging: true, screenMode: "dark", writingSeconds: 300, erasedCount: 3, referrer: "https://l.instagram.com/", ip: "1.2.3.4", lat: 1 });
  assert.deepEqual(clean, { networkType: "wifi", openedFrom: "instagram", batteryPercent: 15, batteryCharging: true, screenMode: "dark", writingSeconds: 300, erasedCount: 3 });
  assert.deepEqual(sanitizeClientHintSignals({ batteryPercent: 999, screenMode: "blue", writingSeconds: -5 }), { batteryPercent: 100, writingSeconds: 0 });
  const r = hintResult({ allowHints: true, hintMeta: { ...clean, phonePlatform: "android", sentAt: NOW, district: "Dhaka", postcode: "1212" } });
  assert.equal(r.hints.batteryPercent, 15); assert.equal(r.hints.erasedCount, 3);
  assert.equal(r.hints.postcode, "1212"); assert.equal(r.hints.openedFrom, "instagram");
});

test("opened-from: exact browser name, app name in-app, legacy browser kept", async () => {
  const browsers = [
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120.0 Mobile Safari/537.36", "chrome"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605 Version/17.0 Mobile/15E148 Safari/604.1", "safari"],
    ["Mozilla/5.0 (Macintosh) AppleWebKit/605 Version/17.0 Safari/605.1", "safari"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537 OPR/80.0", "opera"],
    ["Opera/9.80 (Android; Opera Mini/36.2) Presto/2.12", "opera-mini"],
    ["Mozilla/5.0 (iPhone) AppleWebKit OPiOS/17.0 Mobile Safari/605", "opera"],
    ["Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0", "firefox"],
    ["Mozilla/5.0 (iPhone) AppleWebKit FxiOS/121.0 Mobile Safari/605", "firefox"],
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537 Edg/120.0", "edge"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537 EdgA/120.0", "edge"],
    ["Mozilla/5.0 (iPhone) AppleWebKit EdgiOS/120.0 Mobile Safari/605", "edge"],
    ["Mozilla/5.0 (Linux; Android 14; SM-S918B) SamsungBrowser/24.0 Chrome/117 Mobile Safari/537", "samsung-internet"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537 Brave", "brave"],
    ["Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537 Vivaldi/6.5", "vivaldi"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120 YaBrowser/24.1 Mobile Safari/537", "yandex"],
    ["Mozilla/5.0 (Linux; Android 14) UCBrowser/13.4 Mobile Safari/537", "uc-browser"],
    ["Mozilla/5.0 (iPhone) AppleWebKit DuckDuckGo/7 Mobile Safari/605", "duckduckgo"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome/120 MiuiBrowser/17.0 Mobile Safari/537", "mi-browser"],
    ["Mozilla/5.0 (iPhone) AppleWebKit CriOS/120.0 Mobile/15E148 Safari/604", "chrome"],
    ["Mozilla/5.0", "browser"],
  ];
  for (const [ua, want] of browsers) assert.equal(openedFrom(ua, null), want, ua);
  // In-app webview with no readable app name is অ্যাপ/App, never Chrome.
  assert.equal(openedFrom("Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/x; wv) AppleWebKit Chrome/120 Mobile Safari/537", null), "app");
  assert.equal(openedFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605 Mobile/15E148", null), "app");
  assert.equal(openedFrom("Mozilla Chrome/120", "android-app://com.example.reader"), "app");
  // App detection still beats the Chrome/Safari tokens inside its UA.
  assert.equal(openedFrom("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537 WhatsApp/2.24", null), "whatsapp");
  // Stored values sanitize through; junk and raw UA never do.
  for (const v of ["chrome", "safari", "opera", "app", "browser", "whatsapp"])
    assert.equal(sanitizeHintMeta({ openedFrom: v }).openedFrom, v);
  assert.equal(sanitizeHintMeta({ openedFrom: "Mozilla Chrome/120" }).openedFrom, undefined);
  // Old letters: legacy "browser" and old app slugs reveal unchanged.
  assert.equal(hintResult({ allowHints: true, hintMeta: { openedFrom: "browser" } }).hints.openedFrom, "browser");
  assert.equal(hintResult({ allowHints: true, hintMeta: { openedFrom: "facebook" } }).hints.openedFrom, "facebook");
  // Precedence: app either side, then specific browser, then unknown.
  assert.equal(preferOpenedFrom("chrome", "whatsapp"), "whatsapp");
  assert.equal(preferOpenedFrom("whatsapp", "chrome"), "whatsapp");
  assert.equal(preferOpenedFrom("chrome", "brave"), "brave");
  assert.equal(preferOpenedFrom("safari", "browser"), "safari");
  assert.equal(preferOpenedFrom("browser", undefined), "browser");
  // Send-time capture: client brands name Brave; server app UA stands.
  const headersOf = (ua) => ({ get: (n) => (n === "user-agent" ? ua : null) });
  const brave = await hintMetaAtSend(
    headersOf("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537"),
    fetch, { userAgent: "Mozilla/5.0 Chrome/120", brands: "Chromium Google Chrome Brave" });
  assert.equal(brave.openedFrom, "brave");
  const wa = await hintMetaAtSend(
    headersOf("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537 WhatsApp/2.24"),
    fetch, { userAgent: "Mozilla/5.0 Chrome/120", brands: "Google Chrome" });
  assert.equal(wa.openedFrom, "whatsapp");
  const safari = await hintMetaAtSend(
    headersOf("Mozilla/5.0 (iPhone) AppleWebKit Version/17 Mobile/15E148 Safari/604"),
    fetch, { userAgent: "Mozilla/5.0 (iPhone) AppleWebKit Version/17 Mobile/15E148 Safari/604" });
  assert.equal(safari.openedFrom, "safari");
});
