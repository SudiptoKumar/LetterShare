import { test } from "node:test";
import assert from "node:assert/strict";
import {
  containsAbuse, createRateLimiter, isValidToken, redactLetterForRecipient,
  stripHtml, validateEmail, validateLetterInput, validatePassword,
  validateReplayEvents, validateUsername,
} from "../lib/validate.ts";
import { LETTER_THEMES } from "../lib/types.ts";

test("username validation", () => {
  assert.equal(validateUsername("Karn.Demo").ok, true);
  assert.equal(validateUsername("Karn.Demo").value, "karn.demo");
  assert.equal(validateUsername("ab").ok, false);
  assert.equal(validateUsername("bad name!").ok, false);
  assert.equal(validateUsername("admin").ok, false);
  assert.equal(validateUsername("").ok, false);
});

test("email and password validation", () => {
  assert.equal(validateEmail("a@b.co").ok, true);
  assert.equal(validateEmail("not-an-email").ok, false);
  assert.equal(validatePassword("short").ok, false);
  assert.equal(validatePassword("long-enough").ok, true);
});

test("stripHtml stores plain text only", () => {
  assert.equal(stripHtml("<p>Hello <b>world</b></p>"), "Hello world");
  assert.equal(stripHtml("<script>alert(1)</script>প্রিয় তুমি"), "প্রিয় তুমি");
  assert.equal(stripHtml("a<br>b"), "a\nb");
  assert.equal(stripHtml(null), "");
  assert.ok(!stripHtml('<img src=x onerror="alert(1)">hi').includes("<"));
});

test("abuse filter catches English and Bangla, passes kind text", () => {
  assert.equal(containsAbuse("you are a bastard"), true);
  assert.equal(containsAbuse("তুমি একটা হারামি"), true);
  assert.equal(containsAbuse("প্রিয় তুমি, কিছু কথা চিঠিতেই সুন্দর।"), false);
  assert.equal(containsAbuse("a classy letter about bass fishing"), false);
});

test("token format", () => {
  assert.equal(isValidToken("a".repeat(43)), true);
  assert.equal(isValidToken("Ab3-_".repeat(9)), true);
  assert.equal(isValidToken("short"), false);
  assert.equal(isValidToken("has spaces and punctuation!!........"), false);
  assert.equal(isValidToken(null), false);
});

test("letter input validation and defaults", () => {
  const good = validateLetterInput({
    visibility: "private", recipientUsername: "Demo", body: "<b>হ্যালো</b>",
    theme: "alpana", identity: "visible", replyAllowed: false,
  });
  assert.equal(good.ok, true);
  assert.equal(good.value.body, "হ্যালো");
  assert.equal(good.value.recipientUsername, "demo");
  assert.equal(good.value.replyAllowed, false);
  assert.ok(LETTER_THEMES.includes(good.value.theme));

  const empty = validateLetterInput({ visibility: "public", body: "  " });
  assert.equal(empty.ok, false);

  const noRecipient = validateLetterInput({ visibility: "private", body: "hi" });
  assert.equal(noRecipient.ok, false);

  const badTheme = validateLetterInput({ visibility: "public", body: "hi", theme: "neon" });
  assert.equal(badTheme.value.theme, "classic");

  const draft = validateLetterInput({ visibility: "private", body: "", draft: true });
  assert.equal(draft.ok, true);
});

test("replay events are sanitised and ordered", () => {
  const events = validateReplayEvents([
    { t: 200, type: "insert", text: "<b>ক</b>" },
    { t: 100, type: "insert", text: "প্রিয়" },
    { t: 300, type: "delete", count: 2 },
    { t: "x", type: "insert", text: 42 },
    "junk",
  ]);
  assert.deepEqual(events.map((e) => e.t), [100, 200, 300]);
  assert.equal(events[1].text, "ক");
  assert.equal(events[2].count, 2);
  assert.deepEqual(validateReplayEvents("nope"), []);
});

const baseLetter = {
  id: "l1", visibility: "private", senderId: "user-secret", senderKey: "key-secret",
  recipientId: "user-recipient", subject: "তোমার জন্য", body: "প্রিয় তুমি",
  theme: "alpana", identity: "anonymous", replyAllowed: true,
  replayEnabled: false, replayEvents: [{ t: 1, type: "insert", text: "x" }],
  shareToken: "s".repeat(43), receiptToken: "r".repeat(43),
  status: "delivered", tags: [], views: 0, readAt: null,
  createdAt: "2026-12-30T00:00:00.000Z", updatedAt: "2026-12-30T00:00:00.000Z",
};
const senderProfile = {
  userId: "user-secret", username: "someone", displayName: "Someone",
  bio: "", avatarUrl: null, mailboxPaused: false,
};

test("redaction: anonymous letter leaks no sender identity or tokens", () => {
  const safe = redactLetterForRecipient(baseLetter, {
    viewerId: "user-recipient", senderProfile,
  });
  const serialised = JSON.stringify(safe);
  assert.equal(safe.sender, null);
  assert.ok(!serialised.includes("user-secret"));
  assert.ok(!serialised.includes("key-secret"));
  assert.ok(!serialised.includes(baseLetter.receiptToken));
  assert.ok(!serialised.includes(baseLetter.shareToken));
  assert.deepEqual(safe.replayEvents, []); // replay off: events withheld
});

test("redaction: visible identity shows profile, receipt only on request", () => {
  const letter = { ...baseLetter, identity: "visible", replayEnabled: true };
  const safe = redactLetterForRecipient(letter, { viewerId: "user-recipient", senderProfile });
  assert.equal(safe.sender.username, "someone");
  assert.equal(safe.replayEvents.length, 1);
  assert.ok(!("receiptToken" in safe));

  const forSender = redactLetterForRecipient(letter, {
    viewerId: "user-secret", senderProfile, includeReceiptToken: true,
  });
  assert.equal(forSender.receiptToken, letter.receiptToken);
  assert.equal(forSender.shareToken, letter.shareToken);
  assert.equal(forSender.isMine, true);
});

test("rate limiter fixed window", () => {
  const limiter = createRateLimiter(2, 1000);
  assert.equal(limiter.check("k", 0).allowed, true);
  assert.equal(limiter.check("k", 100).allowed, true);
  const blocked = limiter.check("k", 200);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0);
  assert.equal(limiter.check("k", 1101).allowed, true);
  assert.equal(limiter.check("other", 200).allowed, true);
});

test("username reserved, invalid and case handling", () => {
  assert.equal(validateUsername("Admin").ok, false);
  assert.equal(validateUsername("support").ok, false);
  assert.equal(validateUsername("lettershare").ok, false);
  assert.equal(validateUsername("bad name!").ok, false);
  assert.equal(validateUsername("ab").ok, false);
  const ok = validateUsername("  Karn.Letter ");
  assert.equal(ok.ok, true); assert.equal(ok.value, "karn.letter");
});
