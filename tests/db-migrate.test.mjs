import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureMigrated, migrationStatus, setPoolForTests, MigrationError } from "../lib/db.ts";
import { EXPECTED_TABLES, MIGRATION_STEPS } from "../lib/migrations.generated.ts";
import * as store from "../lib/store.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// Fake pg pool: records schema_migrations + present tables, simulates the
// effect of executing a migration step (its tables now exist).
function fakePool({ recorded = new Map(), tables = new Set(), failOnSql = null } = {}) {
  const executed = [];
  const state = { recorded, tables, executed, failOnSql };
  const query = async (sql, params = []) => {
    if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
    if (sql.includes("pg_advisory_xact_lock")) return { rows: [{ pg_advisory_xact_lock: "" }] };
    if (sql.includes("CREATE TABLE IF NOT EXISTS schema_migrations")) {
      state.tables.add("schema_migrations");
      return { rows: [] };
    }
    if (sql.startsWith("SELECT id, checksum FROM schema_migrations")) {
      return { rows: [...state.recorded].map(([id, checksum]) => ({ id, checksum })) };
    }
    if (sql.includes("INSERT INTO schema_migrations")) {
      state.recorded.set(params[0], params[1]);
      return { rows: [] };
    }
    if (sql.includes("information_schema.tables")) {
      return { rows: [...state.tables].map((table_name) => ({ table_name })) };
    }
    if (sql.includes("INSERT INTO rate_limits")) return { rows: [{ count: 1 }] };
    if (sql === "SELECT 1") return { rows: [{ "?column?": 1 }] };
    const step = MIGRATION_STEPS.find((s) => s.sql === sql);
    if (step) {
      if (state.failOnSql === step.id) {
        const err = new Error(`simulated failure in ${step.id}`);
        err.code = "42P01";
        throw err;
      }
      executed.push(step.id);
      for (const t of EXPECTED_TABLES) state.tables.add(t);
      return { rows: [] };
    }
    throw new Error(`fake pool: unexpected SQL: ${sql.slice(0, 80)}`);
  };
  return {
    state,
    query,
    connect: async () => ({ query, release() {} }),
  };
}

function withDatabaseUrl(fn) {
  return async () => {
    const prev = process.env.DATABASE_URL;
    process.env.DATABASE_URL = "postgres://user:pass@db.example.com/lettershare?sslmode=require";
    try { await fn(); }
    finally {
      if (prev === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = prev;
      setPoolForTests(null);
    }
  };
}

test("embedded SQL matches db/schema.sql + migrations 001-013 exactly", () => {
  assert.deepEqual(
    MIGRATION_STEPS.map((s) => s.id),
    ["000_schema", "001_firebase_auth", "002_stamps", "003_preset_avatars", "004_karn_avatars", "005_social_persistence", "006_share_count", "007_device_model", "008_hint_network", "009_hint_browser_signals", "010_facebook_reactions", "011_letter_reactions", "012_sign_off", "013_salutation"],
  );
  for (const step of MIGRATION_STEPS) {
    const fileSql = readFileSync(join(root, step.source), "utf8");
    assert.equal(step.sql, fileSql, `${step.id} drifted from ${step.source}; run npm run db:generate`);
    assert.equal(step.checksum, sha256(fileSql));
  }
  for (const t of ["user", "profiles", "letters", "comments", "comment_reactions",
    "follows", "user_preferences", "credit_accounts", "rate_limits", "schema_migrations"]) {
    assert.ok(EXPECTED_TABLES.includes(t), `expected table ${t}`);
  }
});

test("no DATABASE_URL: migration skipped, pool never touched", async () => {
  const prev = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  const pool = fakePool();
  setPoolForTests(pool);
  try {
    const status = await ensureMigrated();
    assert.equal(status.state, "skipped-local");
    assert.deepEqual(pool.state.executed, []);
  } finally {
    if (prev !== undefined) process.env.DATABASE_URL = prev;
    setPoolForTests(null);
  }
});

test("fresh database: schema + 001-007 apply once per process, concurrent callers share", withDatabaseUrl(async () => {
  const pool = fakePool();
  setPoolForTests(pool);
  const [a, b, c] = await Promise.all([ensureMigrated(), ensureMigrated(), ensureMigrated()]);
  assert.equal(a.state, "migrated");
  assert.deepEqual(a.applied, MIGRATION_STEPS.map((s) => s.id));
  assert.deepEqual(a.skipped, []);
  assert.deepEqual(a.missingTables, []);
  assert.deepEqual(a.tables, EXPECTED_TABLES);
  assert.equal(b, a);
  assert.equal(c, a);
  assert.deepEqual(pool.state.executed, MIGRATION_STEPS.map((s) => s.id));
  // Later calls in the same process do not re-run anything.
  const again = await ensureMigrated();
  assert.equal(again, a);
  assert.equal(pool.state.executed.length, MIGRATION_STEPS.length);
  assert.equal(migrationStatus().state, "migrated");
}));

test("already migrated: unchanged checksums are skipped", withDatabaseUrl(async () => {
  const pool = fakePool({
    recorded: new Map(MIGRATION_STEPS.map((s) => [s.id, s.checksum])),
    tables: new Set(EXPECTED_TABLES),
  });
  setPoolForTests(pool);
  const status = await ensureMigrated();
  assert.equal(status.state, "migrated");
  assert.deepEqual(status.applied, []);
  assert.deepEqual(status.skipped, MIGRATION_STEPS.map((s) => s.id));
  assert.deepEqual(pool.state.executed, []);
}));

test("recorded but tables missing: full idempotent re-apply", withDatabaseUrl(async () => {
  const pool = fakePool({
    recorded: new Map(MIGRATION_STEPS.map((s) => [s.id, s.checksum])),
    tables: new Set(["schema_migrations"]),
  });
  setPoolForTests(pool);
  const status = await ensureMigrated();
  assert.equal(status.state, "migrated");
  assert.deepEqual(status.applied, MIGRATION_STEPS.map((s) => s.id));
  assert.deepEqual(status.missingTables, []);
}));

test("failure is loud, names the step, and next call retries", withDatabaseUrl(async () => {
  const pool = fakePool({ failOnSql: "003_preset_avatars" });
  setPoolForTests(pool);
  await assert.rejects(ensureMigrated(), (err) => {
    assert.ok(err instanceof MigrationError);
    assert.equal(err.step, "003_preset_avatars");
    assert.match(err.message, /auto-migration failed at step 003_preset_avatars/);
    assert.match(err.message, /will not fall back to demo\/memory storage/);
    assert.ok(!err.message.includes("db.example.com"), "no connection details leaked");
    return true;
  });
  assert.equal(migrationStatus().state, "failed");
  // Cache cleared: fixing the database lets the next request migrate.
  pool.state.failOnSql = null;
  const status = await ensureMigrated();
  assert.equal(status.state, "migrated");
}));

test("health reports migrated tables; rate limit uses Neon, no memory fallback", withDatabaseUrl(async () => {
  const pool = fakePool();
  setPoolForTests(pool);
  const h = await store.healthCheck();
  assert.equal(h.mode, "neon");
  assert.equal(h.dbOk, true);
  assert.equal(h.migrations.state, "migrated");
  assert.ok(h.migrations.tables.includes("letters"));
  assert.deepEqual(h.migrations.missingTables, []);
  const rl = await store.checkRateLimit("test-key", 5, 60_000);
  assert.equal(rl.backend, "neon");
  assert.equal(rl.allowed, true);
}));

test("migration failure: health fails clear and rate limit throws instead of memory", withDatabaseUrl(async () => {
  const pool = fakePool({ failOnSql: "000_schema" });
  setPoolForTests(pool);
  const h = await store.healthCheck();
  assert.equal(h.dbOk, false);
  assert.equal(h.productionReady, false);
  assert.equal(h.migrations.state, "failed");
  assert.match(h.warning, /auto-migration failed/);
  await assert.rejects(store.checkRateLimit("test-key", 5, 60_000), MigrationError);
}));
