-- ============================================
-- 565: the website chat, in the inbox
-- ============================================
-- Owner, 2026-12-28 (docs/plans/CONVERSATIONAL-CRM.md, phase 8). A visitor
-- chatting on the company's website with the concierge reached the team only
-- with a full name, an email, a phone number and trip details, and nobody
-- could answer in the chat. Now:
--   8.1  the chat comes here as soon as they leave an email OR a phone number;
--   8.2  the team reads and answers it in the inbox. The answer shows in the
--        chat; when they have left the page it goes by email, else WhatsApp;
--   8.3  once a person has answered, the AI is quiet until it is handed back.
--
-- The website calls this app (POST /api/webhooks/website-chat, signed) with
-- what was said, and gets the team's answers and who is answering (mode) back.
-- Everything is written by the service role; staff read, and mark as read.

BEGIN;

CREATE TABLE IF NOT EXISTS public.website_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  site_conversation_id text NOT NULL CHECK (length(site_conversation_id) BETWEEN 1 AND 100),
  brand text,
  unified_conversation_id uuid REFERENCES public.unified_conversations(id) ON DELETE SET NULL,
  visitor_name text,
  visitor_email text,
  visitor_phone text,
  language text,
  mode text NOT NULL DEFAULT 'ai' CHECK (mode IN ('ai', 'team')),
  mode_changed_at timestamptz,
  mode_changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  wants_person_at timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, site_conversation_id)
);
COMMENT ON COLUMN public.website_chats.mode IS 'Who answers: ai (the website''s concierge) or team. A reply from the inbox makes it team; only a person makes it ai again.';
COMMENT ON COLUMN public.website_chats.last_seen_at IS 'When the visitor last had the chat on screen.';
CREATE INDEX IF NOT EXISTS idx_website_chats_conversation ON public.website_chats (unified_conversation_id);

CREATE TABLE IF NOT EXISTS public.website_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  chat_id uuid NOT NULL REFERENCES public.website_chats(id) ON DELETE CASCADE,
  site_message_id text,
  author text NOT NULL CHECK (author IN ('visitor', 'ai', 'team')),
  direction text NOT NULL GENERATED ALWAYS AS (CASE WHEN author = 'visitor' THEN 'inbound' ELSE 'outbound' END) STORED,
  content text NOT NULL,
  sender_name text,
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  delivered_at timestamptz,
  away_at timestamptz,
  away_channel text CHECK (away_channel IN ('email', 'whatsapp', 'none')),
  away_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chat_id, site_message_id),
  -- What the website said has the website's id; what the team said has none.
  CHECK ((author = 'team') = (site_message_id IS NULL))
);
COMMENT ON COLUMN public.website_chat_messages.delivered_at IS 'Team answers: when the website said it has it.';
COMMENT ON COLUMN public.website_chat_messages.away_at IS 'Team answers: when it was taken to be sent outside the chat, because they had left the page. away_channel says how it went; none: it waits in the chat (away_error).';
CREATE INDEX IF NOT EXISTS idx_website_chat_messages_chat ON public.website_chat_messages (chat_id, created_at);
CREATE INDEX IF NOT EXISTS idx_website_chat_messages_tenant ON public.website_chat_messages (tenant_id);
CREATE INDEX IF NOT EXISTS idx_website_chat_messages_waiting ON public.website_chat_messages (created_at)
  WHERE author = 'team' AND delivered_at IS NULL AND away_at IS NULL;

ALTER TABLE public.website_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_chat_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.website_chats, public.website_chat_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.website_chats, public.website_chat_messages TO authenticated;
GRANT UPDATE (is_read) ON public.website_chat_messages TO authenticated;
GRANT ALL ON public.website_chats, public.website_chat_messages TO service_role;

DROP POLICY IF EXISTS website_chats_read ON public.website_chats;
CREATE POLICY website_chats_read ON public.website_chats FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS website_chat_messages_read ON public.website_chat_messages;
CREATE POLICY website_chat_messages_read ON public.website_chat_messages FOR SELECT TO authenticated USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS website_chat_messages_mark_read ON public.website_chat_messages;
CREATE POLICY website_chat_messages_mark_read ON public.website_chat_messages FOR UPDATE TO authenticated
  USING (tenant_id = get_user_tenant_id() AND member_can_write(tenant_id))
  WITH CHECK (tenant_id = get_user_tenant_id() AND member_can_write(tenant_id));
DROP POLICY IF EXISTS website_chats_service ON public.website_chats;
CREATE POLICY website_chats_service ON public.website_chats FOR ALL TO service_role USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS website_chat_messages_service ON public.website_chat_messages;
CREATE POLICY website_chat_messages_service ON public.website_chat_messages FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ------------------------------------------------ the inbox reads it (as 564)

DROP VIEW IF EXISTS public.unified_messages;
CREATE VIEW public.unified_messages AS
SELECT 'whatsapp'::text AS channel,
   wm.id,
   wm.tenant_id,
   uc.id AS unified_conversation_id,
   wc.phone_number AS contact_identifier,
   wm.message_text AS content,
   NULL::text AS subject,
   wm.direction,
   wm.media_url,
   wm.media_type,
   wm.status,
   wm.sent_at AS message_at,
       CASE
           WHEN wm.status::text = 'read'::text THEN true
           ELSE false
       END AS is_read,
   wm.created_at
  FROM whatsapp_messages wm
    JOIN whatsapp_conversations wc ON wm.conversation_id = wc.id
    LEFT JOIN unified_conversations uc ON uc.whatsapp_conversation_id = wc.id
UNION ALL
SELECT 'email'::text AS channel,
   em.id,
   em.tenant_id,
   em.unified_conversation_id,
       CASE
           WHEN em.direction::text = 'inbound'::text THEN em.from_email
           ELSE em.to_email
       END AS contact_identifier,
   COALESCE(em.body_text, em.snippet) AS content,
   em.subject,
   em.direction,
   NULL::text AS media_url,
   NULL::text AS media_type,
       CASE
           WHEN em.is_read THEN 'read'::text
           ELSE 'delivered'::text
       END AS status,
   em.sent_at AS message_at,
   em.is_read,
   em.created_at
  FROM email_messages em
UNION ALL
SELECT 'trip'::text AS channel,
   tm.id,
   tm.tenant_id,
   tm.unified_conversation_id,
   tm.sender_name AS contact_identifier,
   tm.content,
   NULL::text AS subject,
   tm.direction,
   NULL::text AS media_url,
   NULL::text AS media_type,
       CASE
           WHEN tm.is_read THEN 'read'::text
           ELSE 'delivered'::text
       END AS status,
   tm.created_at AS message_at,
   tm.is_read,
   tm.created_at
  FROM trip_messages tm
UNION ALL
-- What the AI said has the status 'ai': it is not the team's answer.
SELECT 'website'::text AS channel,
   sm.id,
   sm.tenant_id,
   ch.unified_conversation_id,
   COALESCE(sm.sender_name, ch.visitor_name, ch.visitor_email, ch.visitor_phone) AS contact_identifier,
   sm.content,
   NULL::text AS subject,
   sm.direction::varchar(10) AS direction,
   NULL::text AS media_url,
   NULL::text AS media_type,
       CASE
           WHEN sm.author = 'ai' THEN 'ai'::text
           WHEN sm.author = 'visitor' THEN CASE WHEN sm.is_read THEN 'read'::text ELSE 'delivered'::text END
           WHEN sm.delivered_at IS NOT NULL OR sm.away_channel IN ('email', 'whatsapp') THEN 'delivered'::text
           ELSE 'sent'::text
       END AS status,
   sm.created_at AS message_at,
   sm.is_read,
   sm.created_at
  FROM website_chat_messages sm
    JOIN website_chats ch ON ch.id = sm.chat_id;

ALTER VIEW public.unified_messages SET (security_invoker = true);
REVOKE ALL ON public.unified_messages FROM PUBLIC, anon;
GRANT ALL ON public.unified_messages TO authenticated, service_role;

-- 366, with the website chat. The AI's answers count as messages, but not as
-- an answer from us: somebody who left their email is waiting for a person.
CREATE OR REPLACE FUNCTION public.update_unified_conversation_stats(p_unified_id UUID)
RETURNS VOID AS $$
DECLARE
  v_total INTEGER := 0;
  v_unread INTEGER := 0;
  v_last_at TIMESTAMPTZ;
  v_last_preview TEXT;
  v_last_channel VARCHAR(20);
  v_last_inbound TIMESTAMPTZ;
  v_last_outbound TIMESTAMPTZ;
  v_awaiting TIMESTAMPTZ;
BEGIN
  SELECT
    COUNT(*),
    COALESCE(SUM(CASE WHEN wm.status != 'read' AND wm.direction = 'inbound' THEN 1 ELSE 0 END), 0),
    MAX(wm.sent_at)
  INTO v_total, v_unread, v_last_at
  FROM whatsapp_messages wm
  JOIN whatsapp_conversations wc ON wm.conversation_id = wc.id
  JOIN unified_conversations uc ON uc.whatsapp_conversation_id = wc.id
  WHERE uc.id = p_unified_id;

  SELECT
    v_total + COUNT(*),
    v_unread + COALESCE(SUM(CASE WHEN NOT em.is_read AND em.direction = 'inbound' THEN 1 ELSE 0 END), 0),
    GREATEST(v_last_at, MAX(em.sent_at))
  INTO v_total, v_unread, v_last_at
  FROM email_messages em
  WHERE em.unified_conversation_id = p_unified_id;

  SELECT
    v_total + COUNT(*),
    v_unread + COALESCE(SUM(CASE WHEN NOT tm.is_read AND tm.direction = 'inbound' THEN 1 ELSE 0 END), 0),
    GREATEST(v_last_at, MAX(tm.created_at))
  INTO v_total, v_unread, v_last_at
  FROM trip_messages tm
  WHERE tm.unified_conversation_id = p_unified_id;

  SELECT
    v_total + COUNT(*),
    v_unread + COALESCE(SUM(CASE WHEN NOT sm.is_read AND sm.direction = 'inbound' THEN 1 ELSE 0 END), 0),
    GREATEST(v_last_at, MAX(sm.created_at))
  INTO v_total, v_unread, v_last_at
  FROM website_chat_messages sm
  JOIN website_chats ch ON ch.id = sm.chat_id
  WHERE ch.unified_conversation_id = p_unified_id;

  SELECT um.content, um.channel INTO v_last_preview, v_last_channel
  FROM unified_messages um
  WHERE um.unified_conversation_id = p_unified_id
  ORDER BY um.message_at DESC
  LIMIT 1;

  -- Who spoke last, across every channel this conversation carries.
  SELECT
    MAX(um.message_at) FILTER (WHERE um.direction = 'inbound'),
    MAX(um.message_at) FILTER (WHERE um.direction = 'outbound')
  INTO v_last_inbound, v_last_outbound
  FROM unified_messages um
  WHERE um.unified_conversation_id = p_unified_id
    AND NOT (um.channel = 'website' AND um.status = 'ai');

  -- The FIRST unanswered message, not the newest: a customer who writes three
  -- times while waiting has been waiting since the first of them.
  SELECT MIN(um.message_at)
  INTO v_awaiting
  FROM unified_messages um
  WHERE um.unified_conversation_id = p_unified_id
    AND um.direction = 'inbound'
    AND (v_last_outbound IS NULL OR um.message_at > v_last_outbound);

  UPDATE unified_conversations
  SET
    total_messages = COALESCE(v_total, 0),
    unread_messages = COALESCE(v_unread, 0),
    last_message_at = v_last_at,
    last_message_preview = LEFT(v_last_preview, 100),
    last_message_channel = v_last_channel,
    last_inbound_at = v_last_inbound,
    last_outbound_at = v_last_outbound,
    awaiting_reply_since = v_awaiting,
    updated_at = NOW()
  WHERE id = p_unified_id;
END;
$$ LANGUAGE plpgsql;

-- Once per write, not once per message: the first call brings the whole chat.
CREATE OR REPLACE FUNCTION public.website_messages_changed()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  FOR v_id IN SELECT DISTINCT ch.unified_conversation_id FROM changed c JOIN website_chats ch ON ch.id = c.chat_id
               WHERE ch.unified_conversation_id IS NOT NULL LOOP
    PERFORM update_unified_conversation_stats(v_id);
  END LOOP;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS website_messages_added ON public.website_chat_messages;
CREATE TRIGGER website_messages_added AFTER INSERT ON public.website_chat_messages
  REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION public.website_messages_changed();
DROP TRIGGER IF EXISTS website_messages_updated ON public.website_chat_messages;
CREATE TRIGGER website_messages_updated AFTER UPDATE ON public.website_chat_messages
  REFERENCING NEW TABLE AS changed FOR EACH STATEMENT EXECUTE FUNCTION public.website_messages_changed();

-- ----------------------------------------------------- the sales board counts it

/* 507, with the website chat among the messages. */
CREATE OR REPLACE FUNCTION public.sales_asked_at(p_client_id uuid, p_filed_at timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(
    (SELECT min(e.created_at) FROM publish_enquiries e WHERE e.client_id = c.id AND c.client_source = 'website'),
    (SELECT min(b.received_at) FROM concierge_briefs b WHERE b.client_id = c.id AND c.client_source = 'concierge'),
    (SELECT min(m.message_at) FROM unified_conversations u
       JOIN unified_messages m ON m.unified_conversation_id = u.id
      WHERE u.client_id = c.id AND m.direction = 'inbound' AND m.channel IN ('email', 'whatsapp', 'website')
        AND m.message_at BETWEEN p_filed_at - interval '14 days' AND p_filed_at + interval '1 hour'),
    p_filed_at)
    FROM clients c WHERE c.id = p_client_id
$$;

/* 556: our first answer about this request, by a person. */
CREATE OR REPLACE FUNCTION public.request_first_reply(p_case_id uuid)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT min(m.message_at) FROM sales_cases s
    JOIN unified_conversations u ON u.client_id = s.client_id
    JOIN unified_messages m ON m.unified_conversation_id = u.id
   WHERE s.id = p_case_id AND m.direction = 'outbound' AND m.channel IN ('email', 'whatsapp', 'website')
     AND m.status IS DISTINCT FROM 'failed' AND m.status IS DISTINCT FROM 'ai' AND m.message_at > s.opened_at
     AND request_of_message(u.id, m.message_at) = s.id
$$;

/* 556, with the website chat filed as what it is on the board: AI Concierge. */
CREATE OR REPLACE FUNCTION public.sales_on_conversation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_linked boolean := TG_OP = 'INSERT' OR NEW.client_id IS DISTINCT FROM OLD.client_id;
  v_new boolean;
  v_source text;
BEGIN
  IF v_linked AND TG_OP = 'UPDATE' OR (TG_OP = 'INSERT' AND NEW.client_id IS NOT NULL) THEN
    PERFORM file_conversation_requests(NEW.id);
  END IF;
  IF NEW.client_id IS NULL THEN
    RETURN NULL;
  END IF;
  -- Old mail arriving with a first sync is not somebody writing today.
  IF NEW.last_inbound_at > now() - interval '14 days'
     AND (v_linked OR OLD.last_inbound_at IS NULL OR NEW.last_inbound_at > OLD.last_inbound_at) THEN
    -- Someone filed this moment keeps the source they were filed with.
    SELECT c.created_at > now() - interval '1 hour', c.client_source INTO v_new, v_source FROM clients c WHERE c.id = NEW.client_id;
    PERFORM file_message_request(NEW.id,
      CASE WHEN v_new AND sales_source(v_source) <> 'direct' THEN v_source
           WHEN NEW.last_message_channel = 'website' THEN 'concierge'
           ELSE NEW.last_message_channel END,
      NEW.last_inbound_at,
      CASE WHEN EXISTS (SELECT 1 FROM sales_cases s WHERE s.client_id = NEW.client_id) THEN NEW.last_inbound_at
           WHEN v_new THEN sales_asked_at(NEW.client_id, now())
           ELSE coalesce(NEW.awaiting_reply_since, NEW.last_inbound_at) END);
  END IF;
  IF NEW.last_outbound_at IS NOT NULL AND (v_linked OR NEW.last_outbound_at IS DISTINCT FROM OLD.last_outbound_at) THEN
    PERFORM sales_refresh_first_reply(NEW.client_id);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'sales case for conversation %: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;

-- --------------------------------------------- answers to somebody who has left

/* The team's answers to send outside the chat, each given out once: they had
   left the page (nothing from it for 45 seconds), or the website did not take
   the answer within five minutes.
     p_message_id  this one, now
     NULL          all that waited a minute, the oldest first */
CREATE OR REPLACE FUNCTION public.claim_away_replies(p_message_id uuid DEFAULT NULL, p_limit integer DEFAULT 10)
RETURNS TABLE (id uuid, tenant_id uuid, content text, sender_name text, visitor_name text, visitor_email text, visitor_phone text, language text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT m.id FROM website_chat_messages m JOIN website_chats c ON c.id = m.chat_id
     WHERE m.author = 'team' AND m.delivered_at IS NULL AND m.away_at IS NULL
       AND (m.id = p_message_id OR (p_message_id IS NULL AND m.created_at < now() - interval '1 minute'))
       AND (c.last_seen_at IS NULL OR c.last_seen_at < now() - interval '45 seconds' OR m.created_at < now() - interval '5 minutes')
     ORDER BY m.created_at LIMIT p_limit
       FOR UPDATE OF m SKIP LOCKED
  ), taken AS (
    UPDATE website_chat_messages m SET away_at = now() FROM due WHERE m.id = due.id
    RETURNING m.id, m.tenant_id, m.chat_id, m.content, m.sender_name, m.created_at
  )
  SELECT t.id, t.tenant_id, t.content, t.sender_name, c.visitor_name, c.visitor_email, c.visitor_phone, c.language
    FROM taken t JOIN website_chats c ON c.id = t.chat_id ORDER BY t.created_at
$$;
REVOKE ALL ON FUNCTION public.claim_away_replies(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_away_replies(uuid, integer) TO service_role;
REVOKE ALL ON FUNCTION public.website_messages_changed() FROM PUBLIC, anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
