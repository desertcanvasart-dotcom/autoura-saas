-- ============================================================================
-- 554 — The "Connect WhatsApp" button: who may use it, and the last step
-- ============================================================================
-- docs/plans/CONNECT-WHATSAPP.md, stage B.
--
-- whatsapp_connect_access: a row = the Autoura team switched the button on
-- for this company (Super Admin → company). Its own table, not a flag on
-- tenant_features or tenants: a company's admins may update those rows from
-- the browser, and would switch it on themselves.
--
-- activate_whatsapp_connection: the connection becomes active and the number
-- becomes the company's, together or not at all. One without the other would
-- receive under one number and send from another. It never replaces a
-- different number the company already has.
--
-- Both: the service role only. Applying this changes nothing for anybody.
-- Idempotent: safe to re-run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.whatsapp_connect_access (
  tenant_id UUID PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  enabled_by UUID,
  enabled_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.whatsapp_connect_access IS
  'Companies that may use Settings → WhatsApp → Connect WhatsApp (554). Set by the Autoura team; service role only.';

ALTER TABLE public.whatsapp_connect_access ENABLE ROW LEVEL SECURITY;
-- No policy on purpose: nobody but the service role.

CREATE OR REPLACE FUNCTION public.activate_whatsapp_connection(p_tenant_id UUID, p_phone_number_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_number TEXT;
BEGIN
  -- By number ID too: a second sign-up may have replaced the row meanwhile.
  UPDATE whatsapp_connections
     SET state = 'active', problem = NULL, connected_at = now(), updated_at = now()
   WHERE tenant_id = p_tenant_id AND phone_number_id = p_phone_number_id
  RETURNING number INTO v_number;
  IF v_number IS NULL THEN
    RAISE EXCEPTION 'whatsapp_connection_changed';
  END IF;

  UPDATE tenants SET whatsapp_number = v_number
   WHERE id = p_tenant_id AND (whatsapp_number IS NULL OR whatsapp_number = v_number);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'whatsapp_other_number';
  END IF;
  RETURN v_number;
END $$;

REVOKE ALL ON public.whatsapp_connect_access FROM PUBLIC;
REVOKE ALL ON FUNCTION public.activate_whatsapp_connection(UUID, TEXT) FROM PUBLIC;
DO $$
DECLARE
  r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON public.whatsapp_connect_access FROM %I', r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.activate_whatsapp_connection(UUID, TEXT) FROM %I', r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_connect_access TO service_role;
    GRANT EXECUTE ON FUNCTION public.activate_whatsapp_connection(UUID, TEXT) TO service_role;
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
