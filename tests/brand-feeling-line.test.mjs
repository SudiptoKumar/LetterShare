import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=(p)=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("brand feeling line one consistent beautiful Bengali font and spacing everywhere",()=>{
  const css=read("app/globals.css");
  assert.match(css,/\.brand-feeling-line\{font-family:var\(--font-serif-en\),var\(--font-serif-bn\);font-size:16\.5px;font-weight:600;line-height:1\.8;letter-spacing:\.01em;word-spacing:\.09em\}/);
  assert.match(css,/\.footer-copyright\{font-family:var\(--font-sans-bn\);white-space:nowrap\}/);
  assert.match(css,/\.footer-feeling-line\{font-family:var\(--font-sans-bn\)\}/);
  assert.match(css,/\.auth-feeling\{margin:4px 0 18px;padding-block:2px\}/);
  assert.match(read("components/AppShell.tsx"),/footer-copyright">© 2024–\{new Date\(\)\.getFullYear\(\)\} Letter Share · <span className="footer-feeling-line">\{t\("brand\.footerLine"\)\}<\/span>/);
  assert.doesNotMatch(read("components/AppShell.tsx"),/footer-brand-feeling/);
  assert.match(read("components/AuthShell.tsx"),/auth-feeling brand-feeling-line/);
  assert.doesNotMatch(read("components/AuthShell.tsx"),/auth-feeling[^>]*margin: "-4px/);
  assert.match(read("lib/auth-email.ts"),/font-family:\$\{serif\};font-size:19px;font-weight:bold;line-height:1\.85;letter-spacing:\.01em;word-spacing:\.09em;padding:4px 0 2px[^>]*>দূরত্ব থাকুক, অনুভূতি নয়।/);
  for(const f of ["verify-email","reset-password","email-link-signin"])
    assert.match(read(`docs/firebase-email-templates/${f}.html`),/padding-top:5px;font-family:Georgia,'Noto Serif Bengali'[^>]*line-height:1\.85;letter-spacing:\.01em;word-spacing:\.09em[^>]*>দূরত্ব থাকুক, অনুভূতি নয়।/);
});
