-- ============================================================================
-- 570 — Who confirmed prices used outside their dates, and when
-- ============================================================================
-- docs: owner decision 2026-12-29. A guide, meal, ticket or activity price
-- that ended before the day it is used on (or starts after it) is still used,
-- and staff confirm it once before the quote goes out. One row per
-- confirmation: which prices they were shown, for a trip or for a partner's
-- calculator quote (which has no trip). Kept as it was: nobody edits a row.
--
-- One new, empty table; changes no existing table or row.
-- Idempotent: safe to re-run.
--
-- UNDO:
--   DROP TABLE IF EXISTS public.expired_price_confirmations;
-- The app keeps working without it: staff are then asked at every send.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.expired_price_confirmations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  itinerary_id  UUID REFERENCES public.itineraries(id) ON DELETE CASCADE,
  b2b_quote_id  UUID REFERENCES public.b2b_quotes(id) ON DELETE CASCADE,
  confirmed_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- [{ key, name, day, note }]: no amounts.
  prices        JSONB NOT NULL CHECK (jsonb_typeof(prices) = 'array'),
  CHECK (num_nonnulls(itinerary_id, b2b_quote_id) = 1)
);
COMMENT ON TABLE public.expired_price_confirmations IS
  'Prices used outside their dates that a person confirmed before sending (570).';
CREATE INDEX IF NOT EXISTS expired_price_confirmations_trip
  ON public.expired_price_confirmations (itinerary_id) WHERE itinerary_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS expired_price_confirmations_b2b
  ON public.expired_price_confirmations (b2b_quote_id) WHERE b2b_quote_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS expired_price_confirmations_tenant
  ON public.expired_price_confirmations (tenant_id);

-- A company's people read their own; only the server writes, under the name of
-- the person who confirmed.
ALTER TABLE public.expired_price_confirmations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.expired_price_confirmations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.expired_price_confirmations TO authenticated;
GRANT ALL ON public.expired_price_confirmations TO service_role;

DROP POLICY IF EXISTS expired_price_confirmations_read ON public.expired_price_confirmations;
CREATE POLICY expired_price_confirmations_read ON public.expired_price_confirmations
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS expired_price_confirmations_service ON public.expired_price_confirmations;
CREATE POLICY expired_price_confirmations_service ON public.expired_price_confirmations
  FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMIT;

NOTIFY pgrst, 'reload schema';
