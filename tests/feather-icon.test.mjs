import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const icon = readFileSync(new URL("../components/FeatherIcon.tsx", import.meta.url), "utf8");
const shell = readFileSync(new URL("../components/AppShell.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

test("feather designs 2 primary and 4 secondary, cropped and brightened", () => {
  assert.match(icon, /quill-ornate-scroll/);
  assert.match(icon, /quill-outline/);
  assert.match(icon, /viewBox=\{secondary \? "112 4 276 492" : "88 0 324 500"\}/);
  assert.match(icon, /fill="var\(--feather-fill, currentColor\)"/);
  assert.match(icon, /fillRule="evenodd"/);
  assert.match(icon, /--feather-halo/);
  assert.match(icon, /--feather-edge/);
  assert.match(icon, /strokeWidth=\{secondary \? 20 : 22\}/);
  assert.doesNotMatch(icon, /M20\.4 3\.6/);
  assert.match(shell, /SecondaryFeatherIcon/);
  assert.match(home, /<FeatherIcon size=\{38\} \/>/);
  assert.match(css, /--feather-halo:#f0b84a/);
  assert.match(css, /\.bottom-nav a\.nav-write svg\.feather-icon\{padding:2px/);
});
