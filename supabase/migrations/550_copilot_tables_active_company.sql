-- ============================================================================
-- 550 — Copilot tables: the company you are working in, and only that one
-- ============================================================================
-- Conversational CRM, phase 0 (docs/audits/conversational-crm-audit.md, X2).
--
-- Five tables still carried the first "any membership" policy:
--
--     tenant_id IN (SELECT tenant_id FROM tenant_members WHERE user_id = auth.uid())
--
--   communication_threads, communication_inbox, communication_drafts (203),
--   copilot_knowledge (205), scheduled_sends (023).
--
-- Two things were wrong with it:
--   * a person who belongs to two companies saw BOTH companies' threads,
--     customer messages, AI drafts, knowledge base and scheduled sends at
--     once, whichever company they were working in — and several screens list
--     these tables with no company filter of their own, trusting the policy
--     (GET /api/copilot/threads, the dashboard's "new messages");
--   * it never looked at tenant_members.status, so a deactivated member kept
--     reading and writing them.
--
-- The rest of the app uses one rule (migrations 390 / 415):
--
--     tenant_id = get_user_tenant_id()
--
-- — the ONE company the person is working in (user_profiles.active_tenant_id
-- when they are an active member of it, else their oldest active membership),
-- and nothing for a person with no active membership. These five tables now
-- use it too, for reading and for writing.
--
-- Unchanged:
--   * the RESTRICTIVE "Viewers cannot insert/update/delete" policies (424,
--     481) — still ANDed on top;
--   * which commands are allowed per table: no DELETE policy existed on
--     threads, inbox or drafts, and none is added;
--   * the roles: policies stay TO PUBLIC as before, so the AI agent seats'
--     database role (479) is treated exactly as it was — it too resolves to
--     its one company through get_user_tenant_id();
--   * the service role, which bypasses row security (webhooks, cron).
--
-- Idempotent: every PERMISSIVE policy on the five tables is dropped by
-- whatever name it has, then the new ones are created. Safe to re-run.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  t TEXT;
  p RECORD;
  has_delete BOOLEAN;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'communication_threads', 'communication_inbox', 'communication_drafts',
    'copilot_knowledge', 'scheduled_sends'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE '550: table % does not exist here, skipped', t;
      CONTINUE;
    END IF;

    -- Was deleting allowed before? Keep it that way, no wider.
    SELECT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND permissive = 'PERMISSIVE'
        AND cmd IN ('DELETE', 'ALL')
    ) OR t IN ('copilot_knowledge', 'scheduled_sends')
    INTO has_delete;

    FOR p IN
      SELECT policyname FROM pg_policies
      WHERE schemaname = 'public' AND tablename = t AND permissive = 'PERMISSIVE'
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (tenant_id = get_user_tenant_id())',
      t || '_active_company_select', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id())',
      t || '_active_company_insert', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (tenant_id = get_user_tenant_id()) WITH CHECK (tenant_id = get_user_tenant_id())',
      t || '_active_company_update', t);
    IF has_delete THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR DELETE USING (tenant_id = get_user_tenant_id())',
        t || '_active_company_delete', t);
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
