-- Letter Share — Neon Postgres schema.
-- Apply once to an empty database:  psql "$DATABASE_URL" -f db/schema.sql
-- Login is Firebase Auth only; all app data lives here in Neon. The
-- "user" row is the Letter Share account, linked to Firebase by
-- firebase_uid (unique when present). password_hash is only for older
-- temporary email/password accounts created before Firebase was set up.
-- Letter drafts are letters with status='draft' (see drafts view).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------- auth tables
CREATE TABLE IF NOT EXISTS "user" (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  image          TEXT,
  role           TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  password_hash  TEXT,
  firebase_uid   TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS user_email_lower_idx ON "user" (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS user_firebase_uid_idx ON "user" (firebase_uid) WHERE firebase_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS "session" (
  id         TEXT PRIMARY KEY,
  -- SHA-256 hash of the cookie token; the raw token is never stored.
  token      TEXT NOT NULL UNIQUE,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_user_idx ON "session" (user_id);
CREATE INDEX IF NOT EXISTS session_expires_idx ON "session" (expires_at);

CREATE TABLE IF NOT EXISTS "account" (
  id                       TEXT PRIMARY KEY,
  account_id               TEXT NOT NULL,
  provider_id              TEXT NOT NULL,
  user_id                  TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  access_token             TEXT,
  refresh_token            TEXT,
  id_token                 TEXT,
  access_token_expires_at  TIMESTAMPTZ,
  refresh_token_expires_at TIMESTAMPTZ,
  scope                    TEXT,
  password                 TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider_id, account_id)
);
CREATE INDEX IF NOT EXISTS account_user_idx ON "account" (user_id);

CREATE TABLE IF NOT EXISTS "verification" (
  id         TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value      TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS verification_identifier_idx ON "verification" (identifier);

-- ------------------------------------------------------------------- profiles
CREATE TABLE IF NOT EXISTS profiles (
  user_id        TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  username       TEXT NOT NULL CHECK (username ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$'),
  display_name   TEXT NOT NULL,
  bio            TEXT NOT NULL DEFAULT '',
  avatar_url     TEXT,
  avatar_id      TEXT,
  previous_usernames TEXT[] NOT NULL DEFAULT '{}',
  username_changed_at TIMESTAMPTZ,
  mailbox_paused BOOLEAN NOT NULL DEFAULT FALSE,
  filter_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  allow_messages BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON profiles (lower(username));

-- -------------------------------------------------------------------- letters
CREATE TABLE IF NOT EXISTS letters (
  id             TEXT PRIMARY KEY,
  visibility     TEXT NOT NULL CHECK (visibility IN ('private', 'public')),
  sender_id      TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  -- Opaque salted hash for blocking a guest sender. Never exposed.
  sender_key     TEXT,
  recipient_id   TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  subject        TEXT NOT NULL DEFAULT '',
  body           TEXT NOT NULL CHECK (char_length(body) <= 6000),
  theme          TEXT NOT NULL DEFAULT 'classic'
                 CHECK (theme IN ('classic','inland','alpana','shapla','monsoon','midnight','love','ruled','torn','airmail','cream','yellow','eid','birthday','thanks','sorry','congrats')),
  identity       TEXT NOT NULL DEFAULT 'anonymous' CHECK (identity IN ('anonymous', 'visible')),
  reply_allowed  BOOLEAN NOT NULL DEFAULT TRUE,
  allow_hints    BOOLEAN NOT NULL DEFAULT FALSE,
  hint_meta      JSONB,
  device_model   TEXT,
  shares         BIGINT NOT NULL DEFAULT 0,
  replay_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  replay_events  JSONB NOT NULL DEFAULT '[]'::jsonb,
  stamp_id       TEXT,
  font_id        TEXT NOT NULL DEFAULT 'galada' CHECK (font_id IN ('galada','caveat','kalam','serif')),
  deleted_for    TEXT[] NOT NULL DEFAULT '{}',
  -- NULL share_token = share link revoked by a participant.
  share_token    TEXT UNIQUE,
  receipt_token  TEXT NOT NULL UNIQUE,
  status         TEXT NOT NULL DEFAULT 'delivered'
                 CHECK (status IN ('draft', 'delivered', 'published', 'hidden', 'deleted')),
  tags           TEXT[] NOT NULL DEFAULT '{}',
  views          BIGINT NOT NULL DEFAULT 0,
  read_at        TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- A private delivered letter must have a recipient; visible identity must
  -- come from a real signed-in sender, never a typed name.
  CHECK (visibility = 'public' OR status = 'draft' OR recipient_id IS NOT NULL),
  CHECK (identity = 'anonymous' OR sender_id IS NOT NULL),
  CHECK (replay_enabled OR replay_events = '[]'::jsonb)
);
CREATE INDEX IF NOT EXISTS letters_public_feed_idx
  ON letters (created_at DESC) WHERE visibility = 'public' AND status = 'published';
CREATE INDEX IF NOT EXISTS letters_inbox_idx
  ON letters (recipient_id, created_at DESC) WHERE status = 'delivered';
CREATE INDEX IF NOT EXISTS letters_sent_idx ON letters (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS letters_drafts_idx
  ON letters (sender_id, updated_at DESC) WHERE status = 'draft';

-- Drafts are letters with status='draft'; this view is the Draft entity.
CREATE OR REPLACE VIEW drafts AS
  SELECT id, sender_id AS user_id, recipient_id, visibility, subject, body,
         theme, identity, reply_allowed, replay_enabled, updated_at, font_id
  FROM letters WHERE status = 'draft';

-- -------------------------------------------------------------------- replies
CREATE TABLE IF NOT EXISTS replies (
  id         TEXT PRIMARY KEY,
  letter_id  TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  sender_id  TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  sender_key TEXT,
  body       TEXT NOT NULL CHECK (char_length(body) <= 6000),
  identity   TEXT NOT NULL DEFAULT 'anonymous' CHECK (identity IN ('anonymous', 'visible')),
  stamp_id   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (identity = 'anonymous' OR sender_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS replies_letter_idx ON replies (letter_id, created_at);

-- ------------------------------------------------------------------- comments
CREATE TABLE IF NOT EXISTS comments (
  id         TEXT PRIMARY KEY,
  letter_id  TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  author_id  TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(body) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_letter_idx ON comments (letter_id, created_at);

-- ------------------------------------------------------------ reactions/saves
CREATE TABLE IF NOT EXISTS reactions (
  id         TEXT PRIMARY KEY,
  letter_id  TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('like', 'love', 'care', 'wow', 'sad', 'touched', 'nostalgic')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (letter_id, user_id)
);
CREATE INDEX IF NOT EXISTS reactions_letter_idx ON reactions (letter_id);

CREATE TABLE IF NOT EXISTS saves (
  id         TEXT PRIMARY KEY,
  letter_id  TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (letter_id, user_id)
);
CREATE INDEX IF NOT EXISTS saves_user_idx ON saves (user_id, created_at DESC);

-- ------------------------------------------------------ conversations/messages
CREATE TABLE IF NOT EXISTS conversations (
  id            TEXT PRIMARY KEY,
  participant_a TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  participant_b TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  deleted_for   TEXT[] NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (participant_a <> participant_b)
);
CREATE UNIQUE INDEX IF NOT EXISTS conversations_pair_idx
  ON conversations (LEAST(participant_a, participant_b), GREATEST(participant_a, participant_b));

CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  sender_id       TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  body            TEXT NOT NULL CHECK (char_length(body) <= 2000),
  read_at         TIMESTAMPTZ,
  deleted_for     TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_conversation_idx ON messages (conversation_id, created_at);

-- --------------------------------------------------------------- notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('letter', 'reply', 'comment', 'reaction', 'message', 'report')),
  text       TEXT NOT NULL,
  letter_id  TEXT REFERENCES letters (id) ON DELETE CASCADE,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, created_at DESC);

-- ---------------------------------------------------------------------- blocks
CREATE TABLE IF NOT EXISTS blocks (
  id                 TEXT PRIMARY KEY,
  blocker_id         TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  blocked_user_id    TEXT REFERENCES "user" (id) ON DELETE CASCADE,
  blocked_sender_key TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((blocked_user_id IS NOT NULL) <> (blocked_sender_key IS NOT NULL)),
  CHECK (blocked_user_id IS NULL OR blocked_user_id <> blocker_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS blocks_user_idx
  ON blocks (blocker_id, blocked_user_id) WHERE blocked_user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS blocks_key_idx
  ON blocks (blocker_id, blocked_sender_key) WHERE blocked_sender_key IS NOT NULL;

-- --------------------------------------------------------------------- reports
CREATE TABLE IF NOT EXISTS reports (
  id          TEXT PRIMARY KEY,
  letter_id   TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  reporter_id TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  reason      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT REFERENCES "user" (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_letter_idx ON reports (letter_id);

-- =====================================================================
-- Audit-fix additions (idempotent; safe to re-apply schema.sql on an
-- existing database). See db/README.md "Migration" for the order and the
-- one manual check (duplicate previous usernames).
-- =====================================================================

-- Theme/font/trash/share-revoke columns for databases created earlier.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS font_id TEXT NOT NULL DEFAULT 'galada';
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_font_id_check;
ALTER TABLE letters ADD CONSTRAINT letters_font_id_check
  CHECK (font_id IN ('galada','caveat','kalam','serif'));
ALTER TABLE letters ADD COLUMN IF NOT EXISTS deleted_for TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE letters ALTER COLUMN share_token DROP NOT NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS deleted_for TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS deleted_for TEXT[] NOT NULL DEFAULT '{}';
-- 'inland' theme for databases created before it existed.
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_theme_check;
ALTER TABLE letters ADD CONSTRAINT letters_theme_check CHECK (theme IN
  ('classic','inland','alpana','shapla','monsoon','midnight','love','ruled','torn',
   'airmail','cream','yellow','eid','birthday','thanks','sorry','congrats'));

-- Username claims: current AND previous usernames are uniquely claimed, so
-- a renamed-away name can never be registered by someone else. The app
-- maintains this table transactionally; the backfill below claims names
-- that already exist. ON CONFLICT DO NOTHING keeps re-apply idempotent;
-- if two profiles somehow share a previous name, the first claim wins and
-- db/README.md gives the query to find and resolve the duplicate.
CREATE TABLE IF NOT EXISTS username_claims (
  username   TEXT PRIMARY KEY CHECK (username ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$'),
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('current', 'previous')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS username_claims_user_idx ON username_claims (user_id);
INSERT INTO username_claims (username, user_id, kind)
  SELECT lower(username), user_id, 'current' FROM profiles
  ON CONFLICT (username) DO NOTHING;
INSERT INTO username_claims (username, user_id, kind)
  SELECT lower(prev), user_id, 'previous'
  FROM profiles, unnest(previous_usernames) AS prev
  ON CONFLICT (username) DO NOTHING;

-- DB-backed fixed-window rate limits (shared across server instances).
-- Old buckets can be pruned: DELETE FROM rate_limits WHERE window_start < now() - interval '2 days';
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key   TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count        INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (bucket_key, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits (window_start);

-- =====================================================================
-- Hint credits (merged from db/hints.sql, which stays as an idempotent
-- standalone copy). No money columns anywhere, by design.
-- =====================================================================

ALTER TABLE letters ADD COLUMN IF NOT EXISTS allow_hints BOOLEAN NOT NULL DEFAULT FALSE;
-- Only the three coarse keys may ever be stored. The CHECK makes an
-- over-precise value (IP, coordinates, account id) impossible to persist.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS hint_meta JSONB;
ALTER TABLE letters ADD COLUMN IF NOT EXISTS device_model TEXT;
ALTER TABLE letters ADD COLUMN IF NOT EXISTS shares BIGINT NOT NULL DEFAULT 0;
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_hint_meta_coarse_only;
ALTER TABLE letters ADD CONSTRAINT letters_hint_meta_coarse_only CHECK (
  hint_meta IS NULL
  OR (jsonb_typeof(hint_meta) = 'object'
      AND hint_meta - 'deviceClass' - 'phonePlatform' - 'openedFrom' - 'sentAt'
                    - 'batteryPercent' - 'batteryCharging' - 'screenMode'
                    - 'writingSeconds' - 'erasedCount'
                    - 'networkType' - 'coarseArea'
                    - 'country' - 'region' - 'district' - 'city' - 'postcode'
                    - 'isp' - 'org' - 'timezone' - 'mobile' - 'proxy' - 'hosting' = '{}'::jsonb)
);
-- Hints off means nothing coarse is kept at all.
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_hint_meta_needs_consent;
ALTER TABLE letters ADD CONSTRAINT letters_hint_meta_needs_consent CHECK (
  allow_hints OR hint_meta IS NULL
);

-- One credit account per user. Balance is a cached sum of the ledger;
-- the ledger is the audit trail.
CREATE TABLE IF NOT EXISTS credit_accounts (
  user_id           TEXT PRIMARY KEY REFERENCES "user" (id) ON DELETE CASCADE,
  balance           INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0),
  -- Set once when the free signup credits are granted; never re-granted.
  signup_granted_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  delta             INTEGER NOT NULL CHECK (delta <> 0),
  balance_after     INTEGER NOT NULL CHECK (balance_after >= 0),
  kind              TEXT NOT NULL CHECK (kind IN ('signup', 'ad_reward', 'ad_reward_test', 'hint_spend')),
  -- Kept for history; SET NULL so deleting a letter keeps the ledger row.
  letter_id         TEXT REFERENCES letters (id) ON DELETE SET NULL,
  provider_event_id TEXT,
  note              TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS credit_ledger_user_idx
  ON credit_ledger (user_id, created_at DESC);

-- One paid reveal per user per letter; repeat views are free forever.
CREATE TABLE IF NOT EXISTS hint_reveals (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  letter_id  TEXT NOT NULL REFERENCES letters (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, letter_id)
);
CREATE INDEX IF NOT EXISTS hint_reveals_letter_idx ON hint_reveals (letter_id);

-- One credit per verified rewarded-ad completion. The unique provider
-- event id makes provider callbacks and retries idempotent.
CREATE TABLE IF NOT EXISTS ad_rewards (
  id                TEXT PRIMARY KEY,
  user_id           TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  provider          TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  credits           INTEGER NOT NULL CHECK (credits > 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);
CREATE INDEX IF NOT EXISTS ad_rewards_user_idx
  ON ad_rewards (user_id, created_at DESC);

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
  kind       TEXT NOT NULL CHECK (kind IN ('like', 'love', 'care', 'wow', 'sad', 'touched', 'nostalgic')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id)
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

ALTER TABLE letters ADD COLUMN IF NOT EXISTS sign_off TEXT;
ALTER TABLE letters ADD COLUMN IF NOT EXISTS salutation TEXT;
