-- ============================================================================
-- 568 — a Gmail connection is its owner's, not the whole company's
-- ============================================================================
-- 249 set the rule: a person sees and removes their OWN connection, and only
-- the server writes one. But 007 had already given gmail_tokens the four
-- company-wide rules it gives every table, and 249 did not remove them. Row
-- rules add up, so any signed-in user of the company could still list,
-- change and delete a colleague's connection, put another user's id on one,
-- or insert one of their own making. (The tokens themselves could not be
-- read: 273.)
--
-- This removes the four and the write permissions they needed. What stays:
--   gmail_tokens_select_own, gmail_tokens_delete_own   user_id = auth.uid()
--   gmail_tokens_service_role                          the server: connecting,
--                                                      refreshing, syncing
-- Every place in the app that writes a connection uses the server's key, so
-- connecting, token refresh and sync do not change.
--
-- Changes no row. Idempotent: safe to re-run.
--
-- UNDO:
--   GRANT INSERT, UPDATE ON public.gmail_tokens TO authenticated;
--   CREATE POLICY "Users can view own tenant gmail_tokens" ON public.gmail_tokens
--     FOR SELECT USING (tenant_id = get_user_tenant_id());
--   CREATE POLICY "Users can insert own tenant gmail_tokens" ON public.gmail_tokens
--     FOR INSERT WITH CHECK (tenant_id = get_user_tenant_id());
--   CREATE POLICY "Users can update own tenant gmail_tokens" ON public.gmail_tokens
--     FOR UPDATE USING (tenant_id = get_user_tenant_id()) WITH CHECK (tenant_id = get_user_tenant_id());
--   CREATE POLICY "Users can delete own tenant gmail_tokens" ON public.gmail_tokens
--     FOR DELETE USING (tenant_id = get_user_tenant_id());
-- ============================================================================

BEGIN;

DROP POLICY IF EXISTS "Users can view own tenant gmail_tokens" ON public.gmail_tokens;
DROP POLICY IF EXISTS "Users can insert own tenant gmail_tokens" ON public.gmail_tokens;
DROP POLICY IF EXISTS "Users can update own tenant gmail_tokens" ON public.gmail_tokens;
DROP POLICY IF EXISTS "Users can delete own tenant gmail_tokens" ON public.gmail_tokens;

-- Column-level grants too, in case any were given.
REVOKE INSERT, UPDATE, TRUNCATE, TRIGGER, REFERENCES ON public.gmail_tokens FROM anon, authenticated;
REVOKE DELETE ON public.gmail_tokens FROM anon;

-- Refuse to finish if anything but the owner's two rules and the server's is left.
DO $$
DECLARE
  extra TEXT;
BEGIN
  SELECT string_agg(policyname, ', ') INTO extra FROM pg_policies
   WHERE schemaname = 'public' AND tablename = 'gmail_tokens'
     AND policyname NOT IN ('gmail_tokens_select_own', 'gmail_tokens_delete_own', 'gmail_tokens_service_role');
  IF extra IS NOT NULL THEN
    RAISE EXCEPTION 'gmail_tokens still has other rules: %', extra;
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = 'gmail_tokens') <> 3 THEN
    RAISE EXCEPTION 'gmail_tokens is missing one of its three rules (249)';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
