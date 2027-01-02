import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("hold 1 second opens emoji tray above, tap reacts and tray closes", () => {
  const btn = read("components/ReactionButton.tsx");
  assert.match(btn, /REACTION_HOLD_MS = 1000/);
  assert.match(btn, /setTimeout\(\(\) => \{\s*holdFired\.current = true;\s*openTray\(\);/);
  assert.match(btn, /window\.innerHeight - rect\.top \+ 10/); // above the button
  assert.match(btn, /function choose\(kind: string\) \{\s*close\(\);\s*void onReact\(kind, mine\[0\] !== kind\);/);
  assert.match(btn, /onReact\("love", true\)/); // quick tap default Love
  assert.match(btn, /onReact\(selected\.kind, false\)/); // quick tap removes
  assert.match(btn, /ArrowUp.*ArrowDown.*ContextMenu/s); // keyboard opens
  assert.match(btn, /role="menuitemradio" aria-checked=\{active\}/);
});

test("all seven Facebook emoji in Facebook order everywhere", () => {
  const lib = read("lib/reactions.ts");
  const kinds = [...lib.matchAll(/kind: "(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(kinds, ["like", "love", "care", "haha", "wow", "sad", "angry"]);
  for (const emoji of ["👍", "❤️", "🥰", "😆", "😮", "😢", "😡"]) assert.ok(lib.includes(emoji), emoji);
  for (const file of ["app/feed/page.tsx", "app/letters/[id]/page.tsx", "components/CommentThread.tsx"])
    assert.match(read(file), /ReactionButton/, file);
});

test("one reaction per person: change replaces, API and DB agree", () => {
  const store = read("lib/store.ts");
  assert.match(store, /ON CONFLICT \(letter_id, user_id\) DO UPDATE SET kind=EXCLUDED\.kind/);
  assert.match(store, /ON CONFLICT \(comment_id, user_id\) DO UPDATE SET kind=EXCLUDED\.kind/);
  const api = read("app/api/letters/[id]/route.ts");
  assert.equal((api.match(/\["like", "love", "care", "haha", "wow", "sad", "angry"\]/g) || []).length, 2);
  const migration = read("db/migrations/010_facebook_reactions.sql");
  assert.match(migration, /reactions_one_per_user_idx/);
  assert.match(migration, /comment_reactions_one_per_user_idx/);
  assert.match(read("lib/migrations.generated.ts"), /010_facebook_reactions/);
});
