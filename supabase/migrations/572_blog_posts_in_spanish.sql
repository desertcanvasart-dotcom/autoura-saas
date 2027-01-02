-- ============================================================================
-- 572 — blog posts can be written in Spanish
-- ============================================================================
-- A post is in one language. The table allowed English and Japanese only
-- (401); the public website now has Spanish pages, with a Spanish blog at
-- /es/blog. This only widens what the column accepts: no row changes.

ALTER TABLE blog_posts DROP CONSTRAINT IF EXISTS blog_posts_language_check;
ALTER TABLE blog_posts
  ADD CONSTRAINT blog_posts_language_check CHECK (language IN ('en', 'ja', 'es'));
