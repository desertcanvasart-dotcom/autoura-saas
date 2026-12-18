-- ============================================================================
-- 540 — Trip cash: the money a guide or representative carries on a trip
-- ============================================================================
-- docs/plans/TRIP-CASH.md, stage A.
-- 1. trip_cash_floats: per booking, per person (guide, hotel representative,
--    airport representative, the driver of the company's own car) and per
--    currency: planned, handed over, and how it was settled. Pounds and
--    dollars are separate rows, never converted into each other.
-- 2. trip_cash_spends: what was paid from it, with a receipt photo. Each
--    accepted line is also a paid expense of the trip (expense_id).
-- 3. expenses.itinerary_service_id: the priced service an expense pays for,
--    so its estimate from the quote is replaced, never added to.
-- 4. tenants.trip_cash_receipt_over: above which amount a line needs a
--    receipt photo, per currency.
-- 5. trip-cash-receipts: a private bucket; photos open through a short
--    signed link only.
-- Only the server writes these tables: it checks the booking and the role.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.trip_cash_floats (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  booking_id    UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  holder_role   TEXT NOT NULL CHECK (holder_role IN ('guide', 'hotel_rep', 'airport_rep', 'driver')),
  holder_name   TEXT NOT NULL CHECK (length(btrim(holder_name)) BETWEEN 1 AND 120),
  holder_phone  TEXT,
  currency      TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  planned       NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (planned >= 0),
  given         NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (given >= 0),
  given_on      DATE,
  given_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  -- returned: the leftover came back; kept: the holder keeps it for the next
  -- trip; paid: they spent more than given and were paid the difference;
  -- even: nothing left either way.
  settle_how    TEXT CHECK (settle_how IN ('returned', 'kept', 'paid', 'even')),
  settle_amount NUMERIC(12,2) CHECK (settle_amount >= 0),
  settled_at    TIMESTAMPTZ,
  settled_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note          TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((settle_how IS NULL) = (settled_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS trip_cash_floats_one
  ON public.trip_cash_floats (booking_id, holder_role, lower(btrim(holder_name)), currency);
CREATE INDEX IF NOT EXISTS trip_cash_floats_tenant ON public.trip_cash_floats (tenant_id, settled_at);

CREATE TABLE IF NOT EXISTS public.trip_cash_spends (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  float_id              UUID NOT NULL REFERENCES public.trip_cash_floats(id) ON DELETE CASCADE,
  booking_id            UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  spent_on              DATE NOT NULL,
  description           TEXT NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 200),
  amount                NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  itinerary_service_id  UUID REFERENCES public.itinerary_services(id) ON DELETE SET NULL,
  receipt_path          TEXT,
  receipt_type          TEXT,
  expense_id            UUID REFERENCES public.expenses(id) ON DELETE SET NULL,
  -- Stage A: the office. Stage B adds the holder, whose lines wait.
  entered_via           TEXT NOT NULL DEFAULT 'office' CHECK (entered_via IN ('office', 'holder')),
  status                TEXT NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'waiting', 'rejected')),
  entered_by            UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS trip_cash_spends_float ON public.trip_cash_spends (float_id);
CREATE INDEX IF NOT EXISTS trip_cash_spends_booking ON public.trip_cash_spends (booking_id);

ALTER TABLE public.expenses
  ADD COLUMN IF NOT EXISTS itinerary_service_id UUID REFERENCES public.itinerary_services(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS expenses_itinerary_service
  ON public.expenses (itinerary_service_id) WHERE itinerary_service_id IS NOT NULL;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS trip_cash_receipt_over JSONB NOT NULL DEFAULT '{"EGP": 1000, "USD": 20}'::jsonb;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['trip_cash_floats', 'trip_cash_spends'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (tenant_id = get_user_tenant_id())', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_service_role', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)', t || '_service_role', t);
    EXECUTE format('REVOKE INSERT, UPDATE, DELETE ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- The receipts bucket (the same column check as migration 332, so it also
-- runs against the replay test's minimal storage stub).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'storage' AND table_name = 'buckets' AND column_name = 'file_size_limit'
  ) THEN
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('trip-cash-receipts', 'trip-cash-receipts', false, 10485760,
              ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
      ON CONFLICT (id) DO UPDATE
        SET public = false,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types
    $q$;
  ELSE
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public)
      VALUES ('trip-cash-receipts', 'trip-cash-receipts', false)
      ON CONFLICT (id) DO UPDATE SET public = false
    $q$;
  END IF;
END $$;

COMMIT;
