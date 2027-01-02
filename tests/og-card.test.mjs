import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("OG card is original postcard with Divider 3 Shapla Pond small buds", () => {
  const og = read("lib/og.tsx");
  assert.match(og, /function shaplaPondDivider\(\)/);
  assert.match(og, /shaplaFlower\(392, 314, \.82\)/);
  assert.match(og, /shaplaBud\(238, 316, \.62\)/);
  assert.match(og, /shaplaBud\(546, 316, \.62\)/);
  assert.match(og, /borderRow\(34, false\)/);
  assert.match(og, /borderRow\(540, true\)/);
  assert.match(og, /rotate\(-3 965 300\)/);
  assert.doesNotMatch(og, /avatarSrc|avatarClip|initial:/);
});

test("invitation stays outside every OG card", () => {
  for (const file of [
    "app/opengraph-image/route.tsx",
    "app/[username]/opengraph-image/route.tsx",
    "app/letters/[id]/opengraph-image/route.tsx",
    "lib/og.tsx",
  ]) {
    assert.doesNotMatch(read(file), /আমাকে বেনামী চিঠি লিখুন/, file);
  }
  assert.match(read("lib/share.ts"), /আমাকে বেনামী চিঠি লিখুন।/);
  assert.doesNotMatch(read("app/[username]/opengraph-image/route.tsx"), /presetAvatar|avatarUrl|profile\.bio/);
});

test("all OG routes use the cache-busted card version", () => {
  assert.match(read("lib/site.ts"), /OG_CARD_VERSION = "shapla-pond-3-name-gap-20270102"/);
  assert.match(read("app/layout.tsx"), /\/opengraph-image\?v=\$\{OG_CARD_VERSION\}/);
  assert.match(read("app/layout.tsx"), /\/twitter-image\?v=\$\{OG_CARD_VERSION\}/);
  assert.match(read("app/[username]/layout.tsx"), /profileVersion\(profile\?\.updatedAt\)\}-\$\{OG_CARD_VERSION\}/);
  assert.match(read("app/me/[username]/layout.tsx"), /opengraph-image\?v=\$\{v\}/);
  assert.match(read("app/me/[username]/layout.tsx"), /summary_large_image/);
  assert.match(read("app/letters/[id]/layout.tsx"), /opengraph-image\?v=\$\{OG_CARD_VERSION\}/);
  assert.match(read("app/letters/[id]/layout.tsx"), /twitter-image\?v=\$\{OG_CARD_VERSION\}/);
  assert.match(read("app/twitter-image/route.tsx"), /from "..\/opengraph-image\/route"/);
});

test("long names shrink and wrap clear of the Shapla divider", () => {
  const og = read("lib/og.tsx");
  assert.match(og, /Mohammed Rafirur Rahaman Ajad/);
  assert.match(og, /lines\.length === 1\) return \{ lines, size, y: 252/);
  assert.match(og, /lines\.length === 2 && size <= 50\) return \{ lines, size, y: 198/);
  assert.doesNotMatch(og, /titleLines\.length > 1 \? 212 : 272/);
});
