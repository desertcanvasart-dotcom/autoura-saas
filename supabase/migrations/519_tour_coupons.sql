-- ============================================================================
-- 519 — Coupon codes
-- ============================================================================
-- docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md, stage 4. A coupon is a sale with a
-- code (518's table): it changes a customer quote's price only when its code
-- is given, and never shows on the website as a "was" price.
--   tour_promotions.code        null = a sale for everyone; set = a coupon.
--                               Upper case; unique in the company, for good.
--   tour_promotions.all_tours   a coupon for every tour (and a trip with none).
--   tour_promotions.max_uses    at most this many confirmed bookings; null = no limit.
--   itineraries.coupon_code     the code the customer gave for this trip.
--   tour_promotion_uses         one row per confirmed booking that had the
--                               coupon. A customer uses a code once. Freed
--                               again when the booking is cancelled.
-- Nothing is filled in, so no existing price changes.

BEGIN;

ALTER TABLE public.tour_promotions
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS all_tours BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS max_uses INTEGER;

ALTER TABLE public.tour_promotions DROP CONSTRAINT IF EXISTS tour_promotions_code_check;
ALTER TABLE public.tour_promotions ADD CONSTRAINT tour_promotions_code_check CHECK (
  (code IS NULL OR code ~ '^[A-Z0-9][A-Z0-9-]{2,29}$')
  AND (NOT all_tours OR code IS NOT NULL)
  AND (max_uses IS NULL OR (code IS NOT NULL AND max_uses > 0))
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tour_promotions_code ON public.tour_promotions (tenant_id, code) WHERE code IS NOT NULL;

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS coupon_code TEXT
    CONSTRAINT itineraries_coupon_code_check CHECK (coupon_code ~ '^[A-Z0-9][A-Z0-9-]{2,29}$');

CREATE TABLE IF NOT EXISTS public.tour_promotion_uses (
  booking_id    UUID PRIMARY KEY REFERENCES public.bookings(id) ON DELETE CASCADE,
  promotion_id  UUID NOT NULL REFERENCES public.tour_promotions(id) ON DELETE CASCADE,
  tenant_id     UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  itinerary_id  UUID REFERENCES public.itineraries(id) ON DELETE SET NULL,
  client_id     UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tour_promotion_uses_promotion ON public.tour_promotion_uses (promotion_id, client_id);

ALTER TABLE public.tour_promotion_uses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tour_promotion_uses_tenant_read ON public.tour_promotion_uses;
CREATE POLICY tour_promotion_uses_tenant_read ON public.tour_promotion_uses
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS tour_promotion_uses_service_role ON public.tour_promotion_uses;
CREATE POLICY tour_promotion_uses_service_role ON public.tour_promotion_uses
  FOR ALL TO service_role USING (true) WITH CHECK (true);
REVOKE INSERT, UPDATE, DELETE ON public.tour_promotion_uses FROM authenticated;
REVOKE ALL ON public.tour_promotion_uses FROM anon;

/* 518's function, with the coupon's columns. */
CREATE OR REPLACE FUNCTION public.save_tour_promotion(p_tenant_id uuid, p_id uuid, p_user uuid, p_sale jsonb, p_tours uuid[])
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_id uuid := p_id;
BEGIN
  IF v_id IS NULL THEN
    INSERT INTO tour_promotions (tenant_id, created_by, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, code, all_tours, max_uses)
    VALUES (p_tenant_id, p_user, p_sale->>'name', p_sale->>'kind', (p_sale->>'value')::numeric, p_sale->>'currency',
            (p_sale->>'starts_on')::date, (p_sale->>'ends_on')::date, (p_sale->>'travel_from')::date, (p_sale->>'travel_to')::date,
            p_sale->>'code', COALESCE((p_sale->>'all_tours')::boolean, false), (p_sale->>'max_uses')::integer)
    RETURNING id INTO v_id;
  ELSE
    UPDATE tour_promotions SET
      name = p_sale->>'name', kind = p_sale->>'kind', value = (p_sale->>'value')::numeric, currency = p_sale->>'currency',
      starts_on = (p_sale->>'starts_on')::date, ends_on = (p_sale->>'ends_on')::date,
      travel_from = (p_sale->>'travel_from')::date, travel_to = (p_sale->>'travel_to')::date,
      code = p_sale->>'code', all_tours = COALESCE((p_sale->>'all_tours')::boolean, false), max_uses = (p_sale->>'max_uses')::integer,
      updated_at = now()
    WHERE id = v_id AND tenant_id = p_tenant_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found' USING ERRCODE = 'no_data_found'; END IF;
    DELETE FROM tour_promotion_tours WHERE promotion_id = v_id;
  END IF;
  INSERT INTO tour_promotion_tours (promotion_id, tour_template_id, tenant_id)
  SELECT v_id, t.id, p_tenant_id FROM tour_templates t
   WHERE t.id = ANY (p_tours) AND t.tenant_id = p_tenant_id AND NOT COALESCE((p_sale->>'all_tours')::boolean, false);
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_tour_promotion(uuid, uuid, uuid, jsonb, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_tour_promotion(uuid, uuid, uuid, jsonb, uuid[]) TO service_role;

/* A booking that is confirmed uses its quote's coupon; cancelled, it gives it back. */
CREATE OR REPLACE FUNCTION public.booking_uses_coupon()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_promotion uuid;
BEGIN
  IF NEW.status = 'cancelled' THEN
    DELETE FROM tour_promotion_uses WHERE booking_id = NEW.id;
    RETURN NULL;
  END IF;
  IF NEW.status NOT IN ('confirmed', 'paid_full', 'in_progress', 'completed') OR NEW.itinerary_id IS NULL THEN RETURN NULL; END IF;
  SELECT p.id INTO v_promotion
    FROM b2c_quotes q JOIN tour_promotions p ON p.id::text = q.sale->>'promotion_id' AND p.tenant_id = q.tenant_id
   WHERE q.tenant_id = NEW.tenant_id AND p.code IS NOT NULL
     AND ((NEW.quote_type = 'b2c' AND q.id = NEW.quote_id)
       OR (NEW.quote_id IS NULL AND q.itinerary_id = NEW.itinerary_id AND q.status = 'accepted'))
   ORDER BY q.updated_at DESC LIMIT 1;
  IF v_promotion IS NULL THEN RETURN NULL; END IF;
  INSERT INTO tour_promotion_uses (booking_id, promotion_id, tenant_id, itinerary_id, client_id)
  SELECT NEW.id, v_promotion, NEW.tenant_id, NEW.itinerary_id, COALESCE(NEW.client_id, i.client_id)
    FROM itineraries i WHERE i.id = NEW.itinerary_id
  ON CONFLICT (booking_id) DO NOTHING;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.booking_uses_coupon() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_booking_uses_coupon ON public.bookings;
CREATE TRIGGER trg_booking_uses_coupon AFTER INSERT OR UPDATE OF status ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.booking_uses_coupon();

INSERT INTO schema_migrations (name) VALUES ('519_tour_coupons.sql') ON CONFLICT (name) DO NOTHING;

COMMIT;

NOTIFY pgrst, 'reload schema';
