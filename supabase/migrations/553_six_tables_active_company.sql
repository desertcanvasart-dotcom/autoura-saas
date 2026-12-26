-- ============================================================================
-- 553 — Six more tables: the company you are working in, and only that one
-- ============================================================================
-- Conversational CRM, phase 0b (docs/plans/CONVERSATIONAL-CRM.md). Found
-- while doing migration 550, which fixed the same thing on the Copilot tables.
--
-- Six tables still decided access with "any company this person belongs to":
--
--     tenant_id IN (SELECT tenant_id FROM tenant_members WHERE user_id = auth.uid())
--
--   tour_departures, departure_bookings (128), operator_capacity (127),
--   email_signatures (206), exchange_rates (123/243), user_activity_daily (267).
--
-- Same two faults as before: a person in two companies saw and could change
-- BOTH companies' rows whichever one they were working in, and the rule never
-- looked at tenant_members.status, so a deactivated member kept access.
--
-- The rule the rest of the app uses (migrations 390 / 415 / 550):
--
--     tenant_id = get_user_tenant_id()
--
-- The six are not all the same shape, so they are not forced into one:
--
--   tour_departures, departure_bookings, operator_capacity
--     Plain company tables. Select / insert / update / delete on the active
--     company, as 550 did.
--
--   email_signatures
--     A person's own signatures inside one company. Stays "yours only"
--     (user_id = auth.uid()), now in the active company only.
--
--   exchange_rates
--     Rows with tenant_id NULL are the shared daily rates: every signed-in
--     person keeps reading them, and only the service role writes them
--     (those two service-role policies are left exactly as they are).
--     A company's own override rows: read by the active company; written by
--     an owner or admin of the active company — the same roles as before.
--
--   user_activity_daily
--     Read-only for people (the server writes it). You read your own rows,
--     and an owner / admin / manager reads their team's — both now in the
--     active company only, and the manager must be an ACTIVE member.
--
-- Unchanged:
--   * the RESTRICTIVE "Viewers cannot insert/update/delete" policies (424),
--     still ANDed on top;
--   * which commands each table allows, and for which roles (TO PUBLIC where
--     it was PUBLIC, TO authenticated on exchange_rates);
--   * the service role, which bypasses row security (cron, webhooks, the
--     Sawa departure mirror).
--
-- Idempotent: every PERMISSIVE policy on the six tables that is not a
-- service-role-only policy is dropped by whatever name it has, then the new
-- ones are created. No data changes. Safe to re-run.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  t TEXT;
  p RECORD;
  active    CONSTANT TEXT := 'tenant_id = get_user_tenant_id()';
  mine      CONSTANT TEXT := 'user_id = auth.uid() AND tenant_id = get_user_tenant_id()';
  fx_admin  CONSTANT TEXT :=
    'tenant_id IS NOT NULL AND tenant_id = get_user_tenant_id() AND EXISTS ('
    || 'SELECT 1 FROM tenant_members tm WHERE tm.tenant_id = exchange_rates.tenant_id '
    || 'AND tm.user_id = auth.uid() AND tm.status = ''active'' '
    || 'AND tm.role::text IN (''owner'', ''admin''))';
  team_lead CONSTANT TEXT :=
    'tenant_id = get_user_tenant_id() AND EXISTS ('
    || 'SELECT 1 FROM tenant_members tm WHERE tm.tenant_id = user_activity_daily.tenant_id '
    || 'AND tm.user_id = auth.uid() AND tm.status = ''active'' '
    || 'AND tm.role::text IN (''owner'', ''admin'', ''manager''))';
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tour_departures', 'departure_bookings', 'operator_capacity',
    'email_signatures', 'exchange_rates', 'user_activity_daily'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE '553: table % does not exist here, skipped', t;
      CONTINUE;
    END IF;

    FOR p IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND permissive = 'PERMISSIVE'
        AND roles <> ARRAY['service_role']::name[]
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    IF t IN ('tour_departures', 'departure_bookings', 'operator_capacity') THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (%s)', t || '_active_company_select', t, active);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (%s)', t || '_active_company_insert', t, active);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE USING (%s) WITH CHECK (%s)', t || '_active_company_update', t, active, active);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE USING (%s)', t || '_active_company_delete', t, active);

    ELSIF t = 'email_signatures' THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (%s)', t || '_active_company_select', t, mine);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (%s)', t || '_active_company_insert', t, mine);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR UPDATE USING (%s) WITH CHECK (%s)', t || '_active_company_update', t, mine, mine);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR DELETE USING (%s)', t || '_active_company_delete', t, mine);

    ELSIF t = 'exchange_rates' THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (tenant_id IS NULL OR %s)',
        t || '_active_company_select', t, active);
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (%s) WITH CHECK (%s)',
        t || '_active_company_admin_write', t, fx_admin, fx_admin);

    ELSIF t = 'user_activity_daily' THEN
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (%s)', t || '_active_company_own', t, mine);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT USING (%s)', t || '_active_company_team', t, team_lead);
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
