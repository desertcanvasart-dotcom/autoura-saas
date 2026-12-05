-- ============================================================================
-- 486 — An inbox conversation keeps up with its WhatsApp thread's client
-- ============================================================================
-- unified_conversations takes its client from the WhatsApp conversation only
-- when the WhatsApp conversation is created (sync_whatsapp_to_unified). When
-- the client is linked later (the WhatsApp webhook files an unknown number as
-- a new lead on its next message) only whatsapp_conversations.client_id was
-- set, so the inbox conversation, GET /api/v1/conversations and
-- message.received events said "no client". Found by the live events check,
-- 2026-12-02: 6 of 93 inbox conversations.
--
-- Now linking a client to a WhatsApp conversation links the inbox
-- conversation too, unless that already names a different client. The 6 are
-- filled in.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.sync_whatsapp_client_to_unified()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NOT NULL AND NEW.client_id IS DISTINCT FROM OLD.client_id THEN
    UPDATE unified_conversations
       SET client_id = NEW.client_id, updated_at = now()
     WHERE whatsapp_conversation_id = NEW.id
       AND tenant_id = NEW.tenant_id
       AND (client_id IS NULL OR client_id = OLD.client_id);
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_whatsapp_client_to_unified() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_whatsapp_client_to_unified ON public.whatsapp_conversations;
CREATE TRIGGER trg_sync_whatsapp_client_to_unified
  AFTER UPDATE OF client_id ON public.whatsapp_conversations
  FOR EACH ROW EXECUTE FUNCTION public.sync_whatsapp_client_to_unified();

-- The conversations that missed it.
UPDATE public.unified_conversations u
   SET client_id = w.client_id, updated_at = now()
  FROM public.whatsapp_conversations w
 WHERE w.id = u.whatsapp_conversation_id
   AND w.tenant_id = u.tenant_id
   AND u.client_id IS NULL
   AND w.client_id IS NOT NULL;

COMMIT;
