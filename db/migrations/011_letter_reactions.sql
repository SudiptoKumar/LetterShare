-- Letter Share migration 011: letter reactions (Karn 2027-01-02).
-- Remove Haha and Angry. Add Touched and Nostalgic letter feelings.
-- Existing Haha/Angry rows are removed, never renamed to a feeling
-- the person did not choose. Safe to run more than once.

DELETE FROM reactions WHERE kind IN ('haha', 'angry');
DELETE FROM comment_reactions WHERE kind IN ('haha', 'angry');

ALTER TABLE reactions DROP CONSTRAINT IF EXISTS reactions_kind_check;
ALTER TABLE reactions ADD CONSTRAINT reactions_kind_check
  CHECK (kind IN ('like', 'love', 'care', 'wow', 'sad', 'touched', 'nostalgic'));

ALTER TABLE comment_reactions DROP CONSTRAINT IF EXISTS comment_reactions_kind_check;
ALTER TABLE comment_reactions ADD CONSTRAINT comment_reactions_kind_check
  CHECK (kind IN ('like', 'love', 'care', 'wow', 'sad', 'touched', 'nostalgic'));
