-- Letter Share migration 010: Facebook reactions (Karn 2027-01-02).
-- All seven emoji kinds, one reaction per person: choosing a new emoji
-- replaces the old one. Existing multi-reaction rows keep only the latest.
-- Safe to run more than once.

DELETE FROM reactions r USING reactions newer
WHERE r.letter_id = newer.letter_id AND r.user_id = newer.user_id
  AND (r.created_at < newer.created_at
       OR (r.created_at = newer.created_at AND r.id < newer.id));

DELETE FROM comment_reactions r USING comment_reactions newer
WHERE r.comment_id = newer.comment_id AND r.user_id = newer.user_id
  AND (r.created_at < newer.created_at
       OR (r.created_at = newer.created_at AND r.id < newer.id));

ALTER TABLE reactions DROP CONSTRAINT IF EXISTS reactions_kind_check;
ALTER TABLE reactions ADD CONSTRAINT reactions_kind_check
  CHECK (kind IN ('like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'));
ALTER TABLE reactions DROP CONSTRAINT IF EXISTS reactions_letter_id_user_id_kind_key;
CREATE UNIQUE INDEX IF NOT EXISTS reactions_one_per_user_idx
  ON reactions (letter_id, user_id);

ALTER TABLE comment_reactions DROP CONSTRAINT IF EXISTS comment_reactions_kind_check;
ALTER TABLE comment_reactions ADD CONSTRAINT comment_reactions_kind_check
  CHECK (kind IN ('like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'));
ALTER TABLE comment_reactions DROP CONSTRAINT IF EXISTS comment_reactions_comment_id_user_id_kind_key;
CREATE UNIQUE INDEX IF NOT EXISTS comment_reactions_one_per_user_idx
  ON comment_reactions (comment_id, user_id);
