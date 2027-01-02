import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const compose = read("app/compose/page.tsx");
const css = read("app/globals.css");
const privacy = read("app/privacy/page.tsx");
const terms = read("app/terms/page.tsx");

test("compose Design B envelope flap, no toggles, defaults on for all", () => {
  assert.match(compose, /compose-b-flap/);
  assert.match(compose, /compose-b-arc/);
  assert.match(compose, /compose-b-paper/);
  assert.match(compose, /SendFeatherIcon/);
  assert.match(compose, /PostBoxMenuIcon/);
  assert.doesNotMatch(compose, /<Toggle/);
  assert.doesNotMatch(compose, /TemplatePicker|StampPicker|LetterPaper|ReplayPlayer/);
  assert.doesNotMatch(compose, /প্রিভিউ|Preview/);
  assert.match(compose, /const IDENTITY = "anonymous" as const;/);
  assert.match(compose, /const REPLY_ALLOWED = true;/);
  assert.match(compose, /const ALLOW_HINTS = true;/);
  assert.match(compose, /const REPLAY_ON = true;/);
  assert.match(compose, /identity: IDENTITY, anonymous: true/);
  assert.match(compose, /replyAllowed: REPLY_ALLOWED, allowHints: ALLOW_HINTS/);
  assert.match(compose, /replayEnabled: REPLAY_ON/);
});

test("theme circles instant, stamp sheet random and cross icon only", () => {
  assert.match(compose, /THEMES\.map/);
  assert.match(compose, /onClick=\{\(\) => setThemeId\(t\.id\)\}/);
  assert.match(compose, /compose-b-chipwrap/);
  assert.match(compose, /className="compose-b-random"/);
  assert.match(compose, /className="compose-b-close"/);
  assert.match(compose, /zero overlap with last set/);
  assert.match(compose, /randomStamps\(prev\)/);
  // Random and cross carry aria labels only, no visible text.
  assert.doesNotMatch(compose, /compose-b-random"[^>]*>\s*\{L\(/);
  assert.doesNotMatch(compose, /compose-b-close"[^>]*>\s*\{L\(/);
  // Other buttons are icon plus text.
  assert.match(compose, /compose-b-iconbtn/);
  assert.match(css, /\.compose-b-flap\{height:132px/);
  assert.doesNotMatch(css, /\.compose-b-send\{position:fixed/);
  assert.match(css, /clip-path:polygon\(0 0,100% 0,100% 82%,50% 100%,0 82%\)/);
  assert.match(css, /\.compose-b-arc\{[^}]*margin-top:-28px/);
});

test("terms and privacy state the one rule for everyone", () => {
  for (const page of [privacy, terms]) {
    assert.match(page, /সব চিঠিতেই প্রাপক/);
    assert.match(page, /On every letter the receiver may unlock/);
    assert.doesNotMatch(page, /চালু থাকলে|When on, the receiver|turn replay off|রিপ্লে বন্ধ/);
  }
});
