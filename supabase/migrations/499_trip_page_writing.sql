-- ============================================================================
-- 499 — trip page writing: the words around a trip's facts, approved by staff
-- ============================================================================
--
-- docs/plans/TRIP-PAGE.md §4 (stage B). The trip page (/q/<token>) is built
-- from the trip's facts. This adds the written story: an opening and a few
-- sentences per day, drafted by the publish content engine from those facts
-- only, then read, edited and approved by the person who sends the quote
-- (owner answer, §7.3).
--
-- One row per itinerary: the writing belongs to the trip, so it carries from
-- the quote to the end of the trip (one link, decision 5).
--
--   draft    — the latest draft (engine output or a person's edit), with the
--              post-check result and the engine's notes. Never shown to a
--              customer.
--   approved — the approved bundle (lib/publish/narrative.ts NarrativeBundle):
--              each part carries a fingerprint of the facts it was written
--              from. When the trip changes a day, that day's text stops
--              showing (the facts show instead) until it is redrafted.
--
-- Facts are never stored here: prices, dates, hotels, inclusions always
-- render live from the records.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS trip_page_writing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  itinerary_id UUID NOT NULL REFERENCES itineraries(id) ON DELETE CASCADE,

  draft JSONB,
  draft_check JSONB,
  draft_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  draft_model TEXT,
  drafted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  drafted_at TIMESTAMPTZ,

  approved JSONB,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,

  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (itinerary_id)
);

CREATE INDEX IF NOT EXISTS idx_trip_page_writing_tenant ON trip_page_writing (tenant_id);

ALTER TABLE trip_page_writing ENABLE ROW LEVEL SECURITY;

-- Staff read their company's writing. Every write goes through the server
-- (draft, save, approve), which checks the role and runs the post-check.
DROP POLICY IF EXISTS trip_page_writing_tenant_read ON trip_page_writing;
CREATE POLICY trip_page_writing_tenant_read ON trip_page_writing
  FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());

DROP POLICY IF EXISTS trip_page_writing_service_role ON trip_page_writing;
CREATE POLICY trip_page_writing_service_role ON trip_page_writing
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON trip_page_writing FROM authenticated;
REVOKE ALL ON trip_page_writing FROM anon;

COMMENT ON TABLE trip_page_writing IS
  'Trip page written story per itinerary: draft and approved bundle with fact fingerprints '
  '(lib/trip-page/writing.ts). Never holds facts; docs/plans/TRIP-PAGE.md §4.';

COMMIT;
