import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("40 Karn supplied SVG avatars, exact files, legacy ids map forward", () => {
  const src = read("lib/avatars.ts");
  const ids = [...src.matchAll(/\{ id: "([\w-]+)", name: "(\w+)", src: "(\/avatars\/[\w-]+\.svg)" \}/g)];
  assert.equal(ids.length, 40);
  assert.equal(new Set(ids.map((m) => m[1])).size, 40);
  assert.equal(ids[0][1], "41-zayan");
  assert.equal(ids[39][1], "80-prisha");
  for (const [, id, , path] of ids) {
    assert.equal(path, `/avatars/${id}.svg`);
    const svg = read(`public${path}`);
    assert.match(svg, /<svg[^>]+viewBox="0 0 200 200"/, id);
    assert.doesNotMatch(svg, /<script|<image|href="http/, id);
  }
  const legacy = [...src.matchAll(/^  (\w+): "([\w-]+)",$/gm)];
  assert.deepEqual(legacy.map((m) => m[1]),
    ["lotus","shapla","fish","boat","paddy","kolka","sun","moon","letter","stamp","wax","nakshi"]);
  const valid = new Set(ids.map((m) => m[1]));
  for (const [, , target] of legacy) assert.ok(valid.has(target), target);
  assert.match(src, /normalizeAvatarId/);
  const migration = read("db/migrations/004_karn_avatars.sql");
  for (const [, from, target] of legacy) assert.ok(migration.includes(`WHEN '${from}' THEN '${target}'`), from);
  const comp = read("components/PresetAvatar.tsx");
  assert.match(comp, /AvatarPicker/);
  assert.match(comp, /role="radio"/);
  assert.doesNotMatch(comp, /avatar-search|<span>\{a\.name\}<\/span>|title=\{a\.name\}/);
  assert.match(comp, /aria-label=\{lang === "bn" \? `\$\{a\.name\} প্রোফাইল ছবি` : `\$\{a\.name\} avatar`\}/);
  assert.match(comp, /aria-checked=\{selected === a\.id\}/);
  assert.match(comp, /meta\.src/);
});

test("avatarId saved end to end, upload still optional", () => {
  assert.match(read("lib/types.ts"), /avatarId/);
  assert.match(read("lib/auth.ts"), /avatarId: profile\.avatarId/);
  assert.match(read("lib/store.ts"), /avatarId: "avatar_id"/);
  assert.match(read("db/schema.sql"), /avatar_id\s+TEXT/);
  assert.match(read("db/migrations/003_preset_avatars.sql"), /ADD COLUMN IF NOT EXISTS avatar_id/);
  assert.match(read("app/api/avatar/route.ts"), /normalizeAvatarId/);
  assert.match(read("app/api/mailbox/route.ts"), /normalizeAvatarId/);
  assert.match(read("app/feed/page.tsx"), /author\?\.avatarId/);
  assert.match(read("components/CommentThread.tsx"), /c\.author\?\.avatarId/);
});

test("profile/auth stable shell, no null fallback, session cache", () => {
  assert.doesNotMatch(read("app/signin/page.tsx"), /fallback=\{null\}/);
  assert.match(read("app/signin/page.tsx"), /fallback=\{<AuthSkeleton \/>\}/);
  assert.match(read("app/profile/page.tsx"), /ProfileSkeleton/);
  assert.doesNotMatch(read("app/profile/page.tsx"), /<Loading \/>/);
  const ui = read("components/screens/ui.tsx");
  assert.match(ui, /lettershare-me-v2/);
  assert.match(ui, /readCachedMe/);
  assert.match(ui, /ProfileSkeleton/);
  const css = read("app/globals.css");
  assert.match(css, /\.stable-profile-head\{min-height:/);
  assert.match(css, /\.stable-auth-card\{min-height:/);
  assert.match(css, /\.avatar-picker\{/);
});
