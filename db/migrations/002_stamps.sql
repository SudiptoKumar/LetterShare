-- Old stamp choice saved with each letter/reply (lib/stamps.ts ids).
ALTER TABLE letters ADD COLUMN IF NOT EXISTS stamp_id TEXT;
ALTER TABLE replies ADD COLUMN IF NOT EXISTS stamp_id TEXT;
