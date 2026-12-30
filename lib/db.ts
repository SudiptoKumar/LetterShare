// Letter Share Neon connection + auto-migration.
//
// When DATABASE_URL is set (Neon in production), the first database use in
// each server process applies db/schema.sql + db/migrations/001-005
// (embedded in lib/migrations.generated.ts) before any app query runs:
// - one transaction, guarded by a Postgres advisory lock, so concurrent
//   serverless instances cannot migrate at the same time;
// - a schema_migrations table records each step's checksum; steps whose
//   checksum is unchanged are skipped, changed steps re-apply (every
//   statement is idempotent), and if expected tables are missing the
//   whole set re-applies once before giving up;
// - once per process: concurrent callers share one promise, later calls
//   return the cached result. A failure clears the cache so the next
//   request retries instead of serving a poisoned process forever.
// Failure is loud: MigrationError, never a silent fall back to demo /
// memory storage. DATABASE_URL set means Neon or an honest error.
//
// Server-only module: never import from a client component.
import { Pool } from "pg";
import { EXPECTED_TABLES, MIGRATION_STEPS } from "./migrations.generated.ts";

export interface MigrationStatus {
  state: "pending" | "migrated" | "failed" | "skipped-local";
  /** Step ids executed in the run that produced this status. */
  applied: string[];
  /** Step ids already recorded with the same checksum. */
  skipped: string[];
  /** Expected tables verified present after migration. */
  tables: string[];
  missingTables: string[];
  durationMs: number | null;
  at: string | null;
  error: string | null;
}

export class MigrationError extends Error {
  step: string | null;
  code: string | null;
  constructor(message: string, step: string | null, code: string | null) {
    super(message);
    this.name = "MigrationError";
    this.step = step;
    this.code = code;
  }
}

/**
 * Postgres TLS config. Default is certificate VERIFICATION (Neon serves a
 * publicly trusted cert, so system roots verify it). DATABASE_CA_CERT
 * (PEM, literal \n allowed) pins a custom CA. sslmode in DATABASE_URL is
 * honoured: disable = no TLS (local dev), require/prefer/verify-ca/
 * verify-full = TLS with verification. There is deliberately no
 * rejectUnauthorized:false path.
 */
export function databasePoolConfig(env: Record<string, string | undefined> = process.env):
  { connectionString?: string; ssl?: { rejectUnauthorized: true; ca?: string } } {
  const raw = env.DATABASE_URL;
  if (!raw) return {};
  let sslmode = "";
  let connectionString = raw;
  try {
    const url = new URL(raw);
    sslmode = (url.searchParams.get("sslmode") ?? "").toLowerCase();
    url.searchParams.delete("sslmode");
    connectionString = url.toString();
  } catch { /* leave connection string untouched */ }
  const local = /@(localhost|127\.0\.0\.1)([:/]|$)/.test(raw);
  if (sslmode === "disable" || (!sslmode && local)) return { connectionString };
  const ca = env.DATABASE_CA_CERT?.replace(/\\n/g, "\n").trim();
  return { connectionString, ssl: ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true } };
}

// Minimal structural types so tests can inject a fake pool.
export interface DbClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
  release(): void;
}
export interface DbPool {
  connect(): Promise<DbClient>;
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

const g = globalThis as unknown as {
  __letterSharePool?: DbPool;
  __letterShareMigration?: Promise<MigrationStatus>;
  __letterShareMigrationStatus?: MigrationStatus;
};

export function getPool(): DbPool {
  if (!g.__letterSharePool) {
    g.__letterSharePool = new Pool({ ...databasePoolConfig(), max: 5 }) as unknown as DbPool;
  }
  return g.__letterSharePool;
}

/** Test hook: inject a fake pool (or null to restore the real one). */
export function setPoolForTests(pool: DbPool | null): void {
  if (pool) g.__letterSharePool = pool;
  else delete g.__letterSharePool;
  delete g.__letterShareMigration;
  delete g.__letterShareMigrationStatus;
}

export function migrationStatus(): MigrationStatus {
  return g.__letterShareMigrationStatus ?? {
    state: process.env.DATABASE_URL ? "pending" : "skipped-local",
    applied: [], skipped: [], tables: [], missingTables: [],
    durationMs: null, at: null, error: null,
  };
}

const ADVISORY_LOCK_KEY = "lettershare:auto-migrate:v1";

async function runMigrations(pool: DbPool): Promise<MigrationStatus> {
  const started = Date.now();
  let client: DbClient | null = null;
  let step: string | null = null;
  try {
    step = "connect";
    client = await pool.connect();
    const c = client;
    step = null;
    await c.query("BEGIN");
    // Serialize migrators across instances; released at COMMIT/ROLLBACK.
    await c.query("SELECT pg_advisory_xact_lock(hashtext($1))", [ADVISORY_LOCK_KEY]);
    step = "schema_migrations";
    await c.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         id TEXT PRIMARY KEY,
         checksum TEXT NOT NULL,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`,
    );
    const recorded = new Map<string, string>(
      (await c.query("SELECT id, checksum FROM schema_migrations")).rows
        .map((r: any) => [String(r.id), String(r.checksum)]),
    );

    const applied: string[] = [];
    const skipped: string[] = [];
    const applyStep = async (s: (typeof MIGRATION_STEPS)[number]) => {
      step = s.id;
      // No params: pg uses the simple query protocol, so the whole
      // multi-statement file runs as-is inside this transaction.
      await c.query(s.sql);
      await c.query(
        `INSERT INTO schema_migrations (id, checksum, applied_at) VALUES ($1, $2, now())
         ON CONFLICT (id) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = now()`,
        [s.id, s.checksum],
      );
      applied.push(s.id);
    };

    for (const s of MIGRATION_STEPS) {
      if (recorded.get(s.id) === s.checksum) skipped.push(s.id);
      else await applyStep(s);
    }

    const presentTables = async (): Promise<string[]> => {
      const rows = (await c.query(
        `SELECT table_name FROM information_schema.tables
          WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
      )).rows;
      const present = new Set(rows.map((r: any) => String(r.table_name)));
      return EXPECTED_TABLES.filter((t) => present.has(t));
    };

    let tables = await presentTables();
    let missing = EXPECTED_TABLES.filter((t) => !tables.includes(t));
    if (missing.length > 0) {
      // Recorded as migrated but tables are gone (manual drop, wrong
      // database restored, ...): re-apply everything once, idempotently.
      for (const s of MIGRATION_STEPS) {
        if (!applied.includes(s.id)) await applyStep(s);
      }
      tables = await presentTables();
      missing = EXPECTED_TABLES.filter((t) => !tables.includes(t));
    }
    if (missing.length > 0) {
      step = "verify";
      throw new Error(`expected tables still missing after migration: ${missing.join(", ")}`);
    }

    await c.query("COMMIT");
    const status: MigrationStatus = {
      state: "migrated",
      applied,
      skipped: skipped.filter((id) => !applied.includes(id)),
      tables,
      missingTables: [],
      durationMs: Date.now() - started,
      at: new Date().toISOString(),
      error: null,
    };
    g.__letterShareMigrationStatus = status;
    return status;
  } catch (err) {
    if (client) await client.query("ROLLBACK").catch(() => undefined);
    const detail = err instanceof Error ? err.message : String(err);
    const code = (err as { code?: string })?.code ?? null;
    const message =
      `Neon auto-migration failed${step ? ` at step ${step}` : ""}: ${detail}. ` +
      "DATABASE_URL is set, so Letter Share will not fall back to demo/memory storage. " +
      "Fix the database, then retry; the next request re-runs migration.";
    g.__letterShareMigrationStatus = {
      state: "failed", applied: [], skipped: [], tables: [],
      missingTables: [...EXPECTED_TABLES],
      durationMs: Date.now() - started, at: new Date().toISOString(), error: message,
    };
    throw new MigrationError(message, step, code);
  } finally {
    client?.release();
  }
}

/**
 * Apply schema + migrations once per process before DB use. No-op when
 * DATABASE_URL is absent (labelled local demo mode). Throws
 * MigrationError on failure; callers must not fall back to memory.
 */
export function ensureMigrated(): Promise<MigrationStatus> {
  if (!process.env.DATABASE_URL) {
    return Promise.resolve(migrationStatus());
  }
  if (!g.__letterShareMigration) {
    g.__letterShareMigration = runMigrations(getPool()).catch((err) => {
      // Do not poison the process: next request retries migration.
      delete g.__letterShareMigration;
      throw err;
    });
  }
  return g.__letterShareMigration;
}
