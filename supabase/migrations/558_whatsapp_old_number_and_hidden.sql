-- ============================================================================
-- 558: a hidden chat comes back when the customer writes, and a company keeps
--      hearing its old number
-- ============================================================================
-- 1. The bin hides a chat for good: a customer who wrote again was stored,
--    counted as unread and shown nowhere. An incoming message now brings the
--    chat back. (A blocked number is never stored, so it stays away.)
--
-- 2. A company that moves to a new number still receives on the old one for a
--    while (Travel2Egypt, 2026-12-27). Nobody owned the old number any more,
--    so a first-time customer writing to it was held for a super admin. Every
--    number a company had is now remembered as its own, until another company
--    gets that number. Only for receiving: it never sends from it.
--
-- Old code keeps working: it reads neither. Idempotent.
-- ============================================================================

BEGIN;

-- ------------------------------------------------------------ 1. hidden chats

-- As migration 383, plus the last three lines of the SET.
CREATE OR REPLACE FUNCTION public.bump_whatsapp_conversation_counters()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.whatsapp_conversations
     SET message_count   = COALESCE(message_count, 0) + 1,
         unread_count    = COALESCE(unread_count, 0)
                           + CASE WHEN NEW.direction = 'inbound' THEN 1 ELSE 0 END,
         last_message_at = GREATEST(
                             last_message_at,
                             COALESCE(NEW.sent_at, NEW.created_at, now())
                           ),
         is_hidden = CASE WHEN NEW.direction = 'inbound' THEN false ELSE is_hidden END,
         hidden_at = CASE WHEN NEW.direction = 'inbound' THEN NULL ELSE hidden_at END,
         hidden_by = CASE WHEN NEW.direction = 'inbound' THEN NULL ELSE hidden_by END
   WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bump_whatsapp_conversation_counters() FROM PUBLIC, anon, authenticated;

-- Those already missed: hidden, written to since, and still unread.
UPDATE public.whatsapp_conversations c
   SET is_hidden = false, hidden_at = NULL, hidden_by = NULL
 WHERE c.is_hidden AND c.unread_count > 0
   AND EXISTS (SELECT 1 FROM public.whatsapp_messages m
                WHERE m.conversation_id = c.id AND m.direction = 'inbound' AND m.created_at > c.hidden_at);

-- ------------------------------------------------------------- 2. old numbers

CREATE TABLE IF NOT EXISTS public.whatsapp_old_numbers (
  number TEXT PRIMARY KEY CHECK (number ~ '^\+[1-9][0-9]{7,14}$'),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  since TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.whatsapp_old_numbers IS 'Numbers a company used before (tenants.whatsapp_number then). A message to one is still that company''s. Kept by a trigger on tenants; service role only.';
CREATE INDEX IF NOT EXISTS whatsapp_old_numbers_tenant ON public.whatsapp_old_numbers (tenant_id);

ALTER TABLE public.whatsapp_old_numbers ENABLE ROW LEVEL SECURITY;
-- No policy on purpose: whoever could write here would receive another company's customers.
REVOKE ALL ON public.whatsapp_old_numbers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_old_numbers TO service_role;

CREATE OR REPLACE FUNCTION public.keep_old_whatsapp_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.whatsapp_number IS NOT DISTINCT FROM NEW.whatsapp_number THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.whatsapp_number IS NOT NULL THEN
    INSERT INTO whatsapp_old_numbers (number, tenant_id) VALUES (OLD.whatsapp_number, NEW.id)
    ON CONFLICT (number) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, since = now();
  END IF;
  -- Somebody's number now: nobody's old one.
  DELETE FROM whatsapp_old_numbers WHERE number = NEW.whatsapp_number;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_old_whatsapp_number() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_keep_old_whatsapp_number ON public.tenants;
CREATE TRIGGER trg_keep_old_whatsapp_number
  AFTER INSERT OR UPDATE OF whatsapp_number ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.keep_old_whatsapp_number();

COMMIT;

NOTIFY pgrst, 'reload schema';
