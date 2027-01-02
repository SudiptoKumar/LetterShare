import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
function tsx(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? tsx(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []);
}

test("generic envelope icons are gone everywhere", () => {
  const generic = /✉|📧|📩|📬|📭|💌|MailOpen|<Mail[\s>]|<Mailbox[\s>]|m3 7 9 6 9-6/;
  for (const file of [...tsx("app"), ...tsx("components")]) {
    assert.doesNotMatch(read(file), generic, file);
  }
});

test("old menu postbox SVG is reused exact in every context", () => {
  const menu = read("components/BengaliMenuIcons.tsx");
  for (const path of [
    'M5 21V9.5A4.5 4.5 0 0 1 9.5 5h5A4.5 4.5 0 0 1 19 9.5V21',
    'M3.5 21h17M7.5 10.5h9',
    'm12 13.2 2.2 2.3-2.2 2.3-2.2-2.3Z',
  ]) assert.ok(menu.includes(path), path);
  for (const file of [
    "app/compose/page.tsx", "app/mailbox/page.tsx", "app/page.tsx",
    "components/AppShell.tsx", "components/ShareSheet.tsx",
  ]) assert.match(read(file), /PostBoxMenuIcon/, file);
  // Classic theme chip carries the exact same postbox paths.
  assert.match(read("app/compose/page.tsx"), /classic:.*M5 21V9\.5A4\.5/);
});
