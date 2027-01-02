import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const icon = readFileSync(new URL("../components/FeatherIcon.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("../components/AppShell.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

test("feather Option 3 original thin: design 4 Write, design 2 menu, fill only", () => {
  assert.match(icon, /quill-outline/);
  assert.match(icon, /quill-ornate-scroll/);
  assert.match(icon, /const d = secondary \? PRIMARY_PATH : SECONDARY_PATH/);
  assert.match(icon, /viewBox=\{secondary \? "88 0 324 500" : "112 4 276 492"\}/);
  assert.match(icon, /fill="currentColor"/);
  assert.match(icon, /fillRule="evenodd"/);
  assert.doesNotMatch(icon, /stroke=|--feather-halo|--feather-edge|drop-shadow/);
  assert.doesNotMatch(icon, /M20\.4 3\.6/);
  assert.match(shell, /SecondaryFeatherIcon/);
  assert.match(home, /<FeatherIcon size=\{32\} \/>/);
  assert.doesNotMatch(css, /--feather-halo|--feather-edge|#f0b84a/);
  assert.match(css, /\.bottom-nav a\.nav-write svg\.feather-icon\{padding:11px\}/);
});
