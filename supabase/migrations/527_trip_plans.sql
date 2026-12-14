-- ============================================
-- 527 — Trip plans: the programme first, the price later
-- ============================================
-- docs/plans/TRIP-PLAN-FIRST.md, stage A. A trip plan is the days alone
-- (cities, sights, meals, nights, travel, hotel level) with no supplier and no
-- price. It is agreed with the customer, then "Price this plan" opens the
-- Pricing Grid with the days filled in; priced_itinerary_id records the trip
-- that was saved from it.
--
-- kind 'saved': a plan kept for reuse ("Save for reuse") — no customer, no
-- dates. "Start from a saved plan" copies it; times_used counts that.
--
-- Its own table, not itineraries: a plan is not a trip, and itineraries feed
-- bookings, revenue, the calendar and the sales board.

CREATE TABLE IF NOT EXISTS public.trip_plans (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  kind                text NOT NULL DEFAULT 'plan' CHECK (kind IN ('plan', 'saved')),
  name                text NOT NULL DEFAULT '' CHECK (char_length(name) <= 200),
  status              text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'priced', 'archived')),
  client_id           uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  client_name         text,
  source              text CHECK (source IS NULL OR source IN ('whatsapp', 'email', 'manual', 'saved')),
  start_date          date,
  adults              integer CHECK (adults IS NULL OR adults BETWEEN 0 AND 500),
  child_ages          jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(child_ages) = 'array'),
  hotel_level         text,
  days                jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(days) = 'array'),
  notes               text,
  request_text        text,
  from_saved_id       uuid REFERENCES public.trip_plans(id) ON DELETE SET NULL,
  times_used          integer NOT NULL DEFAULT 0,
  priced_itinerary_id uuid REFERENCES public.itineraries(id) ON DELETE SET NULL,
  priced_at           timestamptz,
  created_by          uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  -- A saved plan belongs to nobody and starts on no date.
  CONSTRAINT trip_plans_saved_bare CHECK (kind = 'plan' OR (client_id IS NULL AND start_date IS NULL))
);

CREATE INDEX IF NOT EXISTS trip_plans_tenant_kind_idx ON public.trip_plans (tenant_id, kind, updated_at DESC);
CREATE INDEX IF NOT EXISTS trip_plans_client_idx ON public.trip_plans (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS trip_plans_priced_idx ON public.trip_plans (priced_itinerary_id) WHERE priced_itinerary_id IS NOT NULL;

ALTER TABLE public.trip_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS trip_plans_tenant_read ON public.trip_plans;
CREATE POLICY trip_plans_tenant_read ON public.trip_plans
  FOR SELECT TO authenticated USING (tenant_id = public.get_user_tenant_id());

DROP POLICY IF EXISTS trip_plans_service_role ON public.trip_plans;
CREATE POLICY trip_plans_service_role ON public.trip_plans
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Writes go through the API (role checks, cleaning), never from the browser.
REVOKE INSERT, UPDATE, DELETE ON public.trip_plans FROM authenticated;
REVOKE ALL ON public.trip_plans FROM anon;
