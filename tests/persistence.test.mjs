import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Persistence audit: the full social flow (post, reaction, comment,
// comment reply, comment reaction, save, follow, preferences,
// notification, message, block, report, trash, share token, hint
// credits) is written by one process and read back by a fresh process
// over the same on-disk store. That is the restart simulation: nothing
// may live only in process memory. Neon uses the same store functions
// against the tables asserted in the schema test below.
const appRoot = fileURLToPath(new URL("..", import.meta.url));
const work = mkdtempSync(join(tmpdir(), "lettershare-persist-"));

function runChild(script) {
  return execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    cwd: work,
    env: { ...process.env, DATABASE_URL: "", VERCEL: "", LETTERSHARE_MEMORY_STORE: "" },
    encoding: "utf8",
    timeout: 60_000,
  });
}

const storeUrl = new URL("../lib/store.ts", import.meta.url).href;
const hintsUrl = new URL("../lib/hints.ts", import.meta.url).href;

test("social flow persists across a process restart", () => {
  const write = runChild(`
    const store = await import(${JSON.stringify(storeUrl)});
    const hints = await import(${JSON.stringify(hintsUrl)});
    const now = new Date().toISOString();
    const mk = async (name, email) => {
      const user = { id: store.newId(), email, passwordHash: "x", firebaseUid: "fb-" + name, emailVerified: true, role: "user", createdAt: now };
      const profile = { userId: user.id, username: name, displayName: name, bio: "", avatarUrl: null, avatarId: "41-zayan", mailboxPaused: false, filterEnabled: true, allowMessages: true, createdAt: now, updatedAt: now };
      await store.createUser(user, profile);
      return user;
    };
    const a = await mk("authora", "AuthorA@Example.com");
    const b = await mk("readerb", "readerb@example.com");
    await store.createSessionRecord({ id: store.newId(), tokenHash: "hash-a", userId: a.id, expiresAt: new Date(Date.now() + 3600e3).toISOString(), createdAt: now });

    const letter = { id: store.newId(), visibility: "public", senderId: a.id, senderKey: null, recipientId: null,
      subject: "Post", body: "Hello letter", theme: "alpana", fontId: "galada", stampId: "bd-flag-1971",
      identity: "visible", replyAllowed: true, allowHints: true, hintMeta: { deviceClass: "phone" },
      replayEnabled: true, replayEvents: [{ t: 1, type: "insert", text: "Hello" }],
      shareToken: store.newToken(), receiptToken: store.newToken(), status: "published",
      clientRequestId: "post-req-1", tags: [], views: 0, readAt: null, createdAt: now, updatedAt: now };
    const created = await store.createLetter(letter);
    const retry = await store.createLetter({ ...letter, id: store.newId(), shareToken: store.newToken(), receiptToken: store.newToken() });
    if (retry.id !== created.id) throw new Error("post retry duplicated the letter");

    const priv = await store.createLetter({ ...letter, id: store.newId(), visibility: "private", senderId: b.id,
      recipientId: a.id, status: "delivered", identity: "anonymous", clientRequestId: "post-req-2",
      shareToken: store.newToken(), receiptToken: store.newToken() });
    await store.createReply({ id: store.newId(), letterId: priv.id, senderId: a.id, senderKey: null, body: "Reply body", identity: "visible", stampId: null, createdAt: now });

    const comment = await store.createComment({ id: store.newId(), letterId: created.id, authorId: b.id, parentId: null, clientRequestId: "c-1", body: "First comment", createdAt: now });
    const commentRetry = await store.createComment({ id: store.newId(), letterId: created.id, authorId: b.id, parentId: null, clientRequestId: "c-1", body: "First comment", createdAt: now });
    if (commentRetry.id !== comment.id) throw new Error("comment retry duplicated");
    const reply = await store.createComment({ id: store.newId(), letterId: created.id, authorId: a.id, parentId: comment.id, clientRequestId: "c-2", body: "Comment reply", createdAt: now });
    await store.setCommentReaction(comment.id, a.id, "love", true);
    await store.setCommentReaction(comment.id, a.id, "love", true);
    await store.setReaction(created.id, b.id, "love", true);
    await store.setReaction(created.id, b.id, "love", true);
    await store.setSave(created.id, b.id, true);
    await store.setFollow(b.id, a.id, true);
    await store.setFollow(b.id, a.id, true);
    await store.updatePreferences(a.id, { language: "bn", defaultTheme: "alpana", defaultFontId: "galada", allowHints: true, replayOn: false });
    await store.notify(a.id, "comment", "Someone commented on your letter.", created.id);
    await store.notify(a.id, "follow", "Someone started following your mailbox.", null);
    const conv = await store.getOrCreateConversation(a.id, b.id);
    const conv2 = await store.getOrCreateConversation(b.id, a.id);
    if (conv.id !== conv2.id) throw new Error("conversation duplicated");
    await store.createMessage({ id: store.newId(), conversationId: conv.id, senderId: b.id, body: "Hi", readAt: null, createdAt: now });
    await store.createBlock({ id: store.newId(), blockerId: a.id, blockedUserId: null, blockedSenderKey: "guest-key", createdAt: now });
    await store.createReport({ id: store.newId(), letterId: created.id, reporterId: b.id, reason: "test", status: "open", createdAt: now, resolvedAt: null, resolvedBy: null });
    await store.setLetterDeletedFor(priv.id, a.id, true);
    const rotated = await store.rotateShareToken(created.id);
    const account = await hints.ensureHintAccount(a.id);
    console.log(JSON.stringify({ a: a.id, b: b.id, letter: created.id, priv: priv.id, comment: comment.id, reply: reply.id, share: rotated.shareToken, balance: account.balance }));
  `);
  const ids = JSON.parse(write.trim().split("\n").at(-1));

  const read = runChild(`
    const store = await import(${JSON.stringify(storeUrl)});
    const hints = await import(${JSON.stringify(hintsUrl)});
    const ids = ${JSON.stringify(ids)};
    const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
    assert((await store.getUserByEmail("authora@example.com"))?.id === ids.a, "user/email case");
    assert((await store.getUserByFirebaseUid("fb-authora"))?.id === ids.a, "firebase uid");
    assert((await store.getProfileByUsername("authora"))?.avatarId === "41-zayan", "avatar");
    assert((await store.getSessionByTokenHash("hash-a"))?.userId === ids.a, "session");
    const feed = await store.listPublicLetters();
    assert(feed.length === 1 && feed[0].theme === "alpana" && feed[0].stampId === "bd-flag-1971" && feed[0].replayEvents.length === 1, "public post/theme/stamp/replay");
    assert((await store.getLetterByShareToken(ids.share))?.id === ids.letter, "share token");
    assert((await store.listInbox(ids.a)).length === 0, "trashed private hidden from inbox");
    assert((await store.listTrash(ids.a)).length === 1, "trash");
    await store.setLetterDeletedFor(ids.priv, ids.a, false);
    assert((await store.listInbox(ids.a)).length === 1, "restore to inbox");
    assert((await store.listReplies(ids.priv)).length === 1, "letter reply");
    const comments = await store.listComments(ids.letter);
    assert(comments.length === 2, "comment + reply count");
    assert(comments.find((c) => c.id === ids.reply)?.parentId === ids.comment, "comment parent");
    const cr = await store.listCommentReactions(ids.letter);
    assert(cr.length === 1 && cr[0].kind === "love", "comment reaction idempotent");
    assert((await store.listReactions(ids.letter)).length === 1, "letter reaction idempotent");
    assert(await store.isSaved(ids.letter, ids.b), "save");
    const fs2 = await store.followState(ids.b, ids.a);
    assert(fs2.following && fs2.followers === 1, "follow");
    const pref = await store.getPreferences(ids.a);
    assert(pref.language === "bn" && pref.defaultTheme === "alpana" && pref.replayOn === false, "preferences");
    const notes = await store.listNotifications(ids.a);
    assert(notes.length === 2 && notes.some((n) => n.kind === "follow"), "notifications");
    const convs = await store.listConversations(ids.a);
    assert(convs.length === 1 && (await store.listMessages(convs[0].id, ids.a)).length === 1, "message");
    assert(await store.isBlocked(ids.a, null, "guest-key"), "block");
    assert((await store.listReports("open")).length === 1, "report");
    const view = await hints.getHintAccountView(ids.a);
    assert(view.balance === ids.balance && view.balance >= 2, "hint credits");
    console.log("restart-ok");
  `);
  assert.match(read, /restart-ok/);
});

test("schema and migration 005 cover every store table, idempotently", () => {
  const schema = readFileSync(join(appRoot, "db/schema.sql"), "utf8");
  const migration = readFileSync(join(appRoot, "db/migrations/005_social_persistence.sql"), "utf8");
  const tables = [
    '"user"', '"session"', "profiles", "username_claims", "letters", "replies",
    "comments", "comment_reactions", "reactions", "saves", "follows",
    "user_preferences", "conversations", "messages", "notifications",
    "blocks", "reports", "credit_accounts", "credit_ledger", "hint_reveals",
    "ad_rewards", "rate_limits",
  ];
  for (const t of tables) assert.ok(schema.includes(`CREATE TABLE IF NOT EXISTS ${t}`), `schema missing ${t}`);
  for (const needle of ["comment_reactions", "follows", "user_preferences", "parent_id", "client_request_id"])
    assert.ok(migration.includes(needle), `migration missing ${needle}`);
  // Idempotent apply: no bare CREATE TABLE / ADD COLUMN without IF NOT EXISTS.
  for (const sql of [schema, migration]) {
    assert.doesNotMatch(sql, /CREATE TABLE (?!IF NOT EXISTS)/);
    assert.doesNotMatch(sql, /ADD COLUMN (?!IF NOT EXISTS)/);
    assert.doesNotMatch(sql, /CREATE (UNIQUE )?INDEX (?!IF NOT EXISTS)/);
  }
  // No seed/demo rows in schema.
  assert.doesNotMatch(schema, /INSERT INTO "user"|INSERT INTO letters|INSERT INTO profiles/);
});
