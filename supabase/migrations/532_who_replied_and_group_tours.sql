-- ============================================================================
-- 532: who handled a conversation, and the automatic group-tours answer
-- ============================================================================
-- 1. conversation_activity (claimed, assigned, replied…) has only ever been
--    written for WhatsApp chats, but its foreign key and its policy pointed at
--    email_conversations (migration 231). Every insert was refused, and the
--    callers ignored the error: the table has no rows. It now points at the
--    table it is about.
-- 2. The Copilot may answer a customer who asks for a group day tour by
--    itself, pointing them to the company's group departures website. Off until
--    an admin switches it on. copilot_auto_replies keeps one row per
--    conversation: the claim that stops a second answer, and the record of
--    what was sent.
-- ============================================================================

BEGIN;

-- ---------- 1. The WhatsApp activity log ----------

ALTER TABLE public.conversation_activity
  DROP CONSTRAINT IF EXISTS conversation_activity_conversation_id_fkey;
ALTER TABLE public.conversation_activity
  ADD CONSTRAINT conversation_activity_conversation_id_fkey
  FOREIGN KEY (conversation_id) REFERENCES public.whatsapp_conversations(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS conv_activity_tenant_all ON public.conversation_activity;
CREATE POLICY conv_activity_tenant_all ON public.conversation_activity
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.whatsapp_conversations c
                 WHERE c.id = conversation_activity.conversation_id
                   AND c.tenant_id = get_user_tenant_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.whatsapp_conversations c
                      WHERE c.id = conversation_activity.conversation_id
                        AND c.tenant_id = get_user_tenant_id()));

-- ---------- 2. The group-tours answer ----------

ALTER TABLE public.tenant_features
  ADD COLUMN IF NOT EXISTS group_tours_reply_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS group_tours_url TEXT,
  ADD COLUMN IF NOT EXISTS group_tours_message TEXT;

COMMENT ON COLUMN public.tenant_features.group_tours_reply_enabled IS
  'The Copilot SENDS an answer, unreviewed, to customers asking for a group day tour.';
COMMENT ON COLUMN public.tenant_features.group_tours_message IS
  'What that answer says, in the company''s words; NULL = the built-in text (lib/group-tours/reply.ts).';

CREATE TABLE IF NOT EXISTS public.copilot_auto_replies (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  kind               TEXT NOT NULL CHECK (kind IN ('group_tours')),
  channel            TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  -- whatsapp_conversations.id or unified_conversations.id, by channel.
  conversation_id    UUID NOT NULL,
  -- The customer's message it answers: the provider's id.
  source_message_id  TEXT,
  -- The answer: the provider's id, set once it has gone.
  sent_message_id    TEXT,
  reply_body         TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- One automatic answer per conversation, however many messages or mailbox
  -- syncs arrive together.
  UNIQUE (tenant_id, kind, channel, conversation_id)
);

CREATE INDEX IF NOT EXISTS idx_copilot_auto_replies_sent
  ON public.copilot_auto_replies (tenant_id, sent_message_id);

ALTER TABLE public.copilot_auto_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS copilot_auto_replies_select ON public.copilot_auto_replies;
CREATE POLICY copilot_auto_replies_select ON public.copilot_auto_replies
  FOR SELECT USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS copilot_auto_replies_service_role ON public.copilot_auto_replies;
CREATE POLICY copilot_auto_replies_service_role ON public.copilot_auto_replies
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Only the server writes it.
REVOKE INSERT, UPDATE, DELETE ON public.copilot_auto_replies FROM anon, authenticated;
GRANT ALL ON public.copilot_auto_replies TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
