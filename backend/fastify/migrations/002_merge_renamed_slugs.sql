-- Reviews renamed to longer slugs (June and Nov 2026) left views/likes and comment threads
-- under the old slug. Fold each old key into the current one. Any pair with no old row is a no-op.
-- Safe on a fresh database: every statement checks that its table exists first.

CREATE TEMP TABLE renamed_slugs (old_slug text, new_slug text) ON COMMIT DROP;
INSERT INTO renamed_slugs VALUES
  ('barrel-roll',     'barrel-roll-review-six-bullets-is-all-you-need'),
  ('homura-hime',     'homura-hime-review-style-is-its-own-ceiling'),
  ('cassette-beasts', 'cassette-beasts-review-a-remaster-of-its-genre'),
  ('dinoblade',       'dinoblade-review-survival-of-the-sharpest');

DO $$
BEGIN
  IF to_regclass('public.stats') IS NOT NULL THEN
    -- Make sure the current slug has a row, then add the old counts to it.
    INSERT INTO stats (slug, views, likes)
      SELECT r.new_slug, 0, 0 FROM renamed_slugs r
      WHERE EXISTS (SELECT 1 FROM stats s WHERE s.slug = r.old_slug)
    ON CONFLICT (slug) DO NOTHING;

    UPDATE stats cur
       SET views = cur.views + old.views,
           likes = cur.likes + old.likes
      FROM renamed_slugs r
      JOIN stats old ON old.slug = r.old_slug
     WHERE cur.slug = r.new_slug;

    DELETE FROM stats WHERE slug IN (SELECT old_slug FROM renamed_slugs);
  END IF;

  IF to_regclass('public.comments') IS NOT NULL THEN
    UPDATE comments c
       SET thread = 'review/' || r.new_slug
      FROM renamed_slugs r
     WHERE c.thread = 'review/' || r.old_slug;
  END IF;
END $$;
