-- Letter Share hint credits — Neon Postgres schema.
-- Canonical copy is now merged into db/schema.sql (apply that). This file
-- stays as an idempotent standalone copy: psql "$DATABASE_URL" -f db/hints.sql
-- Idempotent (IF NOT EXISTS) for a first apply, like schema.sql.
--
-- No money: credits are free at signup and earned only through rewarded
-- ads verified on the server. There are no purchase, payment, or price
-- columns anywhere in this file, by design.
--
-- Privacy: a reveal only returns coarse, sender-consented facts captured
-- at send time (broad device class, network type, coarse area). Exact
-- location, IP address, and sender identity are never stored here.

-- Sender consent + coarse capture on the letter itself.
-- New letters default to hints ON in the composer, with a clear disclosure
-- before sending and a per-letter "Turn hints off" switch; the composer
-- sends allowHints explicitly on every new letter. The column default is
-- FALSE so legacy letters (sent before the disclosure existed) stay
-- private: consent is never assumed retroactively.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS allow_hints BOOLEAN NOT NULL DEFAULT FALSE;
-- Only the three coarse keys may ever be stored. The CHECK makes an
-- over-precise value (IP, coordinates, account id) impossible to persist.
ALTER TABLE letters ADD COLUMN IF NOT EXISTS hint_meta JSONB;
ALTER TABLE letters DROP CONSTRAINT IF EXISTS letters_hint_meta_coarse_only;
ALTER TABLE letters ADD CONSTRAINT letters_hint_meta_coarse_only CHECK (
  hint_meta IS NULL
  OR (jsonb_typeof(hint_meta) = 'object'
      AND hint_meta - 'deviceClass' - 'networkType' - 'coarseArea'
                    - 'country' - 'region' - 'city' - 'isp' - 'org'
                    - 'timezone' - 'mobile' - 'proxy' - 'hosting' = '{}'::jsonb)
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
