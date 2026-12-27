-- ============================================================================
-- 559: a voice note from a company's own number can be stored
-- ============================================================================
-- whatsapp_messages.media_type was varchar(20). Meta names a voice note
-- "audio/ogg; codecs=opus" (22 characters), and a Word file has 71, so
-- storing the message failed and the webhook answered 500. Twilio sends the
-- short "audio/ogg", which is why it only shows on Meta numbers.
--
-- A column a view reads cannot change its type, so unified_messages is
-- dropped and made again exactly as in 292, with its security settings.
-- Nothing depends on the view except functions that look it up by name.
-- Widening rewrites no rows. Old code keeps working. Idempotent.
-- ============================================================================

BEGIN;
SET LOCAL lock_timeout = '5s';

DROP VIEW IF EXISTS public.unified_messages;
ALTER TABLE public.whatsapp_messages ALTER COLUMN media_type TYPE text;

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

COMMIT;

NOTIFY pgrst, 'reload schema';
