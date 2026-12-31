-- Letter Share migration 006: real saved share counter + profile letters index.
-- Safe to run more than once. Fresh databases get this from db/schema.sql.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS shares BIGINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS letters_sender_public_idx
  ON letters (sender_id, created_at DESC)
  WHERE visibility = 'public' AND status = 'published' AND identity = 'visible';
