-- ============================================================================
-- 536: flights on a booking, and what the trip check said last time
-- ============================================================================
-- Trip checker, stage B (docs/plans/TRIP-CHECKER.md).
-- 1. booking_flights: the group's arrival and its departure, filled in by the
--    traveller on their trip page or by the office. One row per direction;
--    people on other flights go in the note.
-- 2. trip_check_states: each booking's problems as of the last morning, so
--    the bell rings only for what is new or became late.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.booking_flights (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  booking_id     UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  direction      TEXT NOT NULL CHECK (direction IN ('arrival', 'departure')),
  flight_number  TEXT,
  flight_date    DATE,
  -- Local time at the airport below: landing for an arrival, take-off for a departure.
  flight_time    TIME,
  airport        TEXT,
  note           TEXT,
  entered_via    TEXT NOT NULL CHECK (entered_via IN ('office', 'traveller')),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (booking_id, direction)
);

ALTER TABLE public.booking_flights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS booking_flights_select ON public.booking_flights;
CREATE POLICY booking_flights_select ON public.booking_flights
  FOR SELECT USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS booking_flights_service_role ON public.booking_flights;
CREATE POLICY booking_flights_service_role ON public.booking_flights
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Only the server writes it: it checks the booking and the role first.
REVOKE INSERT, UPDATE, DELETE ON public.booking_flights FROM anon, authenticated;
GRANT SELECT ON public.booking_flights TO authenticated;
GRANT ALL ON public.booking_flights TO service_role;

CREATE TABLE IF NOT EXISTS public.trip_check_states (
  booking_id  UUID PRIMARY KEY REFERENCES public.bookings(id) ON DELETE CASCADE,
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- {check type: {state: 'due' | 'late', count}}
  problems    JSONB NOT NULL DEFAULT '{}'::jsonb,
  checked_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.trip_check_states ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS trip_check_states_service_role ON public.trip_check_states;
CREATE POLICY trip_check_states_service_role ON public.trip_check_states
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE ALL ON public.trip_check_states FROM anon, authenticated;
GRANT ALL ON public.trip_check_states TO service_role;

COMMIT;
