-- ============================================================================
-- 569 — viewers do not read supplier costs, margins or passports
-- ============================================================================
-- A viewer's screens hide costs, but the row rules only ask which COMPANY a
-- row is in, so a viewer's login could read every rate, margin and passport
-- number straight from the API or the database.
--
-- One restrictive SELECT rule on each table that holds them: a row of a
-- company where the caller is a viewer is not returned. A restrictive rule
-- only ever takes away, and it names viewers, so owners, admins, managers,
-- members and AI agents read exactly what they read before.
--
-- Row rules cannot hide one column, so a table that mixes a cost with things
-- a viewer's pages show (itineraries, tenants, suppliers…) is closed whole,
-- and the server gives those pages the safe columns (lib/viewer-reads.ts).
--
-- DEPLOY THE APP FIRST, then apply this: with the old app, a viewer's
-- dashboard, calendar and reports would come up empty.
--
-- Changes no row. Idempotent: safe to re-run.
--
-- UNDO (reads go back to what they were):
--   DO $$ DECLARE r RECORD; BEGIN
--     FOR r IN SELECT tablename FROM pg_policies WHERE schemaname = 'public'
--              AND policyname = 'Viewers do not read costs or passports' LOOP
--       EXECUTE format('DROP POLICY %I ON public.%I', 'Viewers do not read costs or passports', r.tablename);
--     END LOOP;
--   END $$;
--   DROP FUNCTION IF EXISTS public.viewer_company_ids();
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.viewer_company_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(array_agg(tenant_id), '{}'::uuid[])
    FROM tenant_members
   WHERE user_id = auth.uid() AND role = 'viewer'
$$;
COMMENT ON FUNCTION public.viewer_company_ids() IS
  'The companies where the caller is a viewer (569). Empty for everybody else.';
REVOKE ALL ON FUNCTION public.viewer_company_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.viewer_company_ids() TO authenticated, service_role;

DO $$
DECLARE
  t TEXT;
  company TEXT;
  tables TEXT[] := ARRAY[
    -- What suppliers charge
    'accommodation_rates', 'activity_rates', 'airport_staff_rates', 'entrance_fees',
    'extras_catalogue', 'fixed_daily_costs', 'flight_rates', 'guide_rates', 'guides',
    'hotel_contacts', 'hotel_staff_rates', 'land_packages', 'meal_rates', 'nile_cruises',
    'rate_audit_log', 'rate_requests', 'restaurant_contacts', 'sleeping_train_rates',
    'supplier_contracts', 'suppliers', 'tipping_rates', 'train_rates',
    'transportation_rates', 'vehicles',
    -- What a trip, tour or booking costs us, and what we paid
    'booking_extras', 'booking_supplier_status', 'commissions', 'expenses',
    'itinerary_resources', 'itinerary_services', 'service_booking_events',
    'supplier_documents', 'supplier_invoice_expenses', 'supplier_invoices',
    'supplier_payment_lines', 'supplier_payments', 'tour_pricing',
    'tour_variation_services', 'trip_cash_floats', 'trip_cash_spends', 'variation_pricing',
    'variation_services',
    -- Costs and margins inside quotes, trips, partners and company settings
    'b2b_partner_pricing', 'b2b_partners', 'b2b_quotes', 'b2c_quotes', 'itineraries',
    'quote_versions', 'tenants', 'tour_quotes',
    -- What AI work was given or proposed: rates and supplier prices in free form
    'action_intents', 'agent_memory', 'agent_runs', 'communication_drafts', 'tasks',
    -- Passports
    'booking_passenger_documents', 'booking_passengers',
    -- Secret links that open a page showing any of the above
    'booking_portal_links', 'service_booking_links', 'supplier_portal_links', 'trip_cash_links'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE '569: no table %, skipped', t;
      CONTINUE;
    END IF;
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.' || t)) THEN
      -- True of two unused tables in a database rebuilt from these files; not live.
      RAISE WARNING '569: row security is off on %, so the rule there does nothing yet', t;
    END IF;
    company := CASE WHEN t = 'tenants' THEN 'id' ELSE 'tenant_id' END;
    EXECUTE format('DROP POLICY IF EXISTS "Viewers do not read costs or passports" ON public.%I', t);
    -- A row with no company counts as the current one's. Both look-ups run
    -- once per query, not once per row.
    EXECUTE format(
      'CREATE POLICY "Viewers do not read costs or passports" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated '
      'USING (NOT (coalesce(%I, (SELECT public.get_user_tenant_id())) = ANY ((SELECT public.viewer_company_ids())::uuid[])))',
      t, company);
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
