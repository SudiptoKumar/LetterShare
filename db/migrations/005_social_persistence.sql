-- Letter Share migration 005: social persistence.
-- Comment replies + comment reactions, follows, per-account preferences,
-- and client idempotency keys for posts/comments (retry never duplicates).
-- Safe to run more than once. Fresh databases get this from db/schema.sql.

-- =====================================================================
-- Social persistence (comment replies/reactions, follows, preferences,
-- post/comment idempotency). Idempotent; also in migration 005.
-- =====================================================================
ALTER TABLE letters ADD COLUMN IF NOT EXISTS client_request_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS letters_client_request_idx
  ON letters (sender_id, client_request_id)
  WHERE client_request_id IS NOT NULL AND sender_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS letters_guest_client_request_idx
  ON letters (sender_key, client_request_id)
  WHERE client_request_id IS NOT NULL AND sender_id IS NULL AND sender_key IS NOT NULL;

ALTER TABLE comments ADD COLUMN IF NOT EXISTS parent_id TEXT
  REFERENCES comments (id) ON DELETE CASCADE;
ALTER TABLE comments ADD COLUMN IF NOT EXISTS client_request_id TEXT;
CREATE INDEX IF NOT EXISTS comments_parent_idx ON comments (parent_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS comments_client_request_idx
  ON comments (author_id, client_request_id) WHERE client_request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS comment_reactions (
  id         TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES comments (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('love', 'like', 'sad', 'wow')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id, kind)
);
CREATE INDEX IF NOT EXISTS comment_reactions_comment_idx ON comment_reactions (comment_id);

CREATE TABLE IF NOT EXISTS follows (
  follower_id  TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows (following_id, created_at DESC);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows (follower_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id          TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  language         TEXT CHECK (language IN ('bn', 'en')),
  default_theme    TEXT,
  default_font_id  TEXT CHECK (default_font_id IN ('galada','caveat','kalam','serif')),
  default_stamp_id TEXT,
  allow_hints      BOOLEAN,
  replay_on        BOOLEAN,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_kind_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_kind_check
  CHECK (kind IN ('letter', 'reply', 'comment', 'reaction', 'message', 'report', 'follow', 'comment_reaction'));
