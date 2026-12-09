-- ============================================================================
-- 518 — Sales and discounts on chosen tours
-- ============================================================================
-- docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md, stage 1. Customer quotes only: a
-- partner's price never reads any of this.
--   tour_promotions           a sale: a percentage or an amount per person, the
--                             days it can be booked, and (optional) the
--                             departures it is for. Draft until started_at; it
--                             is on from starts_on to ends_on, both included,
--                             unless stopped_at. Whole days, so a quote's
--                             valid_until ends the sale price with the sale.
--   tour_promotion_tours      the tours it is for.
--   itineraries.tour_template_id  the tour a trip was quoted from.
--   b2c_quotes.sale           the sale inside selling_price, and the regular
--                             price it came off (lib/promotions/sale.ts).
--   itineraries.sale          {"name", "discount", "until"}: kept here by a
--                             trigger from the trip's quote, so invoices and
--                             contracts, which total the trip's own lines, ask
--                             for what the customer accepted. No "until" once
--                             it is accepted or booked; a booked trip keeps it.
-- Nothing is filled in, so no existing price changes.

BEGIN;

CREATE TABLE IF NOT EXISTS public.tour_promotions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name         TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
  kind         TEXT NOT NULL CHECK (kind IN ('percent', 'fixed')),
  value        NUMERIC(12,2) NOT NULL,
  currency     TEXT,
  starts_on    DATE NOT NULL,
  ends_on      DATE NOT NULL,
  travel_from  DATE,
  travel_to    DATE,
  started_at   TIMESTAMPTZ,
  started_by   UUID,
  stopped_at   TIMESTAMPTZ,
  created_by   UUID,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tour_promotions_value_check CHECK (value > 0 AND ((kind = 'percent' AND value < 100) OR (kind = 'fixed' AND currency IS NOT NULL))),
  CONSTRAINT tour_promotions_days_check CHECK (ends_on >= starts_on),
  CONSTRAINT tour_promotions_travel_check CHECK (travel_to >= travel_from)
);
CREATE INDEX IF NOT EXISTS idx_tour_promotions_tenant ON public.tour_promotions (tenant_id, ends_on);

CREATE TABLE IF NOT EXISTS public.tour_promotion_tours (
  promotion_id      UUID NOT NULL REFERENCES public.tour_promotions(id) ON DELETE CASCADE,
  tour_template_id  UUID NOT NULL REFERENCES public.tour_templates(id) ON DELETE CASCADE,
  tenant_id         UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  PRIMARY KEY (promotion_id, tour_template_id)
);
CREATE INDEX IF NOT EXISTS idx_tour_promotion_tours_tour ON public.tour_promotion_tours (tour_template_id);

-- Written only through the app's server, managers only. Members read their own.
ALTER TABLE public.tour_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_promotion_tours ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tour_promotions_tenant_read ON public.tour_promotions;
CREATE POLICY tour_promotions_tenant_read ON public.tour_promotions
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS tour_promotions_service_role ON public.tour_promotions;
CREATE POLICY tour_promotions_service_role ON public.tour_promotions
  FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS tour_promotion_tours_tenant_read ON public.tour_promotion_tours;
CREATE POLICY tour_promotion_tours_tenant_read ON public.tour_promotion_tours
  FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS tour_promotion_tours_service_role ON public.tour_promotion_tours;
CREATE POLICY tour_promotion_tours_service_role ON public.tour_promotion_tours
  FOR ALL TO service_role USING (true) WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON public.tour_promotions, public.tour_promotion_tours FROM authenticated;
REVOKE ALL ON public.tour_promotions, public.tour_promotion_tours FROM anon;

/* A sale and its tours, in one transaction. The tours must be the company's own. */
CREATE OR REPLACE FUNCTION public.save_tour_promotion(p_tenant_id uuid, p_id uuid, p_user uuid, p_sale jsonb, p_tours uuid[])
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_id uuid := p_id;
BEGIN
  IF v_id IS NULL THEN
    INSERT INTO tour_promotions (tenant_id, created_by, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to)
    VALUES (p_tenant_id, p_user, p_sale->>'name', p_sale->>'kind', (p_sale->>'value')::numeric, p_sale->>'currency',
            (p_sale->>'starts_on')::date, (p_sale->>'ends_on')::date, (p_sale->>'travel_from')::date, (p_sale->>'travel_to')::date)
    RETURNING id INTO v_id;
  ELSE
    UPDATE tour_promotions SET
      name = p_sale->>'name', kind = p_sale->>'kind', value = (p_sale->>'value')::numeric, currency = p_sale->>'currency',
      starts_on = (p_sale->>'starts_on')::date, ends_on = (p_sale->>'ends_on')::date,
      travel_from = (p_sale->>'travel_from')::date, travel_to = (p_sale->>'travel_to')::date, updated_at = now()
    WHERE id = v_id AND tenant_id = p_tenant_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Sale not found' USING ERRCODE = 'no_data_found'; END IF;
    DELETE FROM tour_promotion_tours WHERE promotion_id = v_id;
  END IF;
  INSERT INTO tour_promotion_tours (promotion_id, tour_template_id, tenant_id)
  SELECT v_id, t.id, p_tenant_id FROM tour_templates t WHERE t.id = ANY (p_tours) AND t.tenant_id = p_tenant_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_tour_promotion(uuid, uuid, uuid, jsonb, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_tour_promotion(uuid, uuid, uuid, jsonb, uuid[]) TO service_role;

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS tour_template_id UUID REFERENCES public.tour_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sale JSONB
    CONSTRAINT itineraries_sale_check CHECK (jsonb_typeof(sale) = 'object');
CREATE INDEX IF NOT EXISTS idx_itineraries_tour_template ON public.itineraries (tour_template_id) WHERE tour_template_id IS NOT NULL;

ALTER TABLE public.b2c_quotes
  ADD COLUMN IF NOT EXISTS sale JSONB
    CONSTRAINT b2c_quotes_sale_check CHECK (jsonb_typeof(sale) = 'object');

/* The trip's sale is its accepted quote's, else its newest open quote's. */
CREATE OR REPLACE FUNCTION public.quote_sale_to_trip()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_trip uuid;
  v_sale jsonb;
BEGIN
  FOR v_trip IN SELECT DISTINCT t FROM unnest(ARRAY[
    CASE WHEN TG_OP <> 'INSERT' THEN OLD.itinerary_id END,
    CASE WHEN TG_OP <> 'DELETE' THEN NEW.itinerary_id END]) AS t WHERE t IS NOT NULL
  LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM bookings b WHERE b.itinerary_id = v_trip AND b.status <> 'cancelled');
    v_sale := NULL;
    SELECT CASE WHEN q.sale IS NOT NULL AND q.currency = i.currency THEN jsonb_build_object(
             'name', q.sale->'name', 'discount', q.sale->'discount',
             'until', CASE WHEN q.status <> 'accepted' THEN q.sale->>'ends_on' END) END
      INTO v_sale
      FROM b2c_quotes q JOIN itineraries i ON i.id = q.itinerary_id
     WHERE q.itinerary_id = v_trip AND q.tenant_id = i.tenant_id AND q.status IN ('accepted', 'draft', 'sent', 'viewed')
     ORDER BY (q.status = 'accepted') DESC, q.created_at DESC LIMIT 1;
    UPDATE itineraries SET sale = v_sale WHERE id = v_trip AND sale IS DISTINCT FROM v_sale;
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.quote_sale_to_trip() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_quote_sale_to_trip ON public.b2c_quotes;
CREATE TRIGGER trg_quote_sale_to_trip
  AFTER INSERT OR DELETE OR UPDATE OF sale, status, itinerary_id, currency ON public.b2c_quotes
  FOR EACH ROW EXECUTE FUNCTION public.quote_sale_to_trip();

/* Booked: the sale the booking was made at is the trip's for good. */
CREATE OR REPLACE FUNCTION public.booking_keeps_sale()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_sale jsonb;
BEGIN
  IF NEW.itinerary_id IS NULL THEN RETURN NULL; END IF;
  IF NEW.quote_id IS NOT NULL THEN
    SELECT jsonb_build_object('name', q.sale->'name', 'discount', q.sale->'discount') INTO v_sale
      FROM b2c_quotes q JOIN itineraries i ON i.id = NEW.itinerary_id
     WHERE NEW.quote_type = 'b2c' AND q.id = NEW.quote_id AND q.tenant_id = NEW.tenant_id AND q.sale IS NOT NULL AND q.currency = i.currency;
  ELSE
    SELECT i.sale - 'until' INTO v_sale FROM itineraries i
     WHERE i.id = NEW.itinerary_id AND (i.sale->>'until' IS NULL OR (i.sale->>'until')::date >= current_date);
  END IF;
  UPDATE itineraries SET sale = v_sale WHERE id = NEW.itinerary_id AND tenant_id = NEW.tenant_id AND sale IS DISTINCT FROM v_sale;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.booking_keeps_sale() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_booking_keeps_sale ON public.bookings;
CREATE TRIGGER trg_booking_keeps_sale AFTER INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.booking_keeps_sale();

/* 003's function. It brought back an old price without the parts that explain
   it: the sale, the children's prices and the season's premium come too. */
CREATE OR REPLACE FUNCTION public.revert_b2c_quote_to_version(
  p_quote_id UUID, p_version_number INTEGER, p_reverted_by UUID, p_revert_reason TEXT DEFAULT 'Reverted to previous version')
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v JSONB;
  v_new_version_id UUID;
BEGIN
  SELECT quote_data INTO v FROM quote_versions
   WHERE quote_type = 'b2c' AND quote_id = p_quote_id AND version_number = p_version_number;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Version not found: quote_id=%, version=%', p_quote_id, p_version_number;
  END IF;

  UPDATE b2c_quotes
  SET
    num_travelers = (v->>'num_travelers')::integer,
    tier = v->>'tier',
    total_cost = (v->>'total_cost')::numeric,
    margin_percent = (v->>'margin_percent')::numeric,
    selling_price = (v->>'selling_price')::numeric,
    price_per_person = (v->>'price_per_person')::numeric,
    child_prices = CASE WHEN jsonb_typeof(v->'child_prices') = 'array' THEN v->'child_prices' END,
    season_name = v->>'season_name',
    season_percent = COALESCE((v->>'season_percent')::numeric, 0),
    season_premium = COALESCE((v->>'season_premium')::numeric, 0),
    sale = CASE WHEN jsonb_typeof(v->'sale') = 'object' THEN v->'sale' END,
    currency = v->>'currency',
    cost_breakdown = v->'cost_breakdown',
    status = v->>'status',
    valid_until = (v->>'valid_until')::date,
    internal_notes = v->>'internal_notes',
    client_notes = v->>'client_notes',
    updated_at = NOW()
  WHERE id = p_quote_id;

  SELECT create_b2c_quote_version(p_quote_id, p_reverted_by, p_revert_reason || ' (v' || p_version_number || ')')
    INTO v_new_version_id;
  RETURN v_new_version_id;
END;
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
