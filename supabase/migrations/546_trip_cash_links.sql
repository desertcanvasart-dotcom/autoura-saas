-- ============================================================================
-- 546 — trip_cash_links: the cash holder's own link (docs/plans/TRIP-CASH.md, B)
-- ============================================================================
-- The guide, a representative or the driver has no login. Their link opens
-- their cash on one booking: what they were given, what they spent, and a
-- form to add a payment with a photo of the receipt. What they add waits for
-- the office (trip_cash_spends.status 'waiting', entered_via 'holder').
-- Same trust model as staff_links (286): the token IS the credential, only
-- the server reads it, and revoking kills the only URL that exists. One
-- active link per person per booking; a person is the role and the name, as
-- their cash rows are (trip_cash_floats_one).
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.trip_cash_links (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  booking_id   UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  holder_role  TEXT NOT NULL CHECK (holder_role IN ('guide', 'hotel_rep', 'airport_rep', 'driver')),
  holder_name  TEXT NOT NULL CHECK (length(btrim(holder_name)) BETWEEN 1 AND 120),
  token        VARCHAR(64) NOT NULL UNIQUE,
  created_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Revoke, never delete: the row stays as the record that a link existed.
  revoked_at   TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS trip_cash_links_one_active
  ON public.trip_cash_links (booking_id, holder_role, lower(btrim(holder_name)))
  WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS trip_cash_links_tenant ON public.trip_cash_links (tenant_id);

ALTER TABLE public.trip_cash_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS trip_cash_links_select ON public.trip_cash_links;
CREATE POLICY trip_cash_links_select ON public.trip_cash_links FOR SELECT USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS trip_cash_links_service_role ON public.trip_cash_links;
CREATE POLICY trip_cash_links_service_role ON public.trip_cash_links FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE INSERT, UPDATE, DELETE ON public.trip_cash_links FROM anon, authenticated;
GRANT SELECT ON public.trip_cash_links TO authenticated;
GRANT ALL ON public.trip_cash_links TO service_role;

COMMENT ON TABLE public.trip_cash_links IS 'A cash holder''s own no-login link to their cash on one booking (546). The token is the credential; revoked_at kills it.';

COMMIT;

NOTIFY pgrst, 'reload schema';
