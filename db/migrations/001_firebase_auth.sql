-- Letter Share migration 001: Firebase Auth login, data stays in Neon.
-- Apply once to an existing database BEFORE deploying the Firebase build:
--   psql "$DATABASE_URL" -f db/migrations/001_firebase_auth.sql
-- Safe to run more than once. Fresh databases get this from db/schema.sql.

ALTER TABLE "user" ADD COLUMN IF NOT EXISTS firebase_uid TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS user_firebase_uid_idx
  ON "user" (firebase_uid) WHERE firebase_uid IS NOT NULL;
