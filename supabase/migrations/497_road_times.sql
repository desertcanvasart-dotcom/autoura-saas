-- ============================================================================
-- 497: the company's own road times between cities (docs/integrations/
-- LOCATIONS.md, stage D, decision 5).
--
-- Every pair of Egyptian cities has a suggested road distance and driving time,
-- calculated once from OpenStreetMap road data and kept in code
-- (lib/constants/egypt-road-times.ts, © OpenStreetMap contributors, ODbL).
-- A company that knows better (its drivers take 3h40, not 3h10) keeps its
-- own number here, and its number wins (lib/maps/road-times.ts).
--
-- One row per pair, stored in one order (city_a < city_b, lower-cased) so
-- Luxor–Aswan and Aswan–Luxor are the same row.
--
-- Idempotent: safe to re-run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.road_times (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  city_a      TEXT NOT NULL CHECK (btrim(city_a) <> ''),
  city_b      TEXT NOT NULL CHECK (btrim(city_b) <> ''),
  km          NUMERIC(6,1) NOT NULL CHECK (km > 0 AND km < 5000),
  minutes     INTEGER NOT NULL CHECK (minutes > 0 AND minutes < 6000),
  updated_by  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT road_times_pair_order CHECK (city_a < city_b)
);

CREATE UNIQUE INDEX IF NOT EXISTS road_times_pair_idx ON public.road_times (tenant_id, city_a, city_b);

ALTER TABLE public.road_times ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS road_times_tenant ON public.road_times;
CREATE POLICY road_times_tenant ON public.road_times
  FOR ALL TO authenticated
  USING (tenant_id = get_user_tenant_id())
  WITH CHECK (tenant_id = get_user_tenant_id());

DROP POLICY IF EXISTS road_times_service ON public.road_times;
CREATE POLICY road_times_service ON public.road_times
  FOR ALL TO service_role USING (true) WITH CHECK (true);

COMMIT;
