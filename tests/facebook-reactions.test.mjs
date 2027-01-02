import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("tap opens all reactions immediately, no hold, tray above action bar", () => {
  const btn = read("components/ReactionButton.tsx");
  assert.doesNotMatch(btn, /REACTION_HOLD_MS|holdTimer|startHold/);
  assert.match(btn, /onClick=\{tap\}/);
  assert.match(btn, /function tap\(\) \{\s*if \(open\) close\(\);\s*else openTray\(\);/);
  // Exact same place: CSS-anchored to the letter action bar, no geometry.
  assert.doesNotMatch(btn, /getBoundingClientRect|trayStyle/);
  const css = read("app/globals.css");
  assert.match(css, /\.feed-actions\{position:relative\}/);
  assert.match(css, /\.reaction-tray\{position:absolute;left:0;right:0;bottom:calc\(100% \+ 10px\)/);
  assert.match(btn, /function choose\(kind: string\) \{\s*close\(\);\s*void onReact\(kind, mine\[0\] !== kind\);/);
  assert.match(btn, /ArrowUp.*ArrowDown.*ContextMenu/s);
  assert.match(btn, /role="menuitemradio" aria-checked=\{active\}/);
});

test("letter feelings: no Haha/Angry, Touched and Nostalgic added", () => {
  const lib = read("lib/reactions.ts");
  const kinds = [...lib.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(kinds, ["like", "love", "care", "wow", "sad", "touched", "nostalgic"]);
  for (const emoji of ["👍", "❤️", "🥰", "😮", "😢", "🥹", "📜"]) assert.ok(lib.includes(emoji), emoji);
  assert.ok(!lib.includes("😆") && !lib.includes("😡"));
  assert.match(lib, /মন ছুঁয়েছে/);
  assert.match(lib, /স্মৃতি/);
  for (const file of ["app/feed/page.tsx", "app/letters/[id]/page.tsx", "components/CommentThread.tsx"])
    assert.match(read(file), /ReactionButton/, file);
});

test("one reaction per person: API, DB and migration agree", () => {
  const store = read("lib/store.ts");
  assert.match(store, /ON CONFLICT \(letter_id, user_id\) DO UPDATE SET kind=EXCLUDED\.kind/);
  assert.match(store, /ON CONFLICT \(comment_id, user_id\) DO UPDATE SET kind=EXCLUDED\.kind/);
  const api = read("app/api/letters/[id]/route.ts");
  assert.equal((api.match(/\["like", "love", "care", "wow", "sad", "touched", "nostalgic"\]/g) || []).length, 2);
  const migration = read("db/migrations/011_letter_reactions.sql");
  assert.match(migration, /DELETE FROM reactions WHERE kind IN \('haha', 'angry'\)/);
  assert.match(migration, /'touched', 'nostalgic'/);
  assert.match(read("lib/migrations.generated.ts"), /011_letter_reactions/);
});
