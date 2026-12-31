-- ============================================================================
-- 567 — the shared WhatsApp number: proof, not a conversation row
-- ============================================================================
-- A message to the shared number was filed under a company when that company
-- had a conversation with the phone (549). Any signed-in user can create a
-- conversation for any phone, so one company's login could draw another
-- company's customer to itself.
--
-- The webhook now asks for proof (lib/whatsapp-shared-routing.ts): a super
-- admin's assignment, or a message our server delivered FROM that number TO
-- that phone. This adds what that needs, and closes the last way a company
-- could change it:
--
--   whatsapp_outbound.from_number        the number a send left from. Rows
--                                        written before this stay NULL and
--                                        prove nothing: they cannot say.
--   whatsapp_held_messages.alerted_at    when super admins were told, so ten
--                                        lines from one phone are one email.
--   tenants.whatsapp_shared_number       a company's own admin could switch
--                                        this on from the browser. Now only
--                                        the server can, as for
--                                        whatsapp_number (412).
--
-- Adds two empty columns and an index; changes no existing row.
-- Idempotent: safe to re-run.
--
-- UNDO: put back the function from 412, then
--   DROP INDEX IF EXISTS public.whatsapp_outbound_proof;
--   ALTER TABLE public.whatsapp_outbound DROP COLUMN IF EXISTS from_number;
--   ALTER TABLE public.whatsapp_held_messages DROP COLUMN IF EXISTS alerted_at;
-- The app keeps working without the columns: every message on the shared
-- number is then held unless a super admin assigned that phone before.
-- ============================================================================

BEGIN;

ALTER TABLE public.whatsapp_outbound ADD COLUMN IF NOT EXISTS from_number TEXT;
COMMENT ON COLUMN public.whatsapp_outbound.from_number IS
  'The number it left from, E.164 (567). NULL: sent before this was kept. Proof of whose contact a phone is on the shared number.';
CREATE INDEX IF NOT EXISTS whatsapp_outbound_proof
  ON public.whatsapp_outbound (to_number, from_number) WHERE from_number IS NOT NULL;

-- Written by the server only: 430 left these two behind.
REVOKE TRUNCATE, TRIGGER, REFERENCES ON public.whatsapp_outbound FROM anon, authenticated;

ALTER TABLE public.whatsapp_held_messages ADD COLUMN IF NOT EXISTS alerted_at TIMESTAMPTZ;
COMMENT ON COLUMN public.whatsapp_held_messages.alerted_at IS
  'When super admins were told about it (567). NULL: not told, or covered by the alert for an earlier message from the same phone.';

CREATE OR REPLACE FUNCTION public.guard_tenant_whatsapp_number()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF (TG_OP = 'INSERT' AND NEW.whatsapp_number IS NOT NULL)
       OR (TG_OP = 'UPDATE' AND NEW.whatsapp_number IS DISTINCT FROM OLD.whatsapp_number) THEN
      RAISE EXCEPTION 'A company''s WhatsApp number is set by the Autoura team'
        USING ERRCODE = '42501';
    END IF;
    IF (TG_OP = 'INSERT' AND NEW.whatsapp_shared_number)
       OR (TG_OP = 'UPDATE' AND NEW.whatsapp_shared_number IS DISTINCT FROM OLD.whatsapp_shared_number) THEN
      RAISE EXCEPTION 'The shared WhatsApp number is switched on by the Autoura team'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMIT;

NOTIFY pgrst, 'reload schema';
