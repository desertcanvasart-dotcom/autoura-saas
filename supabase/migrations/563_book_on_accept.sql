-- ============================================================================
-- 563: a quote accepted on its page becomes a booking by itself
-- ============================================================================
-- docs/plans/CONVERSATIONAL-CRM.md, phase 5 (owner, 2026-12-27).
-- tenant_features.book_on_accept: on for every company, with a switch each
-- (Super Admin). Off for the demo company WhatsApp's reviewers use.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenant_features ADD COLUMN IF NOT EXISTS book_on_accept BOOLEAN;
UPDATE public.tenant_features f SET book_on_accept = (t.company_name IS DISTINCT FROM 'Nile & Dune Travel')
  FROM public.tenants t WHERE t.id = f.tenant_id AND f.book_on_accept IS NULL;
ALTER TABLE public.tenant_features ALTER COLUMN book_on_accept SET DEFAULT true;
UPDATE public.tenant_features SET book_on_accept = true WHERE book_on_accept IS NULL;
ALTER TABLE public.tenant_features ALTER COLUMN book_on_accept SET NOT NULL;
COMMENT ON COLUMN public.tenant_features.book_on_accept IS 'A quote the customer accepts on its page is booked at once, by the same steps as Convert to Booking.';

COMMIT;
