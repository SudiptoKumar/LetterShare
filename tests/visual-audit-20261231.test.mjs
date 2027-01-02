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
  assert.match(read("components/AppShell.tsx"),/Icon: AlpanaSettingsMenuIcon/);
});
test("karn phone fix: balanced lang pill, perfect nav circle, footer brand",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.lang-toggle button\{flex:0 0 auto;width:47px;min-width:47px;height:37px/);
  assert.match(css,/\.bottom-nav a\.nav-write svg\{flex:none;width:54px;height:54px;min-width:54px;min-height:54px;aspect-ratio:1\/1/);
  assert.match(css,/\.footer-brand-logo\{flex:none;width:58px;height:58px/);
  const shell=read("components/AppShell.tsx");
  assert.match(shell,/footer-brand-name/);
  assert.match(shell,/brand\.tagline/);
  assert.match(shell,/brand\.footerLine/);
});
test("share icon grid + og card no avatar, Shapla divider",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.share-icon-grid\{display:grid;grid-template-columns:repeat\(4/);
  assert.doesNotMatch(read("components/ShareSheet.tsx"),/share-icon-label|storyCardHint/);
  assert.match(read("components/ShareSheet.tsx"),/aria-label=\{label\}/);
  const sheet=read("components/ShareSheet.tsx");
  assert.match(sheet,/share-icon-grid/);
  assert.doesNotMatch(sheet,/share-pill-label/);
  const og=read("lib/og.tsx");
  assert.doesNotMatch(og,/avatarSrc|avatarClip/);
  assert.match(og,/shaplaPondDivider/);
  assert.match(og,/x="790" y="150" width="350" height="292"/);
});
test("no red/cream diagonal stripe; Border 1 edges, old diamond border zero",()=>{
  const css=read("app/globals.css");
  assert.doesNotMatch(css,/repeating-linear-gradient\(\s*-45deg/);
  assert.match(css,/Border 1 edges everywhere/);
  assert.doesNotMatch(css,/M9 2 L15 7/);
  assert.doesNotMatch(read("lib/auth-email.ts"),/airmailRow|9670|alpana-border/);
  assert.match(read("lib/auth-email.ts"),/border-1\.png/);
  assert.match(read("lib/auth-email.ts"),/border-7\.png/);
  assert.doesNotMatch(read("components/AlpanaDivider.tsx"),/diamond|alpana-motif/);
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
  assert.match(css,/\.footer-links-minimal a\{justify-content:flex-start/);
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
  const light=read("public/doodle-wallpaper.svg");
  assert.match(light,/opacity="0\.10"/);
  // WhatsApp-like clean density: one motif per 80px grid cell, clear gaps, no overlap/fillers
  assert.equal((light.match(/<g transform=/g)||[]).length,36);
  for(const center of [40,120,200,280,360,440]) assert.match(light,new RegExp(`translate\\(${center} 40\\)`));
  assert.match(light,/rotate\(-12\)/); assert.match(light,/rotate\(14\)/); assert.match(light,/scale\(-/);
  assert.doesNotMatch(light,/rotate\((?:90|180|270|-28)\)/);
  assert.match(css,/background-size:420px 420px/);
});
test("footer compact: many varied doodles, brand one line",()=>{
  const shell=read("components/AppShell.tsx");
  assert.match(shell,/footer-brand-line1/);
  const css=read("app/globals.css");
  assert.match(css,/\.footer-brand-line1\{display:flex;align-items:baseline/);
  assert.match(css,/\.app-footer-inner\{gap:10px;padding:16px 20px 14px\}/);
});
test("footer equal brand size + full doodle background",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.footer-brand-name,\.footer-brand-subtitle\{font-size:20px/);
  assert.match(css,/\.footer-brand-name,\.footer-brand-subtitle\{font-size:19px\}/);
  assert.match(css,/\.app-footer\{background-color:var\(--footer-bg\);background-image:linear-gradient\(rgba\(60,24,16,\.38\),rgba\(60,24,16,\.38\)\),url\("\/footer-doodle-wallpaper\.svg"\)/);
  const svg=read("public/footer-doodle-wallpaper.svg");
  assert.match(svg,/stroke="#f3e2c2"/);
  assert.equal((svg.match(/<g transform=/g)||[]).length,36);
  assert.match(svg,/scale\(-/);
  assert.doesNotMatch(read("components/AppShell.tsx"),/footer-doodles/);
});
test("follow icon perfect circle, no oval stretch",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.feed-follow-icon,\.people-follow-icon\{width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;max-width:44px;max-height:44px;aspect-ratio:1\/1;flex:0 0 44px!important/);
  assert.match(css,/\.share-icon-circle\{width:54px;height:54px;min-width:54px;min-height:54px;aspect-ratio:1\/1;flex:0 0 54px/);
});
test("stamp picker balanced 3 or 4 per row grid, full stamp visible",()=>{
  const picker=read("components/StampPicker.tsx");
  const css=read("app/globals.css");
  assert.match(picker,/className="stamp-picker-grid"/);
  assert.match(picker,/stamp-picker-card/);
  assert.match(picker,/stamp-picker-image/);
  assert.match(picker,/stamp-picker-name/);
  assert.doesNotMatch(picker,/stamp-list|WebkitLineClamp|gridAutoRows/);
  assert.match(css,/\.stamp-picker-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css,/@media\(min-width:560px\)\{\.stamp-picker-grid\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}\}/);
  assert.match(css,/\.stamp-picker-image img\{[^}]*object-fit:contain/);
  assert.match(css,/\.stamp-picker-name\{[^}]*overflow-wrap:anywhere/);
  assert.doesNotMatch(css,/\.stamp-picker-name\{[^}]*line-clamp/);
});
test("compact menu panel outside header with Bengali icons; footer pill centred in cell",()=>{
  const shell=read("components/AppShell.tsx");
  const css=read("app/globals.css");
  assert.ok(shell.indexOf("</header>") < shell.indexOf('className="mobile-menu"'));
  assert.match(shell,/mobile-menu-scrim/);
  assert.match(shell,/event\.key === "Escape"/);
  assert.match(shell,/MENU_NAV/);
  assert.doesNotMatch(shell,/mobile-menu-head|mobile-menu-close/);
  const icons=read("components/BengaliMenuIcons.tsx");
  for(const name of ["PostBoxMenuIcon","NakshiFeedMenuIcon","ShaplaPeopleMenuIcon","PaisleyMessageMenuIcon","ShaplaStampMenuIcon","AlpanaSettingsMenuIcon"]) assert.match(icons,new RegExp(name));
  assert.match(shell,/FeatherIcon/);
  assert.match(css,/\.mobile-menu\{top:calc\(var\(--header-height\) \+ 16px\);right:12px;bottom:auto;left:auto;width:min\(216px,calc\(100vw - 24px\)\);height:auto/);
  assert.match(css,/\.mobile-menu a\{[^}]*white-space:nowrap\}/);
  assert.match(css,/\.mobile-menu-icon\{[^}]*width:34px;height:34px;border:1px solid var\(--border\);border-radius:50%/);
  assert.match(css,/\.mobile-menu-scrim\{position:fixed;inset:0;z-index:55/);
  assert.match(css,/\.footer-links-minimal a\{display:inline-flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:44px;padding:8px 10px;border-radius:999px/);
  assert.match(css,/\.footer-links-minimal a\[aria-current="page"\]\{background:rgba\(245,233,212,\.16\)/);
  assert.match(shell,/aria-current=\{isCurrent\(pathname, href\) \? "page" : undefined\}/);
});
