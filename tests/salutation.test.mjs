import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { diffEvents, ensureFinal, frameAt } from "../lib/replay.ts";
import { redactLetterForRecipient, validateLetterInput, validateReplayEvents } from "../lib/validate.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("salutation ready options plus self write in compose", () => {
  const compose = read("app/compose/page.tsx");
  for (const value of ["প্রিয় তুমি,", "প্রিয় বন্ধু,", "স্নেহের তুমি,", "মায়ার মানুষ,", "প্রিয়জন,", "হৃদয়ের মানুষ,"]) {
    assert.match(compose, new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(compose, /id="salutation"/);
  assert.match(compose, /নিজে লিখুন/);
  assert.match(compose, /subject: subject\.trim\(\), salutation, body, signOff/);
});

test("salutation stored and shown exact receiver share surfaces", () => {
  assert.match(read("db/migrations/013_salutation.sql"), /ADD COLUMN IF NOT EXISTS salutation TEXT/);
  assert.match(read("lib/store.ts"), /salutation: r\.salutation/);
  assert.match(read("components/LetterPaper.tsx"), /letter-salutation/);
  for (const path of ["app/feed/page.tsx", "components/PublicProfilePage.tsx", "app/share/[token]/page.tsx", "app/letters/[id]/page.tsx"]) {
    assert.match(read(path), /salutation=\{/);
    assert.match(read(path), /letter\.salutation/);
  }
  const { value } = validateLetterInput({
    visibility: "private", recipientUsername: "kumar", subject: "বিষয়",
    salutation: "মায়ার মানুষ,", body: "কিছু কথা", signOff: "ভালোবাসায়,\nবেনামী",
    replayEnabled: true, replayEvents: [],
  });
  assert.equal(value.salutation, "মায়ার মানুষ,");
  const safe = redactLetterForRecipient({
    id: "1", visibility: "private", senderId: null, senderKey: null, recipientId: "2",
    subject: value.subject, salutation: value.salutation, body: value.body, signOff: value.signOff,
    theme: value.theme, identity: "anonymous", replyAllowed: true, replayEnabled: true,
    replayEvents: value.replayEvents, shareToken: null, receiptToken: "x", status: "delivered",
    tags: [], views: 0, readAt: null, createdAt: "", updatedAt: "",
  });
  assert.equal(safe.salutation, "মায়ার মানুষ,");
});

test("replay salutation exact from start and through edits", () => {
  const seeded = [
    ...diffEvents("", "প্রিয় তুমি,", 0, "salutation"),
    ...diffEvents("প্রিয় তুমি,", "মায়ার মানুষ,", 900, "salutation"),
    ...diffEvents("", "কিছু কথা", 1200, "body"),
  ];
  const validated = validateReplayEvents(seeded);
  assert.equal(frameAt(validated, 0).salutation, "প্রিয় তুমি,");
  assert.equal(frameAt(validated, 899).salutation, "প্রিয় তুমি,");
  assert.equal(frameAt(validated, 900).salutation, "মায়ার মানুষ,");
  assert.equal(frameAt(validated, 1200).body, "কিছু কথা");

  const untouched = ensureFinal(diffEvents("", "কিছু কথা", 500, "body"), "কিছু কথা", "", 500, "প্রিয়জন,");
  assert.equal(frameAt(untouched, 0).salutation, "প্রিয়জন,");
  assert.equal(frameAt(untouched, Number.POSITIVE_INFINITY).salutation, "প্রিয়জন,");
});
