import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const exists = (p) => existsSync(new URL(p, root));

test("browser icons use cache-busted Karn red stamp files only", () => {
  const layout = read("app/layout.tsx");
  const manifest = read("public/site-red-stamp-v3.webmanifest");
  for (const name of [
    "favicon-red-stamp-v3.ico",
    "favicon-16x16-red-stamp-v3.png",
    "favicon-32x32-red-stamp-v3.png",
    "favicon-48x48-red-stamp-v3.png",
    "apple-touch-icon-red-stamp-v3.png",
    "android-chrome-192x192-red-stamp-v3.png",
    "android-chrome-512x512-red-stamp-v3.png",
  ]) {
    assert.equal(exists(`public/${name}`), true, name);
    assert.match(layout + manifest, new RegExp(name.replaceAll(".", "\\.")));
  }
  for (const old of [
    "favicon.ico",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "favicon-48x48.png",
    "apple-touch-icon.png",
    "android-chrome-192x192.png",
    "android-chrome-512x512.png",
    "site.webmanifest",
  ]) {
    assert.equal(exists(`public/${old}`), false, old);
    assert.doesNotMatch(layout + manifest, new RegExp(`/${old.replaceAll(".", "\\.")}"`));
  }
});
