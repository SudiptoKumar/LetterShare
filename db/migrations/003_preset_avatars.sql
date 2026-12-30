-- Preset vector avatar choice (lib/avatars.ts ids). Uploaded photo in
-- avatar_url still wins when present.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_id TEXT;
