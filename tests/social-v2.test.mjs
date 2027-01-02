import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

test("session starts in loading, never signed-out flash", () => {
  const ui = read("components/screens/ui.tsx");
  assert.match(ui, /useState<"loading" \| "in" \| "out" \| "error">\("loading"\)/);
});

test("share counter is saved and only actual shares count", () => {
  const feed = read("app/feed/page.tsx");
  assert.doesNotMatch(feed, /setShareCount\(\(count\) => count \+ 1\)/);
  assert.match(feed, /action: "share", channel/);
  assert.match(feed, /onShared=\{recordShare\}/);
  const sheet = read("components/ShareSheet.tsx");
  for (const ch of ['onShared?.("native")', 'onShared?.("copy")', 'onShared?.(key)', 'onShared?.("story-card")']) {
    assert.ok(sheet.includes(ch), ch);
  }
  assert.match(read("db/schema.sql"), /shares\s+BIGINT NOT NULL DEFAULT 0/);
  assert.match(read("db/migrations/006_share_count.sql"), /ADD COLUMN IF NOT EXISTS shares/);
  assert.match(read("lib/validate.ts"), /shareCount: Number\(letter\.shareCount \?\? 0\)/);
});

test("profile letters use by-sender query, not latest 100", () => {
  const people = read("app/api/people/route.ts");
  assert.match(people, /listPublicLettersBySender\(profile\.userId, 50, viewerId\)/);
  assert.doesNotMatch(people, /listPublicLetters\("", 100/);
  assert.match(read("lib/store.ts"), /WHERE sender_id=\$1 AND visibility='public'/);
});

test("reaction menu has a keyboard path", () => {
  const feed = read("components/ReactionButton.tsx");
  assert.match(feed, /e\.key === "ArrowDown"/);
  assert.match(feed, /e\.key === "Escape"/);
  assert.match(feed, /aria-haspopup="menu"/);
});

test("phone Follow text hidden only in feed cards, visible on profile", () => {
  const css = read("app/globals.css");
  assert.match(css, /\.feed-card \.feed-follow-text \{\s*display: none;/);
  assert.match(css, /\.public-profile-actions \.feed-follow-text \{\s*display: inline;/);
  assert.doesNotMatch(css, /^\s*\.feed-follow-text \{\s*display: none;/m);
});

test("share count and by-sender letters persist in local store", () => {
  const work = mkdtempSync(join(tmpdir(), "lettershare-social-v2-"));
  const storeUrl = new URL("../lib/store.ts", import.meta.url).href;
  const script = `
    const store = await import(${JSON.stringify(storeUrl)});
    const now = new Date().toISOString();
    const mk = (id) => ({ id, visibility: "public", senderId: "author1", senderKey: null, recipientId: null,
      subject: "S" + id, body: "B", theme: "classic", fontId: "galada", stampId: null, identity: "visible",
      replyAllowed: true, allowHints: false, hintMeta: null, replayEnabled: false, replayEvents: [],
      shareToken: store.newToken(), receiptToken: store.newToken(), status: "published",
      clientRequestId: null, tags: [], views: 0, shareCount: 0, readAt: null, createdAt: now, updatedAt: now });
    // 105 newer letters from someone else push the author's letter out of any latest-100 window.
    const mine = await store.createLetter(mk("mine-old"));
    for (let i = 0; i < 105; i++) {
      const l = mk("other-" + i); l.senderId = "other"; l.createdAt = new Date(Date.now() + i * 1000).toISOString();
      await store.createLetter(l);
    }
    const bySender = await store.listPublicLettersBySender("author1", 50, null);
    if (bySender.length !== 1 || bySender[0].id !== "mine-old") throw new Error("by-sender query missed old letter");
    if (await store.incrementShares("mine-old") !== 1) throw new Error("first share not saved as 1");
    if (await store.incrementShares("mine-old") !== 2) throw new Error("second share not saved as 2");
    const priv = mk("priv"); priv.visibility = "private"; priv.status = "delivered"; priv.recipientId = "x";
    await store.createLetter(priv);
    if (await store.incrementShares("priv") !== null) throw new Error("private letter share must not count");
    const again = await store.getLetterById("mine-old");
    if (again.shareCount !== 2) throw new Error("shareCount not persisted: " + again.shareCount);
    console.log("ok");
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: work,
    env: { ...process.env, DATABASE_URL: "", VERCEL: "", LETTERSHARE_MEMORY_STORE: "" },
    encoding: "utf8", timeout: 60_000,
  });
  assert.match(out, /ok/);
});
