-- ============================================================================
-- 523 — More customer languages: Portuguese, Dutch, Russian, Chinese, Korean
-- ============================================================================
-- docs/plans/CUSTOMER-LANGUAGE.md, stage C (owner 2026-12-10; no Arabic).
-- Widens the two language checks of migration 522. All five go in now so the
-- database needs one change; the app offers a language only once its fixed
-- wording (and, for Chinese and Korean, the PDF font) is in.
-- Nothing is filled in, so nothing a customer sees changes.

BEGIN;

ALTER TABLE public.b2c_quotes DROP CONSTRAINT IF EXISTS b2c_quotes_customer_language_check;
ALTER TABLE public.b2c_quotes
  ADD CONSTRAINT b2c_quotes_customer_language_check
  CHECK (customer_language IN ('en', 'es', 'fr', 'de', 'it', 'ja', 'pt', 'nl', 'ru', 'zh', 'ko'));

ALTER TABLE public.customer_translations DROP CONSTRAINT IF EXISTS customer_translations_language_check;
ALTER TABLE public.customer_translations
  ADD CONSTRAINT customer_translations_language_check
  CHECK (language IN ('es', 'fr', 'de', 'it', 'ja', 'pt', 'nl', 'ru', 'zh', 'ko'));

COMMIT;

-- Post-check:
--   SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
--   WHERE conname IN ('b2c_quotes_customer_language_check', 'customer_translations_language_check');
--   -- both list pt, nl, ru, zh, ko
