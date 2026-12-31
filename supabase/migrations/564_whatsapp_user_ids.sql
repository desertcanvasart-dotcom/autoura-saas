-- ============================================================================
-- 564: people who write on WhatsApp without a phone number
-- ============================================================================
-- Somebody with a WhatsApp username may write to a business without their
-- number: Meta then sends only an ID for that person ("EG.1349…"). The ID
-- stands where the number would (whatsapp_conversations.phone_number), until
-- a message brings the number; the same chat then takes it.
--
-- Old code keeps working: nothing changes for a phone number.

BEGIN;

/* A WhatsApp ID, not a phone number: country code, a period, up to 128 letters
   and digits. */
CREATE OR REPLACE FUNCTION public.is_whatsapp_user_id(p text)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT coalesce(p ~ '^[A-Z]{2}(\.ENT)?\.[A-Za-z0-9]{1,128}$', false)
$$;

/* One spelling for who a chat is with: the ID, or "+" and the number's digits. */
CREATE OR REPLACE FUNCTION public.whatsapp_address(p text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT CASE WHEN public.is_whatsapp_user_id(p) THEN p ELSE '+' || regexp_replace(coalesce(p, ''), '\D', '', 'g') END
$$;

/* The digits of an ID are not a phone number to match people on. */
CREATE OR REPLACE FUNCTION public.contact_digits(p_phone text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  -- Under 8 digits is an extension or a typo, not a number to match people on.
  SELECT CASE WHEN NOT public.is_whatsapp_user_id(p_phone) AND length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 8
              THEN regexp_replace(p_phone, '\D', '', 'g') END
$$;

-- Room for the longest ID. The view reads the column, so it is made again, as in 559.
DROP VIEW IF EXISTS public.unified_messages;
ALTER TABLE public.whatsapp_conversations ALTER COLUMN phone_number TYPE varchar(140);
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
  FROM trip_messages tm;

ALTER VIEW public.unified_messages SET (security_invoker = true);
REVOKE ALL ON public.unified_messages FROM PUBLIC, anon;
GRANT ALL ON public.unified_messages TO authenticated, service_role;

DROP TRIGGER IF EXISTS trg_link_conversation_to_client ON public.unified_conversations;
ALTER TABLE public.unified_conversations ALTER COLUMN contact_phone TYPE varchar(140);
CREATE TRIGGER trg_link_conversation_to_client BEFORE INSERT OR UPDATE OF contact_email, contact_phone ON public.unified_conversations
  FOR EACH ROW EXECUTE FUNCTION public.link_conversation_to_client();

ALTER TABLE public.whatsapp_conversations
  ADD COLUMN IF NOT EXISTS wa_user_id text,
  ADD COLUMN IF NOT EXISTS wa_username text;
COMMENT ON COLUMN public.whatsapp_conversations.wa_user_id IS 'Meta''s ID for this person with this company, kept beside the number so a later message without one finds the same chat.';
CREATE INDEX IF NOT EXISTS idx_whatsapp_conversations_user_id ON public.whatsapp_conversations (tenant_id, wa_user_id) WHERE wa_user_id IS NOT NULL;

ALTER TABLE public.whatsapp_blocked_numbers DROP CONSTRAINT IF EXISTS whatsapp_blocked_numbers_phone_number_check;
ALTER TABLE public.whatsapp_blocked_numbers ADD CONSTRAINT whatsapp_blocked_numbers_phone_number_check
  CHECK (phone_number ~ '^\+[1-9][0-9]{7,14}$' OR public.is_whatsapp_user_id(phone_number));

/* Who a message is from: what to file it under. p_user_id: Meta's ID; p_phone:
   the number, when the message brought one.
     no number  the number this ID is known by here, else the ID itself
     a number   the ID's own chat, its client, STOP and block take the number */
CREATE OR REPLACE FUNCTION public.whatsapp_sender(p_tenant_id uuid, p_user_id text, p_phone text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_phone text := whatsapp_address(nullif(p_phone, ''));
  v_chat whatsapp_conversations;
BEGIN
  IF NOT is_whatsapp_user_id(p_user_id) THEN
    RAISE EXCEPTION 'not a WhatsApp user ID';
  END IF;
  -- Two messages of one person at once are read one after the other.
  PERFORM pg_advisory_xact_lock(hashtextextended('wa-user:' || p_tenant_id::text || p_user_id, 0));

  IF v_phone = '+' THEN
    RETURN coalesce((SELECT whatsapp_address(c.phone_number) FROM whatsapp_conversations c
                      WHERE c.tenant_id = p_tenant_id AND c.wa_user_id = p_user_id AND c.phone_number <> p_user_id
                      ORDER BY c.updated_at DESC LIMIT 1), p_user_id);
  END IF;

  SELECT * INTO v_chat FROM whatsapp_conversations c WHERE c.tenant_id = p_tenant_id AND c.phone_number = p_user_id;
  IF v_chat.id IS NOT NULL THEN
    -- Their number was not known: the client gets it, unless somebody typed one.
    UPDATE clients SET phone = v_phone, updated_at = now()
     WHERE id = v_chat.client_id AND tenant_id = p_tenant_id
       AND nullif(trim(phone), '') IS NULL AND nullif(trim(whatsapp), '') IS NULL;
    -- One chat per number: with one there already, the older chat stays as it is.
    IF NOT EXISTS (SELECT 1 FROM whatsapp_conversations c WHERE c.tenant_id = p_tenant_id AND c.phone_number IN (v_phone, substr(v_phone, 2))) THEN
      UPDATE whatsapp_conversations SET phone_number = v_phone WHERE id = v_chat.id;
      UPDATE unified_conversations u SET contact_phone = v_phone
       WHERE u.tenant_id = p_tenant_id AND u.whatsapp_conversation_id = v_chat.id
         AND NOT EXISTS (SELECT 1 FROM unified_conversations o WHERE o.tenant_id = p_tenant_id AND o.contact_phone = v_phone);
    END IF;
  END IF;
  UPDATE whatsapp_consent_events SET phone_number = v_phone WHERE tenant_id = p_tenant_id AND phone_number = p_user_id;
  UPDATE whatsapp_blocked_numbers b SET phone_number = v_phone
   WHERE b.tenant_id = p_tenant_id AND b.phone_number = p_user_id
     AND NOT EXISTS (SELECT 1 FROM whatsapp_blocked_numbers o WHERE o.tenant_id = p_tenant_id AND o.phone_number = v_phone);
  UPDATE whatsapp_conversations SET wa_user_id = p_user_id
   WHERE tenant_id = p_tenant_id AND phone_number IN (v_phone, substr(v_phone, 2)) AND wa_user_id IS DISTINCT FROM p_user_id;
  RETURN v_phone;
END;
$$;
REVOKE ALL ON FUNCTION public.whatsapp_sender(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_sender(uuid, text, text) TO service_role;

-- The two functions of 557, unchanged but for that one spelling.
CREATE OR REPLACE FUNCTION public.note_whatsapp_consent(p_tenant_id uuid, p_message_sid text, p_stop boolean, p_words text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_phone text;
  v_client uuid;
  v_at timestamptz;
  v_last whatsapp_consent_events;
BEGIN
  SELECT whatsapp_address(c.phone_number), c.client_id, coalesce(m.sent_at, m.created_at)
    INTO v_phone, v_client, v_at
    FROM whatsapp_messages m JOIN whatsapp_conversations c ON c.id = m.conversation_id AND c.tenant_id = m.tenant_id
   WHERE m.tenant_id = p_tenant_id AND m.message_sid = p_message_sid AND m.direction = 'inbound';
  -- Delivered twice, and filed under another company the first time.
  IF v_phone IS NULL THEN
    RETURN 'same';
  END IF;

  -- Two messages from one phone at once are read one after the other.
  PERFORM pg_advisory_xact_lock(hashtextextended('wa-consent:' || p_tenant_id::text || v_phone, 0));
  IF EXISTS (SELECT 1 FROM whatsapp_consent_events e WHERE e.tenant_id = p_tenant_id AND e.message_sid = p_message_sid) THEN
    RETURN 'same';
  END IF;
  SELECT * INTO v_last FROM whatsapp_consent_events e
   WHERE e.tenant_id = p_tenant_id AND e.phone_number = v_phone
   ORDER BY e.happened_at DESC, e.created_at DESC LIMIT 1;
  IF v_last.id IS NOT NULL AND (v_at < v_last.happened_at OR v_last.kind = CASE WHEN p_stop THEN 'opt_out' ELSE 'opt_in' END) THEN
    RETURN 'same';
  END IF;

  INSERT INTO whatsapp_consent_events (tenant_id, phone_number, client_id, kind, message_sid, words, happened_at)
  VALUES (p_tenant_id, v_phone, v_client, CASE WHEN p_stop THEN 'opt_out' ELSE 'opt_in' END, p_message_sid,
          CASE WHEN p_stop THEN left(p_words, 80) END, v_at);

  IF p_stop THEN
    -- Marketing and follow-up emails too (owner 2026-12-27). It stays on when
    -- they write again: a question about a trip does not ask for offers.
    UPDATE clients SET do_not_contact = true, do_not_contact_at = now(), updated_at = now()
     WHERE id = v_client AND tenant_id = p_tenant_id;
    RETURN 'stopped';
  END IF;
  RETURN CASE WHEN v_last.id IS NULL THEN 'first' ELSE 'resumed' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.whatsapp_send_state(p_tenant_id uuid, p_phone text, p_number text DEFAULT NULL, p_meta boolean DEFAULT NULL)
RETURNS TABLE (last_inbound_at timestamptz, elsewhere_at timestamptz, stopped_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH phone AS (SELECT whatsapp_address(p_phone) AS address),
  wrote AS (
    SELECT coalesce(m.sent_at, m.created_at) AS at,
           CASE WHEN p_number IS NULL THEN true
                WHEN m.business_number IS NOT NULL THEN m.business_number = p_number
                WHEN p_meta IS NULL THEN true
                ELSE coalesce(m.message_sid LIKE 'wamid%', false) = p_meta END AS here
      FROM whatsapp_conversations c JOIN whatsapp_messages m ON m.conversation_id = c.id, phone
     WHERE c.tenant_id = p_tenant_id AND m.tenant_id = p_tenant_id AND m.direction = 'inbound'
       AND c.phone_number IN (phone.address, ltrim(phone.address, '+')))
  SELECT
    (SELECT max(at) FROM wrote WHERE here),
    (SELECT max(at) FROM wrote WHERE NOT here),
    (SELECT CASE WHEN e.kind = 'opt_out' THEN e.happened_at END
       FROM whatsapp_consent_events e, phone
      WHERE e.tenant_id = p_tenant_id AND e.phone_number = phone.address
      ORDER BY e.happened_at DESC, e.created_at DESC LIMIT 1)
$$;

COMMIT;
