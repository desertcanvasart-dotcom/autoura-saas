-- ============================================================================
-- 573 — blog posts can be written in French
-- ============================================================================
-- The public website now has French pages, with a French blog at /fr/blog.
-- Like 572 (Spanish), this only widens what the column accepts: no row changes.

ALTER TABLE blog_posts DROP CONSTRAINT IF EXISTS blog_posts_language_check;
ALTER TABLE blog_posts
  ADD CONSTRAINT blog_posts_language_check CHECK (language IN ('en', 'ja', 'es', 'fr'));
