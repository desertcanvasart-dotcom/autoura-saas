-- ============================================================================
-- 530 — A tip can be for guides of one language only
-- ============================================================================
-- An agency may tip only its Japanese-speaking guides and leave the others to
-- the guests (owner, 2026-12-15). A tip rate had a role, an occasion and a
-- city, so a guide tip was charged for every guide.
--
-- The value is a guide_language vocabulary key ('japanese'), as in
-- guide_rates. NULL keeps today's meaning: any guide. Every row today is NULL,
-- so this changes no price on its own.
-- ============================================================================

ALTER TABLE public.tipping_rates
  ADD COLUMN IF NOT EXISTS guide_language TEXT;

NOTIFY pgrst, 'reload schema';
