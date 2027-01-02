import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compose = read("app/compose/page.tsx");

test("compose recipient header shows clean @username, no initial circle", () => {
  assert.doesNotMatch(compose, /recipientInitial/);
  assert.doesNotMatch(compose, /\|\| "ক"/);
  assert.match(compose, /className="compose-b-at"/);
  assert.match(compose, /placeholder="username"/);
});

test("guest compose hides Private/Public/Draft and stays private", () => {
  assert.match(compose, /const signedIn = state === "in" && !!me;/);
  assert.match(compose, /const isPublic = signedIn && publicChoice;/);
  assert.match(compose, /\{signedIn \? \(<div className="compose-b-moderow"/);
});
