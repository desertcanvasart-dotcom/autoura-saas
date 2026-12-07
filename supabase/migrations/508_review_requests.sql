-- ============================================================================
-- 508: a review request after the trip (docs/plans/SALES-BOARD.md).
--
-- Two days after a trip ends the dashboard offers to ask the customer for a
-- review. These say it was done, when and how, so nobody is asked twice.
-- 'other' = asked by WhatsApp, phone or in person, and marked by staff.
-- ============================================================================

BEGIN;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS review_requested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS review_requested_via TEXT
    CONSTRAINT bookings_review_requested_via_check CHECK (review_requested_via IN ('email', 'other'));

COMMIT;

NOTIFY pgrst, 'reload schema';
