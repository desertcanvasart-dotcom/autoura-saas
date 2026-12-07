-- ============================================================================
-- 512 — Child prices in quotes
-- ============================================================================
-- docs/plans/CHILD-PRICES.md, stage A (part 1).
--   tenants.child_rules             what a child pays, per company. NULL (every
--                                   company today) = the built-in rules
--                                   (lib/pricing/child-price.ts).
--   itineraries.child_ages          [7, null]: one per child, on the first day;
--                                   null = not known. NULL = no children.
--   itineraries.child_rules         the rules that priced the trip.
--   itinerary_services.child_costs  [{"age": 7, "cost": 75}]: what each child
--                                   costs on the line, inside total_cost.
--                                   NULL = everyone at unit_cost.
--   b2c_quotes.child_prices         [{"age": 7, "price": 299}]. When set,
--                                   price_per_person is an adult's price.
-- Nothing is filled in, so no existing price changes.
--
-- save_pricing_grid_days() is 510's function with child_costs added. A line
-- sent without it is saved exactly as before.

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS child_rules JSONB
    CONSTRAINT tenants_child_rules_check CHECK (jsonb_typeof(child_rules) = 'object');

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS child_ages JSONB
    CONSTRAINT itineraries_child_ages_check CHECK (jsonb_typeof(child_ages) = 'array'),
  ADD COLUMN IF NOT EXISTS child_rules JSONB;

ALTER TABLE public.itinerary_services
  ADD COLUMN IF NOT EXISTS child_costs JSONB
    CONSTRAINT itinerary_services_child_costs_check CHECK (jsonb_typeof(child_costs) = 'array');

ALTER TABLE public.b2c_quotes
  ADD COLUMN IF NOT EXISTS child_prices JSONB
    CONSTRAINT b2c_quotes_child_prices_check CHECK (jsonb_typeof(child_prices) = 'array');

CREATE OR REPLACE FUNCTION public.save_pricing_grid_days(p_itinerary_id uuid, p_days jsonb)
RETURNS TABLE(days_inserted integer, services_inserted integer)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_svc_id uuid;
  v_tenant uuid;
  v_day jsonb;
  v_svc jsonb;
  v_day_id uuid;
  v_days integer := 0;
  v_services integer := 0;
BEGIN
  -- Visible to the caller only if RLS lets them see it (their own company).
  SELECT tenant_id INTO v_tenant FROM itineraries WHERE id = p_itinerary_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'itinerary % not found', p_itinerary_id USING ERRCODE = 'no_data_found';
  END IF;

  -- Services go with their day (ON DELETE CASCADE).
  DELETE FROM itinerary_days WHERE itinerary_id = p_itinerary_id;

  FOR v_day IN SELECT * FROM jsonb_array_elements(COALESCE(p_days, '[]'::jsonb))
  LOOP
    INSERT INTO itinerary_days (
      tenant_id, itinerary_id, day_number, date, title, description, city, overnight_city,
      day_type, overnight, has_sightseeing, airport_arrival, airport_departure,
      hotel_check_in, hotel_check_out, intercity, block_code,
      hotel_included, lunch_included, dinner_included
    ) VALUES (
      v_tenant,
      p_itinerary_id,
      (v_day->>'day_number')::integer,
      NULLIF(v_day->>'date', '')::date,
      v_day->>'title',
      v_day->>'description',
      v_day->>'city',
      v_day->>'overnight_city',
      COALESCE(NULLIF(v_day->>'day_type', ''), 'tour'),
      (v_day->>'overnight')::boolean,
      (v_day->>'has_sightseeing')::boolean,
      (v_day->>'airport_arrival')::boolean,
      (v_day->>'airport_departure')::boolean,
      (v_day->>'hotel_check_in')::boolean,
      (v_day->>'hotel_check_out')::boolean,
      NULLIF(v_day->>'intercity', ''),
      NULLIF(v_day->>'block_code', ''),
      -- What the day sold (504). An older app sends none: the columns' old defaults.
      COALESCE((v_day->>'hotel_included')::boolean, true),
      COALESCE((v_day->>'lunch_included')::boolean, false),
      COALESCE((v_day->>'dinner_included')::boolean, false)
    )
    RETURNING id INTO v_day_id;
    v_days := v_days + 1;

    FOR v_svc IN SELECT * FROM jsonb_array_elements(COALESCE(v_day->'services', '[]'::jsonb))
    LOOP
      INSERT INTO itinerary_services (
        tenant_id, itinerary_id, day_id, itinerary_day_id,
        service_type, service_name, description,
        quantity, unit_cost, total_cost, is_included,
        -- No default: an unset client_price means cost x the itinerary's margin (385).
        client_price,
        -- The line's own markup (510); NULL = the itinerary's.
        markup_percent,
        -- Each child's cost (512); NULL = everyone at unit_cost.
        child_costs,
        rate_table, rate_id
      ) VALUES (
        v_tenant, p_itinerary_id, v_day_id, v_day_id,
        v_svc->>'service_type',
        v_svc->>'service_name',
        v_svc->>'description',
        (v_svc->>'quantity')::numeric,
        (v_svc->>'unit_cost')::numeric,
        (v_svc->>'total_cost')::numeric,
        COALESCE((v_svc->>'is_included')::boolean, true),
        NULL,
        NULLIF(v_svc->>'markup_percent', '')::numeric,
        CASE WHEN jsonb_typeof(v_svc->'child_costs') = 'array' THEN v_svc->'child_costs' END,
        NULLIF(v_svc->>'rate_table', ''),
        NULLIF(v_svc->>'rate_id', '')::uuid
      )
      RETURNING id INTO v_svc_id;
      -- What the supplier is paid, in their own currency (455). Only when the
      -- app sent it: a line without it keeps the columns' defaults, as before.
      IF NULLIF(v_svc->>'supplier_currency', '') IS NOT NULL THEN
        UPDATE itinerary_services
           SET supplier_currency = v_svc->>'supplier_currency',
               supplier_cost_original = NULLIF(v_svc->>'supplier_cost_original', '')::numeric,
               exchange_rate_used = NULLIF(v_svc->>'exchange_rate_used', '')::numeric
         WHERE id = v_svc_id;
      END IF;
      v_services := v_services + 1;
    END LOOP;
  END LOOP;

  RETURN QUERY SELECT v_days, v_services;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_pricing_grid_days(uuid, jsonb) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
