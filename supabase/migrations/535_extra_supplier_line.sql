-- ============================================================================
-- 535: a sold extra knows its line on the supplier list
-- ============================================================================
-- Confirming an extra lists it with the booking's suppliers; once covered
-- there, that line becomes an expense (migration 396). Nothing tied the two
-- together, so the P&L subtracted the extra's cost AND its expense. The extra
-- now names its line, and the P&L counts the expense instead of the estimate.
-- ============================================================================

BEGIN;

ALTER TABLE public.booking_extras
  ADD COLUMN IF NOT EXISTS supplier_line_id UUID
  REFERENCES public.booking_supplier_status(id) ON DELETE SET NULL;
COMMENT ON COLUMN public.booking_extras.supplier_line_id IS
  'Its line in booking_supplier_status. When that line has an expense, the expense is the cost.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_extras_supplier_line
  ON public.booking_extras (supplier_line_id) WHERE supplier_line_id IS NOT NULL;

-- Extras sold before this: linked where the line can only be that one.
WITH pairs AS (
  SELECT x.id AS extra_id, s.id AS line_id,
         count(*) OVER (PARTITION BY x.id) AS lines, count(*) OVER (PARTITION BY s.id) AS extras
    FROM public.booking_extras x
    JOIN public.booking_supplier_status s
      ON s.booking_id = x.booking_id AND s.tenant_id = x.tenant_id
     AND s.itinerary_service_id IS NULL AND s.service_description = 'Extra: ' || x.title
   WHERE x.status IN ('confirmed', 'withdrawn')
)
UPDATE public.booking_extras x SET supplier_line_id = p.line_id
  FROM pairs p
 WHERE p.extra_id = x.id AND p.lines = 1 AND p.extras = 1 AND x.supplier_line_id IS NULL;

COMMIT;
