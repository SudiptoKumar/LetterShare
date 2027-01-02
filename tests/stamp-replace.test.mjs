import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/compose/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("first stamp pick replaces the default stamp", () => {
  assert.match(page, /replacePending/);
  assert.match(page, /if \(replacePending\) \{\s*\/\/ First select replaces/);
  assert.match(page, /setStampId\(id\);/);
});

test("later picks add up to 3 stamps", () => {
  assert.match(page, /\[\.\.\.selectedIds, id\]\.slice\(0, 3\)/);
});

test("added stamps section shows selected with cross remove", () => {
  assert.match(page, /compose-b-added/);
  assert.match(page, /বাছাই করা ডাকটিকিট/);
  assert.match(page, /compose-b-addedremove/);
  assert.match(page, /onClick=\{\(\) => removeStamp\(id\)\}/);
  assert.match(css, /\.compose-b-addedremove\{[^}]*border-radius:50%/);
});

test("removing keeps paper stamped and re-arms replace", () => {
  assert.match(page, /function removeStamp/);
  assert.match(page, /setReplacePending\(true\);\s*setStampId\(randomStamps\(\[id\], 1\)\[0\]\)/);
});

test("random and cross are icon only, shuffle zero overlap", () => {
  const randomBtn = page.match(/className="compose-b-random"[\s\S]*?<\/button>/)[0];
  const closeBtn = page.match(/className="compose-b-close"[\s\S]*?<\/button>/)[0];
  const visibleText = (btn) => btn.replace(/^[\s\S]*?}>\s*/, "").replace(/<Icon[\s\S]*?<\/Icon>/, "").replace(/<\/button>/, "").trim();
  assert.equal(visibleText(randomBtn), "");
  assert.equal(visibleText(closeBtn), "");
  // shuffle excludes the previous set entirely
  assert.match(page, /setSheetSet\(\(prev\) => randomStamps\(prev\)\)/);
  assert.match(page, /STAMPS\.filter\(\(s\) => !exclude\.includes\(s\.id\)\)/);
});
