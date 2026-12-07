-- ============================================================================
-- 513 — An entrance fee can link to its official price
-- ============================================================================
-- Entrance fees are set by a public authority and published by it, but a fee
-- here was only a number: nothing said where it came from, so nobody could
-- check it, and a company that shows its customers what a ticket costs had
-- nothing to point them to.
--
-- official_url: the authority's own page for this ticket. Optional, entered
-- in Rates → Attractions, returned by GET /api/v1/rates/tours/<id>/lines.
-- Pricing never reads it. NULL on every existing row: nothing changes for any
-- company until it enters one.
-- ============================================================================

BEGIN;

ALTER TABLE public.entrance_fees
  ADD COLUMN IF NOT EXISTS official_url text;

COMMENT ON COLUMN public.entrance_fees.official_url IS
  'The authority''s own page stating this fee (http/https). Optional; not used in pricing (513).';

COMMIT;

NOTIFY pgrst, 'reload schema';
