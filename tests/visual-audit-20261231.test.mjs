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
test("karn phone fix: balanced lang pill, perfect nav circle, footer brand",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.lang-toggle button\{flex:0 0 auto;width:47px;min-width:47px;height:37px/);
  assert.match(css,/\.bottom-nav a\.nav-write svg\{flex:none;width:54px;height:54px;min-width:54px;min-height:54px;aspect-ratio:1\/1/);
  assert.match(css,/\.footer-brand-logo\{flex:none;width:58px;height:58px/);
  const shell=read("components/AppShell.tsx");
  assert.match(shell,/footer-brand-name/);
  assert.match(shell,/brand\.tagline/);
});
test("share icon grid + og avatar clear of stamp",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.share-icon-grid\{display:grid;grid-template-columns:repeat\(5/);
  assert.doesNotMatch(read("components/ShareSheet.tsx"),/share-icon-label|storyCardHint/);
  assert.match(read("components/ShareSheet.tsx"),/aria-label=\{label\}/);
  const sheet=read("components/ShareSheet.tsx");
  assert.match(sheet,/share-icon-grid/);
  assert.doesNotMatch(sheet,/share-pill-label/);
  const og=read("lib/og.tsx");
  assert.match(og,/cx="950" cy="478" r="54"/);
  assert.match(og,/x="820" y="140" width="260" height="220"/);
});
test("no red/cream diagonal stripe; alpana diamond edges",()=>{
  const css=read("app/globals.css");
  assert.doesNotMatch(css,/repeating-linear-gradient\(\s*-45deg/);
  assert.match(css,/Alpana diamond edges/);
  assert.doesNotMatch(read("lib/auth-email.ts"),/airmailRow/);
  assert.match(read("lib/themes.ts"),/Nakshi Kantha/);
});
test("envelope open: letter clear, postmark/stamp fade",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.envelope\[data-open="true"\] \.envelope-letter\{transform:translateY\(-40%\)\}/);
  assert.match(css,/hero-postcard:has\(\.envelope\[data-open="true"\]\) \.hero-postmark\{opacity:\.14/);
  assert.match(css,/\.envelope\[data-open="true"\] \.envelope-stamp\{opacity:0/);
});
test("footer branding left alignment",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.app-footer-inner\{align-items:flex-start!important;text-align:left!important\}/);
  assert.match(css,/\.footer-doodles\{justify-content:flex-start/);
  assert.match(css,/\.footer-copyright\{text-align:left!important/);
});
test("author header 2 lines: name+username, bio fade below",()=>{
  for(const f of ["app/feed/page.tsx","app/letters/[id]/page.tsx","app/people/page.tsx"])
    assert.match(read(f),/author-line1/);
  const css=read("app/globals.css");
  assert.match(css,/\.author-line1\{display:flex;align-items:baseline/);
  assert.match(css,/\.feed-author-bio\{[^}]*mask-image:linear-gradient/);
});
test("bengali doodle wallpaper all pages light/dark",()=>{
  const css=read("app/globals.css");
  assert.match(css,/body\{background-image:url\("\/doodle-wallpaper\.svg"\)/);
  assert.match(css,/\[data-theme="dark"\] body\{background-image:url\("\/doodle-wallpaper-dark\.svg"\)\}/);
  assert.match(read("public/doodle-wallpaper.svg"),/opacity="0\.075"/);
});
test("footer compact: many varied doodles, brand one line",()=>{
  const shell=read("components/AppShell.tsx");
  const doodles=shell.match(/<(?:Shapla|Lotus|Boat|Paisley|Paddy|NakshiCorner)Doodle/g)||[];
  assert.ok(doodles.length>=9,`footer doodles ${doodles.length}`);
  assert.match(shell,/footer-brand-line1/);
  const css=read("app/globals.css");
  assert.match(css,/\.footer-doodles\{width:100%;justify-content:space-between/);
  assert.match(css,/\.footer-brand-line1\{display:flex;align-items:baseline/);
  assert.match(css,/\.app-footer-inner\{gap:10px;padding:16px 20px 14px\}/);
});
