import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { STAMPS, STAMP_CATEGORIES, STAMP_TYPES, STAMP_YEARS, filterStamps, getStamp, resolveStampId, isValidStampChoice } from "../lib/stamps.ts";
import { validateLetterInput, redactLetterForRecipient } from "../lib/validate.ts";

test("collection is 1695 single Bangla stamps only", () => {
  assert.equal(STAMPS.length, 1695);
  const legacyBd = STAMPS.filter((s) => /^bd-\d+-(19|20)\d\d$/.test(s.id));
  assert.equal(legacyBd.length, 50);
  const catalogue = STAMPS.filter((s) => s.sourceUrl);
  assert.equal(catalogue.length, 1595);
  assert.equal(new Set(STAMPS.map((s) => s.id)).size, STAMPS.length);
  assert.equal(new Set(STAMPS.map((s) => s.image)).size, STAMPS.length);
  for (const s of STAMPS) {
    assert.equal(s.type, "Stamp", s.id);
    assert.equal(s.typeBn, "একক ডাকটিকিট", s.id);
    assert.doesNotMatch(`${s.nameBn} ${s.theme} ${s.categoryBn} ${s.typeBn} ${s.issueBn ?? ""} ${s.faceValueBn ?? ""}`, /[A-Za-z]/, s.id);
    assert.match(s.image, /^\/stamps\/(bd\/)?[\w-]+\.webp$/);
    assert.ok(existsSync(new URL(`../public${s.image}`, import.meta.url)), s.image);
  }
  for (let y = 1971; y <= 2026; y++) assert.ok(STAMP_YEARS.includes(y), `year ${y}`);
  assert.deepEqual(STAMP_TYPES, ["একক ডাকটিকিট"]);
  assert.ok(STAMP_CATEGORIES.includes("স্মারক"));
  assert.ok(STAMP_CATEGORIES.includes("নিয়মিত"));
  assert.ok(filterStamps("", "2021", "all", "all", "একক ডাকটিকিট").length > 100);
  assert.ok(filterStamps("বাঘ", "all", "all", "all", "all").length > 5);
  assert.equal(getStamp("bd-flag-1971").year, 1971);
  assert.equal(getStamp("bd-392345").id, "bd-380162"); // similar alias
  assert.ok(getStamp("bd-380157")); // removed strip alias, old letters still render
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
