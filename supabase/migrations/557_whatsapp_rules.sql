-- ============================================================================
-- 557: WhatsApp's rules, kept in one place (docs/plans/CONVERSATIONAL-CRM.md,
--      phase 2)
-- ============================================================================
--   1. Who asked to stop, and who wrote to us: consent, with date and source.
--   2. What a send must know first: when they last wrote, and whether they
--      asked to stop.
--   3. A company's approved templates, by purpose and language, with
--      WhatsApp's verdict.
--   4. What each message sent was (reply or template, and Meta's category),
--      so a company's month can be counted.
--
-- Old code keeps working: nothing it reads or writes changes. The follow-up
-- templates in tenants.settings are copied, not moved.

BEGIN;

-- ---------------------------------------------------------------- 1. consent

CREATE TABLE IF NOT EXISTS public.whatsapp_consent_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- As the chats are keyed: "+" and digits.
  phone_number TEXT NOT NULL,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('opt_in', 'opt_out')),
  source TEXT NOT NULL DEFAULT 'customer_message' CHECK (source IN ('customer_message')),
  message_sid TEXT,
  -- The words that stopped it ("STOP"); never the text of another message.
  words TEXT,
  happened_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.whatsapp_consent_events IS 'Every time somebody agreed to WhatsApp messages from a company (they wrote to it) or asked it to stop. Added to, never changed; the latest one counts.';
CREATE INDEX IF NOT EXISTS whatsapp_consent_latest ON public.whatsapp_consent_events (tenant_id, phone_number, happened_at DESC, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_consent_message ON public.whatsapp_consent_events (tenant_id, message_sid) WHERE message_sid IS NOT NULL;
CREATE INDEX IF NOT EXISTS whatsapp_consent_client ON public.whatsapp_consent_events (client_id);

ALTER TABLE public.whatsapp_consent_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS whatsapp_consent_read ON public.whatsapp_consent_events;
CREATE POLICY whatsapp_consent_read ON public.whatsapp_consent_events FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.whatsapp_consent_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.whatsapp_consent_events TO authenticated;
GRANT SELECT, INSERT ON public.whatsapp_consent_events TO service_role;

/* What a stored incoming message says about consent. p_stop: its words ask us
   to stop (lib/whatsapp-stop-words). Returns what changed: 'stopped' (tell
   them once), 'resumed', 'first', or 'same'. The same message twice, or one
   older than what is known, changes nothing. */
CREATE OR REPLACE FUNCTION public.note_whatsapp_consent(p_tenant_id uuid, p_message_sid text, p_stop boolean, p_words text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_phone text;
  v_client uuid;
  v_at timestamptz;
  v_last whatsapp_consent_events;
BEGIN
  SELECT '+' || regexp_replace(c.phone_number, '\D', '', 'g'), c.client_id, coalesce(m.sent_at, m.created_at)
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
REVOKE ALL ON FUNCTION public.note_whatsapp_consent(uuid, text, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.note_whatsapp_consent(uuid, text, boolean, text) TO service_role;

-- Everybody who wrote before today: their first message, as their consent.
INSERT INTO public.whatsapp_consent_events (tenant_id, phone_number, client_id, kind, message_sid, happened_at)
SELECT DISTINCT ON (c.tenant_id, regexp_replace(c.phone_number, '\D', '', 'g'))
       c.tenant_id, '+' || regexp_replace(c.phone_number, '\D', '', 'g'), c.client_id, 'opt_in', m.message_sid, coalesce(m.sent_at, m.created_at)
  FROM public.whatsapp_messages m JOIN public.whatsapp_conversations c ON c.id = m.conversation_id AND c.tenant_id = m.tenant_id
 WHERE m.direction = 'inbound' AND coalesce(m.sent_at, m.created_at) IS NOT NULL AND regexp_replace(c.phone_number, '\D', '', 'g') <> ''
   AND NOT EXISTS (SELECT 1 FROM public.whatsapp_consent_events)
 ORDER BY c.tenant_id, regexp_replace(c.phone_number, '\D', '', 'g'), coalesce(m.sent_at, m.created_at), m.id;

-- -------------------------------------------------------- 2. before a message

-- The 24 hours run per number of ours: a customer who wrote to a company's old
-- number may not be written to freely from its new one.
ALTER TABLE public.whatsapp_messages ADD COLUMN IF NOT EXISTS business_number TEXT;
COMMENT ON COLUMN public.whatsapp_messages.business_number IS 'Incoming only: the company number it was written to, "+" and digits. Null: stored before this was kept.';

/* When this phone last wrote to the number the company sends from (p_number;
   p_meta: it is on Meta), when it last wrote to another number of the
   company, and since when it asked to stop (null: it did not, or it wrote
   again). A stop holds for every number. Without p_number, any number counts.
   A message stored without its number is told by its id: Meta's start with
   "wamid". Always one row. */
CREATE OR REPLACE FUNCTION public.whatsapp_send_state(p_tenant_id uuid, p_phone text, p_number text DEFAULT NULL, p_meta boolean DEFAULT NULL)
RETURNS TABLE (last_inbound_at timestamptz, elsewhere_at timestamptz, stopped_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH phone AS (SELECT regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') AS digits),
  wrote AS (
    SELECT coalesce(m.sent_at, m.created_at) AS at,
           CASE WHEN p_number IS NULL THEN true
                WHEN m.business_number IS NOT NULL THEN m.business_number = p_number
                WHEN p_meta IS NULL THEN true
                ELSE coalesce(m.message_sid LIKE 'wamid%', false) = p_meta END AS here
      FROM whatsapp_conversations c JOIN whatsapp_messages m ON m.conversation_id = c.id, phone
     WHERE c.tenant_id = p_tenant_id AND m.tenant_id = p_tenant_id AND m.direction = 'inbound'
       AND c.phone_number IN ('+' || phone.digits, phone.digits))
  SELECT
    (SELECT max(at) FROM wrote WHERE here),
    (SELECT max(at) FROM wrote WHERE NOT here),
    (SELECT CASE WHEN e.kind = 'opt_out' THEN e.happened_at END
       FROM whatsapp_consent_events e, phone
      WHERE e.tenant_id = p_tenant_id AND e.phone_number = '+' || phone.digits
      ORDER BY e.happened_at DESC, e.created_at DESC LIMIT 1)
$$;
REVOKE ALL ON FUNCTION public.whatsapp_send_state(uuid, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.whatsapp_send_state(uuid, text, text, boolean) TO authenticated, service_role;

-- -------------------------------------------------------------- 3. templates

CREATE TABLE IF NOT EXISTS public.whatsapp_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('follow_up', 'quote_ready', 'booking_confirmed', 'supplier_request')),
  language TEXT NOT NULL,
  -- The approved text, and what goes in {{1}}, {{2}} … in that order.
  body TEXT NOT NULL,
  fields TEXT[] NOT NULL DEFAULT '{}',
  -- The one approved template, as each connection names it.
  content_sid TEXT,
  meta_name TEXT,
  meta_language TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  category TEXT,
  rejection_reason TEXT,
  status_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, purpose, language),
  CHECK (content_sid IS NOT NULL OR meta_name IS NOT NULL),
  CHECK ((meta_name IS NULL) = (meta_language IS NULL))
);
COMMENT ON TABLE public.whatsapp_templates IS 'A company''s own WhatsApp templates: what each is for, in which language, and WhatsApp''s verdict (status: approved, pending, rejected, paused, disabled).';
CREATE INDEX IF NOT EXISTS whatsapp_templates_meta ON public.whatsapp_templates (meta_name, meta_language) WHERE meta_name IS NOT NULL;

ALTER TABLE public.whatsapp_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS whatsapp_templates_read ON public.whatsapp_templates;
CREATE POLICY whatsapp_templates_read ON public.whatsapp_templates FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.whatsapp_templates FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.whatsapp_templates TO authenticated;
GRANT ALL ON public.whatsapp_templates TO service_role;

-- The follow-ups each company already saved: only approved ones could be.
-- {{1}} there is the client's first name; a text with more could never be sent.
INSERT INTO public.whatsapp_templates (tenant_id, purpose, language, body, fields, content_sid, meta_name, meta_language, status)
SELECT t.id, 'follow_up', f.key, f.value ->> 'body',
       CASE WHEN f.value ->> 'body' ~ '\{\{\s*1\s*\}\}' THEN ARRAY['first_name'] ELSE '{}'::text[] END,
       nullif(f.value ->> 'contentSid', ''), nullif(f.value #>> '{meta,name}', ''),
       CASE WHEN nullif(f.value #>> '{meta,name}', '') IS NOT NULL THEN coalesce(nullif(f.value #>> '{meta,language}', ''), f.key) END,
       'approved'
  FROM public.tenants t
 CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(t.settings::jsonb #> '{whatsapp_templates,follow_up}') = 'object'
                                    THEN t.settings::jsonb #> '{whatsapp_templates,follow_up}' ELSE '{}'::jsonb END) f
 WHERE f.key IN ('en', 'es', 'ja') AND jsonb_typeof(f.value) = 'object'
   AND trim(coalesce(f.value ->> 'body', '')) <> ''
   AND coalesce(nullif(f.value ->> 'contentSid', ''), nullif(f.value #>> '{meta,name}', '')) IS NOT NULL
ON CONFLICT (tenant_id, purpose, language) DO NOTHING;

-- ------------------------------------------------------------------ 4. usage

ALTER TABLE public.whatsapp_outbound
  ADD COLUMN IF NOT EXISTS kind TEXT CHECK (kind IN ('reply', 'template')),
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS billable BOOLEAN,
  ADD COLUMN IF NOT EXISTS template_name TEXT;
COMMENT ON COLUMN public.whatsapp_outbound.category IS 'Meta''s kind of message: service (a reply inside 24 hours), utility, marketing, authentication. Ours when sent; Meta''s own when its receipt says.';
COMMENT ON COLUMN public.whatsapp_outbound.billable IS 'Whether Meta charges for it, from its receipt. Null: not told (Twilio never says).';

/* A company's messages by month (UTC), way and category. Only those that
   left; the ones WhatsApp refused are counted apart. */
CREATE OR REPLACE FUNCTION public.whatsapp_usage_by_month(p_tenant_id uuid, p_from date)
RETURNS TABLE (month date, kind text, category text, sent bigint, charged bigint, failed bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT date_trunc('month', o.created_at AT TIME ZONE 'UTC')::date, o.kind, o.category,
         count(*) FILTER (WHERE o.status NOT IN ('failed', 'undelivered')),
         count(*) FILTER (WHERE o.billable AND o.status NOT IN ('failed', 'undelivered')),
         count(*) FILTER (WHERE o.status IN ('failed', 'undelivered'))
    FROM whatsapp_outbound o
   WHERE o.tenant_id = p_tenant_id AND o.created_at >= p_from::timestamp AT TIME ZONE 'UTC'
   GROUP BY 1, 2, 3 ORDER BY 1 DESC, 2, 3
$$;
REVOKE ALL ON FUNCTION public.whatsapp_usage_by_month(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.whatsapp_usage_by_month(uuid, date) TO authenticated, service_role;

-- ------------------------------------------------- 5. the old automatic reply

COMMENT ON COLUMN public.tenant_features.whatsapp_ai_enabled IS 'Not used: the unreviewed WhatsApp auto-reply was removed (phase 2 of the conversational CRM). Kept until no running code selects it.';

COMMIT;

NOTIFY pgrst, 'reload schema';
