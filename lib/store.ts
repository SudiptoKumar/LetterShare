// Letter Share data store.
//
// Two honest modes:
// - local (no DATABASE_URL): JSON file at .data/db.json, seeded with clearly
//   labelled demo data. For development and preview only. NOT production.
// - neon (DATABASE_URL set): Postgres via pg Pool. Schema + migrations
//   001-005 auto-apply once per process before first DB use (lib/db.ts);
//   failure is a loud MigrationError, never a fall back to demo storage.
//   Core CRUD for users, profiles, sessions, letters, replies, comments,
//   reactions, saves, conversations, messages, notifications, blocks and
//   reports is implemented in SQL below.
//
// Server-only module: never import from a client component.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { databasePoolConfig, ensureMigrated, getPool, migrationStatus } from "./db.ts";
import type { MigrationStatus } from "./db.ts";

export { databasePoolConfig, ensureMigrated, migrationStatus };
export type { MigrationStatus };
import type {
  Block, Comment, CommentReaction, Conversation, Follow, Letter, Message,
  Notification, Profile, Reaction, ReactionKind, Reply, Report, Save,
  SessionRecord, User, UserPreferences,
} from "./types";

export type StoreMode = "local" | "neon";
export function storeMode(): StoreMode {
  return process.env.DATABASE_URL ? "neon" : "local";
}
/** Production deployments that must never serve demo storage set this to 1. */
export const requireDb = () => process.env.LETTERSHARE_REQUIRE_DB === "1";
export class StoreConflictError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}
export const isLocal = () => storeMode() === "local";
export const newId = () => randomUUID();
export const newToken = () => randomBytes(32).toString("base64url");
const nowIso = () => new Date().toISOString();

// ---------------------------------------------------------------- local mode
interface LocalDb {
  users: User[];
  profiles: Profile[];
  sessions: SessionRecord[];
  letters: Letter[];
  replies: Reply[];
  comments: Comment[];
  commentReactions: CommentReaction[];
  follows: Follow[];
  preferences: UserPreferences[];
  reactions: Reaction[];
  saves: Save[];
  conversations: Conversation[];
  messages: Message[];
  notifications: Notification[];
  blocks: Block[];
  reports: Report[];
}


function seedDb(): LocalDb {
  // Production-ready empty start: no seeded users, letters or demo content.
  // Real accounts and letters are created by real people only.
  return {
    users: [], profiles: [], sessions: [], letters: [], replies: [],
    comments: [], commentReactions: [], follows: [], preferences: [],
    reactions: [], saves: [], conversations: [], messages: [],
    notifications: [], blocks: [], reports: [],
  };
}

const dbPath = () => join(process.cwd(), ".data", "db.json");
// Serverless filesystems (Vercel) are read-only: demo data must live in
// memory (globalThis, one instance) instead of .data/db.json, or every
// write throws and login returns 500. Memory resets on cold start; this
// is a labelled demo mode only, never production storage.
export const isMemoryStore = () =>
  !process.env.DATABASE_URL &&
  (!!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
   process.env.LETTERSHARE_MEMORY_STORE === "1");
const g = globalThis as unknown as { __letterShareDb?: LocalDb; __letterShareMemoryOnly?: boolean };
let cache: LocalDb | null = null;

function loadLocal(): LocalDb {
  if (cache) return cache;
  if (g.__letterShareDb) { cache = g.__letterShareDb; return cache; }
  if (isMemoryStore()) {
    cache = seedDb();
    g.__letterShareDb = cache;
    return cache;
  }
  const path = dbPath();
  try {
    cache = existsSync(path)
      ? (JSON.parse(readFileSync(path, "utf8")) as LocalDb)
      : seedDb();
  } catch { cache = seedDb(); }
  // Older local files may predate newer fields; fill defaults, never crash.
  const empty = seedDb();
  for (const k of Object.keys(empty) as (keyof LocalDb)[]) if (!Array.isArray(cache[k])) (cache as any)[k] = [];
  for (const l of cache.letters) { l.fontId = l.fontId ?? "galada"; l.stampId = l.stampId ?? null; l.deviceModel = l.deviceModel ?? null; l.shareCount = Number(l.shareCount ?? 0); l.deletedFor = l.deletedFor ?? []; l.clientRequestId = l.clientRequestId ?? null; }
  for (const c of cache.comments) { c.parentId = c.parentId ?? null; c.clientRequestId = c.clientRequestId ?? null; }
  for (const m of cache.messages) m.deletedFor = m.deletedFor ?? [];
  for (const c of cache.conversations) c.deletedFor = c.deletedFor ?? [];
  g.__letterShareDb = cache;
  persistLocal();
  return cache;
}
function persistLocal() {
  if (!cache || isMemoryStore() || g.__letterShareMemoryOnly) return;
  try {
    const path = dbPath();
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, JSON.stringify(cache, null, 2));
    renameSync(tmp, path);
  } catch {
    // Read-only filesystem: keep serving from memory, never 500.
    g.__letterShareMemoryOnly = true;
  }
}
function mutate<T>(fn: (db: LocalDb) => T): T {
  const db = loadLocal();
  const result = fn(db);
  persistLocal();
  return result;
}

// ----------------------------------------------------------------- neon mode
// Pool, TLS config and auto-migration live in lib/db.ts (shared with
// lib/hints.ts). Every Neon query below goes through q()/withTxn(), which
// await ensureMigrated() first, so schema + migrations 001-005 are applied
// before any app table is touched. Migration failure throws; there is no
// memory/demo fall back when DATABASE_URL is set.
async function withTxn<T>(fn: (q: (sql: string, params?: unknown[]) => Promise<Row[]>) => Promise<T>): Promise<T> {
  await ensureMigrated();
  const client = await getPool().connect();
  const qq = async (sql: string, params: unknown[] = []): Promise<Row[]> =>
    (await client.query(sql, params)).rows as Row[];
  try {
    await qq("BEGIN");
    const result = await fn(qq);
    await qq("COMMIT");
    return result;
  } catch (err) {
    await qq("ROLLBACK").catch(() => undefined);
    throw err;
  } finally { client.release(); }
}
type Row = any;
async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  await ensureMigrated();
  const res = await getPool().query(sql, params);
  return res.rows as T[];
}
const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));

const mapUser = (r: Row): User => ({ id: r.id, email: r.email, passwordHash: r.password_hash ?? "", firebaseUid: r.firebase_uid ?? null, emailVerified: !!r.email_verified, role: r.role, createdAt: iso(r.created_at) });
const mapProfile = (r: Row): Profile => ({
  userId: r.user_id, username: r.username, displayName: r.display_name, bio: r.bio ?? "",
  avatarUrl: r.avatar_url ?? null, avatarId: r.avatar_id ?? null, previousUsernames: r.previous_usernames ?? [], usernameChangedAt: isoOrNull(r.username_changed_at), mailboxPaused: !!r.mailbox_paused, filterEnabled: !!r.filter_enabled,
  allowMessages: !!r.allow_messages, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
});
const mapLetter = (r: Row): Letter => ({
  id: r.id, visibility: r.visibility, senderId: r.sender_id, senderKey: r.sender_key,
  recipientId: r.recipient_id, subject: r.subject ?? "", salutation: r.salutation ?? null, body: r.body, signOff: r.sign_off ?? null, theme: r.theme, fontId: r.font_id ?? "galada", stampId: r.stamp_id ?? null, deviceModel: r.device_model ?? null, deletedFor: r.deleted_for ?? [],
  identity: r.identity, replyAllowed: !!r.reply_allowed, allowHints: !!r.allow_hints, hintMeta: r.hint_meta ?? null, replayEnabled: !!r.replay_enabled,
  replayEvents: r.replay_events ?? [], shareToken: r.share_token, receiptToken: r.receipt_token,
  status: r.status, clientRequestId: r.client_request_id ?? null, tags: r.tags ?? [], views: Number(r.views ?? 0), shareCount: Number(r.shares ?? 0), readAt: isoOrNull(r.read_at),
  createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
});
const mapReply = (r: Row): Reply => ({ stampId: r.stamp_id ?? null, id: r.id, letterId: r.letter_id, senderId: r.sender_id, senderKey: r.sender_key, body: r.body, identity: r.identity, createdAt: iso(r.created_at) });
const mapComment = (r: Row): Comment => ({ id: r.id, letterId: r.letter_id, authorId: r.author_id, parentId: r.parent_id ?? null, clientRequestId: r.client_request_id ?? null, body: r.body, createdAt: iso(r.created_at) });
const mapPreferences = (r: Row): UserPreferences => ({
  userId: r.user_id, language: r.language ?? null, defaultTheme: r.default_theme ?? null,
  defaultFontId: r.default_font_id ?? null, defaultStampId: r.default_stamp_id ?? null,
  allowHints: r.allow_hints ?? null, replayOn: r.replay_on ?? null, updatedAt: iso(r.updated_at),
});
const mapConversation = (r: Row): Conversation => ({ id: r.id, participantIds: [r.participant_a, r.participant_b], deletedFor: r.deleted_for ?? [], createdAt: iso(r.created_at), updatedAt: iso(r.updated_at) });
const mapMessage = (r: Row): Message => ({ id: r.id, conversationId: r.conversation_id, senderId: r.sender_id, body: r.body, readAt: isoOrNull(r.read_at), deletedFor: r.deleted_for ?? [], createdAt: iso(r.created_at) });
const mapNotification = (r: Row): Notification => ({ id: r.id, userId: r.user_id, kind: r.kind, text: r.text, letterId: r.letter_id, readAt: isoOrNull(r.read_at), createdAt: iso(r.created_at) });
const mapBlock = (r: Row): Block => ({ id: r.id, blockerId: r.blocker_id, blockedUserId: r.blocked_user_id, blockedSenderKey: r.blocked_sender_key, createdAt: iso(r.created_at) });
const mapReport = (r: Row): Report => ({ id: r.id, letterId: r.letter_id, reporterId: r.reporter_id, reason: r.reason, status: r.status, createdAt: iso(r.created_at), resolvedAt: isoOrNull(r.resolved_at), resolvedBy: r.resolved_by });

// ------------------------------------------------------------------- health
export interface StorageStatus {
  mode: StoreMode; storage: "neon" | "memory-demo" | "local-file-demo";
  productionReady: boolean; requireDb: boolean; warning: string | null;
}
export function storageStatus(): StorageStatus {
  if (!isLocal()) return { mode: "neon", storage: "neon", productionReady: true, requireDb: requireDb(), warning: null };
  const memory = isMemoryStore() || !!g.__letterShareMemoryOnly;
  return {
    mode: "local", storage: memory ? "memory-demo" : "local-file-demo",
    productionReady: false, requireDb: requireDb(),
    warning: memory
      ? "DEMO storage: in-memory only, data resets on cold start/restart. Connect Neon (DATABASE_URL) for production; set LETTERSHARE_REQUIRE_DB=1 to refuse demo storage."
      : "DEMO storage: local JSON file, not production. Connect Neon (DATABASE_URL) for production; set LETTERSHARE_REQUIRE_DB=1 to refuse demo storage.",
  };
}
export async function healthCheck(): Promise<{ mode: StoreMode; dbOk: boolean; migrations: MigrationStatus } & StorageStatus> {
  const status = storageStatus();
  if (isLocal()) {
    loadLocal();
    // With LETTERSHARE_REQUIRE_DB=1 demo storage is a hard failure, honestly.
    return { ...status, dbOk: !requireDb(), migrations: migrationStatus() };
  }
  try {
    const migrations = await ensureMigrated();
    await getPool().query("SELECT 1");
    return { ...status, dbOk: true, migrations };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ...status, productionReady: false, dbOk: false, migrations: migrationStatus(),
      warning: `Neon configured but not ready: ${detail}`,
    };
  }
}

// -------------------------------------------------------------- rate limits
// DB-backed fixed window when Neon is configured (shared across instances);
// in-memory per instance in demo mode, and the response says which.
export interface RateLimitResult {
  allowed: boolean; retryAfterMs: number; remaining: number; limit: number;
  resetAt: number; backend: "neon" | "memory";
}
const rlHits = new Map<string, number[]>();
export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = Date.now();
  if (!isLocal()) {
    // Neon mode: DB-backed only. Auto-migration creates rate_limits before
    // this runs; any failure throws loudly instead of silently degrading
    // to per-instance memory limits.
    const bucket = Math.floor(now / windowMs);
    const rows = await q(
      `INSERT INTO rate_limits (bucket_key, window_start, count) VALUES ($1, to_timestamp($2), 1)
       ON CONFLICT (bucket_key, window_start) DO UPDATE SET count = rate_limits.count + 1
       RETURNING count`,
      [`${key}:${bucket}`, (bucket * windowMs) / 1000]);
    const count = Number(rows[0].count);
    const resetAt = (bucket + 1) * windowMs;
    return { allowed: count <= limit, retryAfterMs: count <= limit ? 0 : resetAt - now,
      remaining: Math.max(0, limit - count), limit, resetAt, backend: "neon" };
  }
  const recent = (rlHits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    rlHits.set(key, recent);
    return { allowed: false, retryAfterMs: windowMs - (now - recent[0]), remaining: 0, limit, resetAt: recent[0] + windowMs, backend: "memory" };
  }
  recent.push(now); rlHits.set(key, recent);
  return { allowed: true, retryAfterMs: 0, remaining: Math.max(0, limit - recent.length), limit, resetAt: recent[0] + windowMs, backend: "memory" };
}

// -------------------------------------------------------------- users/profile
/**
 * Registration is atomic: user + profile + username claim in one unit, with
 * current AND previous usernames checked inside the same transaction /
 * local mutation (no check-then-act race). Throws StoreConflictError with
 * code "email_taken" | "username_taken".
 */
export async function createUser(user: User, profile: Profile): Promise<void> {
  const username = profile.username.trim().toLowerCase();
  if (isLocal()) return mutate((d) => {
    if (user.firebaseUid && d.users.some((u) => u.firebaseUid === user.firebaseUid))
      throw new StoreConflictError("firebase_uid_taken", "This sign-in is already linked to an account. Sign in instead.");
    if (d.users.some((u) => u.email.toLowerCase() === user.email.toLowerCase()))
      throw new StoreConflictError("email_taken", "An account with this email already exists. Sign in instead.");
    if (d.profiles.some((x) => x.username.toLowerCase() === username || (x.previousUsernames ?? []).some((n) => n.toLowerCase() === username)))
      throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
    d.users.push(user); d.profiles.push({ ...profile, username });
  });
  try {
    await withTxn(async (qq) => {
      // Serialise concurrent registrations for the same email/username.
      await qq(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`ls-email:${user.email.toLowerCase()}`]);
      await qq(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`ls-username:${username}`]);
      const emailRows = await qq(`SELECT id FROM "user" WHERE lower(email) = lower($1)`, [user.email]);
      if (emailRows.length) throw new StoreConflictError("email_taken", "An account with this email already exists. Sign in instead.");
      const nameRows = await qq(
        `SELECT user_id FROM profiles WHERE lower(username) = $1 OR $1 = ANY(previous_usernames)
         UNION SELECT user_id FROM username_claims WHERE username = $1 LIMIT 1`, [username]);
      if (nameRows.length) throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
      try {
        await qq(`INSERT INTO "user" (id, name, email, email_verified, role, password_hash, firebase_uid, created_at, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,now(),now())`,
          [user.id, profile.displayName, user.email, !!user.emailVerified, user.role, user.passwordHash || null, user.firebaseUid ?? null]);
      } catch (err: any) {
        // Pre-migration database (db/migrations/001_firebase_auth.sql not
        // applied yet): legacy accounts must keep working. A Firebase
        // account cannot be stored without the column, so rethrow then.
        if (err?.code !== "42703" || user.firebaseUid) throw err;
        await qq(`INSERT INTO "user" (id, name, email, email_verified, role, password_hash, created_at, updated_at)
                 VALUES ($1,$2,$3,false,$4,$5,now(),now())`,
          [user.id, profile.displayName, user.email, user.role, user.passwordHash]);
      }
      await qq(`INSERT INTO profiles (user_id, username, display_name, bio, avatar_url, avatar_id, mailbox_paused, filter_enabled, allow_messages, created_at, updated_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())`,
        [profile.userId, username, profile.displayName, profile.bio, profile.avatarUrl, profile.avatarId ?? null, profile.mailboxPaused, profile.filterEnabled, profile.allowMessages]);
      await qq(`INSERT INTO username_claims (username, user_id, kind) VALUES ($1,$2,'current')`, [username, user.id]);
    });
  } catch (err: any) {
    if (err instanceof StoreConflictError) throw err;
    if (err?.code === "23505") {
      const detail = String(err.constraint ?? err.detail ?? "");
      if (/email/i.test(detail)) throw new StoreConflictError("email_taken", "An account with this email already exists. Sign in instead.");
      throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
    }
    throw err;
  }
}
export async function getUserByEmail(email: string): Promise<User | null> {
  if (isLocal()) return loadLocal().users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
  const rows = await q(`SELECT * FROM "user" WHERE lower(email) = lower($1)`, [email]);
  return rows[0] ? mapUser(rows[0]) : null;
}
export async function getUserById(id: string): Promise<User | null> {
  if (isLocal()) return loadLocal().users.find((u) => u.id === id) ?? null;
  const rows = await q(`SELECT * FROM "user" WHERE id = $1`, [id]);
  return rows[0] ? mapUser(rows[0]) : null;
}
/** Create a profile for an existing user who has none yet (first Firebase
 * login before username claim). Username uniqueness is atomic, same rules
 * as registration. Throws StoreConflictError "username_taken". */
export async function createProfile(profile: Profile): Promise<Profile> {
  const username = profile.username.trim().toLowerCase();
  const clean = { ...profile, username };
  if (isLocal()) return mutate((d) => {
    if (d.profiles.some((x) => x.userId === profile.userId))
      throw new StoreConflictError("profile_exists", "This account already has a mailbox.");
    if (d.profiles.some((x) => x.username.toLowerCase() === username || (x.previousUsernames ?? []).some((n) => n.toLowerCase() === username)))
      throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
    d.profiles.push(clean);
    return clean;
  });
  try {
    await withTxn(async (qq) => {
      await qq(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`ls-username:${username}`]);
      const existing = await qq(`SELECT user_id FROM profiles WHERE user_id = $1`, [profile.userId]);
      if (existing.length)
        throw new StoreConflictError("profile_exists", "This account already has a mailbox.");
      const nameRows = await qq(
        `SELECT user_id FROM profiles WHERE lower(username) = $1 OR $1 = ANY(previous_usernames)
         UNION SELECT user_id FROM username_claims WHERE username = $1 LIMIT 1`, [username]);
      if (nameRows.length)
        throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
      await qq(`INSERT INTO profiles (user_id, username, display_name, bio, avatar_url, avatar_id, mailbox_paused, filter_enabled, allow_messages, created_at, updated_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),now())`,
        [clean.userId, username, clean.displayName, clean.bio, clean.avatarUrl, clean.avatarId ?? null, clean.mailboxPaused, clean.filterEnabled, clean.allowMessages]);
      await qq(`INSERT INTO username_claims (username, user_id, kind) VALUES ($1,$2,'current')`, [username, clean.userId]);
    });
    return clean;
  } catch (err: any) {
    if (err instanceof StoreConflictError) throw err;
    if (err?.code === "23505")
      throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
    throw err;
  }
}
export async function getUserByFirebaseUid(firebaseUid: string): Promise<User | null> {
  if (isLocal()) return loadLocal().users.find((u) => u.firebaseUid === firebaseUid) ?? null;
  try {
    const rows = await q(`SELECT * FROM "user" WHERE firebase_uid = $1`, [firebaseUid]);
    return rows[0] ? mapUser(rows[0]) : null;
  } catch (err: any) {
    if (err?.code === "42703")
      throw new StoreConflictError("firebase_migration_missing",
        "Firebase sign-in needs db/migrations/001_firebase_auth.sql applied to Neon first.");
    throw err;
  }
}
/** Link a verified Firebase uid to an existing Neon user (same email). */
export async function linkFirebaseUid(userId: string, firebaseUid: string, emailVerified: boolean): Promise<User | null> {
  if (isLocal()) return mutate((d) => {
    const u = d.users.find((x) => x.id === userId);
    if (!u) return null;
    if (d.users.some((x) => x.id !== userId && x.firebaseUid === firebaseUid))
      throw new StoreConflictError("firebase_uid_taken", "This sign-in is already linked to another account.");
    u.firebaseUid = firebaseUid; u.emailVerified = emailVerified;
    return u;
  });
  try {
    const rows = await q(
      `UPDATE "user" SET firebase_uid = $2, email_verified = $3, updated_at = now()
       WHERE id = $1 AND (firebase_uid IS NULL OR firebase_uid = $2) RETURNING *`,
      [userId, firebaseUid, emailVerified]);
    return rows[0] ? mapUser(rows[0]) : null;
  } catch (err: any) {
    if (err?.code === "42703")
      throw new StoreConflictError("firebase_migration_missing",
        "Firebase sign-in needs db/migrations/001_firebase_auth.sql applied to Neon first.");
    if (err?.code === "23505")
      throw new StoreConflictError("firebase_uid_taken", "This sign-in is already linked to another account.");
    throw err;
  }
}
export async function getProfileByUserId(userId: string): Promise<Profile | null> {
  if (isLocal()) return loadLocal().profiles.find((p) => p.userId === userId) ?? null;
  const rows = await q(`SELECT * FROM profiles WHERE user_id = $1`, [userId]);
  return rows[0] ? mapProfile(rows[0]) : null;
}
export type UsernameAvailability = {
  username: string;
  status: "available" | "taken" | "previous" | "current" | "own-previous";
  available: boolean;
  ownerId: string | null;
};
/**
 * The one availability truth for register, claim, profile and settings.
 * Neon checks profiles (current + previous arrays) AND username_claims, so a
 * claim row can never look free just because its profile row is missing or a
 * previous-name array was not backfilled. Local mode mirrors the same rules.
 */
export async function checkUsernameAvailability(username: string, ownUserId?: string | null): Promise<UsernameAvailability> {
  const name = username.trim().toLowerCase().replace(/^@+/, "").replace(/\s+/g, "");
  let ownerId: string | null = null;
  let kind: "current" | "previous" | null = null;
  if (isLocal()) {
    const profiles = loadLocal().profiles;
    const current = profiles.find((x) => x.username.toLowerCase() === name);
    const previous = current ? null : profiles.find((x) => (x.previousUsernames ?? []).some((n) => n.toLowerCase() === name));
    ownerId = current?.userId ?? previous?.userId ?? null;
    kind = current ? "current" : previous ? "previous" : null;
  } else {
    const rows = await q(
      `SELECT user_id, kind FROM (
         SELECT user_id, 'current'::text AS kind, 0 AS priority FROM profiles WHERE lower(username) = $1
         UNION ALL
         SELECT user_id, 'previous'::text AS kind, 1 AS priority FROM profiles
           WHERE EXISTS (SELECT 1 FROM unnest(previous_usernames) AS prev WHERE lower(prev) = $1)
         UNION ALL
         SELECT user_id, kind, 2 AS priority FROM username_claims WHERE lower(username) = $1
       ) claims ORDER BY priority LIMIT 1`, [name]);
    ownerId = rows[0]?.user_id ?? null;
    kind = rows[0]?.kind === "current" ? "current" : rows[0] ? "previous" : null;
  }
  if (!ownerId || !kind) return { username: name, status: "available", available: true, ownerId: null };
  if (ownUserId && ownerId === ownUserId)
    return { username: name, status: kind === "current" ? "current" : "own-previous", available: kind === "previous", ownerId };
  return { username: name, status: kind === "current" ? "taken" : "previous", available: false, ownerId };
}
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  const name = username.trim().toLowerCase();
  if (isLocal()) return loadLocal().profiles.find((p) => p.username === name) ?? null;
  const rows = await q(`SELECT * FROM profiles WHERE lower(username) = $1`, [name]);
  return rows[0] ? mapProfile(rows[0]) : null;
}
export async function searchProfiles(query: string, limit = 20): Promise<Profile[]> {
  const term = query.trim().toLowerCase();
  if (isLocal()) {
    return loadLocal().profiles
      .filter((p) => !term || p.username.includes(term) || p.displayName.toLowerCase().includes(term))
      .slice(0, limit);
  }
  const rows = await q(
    `SELECT * FROM profiles WHERE lower(username) LIKE $1 OR lower(display_name) LIKE $1 ORDER BY username LIMIT $2`,
    [`%${term}%`, limit]);
  return rows.map(mapProfile);
}
export async function updateProfile(userId: string, patch: Partial<Profile>): Promise<Profile | null> {
  if (isLocal()) return mutate((d) => {
    const p = d.profiles.find((x) => x.userId === userId);
    if (!p) return null;
    if (patch.username && patch.username !== p.username) {
      const wanted = patch.username.trim().toLowerCase();
      if (d.profiles.some((x) => x.userId !== userId && (x.username.toLowerCase() === wanted || (x.previousUsernames ?? []).some((n) => n.toLowerCase() === wanted))))
        throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
      patch = { ...patch, username: wanted };
    }
    Object.assign(p, patch, { userId, updatedAt: nowIso() });
    return p;
  });
  const cols: Record<string, string> = {
    displayName: "display_name", bio: "bio", avatarUrl: "avatar_url", avatarId: "avatar_id",
    mailboxPaused: "mailbox_paused", filterEnabled: "filter_enabled", allowMessages: "allow_messages",
    username: "username", previousUsernames: "previous_usernames", usernameChangedAt: "username_changed_at",
  };
  const apply = async (qq: (sql: string, params?: unknown[]) => Promise<Row[]>) => {
    const sets: string[] = []; const params: unknown[] = [userId];
    for (const [key, col] of Object.entries(cols)) {
      if (key in patch) { params.push((patch as any)[key] ?? null); sets.push(`${col} = $${params.length}`); }
    }
    if (!sets.length) {
      const rows = await qq(`SELECT * FROM profiles WHERE user_id = $1`, [userId]);
      return rows[0] ? mapProfile(rows[0]) : null;
    }
    const rows = await qq(
      `UPDATE profiles SET ${sets.join(", ")}, updated_at = now() WHERE user_id = $1 RETURNING *`, params);
    if (!rows[0]) return null;
    // Keep the user row name in step with the profile display name, so no
    // surface can read a stale name from either table.
    if (typeof patch.displayName === "string")
      await qq(`UPDATE "user" SET name = $2, updated_at = now() WHERE id = $1`, [userId, patch.displayName]);
    return mapProfile(rows[0]);
  };
  if (!patch.username) {
    // Profile + user-name sync commit together or not at all.
    return typeof patch.displayName === "string"
      ? withTxn((qq) => apply(qq))
      : apply((sql, params) => q(sql, params));
  }
  // Username change: claim new name + keep old name claimed, atomically.
  try {
    return await withTxn(async (qq) => {
      const wanted = patch.username!.trim().toLowerCase();
      await qq(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`ls-username:${wanted}`]);
      const current = await qq(`SELECT * FROM profiles WHERE user_id = $1 FOR UPDATE`, [userId]);
      if (!current[0]) return null;
      if (current[0].username === wanted) return apply(qq);
      const taken = await qq(
        `SELECT user_id FROM profiles WHERE user_id <> $2 AND (lower(username) = $1 OR $1 = ANY(previous_usernames))
         UNION SELECT user_id FROM username_claims WHERE username = $1 AND user_id <> $2 LIMIT 1`, [wanted, userId]);
      if (taken.length) throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
      const updated = await apply(qq);
      await qq(`INSERT INTO username_claims (username, user_id, kind) VALUES ($1,$2,'current')
                ON CONFLICT (username) DO UPDATE SET user_id = EXCLUDED.user_id, kind = 'current'`, [wanted, userId]);
      await qq(`INSERT INTO username_claims (username, user_id, kind) VALUES ($1,$2,'previous')
                ON CONFLICT (username) DO UPDATE SET kind = 'previous' WHERE username_claims.user_id = EXCLUDED.user_id`,
        [current[0].username, userId]);
      return updated;
    });
  } catch (err: any) {
    if (err?.code === "23505") throw new StoreConflictError("username_taken", "That username is taken or was used before. Choose another.");
    throw err;
  }
}

// ------------------------------------------------------------------ sessions
export async function createSessionRecord(record: SessionRecord): Promise<void> {
  if (isLocal()) return mutate((d) => { d.sessions.push(record); });
  await q(`INSERT INTO "session" (id, token, user_id, expires_at, created_at, updated_at)
           VALUES ($1,$2,$3,$4,now(),now())`, [record.id, record.tokenHash, record.userId, record.expiresAt]);
}
export async function getSessionByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
  if (isLocal()) return loadLocal().sessions.find((s) => s.tokenHash === tokenHash) ?? null;
  const rows = await q(`SELECT * FROM "session" WHERE token = $1`, [tokenHash]);
  const r = rows[0];
  return r ? { id: r.id, tokenHash: r.token, userId: r.user_id, expiresAt: iso(r.expires_at), createdAt: iso(r.created_at) } : null;
}
export async function deleteSessionByTokenHash(tokenHash: string): Promise<void> {
  if (isLocal()) return mutate((d) => { d.sessions = d.sessions.filter((s) => s.tokenHash !== tokenHash); });
  await q(`DELETE FROM "session" WHERE token = $1`, [tokenHash]);
}

// ------------------------------------------------------------------- letters
export async function createLetter(letter: Letter): Promise<Letter> {
  // Idempotent post: a client retry with the same clientRequestId returns
  // the already-saved letter instead of creating a duplicate.
  if (isLocal()) return mutate((d) => {
    if (letter.clientRequestId) {
      const found = d.letters.find((l) => l.clientRequestId === letter.clientRequestId &&
        (letter.senderId ? l.senderId === letter.senderId : !!letter.senderKey && l.senderKey === letter.senderKey));
      if (found) return found;
    }
    d.letters.push(letter); return letter;
  });
  const rows = await q(
    `INSERT INTO letters (id, visibility, sender_id, sender_key, recipient_id, subject, salutation, body, sign_off, theme, font_id, stamp_id, deleted_for,
       identity, reply_allowed, allow_hints, hint_meta, device_model, replay_enabled, replay_events, share_token, receipt_token, status, client_request_id, tags, views, read_at, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18,$19,$20::jsonb,$21,$22,$23,$24,$25,0,NULL,now(),now())
     ON CONFLICT DO NOTHING RETURNING *`,
    [letter.id, letter.visibility, letter.senderId, letter.senderKey, letter.recipientId, letter.subject,
     letter.salutation ?? null, letter.body, letter.signOff ?? null, letter.theme, letter.fontId ?? "galada", letter.stampId ?? null, letter.deletedFor ?? [], letter.identity, letter.replyAllowed, letter.allowHints ?? false, letter.hintMeta ? JSON.stringify(letter.hintMeta) : null, letter.deviceModel ?? null, letter.replayEnabled,
     JSON.stringify(letter.replayEvents), letter.shareToken, letter.receiptToken, letter.status, letter.clientRequestId ?? null, letter.tags]);
  if (rows[0]) return mapLetter(rows[0]);
  if (letter.clientRequestId) {
    const existing = await q(
      `SELECT * FROM letters WHERE client_request_id=$1 AND (($2::text IS NOT NULL AND sender_id=$2) OR ($3::text IS NOT NULL AND sender_id IS NULL AND sender_key=$3)) LIMIT 1`,
      [letter.clientRequestId, letter.senderId, letter.senderKey]);
    if (existing[0]) return mapLetter(existing[0]);
  }
  throw new StoreConflictError("letter_conflict", "This letter could not be saved. Please try again.");
}
export async function getLetterById(id: string): Promise<Letter | null> {
  if (isLocal()) return loadLocal().letters.find((l) => l.id === id) ?? null;
  const rows = await q(`SELECT * FROM letters WHERE id = $1`, [id]);
  return rows[0] ? mapLetter(rows[0]) : null;
}
export async function getLetterByShareToken(token: string): Promise<Letter | null> {
  if (!token) return null;
  if (isLocal()) return loadLocal().letters.find((l) => !!l.shareToken && l.shareToken === token) ?? null;
  const rows = await q(`SELECT * FROM letters WHERE share_token = $1`, [token]);
  return rows[0] ? mapLetter(rows[0]) : null;
}
export async function getLetterByReceiptToken(token: string): Promise<Letter | null> {
  if (isLocal()) return loadLocal().letters.find((l) => l.receiptToken === token) ?? null;
  const rows = await q(`SELECT * FROM letters WHERE receipt_token = $1`, [token]);
  return rows[0] ? mapLetter(rows[0]) : null;
}
export async function listPublicLetters(query = "", limit = 50, viewerId: string | null = null): Promise<Letter[]> {
  const term = query.trim().toLowerCase();
  if (isLocal()) {
    return loadLocal().letters
      .filter((l) => l.visibility === "public" && l.status === "published")
      .filter((l) => !viewerId || !(l.deletedFor ?? []).includes(viewerId))
      .filter((l) => !term || `${l.subject} ${l.body} ${l.tags.join(" ")}`.toLowerCase().includes(term))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }
  const rows = await q(
    `SELECT * FROM letters WHERE visibility='public' AND status='published'
       AND ($1 = '' OR lower(subject) LIKE $2 OR lower(body) LIKE $2)
       AND ($4::text IS NULL OR NOT ($4 = ANY(deleted_for)))
     ORDER BY created_at DESC LIMIT $3`, [term, `%${term}%`, limit, viewerId]);
  return rows.map(mapLetter);
}
export async function listInbox(userId: string): Promise<Letter[]> {
  if (isLocal()) return loadLocal().letters
    .filter((l) => l.recipientId === userId && l.status === "delivered" && !(l.deletedFor ?? []).includes(userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = await q(`SELECT * FROM letters WHERE recipient_id=$1 AND status='delivered' AND NOT ($1 = ANY(deleted_for)) ORDER BY created_at DESC`, [userId]);
  return rows.map(mapLetter);
}
export async function listSent(userId: string): Promise<Letter[]> {
  if (isLocal()) return loadLocal().letters
    .filter((l) => l.senderId === userId && l.status !== "draft" && l.status !== "deleted" && !(l.deletedFor ?? []).includes(userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = await q(`SELECT * FROM letters WHERE sender_id=$1 AND status NOT IN ('draft','deleted') AND NOT ($1 = ANY(deleted_for)) ORDER BY created_at DESC`, [userId]);
  return rows.map(mapLetter);
}
export async function listDrafts(userId: string): Promise<Letter[]> {
  if (isLocal()) return loadLocal().letters
    .filter((l) => l.senderId === userId && l.status === "draft" && !(l.deletedFor ?? []).includes(userId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const rows = await q(`SELECT * FROM letters WHERE sender_id=$1 AND status='draft' AND NOT ($1 = ANY(deleted_for)) ORDER BY updated_at DESC`, [userId]);
  return rows.map(mapLetter);
}
export async function updateLetter(id: string, patch: Partial<Letter>): Promise<Letter | null> {
  if (isLocal()) return mutate((d) => {
    const l = d.letters.find((x) => x.id === id);
    if (!l) return null;
    Object.assign(l, patch, { id, updatedAt: nowIso() });
    return l;
  });
  const cols: Record<string, string> = {
    status: "status", readAt: "read_at", subject: "subject", salutation: "salutation", body: "body", theme: "theme",
    signOff: "sign_off", fontId: "font_id", stampId: "stamp_id", views: "views", shareToken: "share_token", deletedFor: "deleted_for",
    replyAllowed: "reply_allowed", allowHints: "allow_hints",
  };
  const sets: string[] = []; const params: unknown[] = [id];
  for (const [key, col] of Object.entries(cols)) {
    if (key in patch) { params.push((patch as any)[key] ?? null); sets.push(`${col} = $${params.length}`); }
  }
  if (!sets.length) return getLetterById(id);
  const rows = await q(
    `UPDATE letters SET ${sets.join(", ")}, updated_at = now() WHERE id = $1 RETURNING *`, params);
  return rows[0] ? mapLetter(rows[0]) : null;
}
/** Per-participant trash: only this user's lists/reading hide the letter. */
export async function setLetterDeletedFor(id: string, userId: string, deleted: boolean): Promise<Letter | null> {
  if (isLocal()) return mutate((d) => {
    const l = d.letters.find((x) => x.id === id);
    if (!l) return null;
    const set = new Set(l.deletedFor ?? []);
    if (deleted) set.add(userId); else set.delete(userId);
    l.deletedFor = [...set]; l.updatedAt = nowIso();
    return l;
  });
  // Atomic array update: concurrent trash/restore from two devices cannot
  // clobber each other the way read-modify-write could.
  const rows = deleted
    ? await q(`UPDATE letters SET deleted_for = CASE WHEN $2 = ANY(deleted_for) THEN deleted_for ELSE array_append(deleted_for, $2) END, updated_at=now() WHERE id=$1 RETURNING *`, [id, userId])
    : await q(`UPDATE letters SET deleted_for = array_remove(deleted_for, $2), updated_at=now() WHERE id=$1 RETURNING *`, [id, userId]);
  return rows[0] ? mapLetter(rows[0]) : null;
}
export async function listTrash(userId: string): Promise<Letter[]> {
  if (isLocal()) return loadLocal().letters
    .filter((l) => (l.deletedFor ?? []).includes(userId) && l.status !== "deleted")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const rows = await q(
    `SELECT * FROM letters WHERE $1 = ANY(deleted_for) AND status <> 'deleted' ORDER BY updated_at DESC`, [userId]);
  return rows.map(mapLetter);
}
/** Rotate = new share token (old link dies). Revoke = no share link at all. */
export async function rotateShareToken(id: string): Promise<Letter | null> {
  return updateLetter(id, { shareToken: newToken() });
}
export async function revokeShareToken(id: string): Promise<Letter | null> {
  return updateLetter(id, { shareToken: null });
}
export async function incrementViews(id: string): Promise<void> {
  if (isLocal()) return mutate((d) => { const l = d.letters.find((x) => x.id === id); if (l) l.views += 1; });
  await q(`UPDATE letters SET views = views + 1 WHERE id = $1`, [id]);
}

// ------------------------------------------------------- replies and comments
export async function createReply(reply: Reply): Promise<Reply> {
  if (isLocal()) return mutate((d) => { d.replies.push(reply); return reply; });
  const rows = await q(
    `INSERT INTO replies (id, letter_id, sender_id, sender_key, body, identity, stamp_id, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,now()) RETURNING *`,
    [reply.id, reply.letterId, reply.senderId, reply.senderKey, reply.body, reply.identity, reply.stampId ?? null]);
  return mapReply(rows[0]);
}
export async function listReplies(letterId: string): Promise<Reply[]> {
  if (isLocal()) return loadLocal().replies.filter((r) => r.letterId === letterId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rows = await q(`SELECT * FROM replies WHERE letter_id=$1 ORDER BY created_at`, [letterId]);
  return rows.map(mapReply);
}
export async function createComment(comment: Comment): Promise<Comment> {
  if (isLocal()) return mutate((d) => {
    if (comment.clientRequestId) {
      const found = d.comments.find((c) => c.authorId === comment.authorId && c.clientRequestId === comment.clientRequestId);
      if (found) return found;
    }
    if (comment.parentId) {
      const parent = d.comments.find((c) => c.id === comment.parentId);
      if (!parent || parent.letterId !== comment.letterId)
        throw new StoreConflictError("comment_parent_invalid", "That comment is no longer available to reply to.");
    }
    d.comments.push(comment); return comment;
  });
  if (comment.parentId) {
    const parent = await q(`SELECT id FROM comments WHERE id=$1 AND letter_id=$2`, [comment.parentId, comment.letterId]);
    if (!parent[0]) throw new StoreConflictError("comment_parent_invalid", "That comment is no longer available to reply to.");
  }
  const rows = await q(
    `INSERT INTO comments (id, letter_id, author_id, parent_id, client_request_id, body, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,now()) ON CONFLICT DO NOTHING RETURNING *`,
    [comment.id, comment.letterId, comment.authorId, comment.parentId ?? null, comment.clientRequestId ?? null, comment.body]);
  if (rows[0]) return mapComment(rows[0]);
  if (comment.clientRequestId) {
    const existing = await q(`SELECT * FROM comments WHERE author_id=$1 AND client_request_id=$2`, [comment.authorId, comment.clientRequestId]);
    if (existing[0]) return mapComment(existing[0]);
  }
  throw new StoreConflictError("comment_conflict", "This comment could not be saved. Please try again.");
}
export async function getComment(id: string): Promise<Comment | null> {
  if (isLocal()) return loadLocal().comments.find((c) => c.id === id) ?? null;
  const rows = await q(`SELECT * FROM comments WHERE id=$1`, [id]);
  return rows[0] ? mapComment(rows[0]) : null;
}
export async function listComments(letterId: string): Promise<Comment[]> {
  if (isLocal()) return loadLocal().comments.filter((c) => c.letterId === letterId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rows = await q(`SELECT * FROM comments WHERE letter_id=$1 ORDER BY created_at`, [letterId]);
  return rows.map(mapComment);
}

// ------------------------------------------------- comment reactions/follows
export async function listCommentReactions(letterId: string): Promise<CommentReaction[]> {
  if (isLocal()) {
    const ids = new Set(loadLocal().comments.filter((c) => c.letterId === letterId).map((c) => c.id));
    return loadLocal().commentReactions.filter((r) => ids.has(r.commentId));
  }
  const rows = await q(
    `SELECT cr.* FROM comment_reactions cr JOIN comments c ON c.id = cr.comment_id WHERE c.letter_id=$1`, [letterId]);
  return rows.map((r: Row) => ({ id: r.id, commentId: r.comment_id, userId: r.user_id, kind: r.kind, createdAt: iso(r.created_at) }));
}
/** Idempotent desired-state comment reaction, same rule as letter reactions. */
export async function setCommentReaction(commentId: string, userId: string, kind: ReactionKind, active: boolean): Promise<{ active: boolean }> {
  if (isLocal()) return mutate((d) => {
    // Facebook rule: one reaction per person. Choosing a new emoji
    // replaces the old one; choosing the same one removes it.
    d.commentReactions = d.commentReactions.filter((r) => !(r.commentId === commentId && r.userId === userId && (active || r.kind === kind)));
    if (active) d.commentReactions.push({ id: newId(), commentId, userId, kind, createdAt: nowIso() });
    return { active };
  });
  if (active) await q(`INSERT INTO comment_reactions (id, comment_id, user_id, kind, created_at) VALUES ($1,$2,$3,$4,now())
           ON CONFLICT (comment_id, user_id) DO UPDATE SET kind=EXCLUDED.kind, created_at=now()`, [newId(), commentId, userId, kind]);
  else await q(`DELETE FROM comment_reactions WHERE comment_id=$1 AND user_id=$2 AND kind=$3`, [commentId, userId, kind]);
  return { active };
}
export async function toggleCommentReaction(commentId: string, userId: string, kind: ReactionKind): Promise<{ active: boolean }> {
  if (isLocal()) {
    const current = loadLocal().commentReactions.some((r) => r.commentId === commentId && r.userId === userId && r.kind === kind);
    return setCommentReaction(commentId, userId, kind, !current);
  }
  const rows = await q(`SELECT id FROM comment_reactions WHERE comment_id=$1 AND user_id=$2 AND kind=$3`, [commentId, userId, kind]);
  return setCommentReaction(commentId, userId, kind, rows.length === 0);
}

export async function setFollow(followerId: string, followingId: string, active: boolean): Promise<{ active: boolean }> {
  if (followerId === followingId) throw new StoreConflictError("follow_self", "You cannot follow yourself.");
  if (isLocal()) return mutate((d) => {
    const i = d.follows.findIndex((f) => f.followerId === followerId && f.followingId === followingId);
    if (active && i < 0) d.follows.push({ followerId, followingId, createdAt: nowIso() });
    if (!active && i >= 0) d.follows.splice(i, 1);
    return { active };
  });
  if (active) await q(`INSERT INTO follows (follower_id, following_id, created_at) VALUES ($1,$2,now())
           ON CONFLICT (follower_id, following_id) DO NOTHING`, [followerId, followingId]);
  else await q(`DELETE FROM follows WHERE follower_id=$1 AND following_id=$2`, [followerId, followingId]);
  return { active };
}
export async function followState(viewerId: string | null, userId: string): Promise<{ following: boolean; followers: number; followingCount: number }> {
  if (isLocal()) {
    const d = loadLocal();
    return {
      following: !!viewerId && d.follows.some((f) => f.followerId === viewerId && f.followingId === userId),
      followers: d.follows.filter((f) => f.followingId === userId).length,
      followingCount: d.follows.filter((f) => f.followerId === userId).length,
    };
  }
  const rows = await q(
    `SELECT
       (SELECT count(*)::int FROM follows WHERE following_id=$1) AS followers,
       (SELECT count(*)::int FROM follows WHERE follower_id=$1) AS following_count,
       EXISTS (SELECT 1 FROM follows WHERE follower_id=$2 AND following_id=$1) AS is_following`,
    [userId, viewerId]);
  return { following: !!rows[0]?.is_following, followers: Number(rows[0]?.followers ?? 0), followingCount: Number(rows[0]?.following_count ?? 0) };
}
export async function listFollowingIds(userId: string): Promise<string[]> {
  if (isLocal()) return loadLocal().follows.filter((f) => f.followerId === userId).map((f) => f.followingId);
  const rows = await q(`SELECT following_id FROM follows WHERE follower_id=$1 ORDER BY created_at DESC`, [userId]);
  return rows.map((r: Row) => r.following_id as string);
}

// ---------------------------------------------------------------- preferences
const emptyPreferences = (userId: string): UserPreferences => ({
  userId, language: null, defaultTheme: null, defaultFontId: null,
  defaultStampId: null, allowHints: null, replayOn: null, updatedAt: nowIso(),
});
export async function getPreferences(userId: string): Promise<UserPreferences> {
  if (isLocal()) return loadLocal().preferences.find((x) => x.userId === userId) ?? emptyPreferences(userId);
  const rows = await q(`SELECT * FROM user_preferences WHERE user_id=$1`, [userId]);
  return rows[0] ? mapPreferences(rows[0]) : emptyPreferences(userId);
}
export async function updatePreferences(userId: string, patch: Partial<Omit<UserPreferences, "userId" | "updatedAt">>): Promise<UserPreferences> {
  if (isLocal()) return mutate((d) => {
    let row = d.preferences.find((x) => x.userId === userId);
    if (!row) { row = emptyPreferences(userId); d.preferences.push(row); }
    Object.assign(row, patch, { userId, updatedAt: nowIso() });
    return row;
  });
  const cols: Record<string, string> = {
    language: "language", defaultTheme: "default_theme", defaultFontId: "default_font_id",
    defaultStampId: "default_stamp_id", allowHints: "allow_hints", replayOn: "replay_on",
  };
  const keys = Object.keys(cols).filter((k) => k in patch);
  if (!keys.length) return getPreferences(userId);
  const params: unknown[] = [userId, ...keys.map((k) => (patch as any)[k] ?? null)];
  const insertCols = keys.map((k) => cols[k]).join(", ");
  const placeholders = keys.map((_, i) => `$${i + 2}`).join(", ");
  const updates = keys.map((k) => `${cols[k]} = EXCLUDED.${cols[k]}`).join(", ");
  const rows = await q(
    `INSERT INTO user_preferences (user_id, ${insertCols}, updated_at) VALUES ($1, ${placeholders}, now())
     ON CONFLICT (user_id) DO UPDATE SET ${updates}, updated_at = now() RETURNING *`, params);
  return mapPreferences(rows[0]);
}

// ---------------------------------------------------------- reactions / saves
export async function listReactions(letterId: string): Promise<Reaction[]> {
  if (isLocal()) return loadLocal().reactions.filter((r) => r.letterId === letterId);
  const rows = await q(`SELECT * FROM reactions WHERE letter_id=$1`, [letterId]);
  return rows.map((r: Row) => ({ id: r.id, letterId: r.letter_id, userId: r.user_id, kind: r.kind, createdAt: iso(r.created_at) }));
}
/** Idempotent desired-state reaction: repeating the same request is a no-op. */
export async function setReaction(letterId: string, userId: string, kind: ReactionKind, active: boolean): Promise<{ active: boolean }> {
  if (isLocal()) return mutate((d) => {
    // Facebook rule: one reaction per person. Choosing a new emoji
    // replaces the old one; choosing the same one removes it.
    d.reactions = d.reactions.filter((r) => !(r.letterId === letterId && r.userId === userId && (active || r.kind === kind)));
    if (active) d.reactions.push({ id: newId(), letterId, userId, kind, createdAt: nowIso() });
    return { active };
  });
  if (active) await q(`INSERT INTO reactions (id, letter_id, user_id, kind, created_at) VALUES ($1,$2,$3,$4,now())
           ON CONFLICT (letter_id, user_id) DO UPDATE SET kind=EXCLUDED.kind, created_at=now()`, [newId(), letterId, userId, kind]);
  else await q(`DELETE FROM reactions WHERE letter_id=$1 AND user_id=$2 AND kind=$3`, [letterId, userId, kind]);
  return { active };
}
export async function toggleReaction(letterId: string, userId: string, kind: ReactionKind): Promise<{ active: boolean }> {
  const current = (await listReactions(letterId)).some((r) => r.userId === userId && r.kind === kind);
  return setReaction(letterId, userId, kind, !current);
}
export async function isSaved(letterId: string, userId: string): Promise<boolean> {
  if (isLocal()) return loadLocal().saves.some((s) => s.letterId === letterId && s.userId === userId);
  const rows = await q(`SELECT id FROM saves WHERE letter_id=$1 AND user_id=$2`, [letterId, userId]);
  return rows.length > 0;
}
export async function setSave(letterId: string, userId: string, active: boolean): Promise<{ active: boolean }> {
  if (isLocal()) return mutate((d) => {
    const i = d.saves.findIndex((x) => x.letterId === letterId && x.userId === userId);
    if (active && i < 0) d.saves.push({ id: newId(), letterId, userId, createdAt: nowIso() });
    if (!active && i >= 0) d.saves.splice(i, 1);
    return { active };
  });
  if (active) await q(`INSERT INTO saves (id, letter_id, user_id, created_at) VALUES ($1,$2,$3,now())
           ON CONFLICT (letter_id, user_id) DO NOTHING`, [newId(), letterId, userId]);
  else await q(`DELETE FROM saves WHERE letter_id=$1 AND user_id=$2`, [letterId, userId]);
  return { active };
}
export async function toggleSave(letterId: string, userId: string): Promise<{ active: boolean }> {
  return setSave(letterId, userId, !(await isSaved(letterId, userId)));
}

// --------------------------------------------------------------- conversations
export async function getOrCreateConversation(a: string, b: string): Promise<Conversation> {
  if (isLocal()) return mutate((d) => {
    const found = d.conversations.find((c) => c.participantIds.includes(a) && c.participantIds.includes(b));
    if (found) return found;
    const conv: Conversation = { id: newId(), participantIds: [a, b], createdAt: nowIso(), updatedAt: nowIso() };
    d.conversations.push(conv);
    return conv;
  });
  const created = await q(
    `INSERT INTO conversations (id, participant_a, participant_b, created_at, updated_at)
     VALUES ($1,$2,$3,now(),now())
     ON CONFLICT (LEAST(participant_a, participant_b), GREATEST(participant_a, participant_b)) DO NOTHING
     RETURNING *`, [newId(), a, b]);
  if (created[0]) return mapConversation(created[0]);
  const rows = await q(
    `SELECT * FROM conversations WHERE (participant_a=$1 AND participant_b=$2) OR (participant_a=$2 AND participant_b=$1)`, [a, b]);
  return mapConversation(rows[0]);
}
export async function getConversation(id: string): Promise<Conversation | null> {
  if (isLocal()) return loadLocal().conversations.find((c) => c.id === id) ?? null;
  const rows = await q(`SELECT * FROM conversations WHERE id=$1`, [id]);
  return rows[0] ? mapConversation(rows[0]) : null;
}
export async function listConversations(userId: string): Promise<Conversation[]> {
  if (isLocal()) return loadLocal().conversations
    .filter((c) => c.participantIds.includes(userId) && !(c.deletedFor ?? []).includes(userId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const rows = await q(
    `SELECT * FROM conversations WHERE (participant_a=$1 OR participant_b=$1) AND NOT ($1 = ANY(deleted_for)) ORDER BY updated_at DESC`, [userId]);
  return rows.map(mapConversation);
}
export async function createMessage(message: Message): Promise<Message> {
  if (isLocal()) return mutate((d) => {
    d.messages.push(message);
    const conv = d.conversations.find((c) => c.id === message.conversationId);
    if (conv) { conv.updatedAt = message.createdAt; conv.deletedFor = (conv.deletedFor ?? []).filter((u) => u === message.senderId); }
    return message;
  });
  return withTxn(async (qq) => {
    const rows = await qq(
      `INSERT INTO messages (id, conversation_id, sender_id, body, created_at) VALUES ($1,$2,$3,$4,now()) RETURNING *`,
      [message.id, message.conversationId, message.senderId, message.body]);
    await qq(`UPDATE conversations SET updated_at=now(),
               deleted_for = CASE WHEN $2 = ANY(deleted_for) THEN ARRAY[$2] ELSE '{}'::text[] END
             WHERE id=$1`, [message.conversationId, message.senderId]);
    return mapMessage(rows[0]);
  });
}
export async function listMessages(conversationId: string, viewerId: string | null = null): Promise<Message[]> {
  if (isLocal()) return loadLocal().messages
    .filter((m) => m.conversationId === conversationId && (!viewerId || !(m.deletedFor ?? []).includes(viewerId)))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rows = await q(
    `SELECT * FROM messages WHERE conversation_id=$1 AND ($2::text IS NULL OR NOT ($2 = ANY(deleted_for))) ORDER BY created_at`,
    [conversationId, viewerId]);
  return rows.map(mapMessage);
}
/** Per-participant message delete/trash (and restore with deleted=false). */
export async function setMessageDeletedFor(messageId: string, userId: string, deleted: boolean): Promise<Message | null> {
  if (isLocal()) return mutate((d) => {
    const m = d.messages.find((x) => x.id === messageId);
    if (!m) return null;
    const set = new Set(m.deletedFor ?? []);
    if (deleted) set.add(userId); else set.delete(userId);
    m.deletedFor = [...set];
    return m;
  });
  const rows = deleted
    ? await q(`UPDATE messages SET deleted_for = CASE WHEN $2 = ANY(deleted_for) THEN deleted_for ELSE array_append(deleted_for, $2) END WHERE id=$1 RETURNING *`, [messageId, userId])
    : await q(`UPDATE messages SET deleted_for = array_remove(deleted_for, $2) WHERE id=$1 RETURNING *`, [messageId, userId]);
  return rows[0] ? mapMessage(rows[0]) : null;
}
export async function getMessage(id: string): Promise<Message | null> {
  if (isLocal()) return loadLocal().messages.find((m) => m.id === id) ?? null;
  const rows = await q(`SELECT * FROM messages WHERE id=$1`, [id]);
  return rows[0] ? mapMessage(rows[0]) : null;
}
export async function setConversationDeletedFor(conversationId: string, userId: string, deleted: boolean): Promise<Conversation | null> {
  if (isLocal()) return mutate((d) => {
    const c = d.conversations.find((x) => x.id === conversationId);
    if (!c) return null;
    const set = new Set(c.deletedFor ?? []);
    if (deleted) set.add(userId); else set.delete(userId);
    c.deletedFor = [...set];
    return c;
  });
  const rows = deleted
    ? await q(`UPDATE conversations SET deleted_for = CASE WHEN $2 = ANY(deleted_for) THEN deleted_for ELSE array_append(deleted_for, $2) END WHERE id=$1 RETURNING *`, [conversationId, userId])
    : await q(`UPDATE conversations SET deleted_for = array_remove(deleted_for, $2) WHERE id=$1 RETURNING *`, [conversationId, userId]);
  return rows[0] ? mapConversation(rows[0]) : null;
}
export async function markMessagesRead(conversationId: string, userId: string): Promise<void> {
  if (isLocal()) return mutate((d) => {
    for (const m of d.messages) if (m.conversationId === conversationId && m.senderId !== userId && !m.readAt) m.readAt = nowIso();
  });
  await q(`UPDATE messages SET read_at=now() WHERE conversation_id=$1 AND sender_id<>$2 AND read_at IS NULL`, [conversationId, userId]);
}

// --------------------------------------------------------------- notifications
export async function createNotification(n: Notification): Promise<void> {
  if (isLocal()) return mutate((d) => { d.notifications.push(n); });
  await q(`INSERT INTO notifications (id, user_id, kind, text, letter_id, created_at) VALUES ($1,$2,$3,$4,$5,now())`,
    [n.id, n.userId, n.kind, n.text, n.letterId]);
}
export async function notify(userId: string | null, kind: Notification["kind"], text: string, letterId: string | null = null) {
  if (!userId) return;
  await createNotification({ id: newId(), userId, kind, text, letterId, readAt: null, createdAt: nowIso() });
}
export type NotificationState = "all" | "unread" | "read";
export async function listNotifications(userId: string, state: NotificationState = "all"): Promise<Notification[]> {
  if (isLocal()) return loadLocal().notifications
    .filter((n) => n.userId === userId && (state === "all" || (state === "unread" ? !n.readAt : !!n.readAt)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
  const cond = state === "unread" ? "AND read_at IS NULL" : state === "read" ? "AND read_at IS NOT NULL" : "";
  const rows = await q(`SELECT * FROM notifications WHERE user_id=$1 ${cond} ORDER BY created_at DESC LIMIT 100`, [userId]);
  return rows.map(mapNotification);
}
export async function notificationCounts(userId: string): Promise<{ total: number; unread: number; read: number }> {
  if (isLocal()) {
    const mine = loadLocal().notifications.filter((n) => n.userId === userId);
    const unread = mine.filter((n) => !n.readAt).length;
    return { total: mine.length, unread, read: mine.length - unread };
  }
  const rows = await q(
    `SELECT count(*)::int AS total, count(*) FILTER (WHERE read_at IS NULL)::int AS unread FROM notifications WHERE user_id=$1`, [userId]);
  const total = Number(rows[0]?.total ?? 0), unread = Number(rows[0]?.unread ?? 0);
  return { total, unread, read: total - unread };
}
export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  if (isLocal()) return mutate((d) => {
    for (const n of d.notifications)
      if (n.userId === userId && !n.readAt && (!ids || ids.includes(n.id))) n.readAt = nowIso();
  });
  if (ids?.length) await q(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND id = ANY($2)`, [userId, ids]);
  else await q(`UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL`, [userId]);
}
export async function markNotificationsUnread(userId: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  if (isLocal()) return mutate((d) => {
    for (const n of d.notifications) if (n.userId === userId && ids.includes(n.id)) n.readAt = null;
  });
  await q(`UPDATE notifications SET read_at=NULL WHERE user_id=$1 AND id = ANY($2)`, [userId, ids]);
}

// ---------------------------------------------------------------------- blocks
export async function createBlock(block: Block): Promise<Block> {
  if (isLocal()) return mutate((d) => {
    const found = d.blocks.find((b) => b.blockerId === block.blockerId &&
      ((block.blockedUserId && b.blockedUserId === block.blockedUserId) ||
       (block.blockedSenderKey && b.blockedSenderKey === block.blockedSenderKey)));
    if (found) return found;
    d.blocks.push(block);
    return block;
  });
  const rows = await q(
    `INSERT INTO blocks (id, blocker_id, blocked_user_id, blocked_sender_key, created_at)
     VALUES ($1,$2,$3,$4,now()) ON CONFLICT DO NOTHING RETURNING *`,
    [block.id, block.blockerId, block.blockedUserId, block.blockedSenderKey]);
  if (rows[0]) return mapBlock(rows[0]);
  const existing = await listBlocks(block.blockerId);
  return existing.find((b) =>
    (block.blockedUserId && b.blockedUserId === block.blockedUserId) ||
    (block.blockedSenderKey && b.blockedSenderKey === block.blockedSenderKey)) ?? block;
}
export async function listBlocks(blockerId: string): Promise<Block[]> {
  if (isLocal()) return loadLocal().blocks.filter((b) => b.blockerId === blockerId);
  const rows = await q(`SELECT * FROM blocks WHERE blocker_id=$1 ORDER BY created_at DESC`, [blockerId]);
  return rows.map(mapBlock);
}
/** Unblock by block id or blocked user id. Only the blocker's own rows. */
export async function deleteBlock(blockerId: string, idOrUserId: string): Promise<boolean> {
  if (isLocal()) return mutate((d) => {
    const before = d.blocks.length;
    d.blocks = d.blocks.filter((b) => !(b.blockerId === blockerId && (b.id === idOrUserId || b.blockedUserId === idOrUserId)));
    return d.blocks.length < before;
  });
  const rows = await q(
    `DELETE FROM blocks WHERE blocker_id=$1 AND (id=$2 OR blocked_user_id=$2) RETURNING id`, [blockerId, idOrUserId]);
  return rows.length > 0;
}
export async function isBlocked(blockerId: string, senderId: string | null, senderKey: string | null): Promise<boolean> {
  if (isLocal()) return loadLocal().blocks.some((b) => b.blockerId === blockerId &&
    ((senderId && b.blockedUserId === senderId) || (senderKey && b.blockedSenderKey === senderKey)));
  const rows = await q(
    `SELECT id FROM blocks WHERE blocker_id=$1 AND (($2::text IS NOT NULL AND blocked_user_id=$2)
       OR ($3::text IS NOT NULL AND blocked_sender_key=$3)) LIMIT 1`, [blockerId, senderId, senderKey]);
  return rows.length > 0;
}

// --------------------------------------------------------------------- reports
export async function createReport(report: Report): Promise<Report> {
  if (isLocal()) return mutate((d) => { d.reports.push(report); return report; });
  const rows = await q(
    `INSERT INTO reports (id, letter_id, reporter_id, reason, status, created_at)
     VALUES ($1,$2,$3,$4,'open',now()) RETURNING *`,
    [report.id, report.letterId, report.reporterId, report.reason]);
  return mapReport(rows[0]);
}
export async function listReports(status?: string): Promise<Report[]> {
  if (isLocal()) return loadLocal().reports
    .filter((r) => !status || r.status === status)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const rows = status
    ? await q(`SELECT * FROM reports WHERE status=$1 ORDER BY created_at DESC`, [status])
    : await q(`SELECT * FROM reports ORDER BY created_at DESC`);
  return rows.map(mapReport);
}
export async function resolveReport(id: string, status: "resolved" | "dismissed", resolvedBy: string): Promise<Report | null> {
  if (isLocal()) return mutate((d) => {
    const r = d.reports.find((x) => x.id === id);
    if (!r) return null;
    r.status = status; r.resolvedAt = nowIso(); r.resolvedBy = resolvedBy;
    return r;
  });
  const rows = await q(
    `UPDATE reports SET status=$2, resolved_at=now(), resolved_by=$3 WHERE id=$1 RETURNING *`,
    [id, status, resolvedBy]);
  return rows[0] ? mapReport(rows[0]) : null;
}
export async function getReport(id: string): Promise<Report | null> {
  if (isLocal()) return loadLocal().reports.find((r) => r.id === id) ?? null;
  const rows = await q(`SELECT * FROM reports WHERE id=$1`, [id]);
  return rows[0] ? mapReport(rows[0]) : null;
}

export async function getProfileByPreviousUsername(username: string): Promise<Profile | null> {
  const name = username.trim().toLowerCase();
  if (isLocal()) return loadLocal().profiles.find((p) => (p.previousUsernames ?? []).includes(name)) ?? null;
  const rows = await q(`SELECT * FROM profiles WHERE $1 = ANY(previous_usernames) LIMIT 1`, [name]);
  return rows[0] ? mapProfile(rows[0]) : null;
}

export async function listPublicLettersBySender(senderId: string, limit = 50, viewerId: string | null = null): Promise<Letter[]> {
  if (isLocal()) {
    return loadLocal().letters
      .filter((l) => l.senderId === senderId && l.visibility === "public" && l.status === "published" && l.identity === "visible")
      .filter((l) => !viewerId || !(l.deletedFor ?? []).includes(viewerId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }
  const rows = await q(
    `SELECT * FROM letters WHERE sender_id=$1 AND visibility='public' AND status='published' AND identity='visible'
       AND ($3::text IS NULL OR NOT ($3 = ANY(deleted_for)))
     ORDER BY created_at DESC LIMIT $2`, [senderId, limit, viewerId]);
  return rows.map(mapLetter);
}
/** Record one actual share of a published public letter; returns the saved total. */
export async function incrementShares(id: string): Promise<number | null> {
  if (isLocal()) return mutate((d) => {
    const l = d.letters.find((x) => x.id === id && x.visibility === "public" && x.status === "published");
    if (!l) return null;
    l.shareCount = Number(l.shareCount ?? 0) + 1;
    return l.shareCount;
  });
  const rows = await q(
    `UPDATE letters SET shares = shares + 1 WHERE id = $1 AND visibility='public' AND status='published' RETURNING shares`, [id]);
  return rows[0] ? Number(rows[0].shares) : null;
}


// ------------------------------------------------------- replies and comments
