-- ============================================================================
-- 510 — Markup by type of service: what a trip and its lines were priced with
-- ============================================================================
-- docs/plans/PARTNER-PRICING.md, stage A (part 1). A trip could carry one
-- markup only. Now:
--   itinerary_services.markup_percent  the line's own markup on cost. NULL (all
--                                      rows today) = the trip's margin_percent.
--   itineraries.markup_rules           the percentages the Quote Builder used:
--                                      {"general": 30, "byType": {"stay": 15}}.
--                                      NULL = one markup, as before.
-- Nothing is filled in, so no existing price changes.
--
-- save_pricing_grid_days() is 504's function with markup_percent added. A line
-- sent without it is saved exactly as before.

BEGIN;

ALTER TABLE public.itinerary_services
  ADD COLUMN IF NOT EXISTS markup_percent NUMERIC(5,2)
    CONSTRAINT itinerary_services_markup_percent_check CHECK (markup_percent BETWEEN 0 AND 200);

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS markup_rules JSONB;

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
