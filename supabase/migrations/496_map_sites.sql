-- ============================================================================
-- 496: the shared list of where sites are (docs/integrations/LOCATIONS.md,
-- stage B, decision 2a).
--
-- Karnak is in the same place for every company, so a site's position is kept
-- once, by Autoura, and matched to each company's entrance-fee names by
-- `match_key` (lib/maps/sites.ts: siteKey = normalised name + city). Only the
-- position is shared: names, prices and everything a company prices from stay
-- the company's own (white-label rule). A row holds no price.
--
-- Written only through the app's server (service role): a company may place
-- a site no one has placed, or move one it placed itself; Autoura's super
-- admin may move any. No policies = no direct access for signed-in users.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.map_sites (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  city            TEXT NOT NULL,
  match_key       TEXT NOT NULL,
  lat             DOUBLE PRECISION,
  lng             DOUBLE PRECISION,
  position_source TEXT,
  position_set_at TIMESTAMPTZ,
  -- Which company placed it last; NULL = Autoura (or not placed yet).
  set_by_tenant   UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT map_sites_match_key_key UNIQUE (match_key),
  CONSTRAINT map_sites_position_check CHECK (
    (lat IS NULL AND lng IS NULL AND position_source IS NULL)
    OR (lat IS NOT NULL AND lng IS NOT NULL
        AND lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180
        AND position_source IN ('pin', 'search', 'link', 'typed', 'import'))
  )
);

ALTER TABLE public.map_sites ENABLE ROW LEVEL SECURITY;

COMMIT;
