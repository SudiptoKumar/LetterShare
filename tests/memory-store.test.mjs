import { test } from "node:test";
import assert from "node:assert/strict";

// Regression: preview login 500 on Vercel (2026-12-30). Store wrote
// .data/db.json on a read-only serverless filesystem. With VERCEL set and
// no DATABASE_URL, the store must mutate purely in memory, empty start,
// no seeded demo users or letters.
process.env.VERCEL = "1";
delete process.env.DATABASE_URL;
const store = await import("../lib/store.ts");

test("serverless store is in-memory, empty start, real user works", async () => {
  assert.equal(store.isMemoryStore(), true);
  assert.equal(await store.getUserByEmail("karn@demo.lettershare.local"), null);
  assert.deepEqual(await store.listPublicLetters(), []);
  const now = new Date().toISOString();
  const user = { id: store.newId(), email: "real@example.com", passwordHash: "x", role: "user", createdAt: now };
  const profile = { userId: user.id, username: "realuser", displayName: "Real User", bio: "", avatarUrl: null, mailboxPaused: false, filterEnabled: true, allowMessages: true, createdAt: now, updatedAt: now };
  await store.createUser(user, profile);
  assert.equal((await store.getUserByEmail("real@example.com"))?.id, user.id);
  const session = { id: store.newId(), tokenHash: "test-hash", userId: user.id, expiresAt: new Date(Date.now() + 3600e3).toISOString(), createdAt: now };
  await store.createSessionRecord(session);
  assert.equal((await store.getSessionByTokenHash("test-hash"))?.userId, user.id);
  assert.deepEqual(await store.listInbox(user.id), []);
});
