import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const page = fs.readFileSync(new URL("../app/letters/[id]/page.tsx", import.meta.url), "utf8");
test("private/unpublished letter has no junk social action rows", () => {
  assert.match(page, /isPublishedPublic = letter\?\.visibility === "public" && letter\?\.status === "published"/);
  const gate = page.indexOf("{isPublishedPublic && (<>");
  const reactions = page.indexOf('<ReactionButton');
  const actions = page.indexOf('className="feed-actions letter-actions"');
  const story = page.indexOf('className="story-share-actions"');
  assert.ok(gate > -1 && gate < actions && actions < reactions && reactions < story);
  assert.doesNotMatch(page, /Block sender/);
  assert.match(page, /if \(!isPublishedPublic\) return;/);
});
