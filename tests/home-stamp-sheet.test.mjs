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

function webpSize(buffer) {
  const type = buffer.toString("ascii", 12, 16);
  if (type === "VP8X") {
    return [1 + buffer.readUIntLE(24, 3), 1 + buffer.readUIntLE(27, 3)];
  }
  if (type === "VP8L") {
    const bits = buffer.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  if (type === "VP8 ") {
    return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
  }
  throw new Error(`Unsupported WebP chunk ${type}`);
}

test("homepage stamp sheet: long vertical stamps only, no stamp count", () => {
  const sheet = read("components/StampSheet.tsx");
  const css = read("app/globals.css");
  const i18n = read("lib/i18n.ts");
  const images = [...sheet.matchAll(/image: "(\/stamps\/[\w-]+\.webp)"/g)].map((m) => m[1]);

  assert.equal(images.length, 40);
  for (const image of images) {
    const [width, height] = webpSize(readFileSync(new URL(`../public${image}`, import.meta.url)));
    assert.ok(height / width >= 1.18, `${image} is not long vertical format: ${width}x${height}`);
  }

  assert.match(css, /\.stamp-marquee-item\{[^}]*width:64px;height:88px/);
  assert.match(css, /\.stamp-marquee-item img\{width:54px;height:76px;object-fit:contain\}/);
  assert.doesNotMatch(i18n, /১,৬৯৫টি|1,695|না বাছলে এলোমেলো একটি বসবে/);
  assert.match(i18n, /প্রতিটি চিঠির সঙ্গে থাকুক একটি সুন্দর ডাকটিকিট।/);
  assert.match(i18n, /May every letter carry a beautiful stamp\./);
});

test("footer ends at bottom nav with no empty doodle tail", () => {
  const css = read("app/globals.css");
  const tail = css.slice(css.indexOf("Footer tail fix"));
  assert.match(tail, /body\{padding-bottom:calc\(64px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(tail, /\.app-footer\{padding-bottom:30px\}/);
  assert.doesNotMatch(tail, /\+ 30px\)\}/);
});
