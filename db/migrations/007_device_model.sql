-- Letter Share migration 007: sender-consented device model hint.
-- Optional browser-provided model label, stored only when hints are allowed.
-- It never contains an IP address or precise location. Idempotent.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS device_model TEXT;
