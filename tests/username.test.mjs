// Live instant username availability: one server truth for every page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.env.VERCEL = "1";
delete process.env.DATABASE_URL;
delete process.env.LETTERSHARE_REQUIRE_DB;

const store = await import("../lib/store.ts");
const { normalizeUsername, validateUsername } = await import("../lib/validate.ts");
const now = new Date().toISOString();
const profile = (userId, username, patch = {}) => ({
  userId, username, displayName: username, bio: "", avatarUrl: null, avatarId: null,
  previousUsernames: [], usernameChangedAt: null, mailboxPaused: false,
  filterEnabled: true, allowMessages: true, createdAt: now, updatedAt: now, ...patch,
});
async function makeUser(username, email) {
  const user = { id: store.newId(), email, passwordHash: "x", role: "user", createdAt: now };
  await store.createUser(user, profile(user.id, username));
  return user;
}

test("taken sudipto, available random, previous, current and own-previous", async () => {
  const karn = await makeUser("sudipto", "sudipto@example.com");
  assert.deepEqual(
    (({ status, available }) => ({ status, available }))(await store.checkUsernameAvailability(" @SUDIPTO ")),
    { status: "taken", available: false });
  assert.equal((await store.checkUsernameAvailability("sudipto", karn.id)).status, "current");
  const random = `free${Math.random().toString(36).slice(2, 10)}`;
  assert.deepEqual(
    (({ status, available }) => ({ status, available }))(await store.checkUsernameAvailability(random)),
    { status: "available", available: true });

  await store.updateProfile(karn.id, {
    username: "sudipto_new", previousUsernames: ["sudipto"], usernameChangedAt: now,
  });
  assert.equal((await store.checkUsernameAvailability("sudipto")).status, "previous");
  assert.equal((await store.checkUsernameAvailability("sudipto")).available, false);
  assert.equal((await store.checkUsernameAvailability("sudipto", karn.id)).status, "own-previous");
  assert.equal((await store.checkUsernameAvailability("sudipto", karn.id)).available, true);
});

test("normalize, invalid and reserved names never look available", () => {
  assert.equal(normalizeUsername(" @Sudipto Kumar "), "sudiptokumar");
  assert.equal(validateUsername("@SUDIPTO").value, "sudipto");
  for (const bad of ["ab", "bad!", "-abc", "abc-", "a..", ""]) assert.equal(validateUsername(bad).ok, false, bad);
  for (const reserved of ["admin", "api", "feed", "profile", "stamps", "auth", "lettershare"])
    assert.match(validateUsername(reserved).error, /reserved/, reserved);
});

test("claim race: exactly one registration wins the same username", async () => {
  const attempts = await Promise.allSettled([
    makeUser("race_name", "race1@example.com"),
    makeUser("race_name", "race2@example.com"),
    makeUser("RACE_NAME", "race3@example.com"),
  ]);
  assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
  assert.equal(attempts.filter((a) => a.status === "rejected" && a.reason.code === "username_taken").length, 2);
  assert.equal((await store.checkUsernameAvailability("race_name")).available, false);
});

test("route checks claims table; every page uses the same field", () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
  const route = read("app/api/username/route.ts");
  assert.match(route, /checkUsernameAvailability/);
  assert.match(route, /status: reserved \? "reserved" : "invalid"/);
  assert.match(read("lib/store.ts"), /FROM username_claims WHERE lower\(username\) = \$1/);
  for (const page of ["app/register/page.tsx", "components/AuthShell.tsx", "app/profile/page.tsx", "app/settings/page.tsx"])
    assert.match(read(page), /UsernameField/, page);
  const field = read("components/UsernameField.tsx");
  assert.match(field, /\}, 300\);/);
  for (const state of ["checking", "available", "taken", "invalid", "error"])
    assert.match(field, new RegExp(`"${state}"`), state);
  assert.match(field, /minHeight: 66/);
});
