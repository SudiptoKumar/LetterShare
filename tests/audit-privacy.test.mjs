// Audit-fix regression tests (backend P0): privacy leaks, per-participant
// trash, share revoke/rotate, desired-state toggles, atomic registration,
// TLS config, avatar validation, font/theme persistence inputs.
import { test } from "node:test";
import assert from "node:assert/strict";

process.env.VERCEL = "1"; // memory demo store, no filesystem writes
delete process.env.DATABASE_URL;
delete process.env.LETTERSHARE_REQUIRE_DB;

const { canRead, canReadLetter, canInteract, isParticipant, clientKey, clientKeySecretSource, tooManyRequests } = await import("../lib/access.ts");
const validate = await import("../lib/validate.ts");
const store = await import("../lib/store.ts");
const hints = await import("../lib/hints.ts");

const guestLetter = (patch = {}) => ({
  id: "l1", visibility: "private", senderId: null, senderKey: "k",
  recipientId: "recipient-1", subject: "s", body: "secret", theme: "inland",
  fontId: "caveat", identity: "anonymous", replyAllowed: true,
  replayEnabled: false, replayEvents: [], shareToken: "share-token-12345678901234567890",
  receiptToken: "receipt-token-123456789012345678", status: "delivered",
  tags: [], views: 0, readAt: null, deletedFor: [],
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
  ...patch,
});

test("canRead: guest viewer never matches guest sender (null === null leak)", () => {
  for (const status of ["hidden", "deleted", "draft"]) {
    assert.equal(canRead(guestLetter({ status }), null), false, status);
    assert.equal(canReadLetter(guestLetter({ status }), null, null, null), false, status);
    assert.equal(canRead(guestLetter({ status }), undefined), false, status);
  }
  // Private delivered guest letter: stranger and guest cannot read.
  assert.equal(canRead(guestLetter(), null), false);
  assert.equal(canRead(guestLetter(), "stranger"), false);
  // Recipient can; sender with receipt can; share holder can.
  assert.equal(canRead(guestLetter(), "recipient-1"), true);
  assert.equal(canRead(guestLetter(), null, null, guestLetter().receiptToken), true);
  assert.equal(canRead(guestLetter(), null, guestLetter().shareToken), true);
  // Hidden: recipient/share/receipt all lose access.
  const hidden = guestLetter({ status: "hidden" });
  assert.equal(canRead(hidden, "recipient-1"), false);
  assert.equal(canRead(hidden, null, hidden.shareToken), false);
  assert.equal(canRead(hidden, null, null, hidden.receiptToken), false);
  // Signed-in sender may see own draft/hidden, nobody else.
  const draft = guestLetter({ status: "draft", senderId: "sender-1" });
  assert.equal(canRead(draft, "sender-1"), true);
  assert.equal(canRead(draft, "recipient-1"), false);
  assert.equal(canRead(guestLetter({ status: "hidden", senderId: "sender-1" }), "sender-1"), true);
  // Deleted: nobody. Revoked share token (null): nobody via share.
  assert.equal(canRead(guestLetter({ status: "deleted", senderId: "sender-1" }), "sender-1"), false);
  assert.equal(canRead(guestLetter({ shareToken: null }), null, "anything"), false);
  assert.equal(canRead(guestLetter({ shareToken: null }), null, null), false);
  // Public published is public; public draft/hidden is not.
  assert.equal(canRead(guestLetter({ visibility: "public", status: "published" }), null), true);
  assert.equal(canRead(guestLetter({ visibility: "public", status: "draft", senderId: "s1" }), null), false);
  assert.equal(canRead(guestLetter({ visibility: "public", status: "hidden", senderId: "s1" }), null), false);
  // Trashed for viewer: not readable, other participant unaffected.
  const trashed = guestLetter({ deletedFor: ["recipient-1"] });
  assert.equal(canRead(trashed, "recipient-1"), false);
  assert.equal(isParticipant(guestLetter(), null), false);
});

test("canInteract blocks hidden/draft/deleted interactions", () => {
  assert.equal(canInteract(guestLetter({ status: "hidden" })), false);
  assert.equal(canInteract(guestLetter({ status: "draft" })), false);
  assert.equal(canInteract(guestLetter({ status: "deleted" })), false);
  assert.equal(canInteract(guestLetter({ status: "delivered" })), true);
  assert.equal(canInteract(guestLetter({ status: "published", visibility: "public" })), true);
});

test("theme/font validation: inland theme, fontId + font alias, desired state", () => {
  const v = validate.validateLetterInput({
    visibility: "private", recipientUsername: "demo", body: "hi",
    themeId: "inland", fontId: "kalam",
  });
  assert.equal(v.ok, true);
  assert.equal(v.value.theme, "inland");
  assert.equal(v.value.fontId, "kalam");
  const v2 = validate.validateLetterInput({
    visibility: "public", body: "hi", theme: "inland", font: "caveat",
  });
  assert.equal(v2.value.theme, "inland");
  assert.equal(v2.value.fontId, "caveat");
  assert.equal(validate.validateThemeId("nope"), "classic");
  assert.equal(validate.validateFontId("nope"), "galada");
  assert.equal(validate.desiredState({ active: true }), true);
  assert.equal(validate.desiredState({ saved: false }), false);
  assert.equal(validate.desiredState({}), null);
  const safe = validate.redactLetterForRecipient(guestLetter(), { viewerId: "recipient-1" });
  assert.equal(safe.fontId, "caveat");
  assert.equal(safe.font, "caveat");
  assert.equal(safe.theme, "inland");
  assert.ok(!("senderKey" in safe) && !("deletedFor" in safe));
});

test("avatar validation: magic bytes, type and size", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(64)]);
  const ok = validate.validateAvatarDataUrl(`data:image/png;base64,${png.toString("base64")}`);
  assert.equal(ok.ok, true);
  assert.equal(validate.validateAvatarDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=").ok, false);
  assert.equal(validate.validateAvatarDataUrl(`data:image/png;base64,${Buffer.from("<html>hi</html>").toString("base64")}`).ok, false);
  const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(300 * 1024)]);
  assert.equal(validate.validateAvatarDataUrl(`data:image/png;base64,${big.toString("base64")}`).ok, false);
  assert.deepEqual(validate.validateAvatarDataUrl(null), { ok: true, value: null, bytes: 0 });
});

test("TLS config verifies by default, honours CA and local sslmode=disable", () => {
  for (const cfg of [store.databasePoolConfig, hints.databasePoolConfig]) {
    const remote = cfg({ DATABASE_URL: "postgres://u:p@ep-x.neon.tech/db?sslmode=require" });
    assert.equal(remote.ssl.rejectUnauthorized, true);
    assert.ok(!remote.connectionString.includes("sslmode"));
    const withCa = cfg({ DATABASE_URL: "postgres://u:p@ep-x.neon.tech/db", DATABASE_CA_CERT: "-----BEGIN CERTIFICATE-----\\nabc\\n-----END CERTIFICATE-----" });
    assert.equal(withCa.ssl.rejectUnauthorized, true);
    assert.ok(withCa.ssl.ca.includes("\n"));
    assert.equal(cfg({ DATABASE_URL: "postgres://u:p@localhost:5432/db" }).ssl, undefined);
    assert.equal(cfg({ DATABASE_URL: "postgres://u:p@localhost/db?sslmode=disable" }).ssl, undefined);
    // No DATABASE_URL -> no config (demo mode), never insecure TLS.
    assert.deepEqual(cfg({}), {});
  }
});

test("clientKey: env secret or labelled ephemeral, never hardcoded salt", () => {
  delete process.env.LETTERSHARE_CLIENT_KEY_SECRET;
  delete process.env.BETTER_AUTH_SECRET;
  assert.equal(clientKeySecretSource(), "ephemeral-process");
  const req = new Request("http://x/", { headers: { "x-real-ip": "203.0.113.9" } });
  const k1 = clientKey(req);
  assert.equal(clientKey(req), k1); // stable within process
  process.env.LETTERSHARE_CLIENT_KEY_SECRET = "test-secret-for-unit-test";
  assert.equal(clientKeySecretSource(), "env");
  assert.notEqual(clientKey(req), k1);
  delete process.env.LETTERSHARE_CLIENT_KEY_SECRET;
});

test("storage honesty: demo labelled, REQUIRE_DB fails health", async () => {
  const status = store.storageStatus();
  assert.equal(status.productionReady, false);
  assert.match(status.warning, /DEMO/);
  process.env.LETTERSHARE_REQUIRE_DB = "1";
  const h = await store.healthCheck();
  assert.equal(h.dbOk, false);
  assert.equal(h.requireDb, true);
  delete process.env.LETTERSHARE_REQUIRE_DB;
  assert.equal((await store.healthCheck()).dbOk, true);
});

const now = new Date().toISOString();
async function makeUser(username, email) {
  const user = { id: store.newId(), email, passwordHash: "x", role: "user", createdAt: now };
  const profile = {
    userId: user.id, username, displayName: username, bio: "", avatarUrl: null,
    mailboxPaused: false, filterEnabled: true, allowMessages: true, createdAt: now, updatedAt: now,
  };
  await store.createUser(user, profile);
  return { user, profile };
}

test("registration atomic: duplicate email/username rejected, previous name claimed", async () => {
  const a = await makeUser("aliceaudit", "alice@example.com");
  await assert.rejects(makeUser("aliceaudit", "other@example.com"),
    (e) => e.code === "username_taken");
  await assert.rejects(makeUser("alice2audit", "alice@example.com"),
    (e) => e.code === "email_taken");
  // Rename: old name becomes previous and cannot be registered by another.
  await store.updateProfile(a.user.id, {
    username: "alice_new", previousUsernames: ["aliceaudit"], usernameChangedAt: now,
  });
  await assert.rejects(makeUser("aliceaudit", "third@example.com"),
    (e) => e.code === "username_taken");
  const b = await makeUser("bobaudit", "bob@example.com");
  await assert.rejects(store.updateProfile(b.user.id, { username: "aliceaudit" }),
    (e) => e.code === "username_taken");
  return { a, b };
});

test("per-participant trash, share rotate/revoke, desired-state toggles", async () => {
  const sender = await makeUser("sendoraudit", "sender@example.com");
  const recipient = await makeUser("recipaudit", "recipient@example.com");
  const letter = await store.createLetter(guestLetter({
    id: store.newId(), senderId: sender.user.id, senderKey: null,
    recipientId: recipient.user.id, shareToken: store.newToken(), receiptToken: store.newToken(),
  }));
  assert.equal(letter.fontId, "caveat");
  assert.equal((await store.listInbox(recipient.user.id)).length, 1);
  // Recipient trashes: gone from their inbox, sender's sent untouched.
  await store.setLetterDeletedFor(letter.id, recipient.user.id, true);
  assert.equal((await store.listInbox(recipient.user.id)).length, 0);
  assert.equal((await store.listSent(sender.user.id)).length, 1);
  assert.equal((await store.listTrash(recipient.user.id)).length, 1);
  await store.setLetterDeletedFor(letter.id, recipient.user.id, false);
  assert.equal((await store.listInbox(recipient.user.id)).length, 1);
  // Share rotate kills old link; revoke kills sharing entirely.
  const oldToken = letter.shareToken;
  const rotated = await store.rotateShareToken(letter.id);
  assert.notEqual(rotated.shareToken, oldToken);
  assert.equal(await store.getLetterByShareToken(oldToken), null);
  assert.equal((await store.getLetterByShareToken(rotated.shareToken)).id, letter.id);
  await store.revokeShareToken(letter.id);
  assert.equal(await store.getLetterByShareToken(rotated.shareToken), null);
  // Desired-state reaction/save are idempotent.
  assert.deepEqual(await store.setReaction(letter.id, recipient.user.id, "love", true), { active: true });
  assert.deepEqual(await store.setReaction(letter.id, recipient.user.id, "love", true), { active: true });
  assert.equal((await store.listReactions(letter.id)).length, 1);
  assert.deepEqual(await store.setReaction(letter.id, recipient.user.id, "love", false), { active: false });
  assert.deepEqual(await store.setReaction(letter.id, recipient.user.id, "love", false), { active: false });
  assert.deepEqual(await store.setSave(letter.id, recipient.user.id, true), { active: true });
  assert.deepEqual(await store.setSave(letter.id, recipient.user.id, true), { active: true });
  assert.equal(await store.isSaved(letter.id, recipient.user.id), true);
});

test("messages/conversations per-participant delete, notifications states, blocks", async () => {
  const a = await makeUser("msgaaudit", "msga@example.com");
  const b = await makeUser("msgbaudit", "msgb@example.com");
  const conv = await store.getOrCreateConversation(a.user.id, b.user.id);
  const msg = await store.createMessage({
    id: store.newId(), conversationId: conv.id, senderId: a.user.id,
    body: "hello", readAt: null, deletedFor: [], createdAt: now,
  });
  await store.setMessageDeletedFor(msg.id, b.user.id, true);
  assert.equal((await store.listMessages(conv.id, b.user.id)).length, 0);
  assert.equal((await store.listMessages(conv.id, a.user.id)).length, 1);
  await store.setConversationDeletedFor(conv.id, b.user.id, true);
  assert.equal((await store.listConversations(b.user.id)).length, 0);
  assert.equal((await store.listConversations(a.user.id)).length, 1);
  // New message resurfaces the conversation for the recipient.
  await store.createMessage({
    id: store.newId(), conversationId: conv.id, senderId: a.user.id,
    body: "again", readAt: null, deletedFor: [], createdAt: now,
  });
  assert.equal((await store.listConversations(b.user.id)).length, 1);

  await store.notify(b.user.id, "message", "one", null);
  await store.notify(b.user.id, "message", "two", null);
  let counts = await store.notificationCounts(b.user.id);
  assert.equal(counts.unread, 2);
  const unread = await store.listNotifications(b.user.id, "unread");
  assert.equal(unread.length, 2);
  await store.markNotificationsRead(b.user.id, [unread[0].id]);
  counts = await store.notificationCounts(b.user.id);
  assert.deepEqual([counts.unread, counts.read], [1, 1]);
  assert.equal((await store.listNotifications(b.user.id, "read")).length, 1);
  await store.markNotificationsUnread(b.user.id, [unread[0].id]);
  assert.equal((await store.notificationCounts(b.user.id)).unread, 2);

  const block = await store.createBlock({
    id: store.newId(), blockerId: b.user.id, blockedUserId: a.user.id,
    blockedSenderKey: null, createdAt: now,
  });
  assert.equal(await store.isBlocked(b.user.id, a.user.id, null), true);
  assert.equal(await store.deleteBlock(b.user.id, block.id), true);
  assert.equal(await store.isBlocked(b.user.id, a.user.id, null), false);
  assert.equal(await store.deleteBlock(b.user.id, block.id), false);
});

test("rate limit result carries backend/remaining/reset for headers", async () => {
  const key = `test-${store.newId()}`;
  const first = await store.checkRateLimit(key, 2, 60_000);
  assert.equal(first.allowed, true);
  assert.equal(first.backend, "memory"); // demo mode, honestly labelled
  assert.equal(first.remaining, 1);
  await store.checkRateLimit(key, 2, 60_000);
  const blocked = await store.checkRateLimit(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterMs > 0 && blocked.resetAt > Date.now());
  const res = tooManyRequests("slow down", blocked);
  assert.equal(res.status, 429);
  assert.ok(res.headers.get("retry-after"));
  assert.equal(res.headers.get("x-ratelimit-limit"), "2");
  assert.equal(res.headers.get("x-ratelimit-backend"), "memory");
});
