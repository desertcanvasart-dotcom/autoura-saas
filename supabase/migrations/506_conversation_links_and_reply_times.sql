-- ============================================================================
-- 506: every conversation finds its client, and how fast leads are answered
-- (docs/plans/SALES-BOARD.md, stage A; owner, 2026-12-07)
-- ============================================================================
-- Email sync opens an inbox conversation without looking the sender up, and
-- the lead step then skips people who are already clients. So a website lead
-- (filed as a client by the form, minutes before the email arrives) never got
-- their conversation: 25 of Travel2Egypt's 34. Other paths that open a
-- conversation, or file a client later, could miss each other the same way.
--
-- 1. The database links them, whichever comes first: a new conversation takes
--    the client with its email (any case) or phone (digits only); a new client,
--    or one whose email or phone changed, takes the conversations waiting for
--    them. Only on a SINGLE match, only where no client is set, only within
--    the company. A link made or removed by hand is never redone by an
--    ordinary save.
-- 2. The conversations that missed their client are filled in.
-- 3. lead_reply_times(): when each lead asked and when we first answered.
-- 4. publish_enquiries keeps the visitor's first page and the site they came
--    from (landing_url is the page the form was SENT from).
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------- 1. linking

CREATE OR REPLACE FUNCTION public.contact_digits(p_phone text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  -- Under 8 digits is an extension or a typo, not a number to match people on.
  SELECT CASE WHEN length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 8
              THEN regexp_replace(p_phone, '\D', '', 'g') END
$$;

/* The company's one client with this email or phone; NULL when none or several. */
CREATE OR REPLACE FUNCTION public.client_for_contact(p_tenant_id uuid, p_email text, p_phone text)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN count(*) = 1 THEN (array_agg(c.id))[1] END
    FROM clients c
   WHERE c.tenant_id = p_tenant_id
     AND (   lower(trim(c.email)) = nullif(lower(trim(p_email)), '')
          OR contact_digits(c.phone) = contact_digits(p_phone)
          OR contact_digits(c.whatsapp) = contact_digits(p_phone))
$$;

CREATE OR REPLACE FUNCTION public.link_conversation_to_client()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NULL
     AND (TG_OP = 'INSERT'
          OR NEW.contact_email IS DISTINCT FROM OLD.contact_email
          OR NEW.contact_phone IS DISTINCT FROM OLD.contact_phone) THEN
    NEW.client_id := client_for_contact(NEW.tenant_id, NEW.contact_email, NEW.contact_phone);
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.link_client_to_conversations()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.email IS NOT DISTINCT FROM OLD.email
     AND NEW.phone IS NOT DISTINCT FROM OLD.phone
     AND NEW.whatsapp IS NOT DISTINCT FROM OLD.whatsapp THEN
    RETURN NULL;
  END IF;
  UPDATE unified_conversations u
     SET client_id = NEW.id
   WHERE u.tenant_id = NEW.tenant_id
     AND u.client_id IS NULL
     AND (   lower(trim(u.contact_email)) = nullif(lower(trim(NEW.email)), '')
          OR contact_digits(u.contact_phone) IN (contact_digits(NEW.phone), contact_digits(NEW.whatsapp)))
     AND client_for_contact(u.tenant_id, u.contact_email, u.contact_phone) = NEW.id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.client_for_contact(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.link_conversation_to_client() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.link_client_to_conversations() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_link_conversation_to_client ON public.unified_conversations;
CREATE TRIGGER trg_link_conversation_to_client
  BEFORE INSERT OR UPDATE OF contact_email, contact_phone ON public.unified_conversations
  FOR EACH ROW EXECUTE FUNCTION public.link_conversation_to_client();

DROP TRIGGER IF EXISTS trg_link_client_to_conversations ON public.clients;
CREATE TRIGGER trg_link_client_to_conversations
  AFTER INSERT OR UPDATE OF email, phone, whatsapp ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.link_client_to_conversations();

-- ------------------------------------------------- 2. the ones that missed it

UPDATE public.unified_conversations u
   SET client_id = public.client_for_contact(u.tenant_id, u.contact_email, u.contact_phone)
 WHERE u.client_id IS NULL
   AND public.client_for_contact(u.tenant_id, u.contact_email, u.contact_phone) IS NOT NULL;

-- ------------------------------------------------- 4. where the visitor came from

ALTER TABLE public.publish_enquiries
  ADD COLUMN IF NOT EXISTS first_page text,
  ADD COLUMN IF NOT EXISTS referrer_domain text;
COMMENT ON COLUMN public.publish_enquiries.landing_url IS 'The page the enquiry was sent from.';
COMMENT ON COLUMN public.publish_enquiries.first_page IS 'The first page of that visit (path).';
COMMENT ON COLUMN public.publish_enquiries.referrer_domain IS 'The site the visitor came from.';

-- ---------------------------------------------------------------- 3. replies

/* One row per lead who asked since p_from: when they asked, when we first
   answered (NULL: not yet). They asked when they sent the form (website), when
   the concierge filed the brief, else with their first message. An answer is
   any later message we sent by email or WhatsApp that did not fail. Someone we
   wrote to first was not waiting for us, and blocked people are left out.
   SECURITY INVOKER: the caller's row-level security applies. */
CREATE OR REPLACE FUNCTION public.lead_reply_times(p_tenant_id uuid, p_from timestamptz)
RETURNS TABLE (client_id uuid, client_name text, source text, asked_at timestamptz, replied_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH lead AS (
    SELECT c.id, c.full_name, c.client_source
      FROM clients c
     WHERE c.tenant_id = p_tenant_id
       AND c.client_source IN ('website', 'email', 'whatsapp', 'concierge')
       AND c.status IS DISTINCT FROM 'blocked'
       -- A lead is filed as they ask, or soon after: never long before.
       AND c.created_at >= p_from - interval '1 day'
  ), msg AS (
    SELECT u.client_id, m.direction::text AS direction, m.message_at
      FROM lead l
      JOIN unified_conversations u ON u.client_id = l.id AND u.tenant_id = p_tenant_id
      JOIN unified_messages m ON m.unified_conversation_id = u.id
     WHERE m.channel IN ('email', 'whatsapp')
       AND (m.direction = 'inbound' OR m.status IS DISTINCT FROM 'failed')
  ), asked AS (
    SELECT l.id, l.full_name, l.client_source,
           coalesce(
             CASE l.client_source
               WHEN 'website' THEN (SELECT min(e.created_at) FROM publish_enquiries e WHERE e.client_id = l.id AND e.tenant_id = p_tenant_id)
               WHEN 'concierge' THEN (SELECT min(b.received_at) FROM concierge_briefs b WHERE b.client_id = l.id AND b.tenant_id = p_tenant_id)
             END,
             (SELECT min(m.message_at) FROM msg m WHERE m.client_id = l.id AND m.direction = 'inbound')
           ) AS at
      FROM lead l
  )
  SELECT a.id, a.full_name::text, a.client_source::text, a.at,
         (SELECT min(m.message_at) FROM msg m WHERE m.client_id = a.id AND m.direction = 'outbound' AND m.message_at > a.at)
    FROM asked a
   WHERE a.at >= p_from
     AND (a.client_source IN ('website', 'concierge')
          OR NOT EXISTS (SELECT 1 FROM msg m WHERE m.client_id = a.id AND m.direction = 'outbound' AND m.message_at <= a.at))
$$;
REVOKE ALL ON FUNCTION public.lead_reply_times(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.lead_reply_times(uuid, timestamptz) TO authenticated, service_role;

COMMIT;
