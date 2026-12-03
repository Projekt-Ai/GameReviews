-- Comments v2: approved -> status, review_id -> typed thread keys.
-- Only runs its main block on a database that still has the old shape;
-- a fresh database already gets the new shape from schema.sql.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'comments' AND column_name = 'review_id'
  ) THEN
    ALTER TABLE comments RENAME COLUMN review_id TO thread;
    ALTER INDEX IF EXISTS index_comments_review_id RENAME TO index_comments_thread;

    ALTER TABLE comments ADD COLUMN status text NOT NULL DEFAULT 'visible'
      CHECK (status IN ('visible', 'held', 'hidden'));
    UPDATE comments SET status = CASE WHEN approved THEN 'visible' ELSE 'held' END;
    ALTER TABLE comments DROP COLUMN approved;

    ALTER TABLE comments ADD COLUMN hold_reason text;

    UPDATE comments SET thread = 'excited/' || substring(thread FROM 12)
      WHERE thread LIKE 'im-excited-%';
    -- Boss features used the bare slug too; these are every boss feature as of Dec 2026
    -- (none had comments enabled, so this is a safety net).
    UPDATE comments SET thread = 'boss/' || thread
      WHERE thread IN ('dumptruck', 'louis-metaphor-refantazio', 'madame-blackthorn', 'simon');
    UPDATE comments SET thread = 'review/' || thread
      WHERE thread NOT LIKE '%/%';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
