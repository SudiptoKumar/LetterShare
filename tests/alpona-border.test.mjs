import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("Karn-selected Alpona 1/5 and Border 1/6/7 are in main", () => {
  const page = read("app/page.tsx");
  const shell = read("components/AppShell.tsx");
  const sheet = read("components/StampSheet.tsx");
  const css = read("app/globals.css");
  assert.match(page, /heritage-alpona-one/);
  assert.match(page, /heritage-border-one/);
  assert.match(page, /heritage-border-six/);
  assert.match(shell, /heritage-border-header/);
  assert.match(shell, /heritage-border-seven/);
  assert.match(sheet, /heritage-alpona-five/);
  for (const f of ["alpona-1.svg", "alpona-5.svg", "border-1.svg", "border-6.svg", "border-7.svg", "border-7-cream.svg"]) {
    assert.ok(existsSync(new URL(`../public/${f}`, import.meta.url)), f);
  }
  assert.match(css, /\.feed-card::before\{height:30px;background:url\("\/border-1\.svg"\)/);
});
