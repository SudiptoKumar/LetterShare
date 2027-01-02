import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BIO_MAX, DISPLAY_NAME_MAX, nextPreviousUsernames, profileVersion,
  usernameCooldownUntil, validateBio, validateDisplayName,
} from "../lib/profile.ts";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("display name and bio validation, empty bio clean", () => {
  assert.equal(validateDisplayName("  Sudipto   Kumar ").value, "Sudipto Kumar");
  assert.equal(validateDisplayName("").ok, false);
  assert.equal(validateDisplayName("x".repeat(DISPLAY_NAME_MAX + 1)).ok, false);
  assert.equal(validateDisplayName("<b>Karn</b>").value, "Karn");
  assert.deepEqual(validateBio(""), { ok: true, value: "" });
  assert.equal(validateBio("  হৃদয়ের ডাকঘর  ").value, "হৃদয়ের ডাকঘর");
  assert.equal(validateBio("x".repeat(BIO_MAX + 1)).ok, false);
});

test("username cooldown 30 days, old names redirect, reclaim leaves previous", () => {
  const changed = "2026-12-01T00:00:00.000Z";
  assert.equal(usernameCooldownUntil(changed, Date.parse("2026-12-30T00:00:00Z")), "2026-12-31T00:00:00.000Z");
  assert.equal(usernameCooldownUntil(changed, Date.parse("2026-12-31T00:00:00Z")), null);
  assert.equal(usernameCooldownUntil(null), null);
  assert.deepEqual(nextPreviousUsernames(["oldname"], "sudipto", "karn"), ["oldname", "sudipto"]);
  assert.deepEqual(nextPreviousUsernames(["oldname", "karn"], "sudipto", "karn"), ["oldname", "sudipto"]);
  assert.equal(profileVersion("2026-12-30T10:00:00.000Z"), String(Date.parse("2026-12-30T10:00:00Z") / 1000));
});

test("profile save persists and broadcasts latest identity everywhere", () => {
  const profile = read("app/profile/page.tsx");
  assert.match(profile, /UsernameField/);
  assert.match(profile, /applyProfileResponse\(data\)/);
  assert.match(profile, /compressAvatar/);
  assert.match(profile, /removeAvatar/);
  assert.match(profile, /username=\{me\.username\} bio=\{shownBio\}/);
  const ui = read("components/screens/ui.tsx");
  assert.match(ui, /lettershare-me-updated/);
  assert.match(ui, /applyProfileResponse/);
  assert.match(ui, /addEventListener\("storage"/);
  const shell = read("components/AppShell.tsx");
  assert.doesNotMatch(shell, /header-profile/); // Karn: avatar only in bottom nav
  assert.match(shell, /href === "\/profile" && me\?\.username/);
  for (const path of ["app/people/page.tsx", "app/messages/page.tsx", "app/mailbox/page.tsx", "app/settings/page.tsx", "app/[username]/page.tsx", "app/feed/page.tsx", "components/CommentThread.tsx"]) {
    assert.match(read(path), /AvatarDisplay/, path);
  }
  const share = read("components/ShareSheet.tsx");
  assert.match(share, /drawAvatarCircle/);
  assert.match(share, /identity\?\.bio/);
  assert.match(share, /@\{username\}/);
});

test("server profile rules: validation, cooldown, claims, no-store, OG latest", () => {
  const mailbox = read("app/api/mailbox/route.ts");
  assert.match(mailbox, /validateDisplayName/);
  assert.match(mailbox, /validateBio/);
  assert.match(mailbox, /username_cooldown/);
  assert.match(mailbox, /nextPreviousUsernames/);
  const username = read("app/api/username/route.ts");
  assert.match(username, /current: true/);
  assert.match(username, /cooldownUntil/);
  assert.match(username, /own-previous/);
  const store = read("lib/store.ts");
  assert.match(store, /UPDATE "user" SET name = \$2/);
  assert.match(store, /username_claims/);
  assert.match(read("lib/auth.ts"), /"cache-control": "no-store"/);
  assert.match(read("lib/auth.ts"), /updatedAt: profile\.updatedAt/);
  const og = read("lib/og.tsx");
  assert.doesNotMatch(og, /avatarSrc/);
  assert.match(og, /Cache-Control": "no-store"/);
  assert.match(read("app/[username]/layout.tsx"), /getProfileByPreviousUsername/);
  assert.match(read("app/[username]/layout.tsx"), /opengraph-image\?v=\$\{v\}/);
  assert.doesNotMatch(read("app/[username]/opengraph-image/route.tsx"), /presetAvatar|avatarUrl/);
});
