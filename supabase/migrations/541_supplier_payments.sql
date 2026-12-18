-- ============================================================================
-- 541 — Supplier payments: what to pay, to whom, by when
-- ============================================================================
-- docs/plans/SUPPLIER-PAYMENTS.md, stage A.
-- 1. Payment terms: the company's default per type of service
--    (tenants.supplier_pay_terms) and a supplier's own (suppliers.pay_terms),
--    which wins. A term is {rule, days, deposit}:
--      before      — `days` before the service day (hotels, cruises)
--      on_day      — on the service day (restaurants, activities)
--      after       — `days` after the service day (transport companies)
--      monthly     — by day `days` of the month after the service (guides)
--      when_booked — when the line is confirmed (flights)
--    deposit: a share (0–100) due at confirmation, the rest on the rule.
--    The old free-text suppliers.payment_terms is left as it was.
-- 2. On a booking's supplier line: a due date set by hand (pay_due_on) and
--    "nothing more to pay" (pay_settled_at).
-- 3. supplier_payments: money paid to one supplier in one currency, which
--    supplier_payment_lines splits over the lines it pays (several bookings
--    with one transfer, or a deposit and then the rest).
-- 4. supplier-payment-proofs: a private bucket for the transfer receipt.
-- Only the server writes these tables: it checks the role first.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS supplier_pay_terms JSONB NOT NULL DEFAULT '{
    "hotel":      {"rule": "before",      "days": 14, "deposit": 0},
    "cruise":     {"rule": "before",      "days": 30, "deposit": 25},
    "guide":      {"rule": "monthly",     "days": 5,  "deposit": 0},
    "transport":  {"rule": "after",       "days": 7,  "deposit": 0},
    "restaurant": {"rule": "on_day",      "days": 0,  "deposit": 0},
    "activity":   {"rule": "on_day",      "days": 0,  "deposit": 0},
    "entrance":   {"rule": "on_day",      "days": 0,  "deposit": 0},
    "flight":     {"rule": "when_booked", "days": 0,  "deposit": 0},
    "other":      {"rule": "on_day",      "days": 0,  "deposit": 0}
  }'::jsonb;

ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS pay_terms JSONB;

ALTER TABLE public.booking_supplier_status
  ADD COLUMN IF NOT EXISTS pay_due_on DATE,
  ADD COLUMN IF NOT EXISTS pay_settled_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.supplier_payments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  supplier_id    UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name  TEXT NOT NULL CHECK (length(btrim(supplier_name)) BETWEEN 1 AND 200),
  currency       TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  paid_on        DATE NOT NULL,
  method         TEXT NOT NULL CHECK (method IN ('transfer', 'cash', 'card', 'instapay', 'other')),
  reference      TEXT,
  note           TEXT,
  proof_path     TEXT,
  proof_type     TEXT,
  created_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS supplier_payments_tenant ON public.supplier_payments (tenant_id, paid_on DESC);

CREATE TABLE IF NOT EXISTS public.supplier_payment_lines (
  payment_id  UUID NOT NULL REFERENCES public.supplier_payments(id) ON DELETE CASCADE,
  line_id     UUID NOT NULL REFERENCES public.booking_supplier_status(id) ON DELETE CASCADE,
  tenant_id   UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  PRIMARY KEY (payment_id, line_id)
);
CREATE INDEX IF NOT EXISTS supplier_payment_lines_line ON public.supplier_payment_lines (line_id);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['supplier_payments', 'supplier_payment_lines'] LOOP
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

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'storage' AND table_name = 'buckets' AND column_name = 'file_size_limit'
  ) THEN
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES ('supplier-payment-proofs', 'supplier-payment-proofs', false, 10485760,
              ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
      ON CONFLICT (id) DO UPDATE
        SET public = false,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types
    $q$;
  ELSE
    EXECUTE $q$
      INSERT INTO storage.buckets (id, name, public)
      VALUES ('supplier-payment-proofs', 'supplier-payment-proofs', false)
      ON CONFLICT (id) DO UPDATE SET public = false
    $q$;
  END IF;
END $$;

COMMIT;
