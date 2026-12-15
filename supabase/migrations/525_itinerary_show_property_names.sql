-- ============================================================================
-- 525 — "Show hotel names on this quote"
-- ============================================================================
-- docs/plans/HOTEL-CATEGORIES.md. A company can show its customers only the
-- hotel and Nile cruise CATEGORY ("4-star hotel in Cairo") until the deposit
-- is paid (Settings → Customer pages, stored in tenants.customer_page, no
-- column). The sender may show the names on one trip anyway, e.g. for a
-- repeat client who asked for a named hotel: this column.
--
-- On the itinerary, not the link: the quote page, the share page and both
-- PDFs print the same trip and must agree. Default false: the company's
-- setting decides. The code reads it on its own and treats a missing column
-- as false, so nothing breaks before this is applied.

BEGIN;

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS show_property_names boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.itineraries.show_property_names IS
  'The sender chose to show exact hotel/ship names to the customer before the deposit (docs/plans/HOTEL-CATEGORIES.md).';

COMMIT;
