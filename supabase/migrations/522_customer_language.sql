-- ============================================================================
-- 522 — The customer's language on a quote, and its approved translations
-- ============================================================================
-- docs/plans/CUSTOMER-LANGUAGE.md, stage A. Customer quotes only: a partner's
-- quote stays in English.
--   b2c_quotes.customer_language  the language the customer reads the quote
--                                 in. 'en' (every existing quote) changes nothing.
--   customer_translations         each English sentence a quote shows, once
--                                 per company and language, keyed by the
--                                 sentence's hash: an edited sentence is a new
--                                 one, so a translation is never shown for
--                                 text it was not made from. 'approved' rows
--                                 are shown; the sender approves them
--                                 (decision D2).
-- Nothing is filled in, so nothing a customer sees changes.

BEGIN;

ALTER TABLE public.b2c_quotes
  ADD COLUMN IF NOT EXISTS customer_language TEXT NOT NULL DEFAULT 'en';
ALTER TABLE public.b2c_quotes DROP CONSTRAINT IF EXISTS b2c_quotes_customer_language_check;
ALTER TABLE public.b2c_quotes
  ADD CONSTRAINT b2c_quotes_customer_language_check CHECK (customer_language IN ('en', 'es', 'fr', 'de', 'it', 'ja'));

CREATE TABLE IF NOT EXISTS public.customer_translations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  language     TEXT NOT NULL CHECK (language IN ('es', 'fr', 'de', 'it', 'ja')),
  source_hash  TEXT NOT NULL CHECK (length(source_hash) = 64),
  source       TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 4000),
  text         TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 6000),
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'failed_check')),
  problem      TEXT,
  approved_by  UUID,
  approved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT customer_translations_one UNIQUE (tenant_id, language, source_hash),
  CONSTRAINT customer_translations_approved CHECK (status <> 'approved' OR approved_at IS NOT NULL)
);

-- Written only through the app's server. Members read their own company's.
ALTER TABLE public.customer_translations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS customer_translations_tenant_read ON public.customer_translations;
CREATE POLICY customer_translations_tenant_read ON public.customer_translations
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS customer_translations_service_role ON public.customer_translations;
CREATE POLICY customer_translations_service_role ON public.customer_translations
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE INSERT, UPDATE, DELETE ON public.customer_translations FROM authenticated;
REVOKE ALL ON public.customer_translations FROM anon;

COMMIT;

-- Post-check:
--   SELECT column_default FROM information_schema.columns WHERE table_name = 'b2c_quotes' AND column_name = 'customer_language';  -- 'en'::text
--   SELECT to_regclass('public.customer_translations');  -- customer_translations
