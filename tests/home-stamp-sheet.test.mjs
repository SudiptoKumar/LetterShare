import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("homepage stamp sheet: four alternating moving rows below letter papers", () => {
  const page = read("app/page.tsx");
  const sheet = read("components/StampSheet.tsx");
  const css = read("app/globals.css");

  // Below the letter-paper collection, main design otherwise untouched.
  assert.ok(page.indexOf("templates-title") < page.indexOf("<StampSheet />"));
  assert.match(page, /hero-postcard/);

  // Exactly four rows, alternating forward/reverse, duplicated for looping.
  assert.match(sheet, /Array\.from\(\{ length: 4 \}/);
  assert.match(sheet, /rowIndex % 2 \? "reverse" : "forward"/);
  assert.match(sheet, /\[\.\.\.row, \.\.\.row\]/);
  assert.match(css, /@keyframes stampMarqueeForward\{from\{transform:translateX\(0\)\}to\{transform:translateX\(-50%\)\}\}/);
  assert.match(css, /@keyframes stampMarqueeReverse\{from\{transform:translateX\(-50%\)\}to\{transform:translateX\(0\)\}\}/);
  assert.match(css, /\.stamp-marquee-row-reverse \.stamp-marquee-track\{animation-name:stampMarqueeReverse\}/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.stamp-marquee-track\{animation:none\}\}/);

  // 40 curated real stamp images, all present, no catalogue import on home.
  const images = [...sheet.matchAll(/image: "(\/stamps\/[\w-]+\.webp)"/g)].map((m) => m[1]);
  assert.equal(images.length, 40);
  assert.equal(new Set(images).size, 40);
  for (const image of images) {
    assert.ok(existsSync(new URL(`../public${image}`, import.meta.url)), image);
  }
  assert.doesNotMatch(sheet, /lib\/stamps/);
  assert.doesNotMatch(page, /home-hybrid|home-route-band/);
});
