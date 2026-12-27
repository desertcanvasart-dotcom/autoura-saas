-- ============================================================================
-- 561 — A company disconnects its own WhatsApp number
-- ============================================================================
-- docs/plans/CONNECT-WHATSAPP.md, stage C.
--
-- disconnect_whatsapp_connection: the connection, with its access token, is
-- deleted and the number stops being the company's, together or not at all.
-- The company then has NO number: not the shared one either, whatever it was
-- before, or its customers would hear from another number (the white-label
-- rule). The chats are not touched, and a number it had before on Twilio is
-- still its own for receiving (558).
--
-- The number's PIN is kept, sealed, with the number (whatsapp_old_numbers):
-- Meta asks for the same one when the number is connected again.
--
-- The service role only. Applying this changes nothing for anybody.
-- Idempotent: safe to re-run.
-- ============================================================================

BEGIN;

ALTER TABLE public.whatsapp_old_numbers ADD COLUMN IF NOT EXISTS pin_sealed TEXT;
COMMENT ON COLUMN public.whatsapp_old_numbers.pin_sealed IS
  'The two-step PIN Autoura registered the number with, encrypted by the app (561). Only for connecting it again.';

CREATE OR REPLACE FUNCTION public.disconnect_whatsapp_connection(p_tenant_id UUID, p_phone_number_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_number TEXT;
  v_pin TEXT;
BEGIN
  -- By number ID too: the page may be older than a new connection. An
  -- unfinished sign-up is not a connection.
  DELETE FROM whatsapp_connections
   WHERE tenant_id = p_tenant_id AND phone_number_id = p_phone_number_id AND state <> 'pending'
  RETURNING number, pin_sealed INTO v_number, v_pin;
  IF v_number IS NULL THEN
    RAISE EXCEPTION 'whatsapp_connection_changed';
  END IF;

  -- The trigger of 558 keeps the number as the company's old one.
  UPDATE tenants
     SET whatsapp_number = CASE WHEN whatsapp_number = v_number THEN NULL ELSE whatsapp_number END,
         whatsapp_shared_number = false
   WHERE id = p_tenant_id;
  UPDATE whatsapp_old_numbers SET pin_sealed = v_pin
   WHERE number = v_number AND tenant_id = p_tenant_id;
  RETURN v_number;
END $$;

REVOKE ALL ON FUNCTION public.disconnect_whatsapp_connection(UUID, TEXT) FROM PUBLIC;
DO $$
DECLARE
  r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.disconnect_whatsapp_connection(UUID, TEXT) FROM %I', r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.disconnect_whatsapp_connection(UUID, TEXT) TO service_role;
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
