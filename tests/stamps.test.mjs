import { test } from "node:test";
import assert from "node:assert/strict";
import { STAMPS, getStamp, resolveStampId, isValidStampChoice } from "../lib/stamps.ts";
import { validateLetterInput, redactLetterForRecipient } from "../lib/validate.ts";

test("collection has 100 real stamps with images", () => {
  assert.equal(STAMPS.length, 100);
  const bd = STAMPS.filter((s) => s.id.startsWith("bd-") && s.year >= 1972 && s.year <= 2000);
  assert.equal(bd.length, 50);
  assert.equal(new Set(bd.map((s) => s.image)).size, 50);
  assert.equal(new Set(STAMPS.map((s) => s.id)).size, STAMPS.length);
  for (const s of STAMPS) assert.match(s.image, /^\/stamps\/\d+\.webp$/);
  assert.equal(getStamp("bd-flag-1971").year, 1971);
});

test("selected stamp persists, random resolves to a real stamp", () => {
  assert.equal(resolveStampId("bd-map-1971"), "bd-map-1971");
  assert.ok(getStamp(resolveStampId("random", () => 0)));
  assert.ok(getStamp(resolveStampId("random", () => 0.999)));
  assert.ok(getStamp(resolveStampId(null)));
  assert.ok(getStamp(resolveStampId("not-a-stamp")));
  assert.equal(isValidStampChoice("random"), true);
  assert.equal(isValidStampChoice("bd-map-1971"), true);
  assert.equal(isValidStampChoice("nope"), false);
});

test("letter input defaults to random and carries chosen stamp", () => {
  const base = { visibility: "private", recipientUsername: "karn", body: "hello" };
  assert.equal(validateLetterInput(base).value.stampId, "random");
  assert.equal(validateLetterInput({ ...base, stampId: "bd-flag-1971" }).value.stampId, "bd-flag-1971");
  const safe = redactLetterForRecipient({ id: "1", visibility: "private", senderId: null, senderKey: "k", recipientId: "2", subject: "", body: "x", theme: "classic", stampId: "bd-flag-1971", identity: "anonymous", replyAllowed: true, replayEnabled: false, replayEvents: [], shareToken: null, receiptToken: "r", status: "delivered", tags: [], views: 0, readAt: null, createdAt: "", updatedAt: "" });
  assert.equal(safe.stampId, "bd-flag-1971");
});
