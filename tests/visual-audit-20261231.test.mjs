import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(p)=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("visual audit: follow pill text inside, nav clearance, equal actions",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.feed-follow-text,\.feed-card \.feed-follow-text\{display:inline!important\}/);
  assert.match(css,/padding-bottom:calc\(var\(--bottom-nav-height\)/);
  assert.match(css,/\.feed-primary-actions\{display:grid!important;grid-template-columns:repeat\(4/);
  assert.match(css,/\.theme-strip\{display:grid/);
  assert.doesNotMatch(read("app/page.tsx"),/hero-alpona/);
  assert.doesNotMatch(read("components/LetterPaper.tsx"),/PostcardBack|letter-stamp-postmark/);
  assert.doesNotMatch(read("app/feed/page.tsx"),/Sparkles/);
  assert.match(read("components/AppShell.tsx"),/Icon: Home/);
  assert.match(read("components/AppShell.tsx"),/Icon: Settings/);
});
