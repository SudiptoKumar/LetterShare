import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("share sheet first: all platforms, native only More inside", () => {
  const sheet = read("components/ShareSheet.tsx");
  const order = ["whatsapp", "facebook", "Instagram", '"x"', "telegram", "messenger", "email", "copyLink", "Story card", "Square card", "linkCard", "More, device share"];
  let at = -1;
  for (const key of order) { const next = sheet.indexOf(key, at + 1); assert.ok(next > at, `${key} order`); at = next; }
  assert.doesNotMatch(sheet, /primaryLabel|btn btn-primary/);
  assert.match(sheet, /runPending\("more", canNativeShare \? nativeShare : copyLink\)/);
  const mailbox = read("app/mailbox/page.tsx");
  assert.doesNotMatch(mailbox, /navigator\.share/);
  assert.match(mailbox, /mailbox-share-sheet/);
});
