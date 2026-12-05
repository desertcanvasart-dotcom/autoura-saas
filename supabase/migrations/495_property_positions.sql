-- ============================================================================
-- 495: where a property is (docs/integrations/LOCATIONS.md, stage B).
--
-- A hotel, ship dock or train station gets a map position. A person sets it:
-- by a pin on the map, a search result they checked, a pasted map link or
-- typed coordinates, or a CSV. The confirmed point is the company's own data
-- (decision 4: no Google lookups are kept).
--
-- Both or neither: a latitude without a longitude means nothing.
-- ============================================================================

BEGIN;

ALTER TABLE public.supplier_properties
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS position_source TEXT,
  ADD COLUMN IF NOT EXISTS position_set_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'supplier_properties_position_check') THEN
    ALTER TABLE public.supplier_properties ADD CONSTRAINT supplier_properties_position_check CHECK (
      (lat IS NULL AND lng IS NULL AND position_source IS NULL)
      OR (lat IS NOT NULL AND lng IS NOT NULL
          AND lat BETWEEN -90 AND 90 AND lng BETWEEN -180 AND 180
          AND position_source IN ('pin', 'search', 'link', 'typed', 'import'))
    );
  END IF;
END $$;

COMMIT;
