-- ============================================================================
-- 561: a request that goes quiet tells somebody, in every company
-- ============================================================================
-- docs/plans/CONVERSATIONAL-CRM.md, phase 4 (owner, 2026-12-27).
-- 1. tenant_features.quiet_alerts: on for every company, with a switch each
--    (Super Admin). Off for the demo company WhatsApp's reviewers use.
-- 2. whatsapp_window_alerts: the customers somebody was already warned about,
--    one row for each wait, so a warning comes once.
-- 3. whatsapp_windows_closing: the customers who wrote on WhatsApp in the last
--    24 hours, wait for an answer, and nobody was warned about yet.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenant_features ADD COLUMN IF NOT EXISTS quiet_alerts BOOLEAN;
UPDATE public.tenant_features f SET quiet_alerts = (t.company_name IS DISTINCT FROM 'Nile & Dune Travel')
  FROM public.tenants t WHERE t.id = f.tenant_id AND f.quiet_alerts IS NULL;
ALTER TABLE public.tenant_features ALTER COLUMN quiet_alerts SET DEFAULT true;
UPDATE public.tenant_features SET quiet_alerts = true WHERE quiet_alerts IS NULL;
ALTER TABLE public.tenant_features ALTER COLUMN quiet_alerts SET NOT NULL;
COMMENT ON COLUMN public.tenant_features.quiet_alerts IS 'Follow-up tasks where no seat follows up enquiries, and the warning before a WhatsApp window closes.';

CREATE TABLE IF NOT EXISTS public.whatsapp_window_alerts (
  conversation_id UUID NOT NULL REFERENCES public.unified_conversations(id) ON DELETE CASCADE,
  -- unified_conversations.awaiting_reply_since: the first message nobody answered.
  waiting_since TIMESTAMPTZ NOT NULL,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, waiting_since)
);
CREATE INDEX IF NOT EXISTS whatsapp_window_alerts_tenant ON public.whatsapp_window_alerts (tenant_id);
ALTER TABLE public.whatsapp_window_alerts ENABLE ROW LEVEL SECURITY;
-- The job's own notes: no policy, so nobody signed in reads or writes them.
REVOKE ALL ON public.whatsapp_window_alerts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.whatsapp_window_alerts TO service_role;

CREATE OR REPLACE FUNCTION public.whatsapp_windows_closing(p_tenant_id uuid, p_now timestamptz)
RETURNS TABLE (conversation_id uuid, waiting_since timestamptz, last_inbound_at timestamptz, name text, assigned_to uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT u.id, u.awaiting_reply_since, wrote.at,
         coalesce(nullif(trim(c.full_name), ''), nullif(trim(u.contact_name), ''), u.contact_phone)::text,
         coalesce(s.assigned_to, u.assigned_team_member_id)
    FROM unified_conversations u
    JOIN whatsapp_conversations w ON w.id = u.whatsapp_conversation_id AND w.tenant_id = u.tenant_id
    -- The window is WhatsApp's own: an email from the same person does not open it.
    JOIN LATERAL (SELECT max(coalesce(m.sent_at, m.created_at)) AS at FROM whatsapp_messages m
                   WHERE m.conversation_id = w.id AND m.tenant_id = p_tenant_id AND m.direction = 'inbound') wrote ON true
    LEFT JOIN clients c ON c.id = u.client_id
    LEFT JOIN LATERAL (SELECT r.case_id FROM conversation_requests r WHERE r.conversation_id = u.id ORDER BY r.from_at DESC LIMIT 1) r ON true
    LEFT JOIN sales_cases s ON s.id = r.case_id
   WHERE u.tenant_id = p_tenant_id
     AND u.awaiting_reply_since IS NOT NULL
     AND wrote.at > p_now - interval '24 hours'
     AND wrote.at >= u.awaiting_reply_since
     AND NOT coalesce(w.is_hidden, false)
     -- A supplier, a seller, a wrong number: somebody said it is not a customer.
     AND s.closed_as IS DISTINCT FROM 'not_enquiry'
     -- Answered on another channel since.
     AND NOT EXISTS (SELECT 1 FROM unified_conversations o
                      WHERE o.client_id = u.client_id AND o.tenant_id = u.tenant_id AND o.last_outbound_at > wrote.at)
     AND NOT EXISTS (SELECT 1 FROM whatsapp_blocked_numbers b
                      WHERE b.tenant_id = u.tenant_id AND regexp_replace(b.phone_number, '\D', '', 'g') = regexp_replace(w.phone_number, '\D', '', 'g'))
     -- STOP was the last thing they said about messages.
     AND 'opt_out' IS DISTINCT FROM (SELECT e.kind FROM whatsapp_consent_events e
                      WHERE e.tenant_id = u.tenant_id AND e.phone_number = '+' || regexp_replace(w.phone_number, '\D', '', 'g')
                      ORDER BY e.happened_at DESC, e.created_at DESC LIMIT 1)
     AND NOT EXISTS (SELECT 1 FROM whatsapp_window_alerts a WHERE a.conversation_id = u.id AND a.waiting_since = u.awaiting_reply_since)
$$;
REVOKE ALL ON FUNCTION public.whatsapp_windows_closing(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.whatsapp_windows_closing(uuid, timestamptz) TO service_role;

COMMIT;
