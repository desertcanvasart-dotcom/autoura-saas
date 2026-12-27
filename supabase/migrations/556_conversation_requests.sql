-- ============================================================================
-- 556: every chat belongs to a trip request
-- (docs/plans/CONVERSATIONAL-CRM.md, phase 1B; owner, 2026-12-27)
-- ============================================================================
-- A sales case (507) is one trip request, but a conversation knew only its
-- client. conversation_requests says which request a conversation was about,
-- from when: a message belongs to the latest row that starts at or before it
-- (one from before the first row belongs to the first). So the old messages
-- stay with the old trip when a customer comes back.
--
-- When is a message a new request? (owner's decision 1.1)
--   still open            the same request
--   booked                that trip, until it ends
--   lost, cancelled, trip over, or 60 days of silence
--                         a new request
-- A person can move a chat to another of the client's requests; it then stays
-- there until that request is closed or goes quiet.
-- "Not an enquiry" stays closed to messages, as before.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.conversation_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.unified_conversations(id) ON DELETE CASCADE,
  case_id UUID NOT NULL REFERENCES public.sales_cases(id) ON DELETE CASCADE,
  from_at TIMESTAMPTZ NOT NULL,
  moved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, from_at)
);
COMMENT ON TABLE public.conversation_requests IS 'Which trip request a conversation is about, from when. The latest row is the current one.';
COMMENT ON COLUMN public.conversation_requests.moved_by IS 'The login that moved the chat here; NULL when it was filed by itself.';
CREATE INDEX IF NOT EXISTS conversation_requests_case ON public.conversation_requests (case_id);

ALTER TABLE public.conversation_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS conversation_requests_read ON public.conversation_requests;
CREATE POLICY conversation_requests_read ON public.conversation_requests FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.conversation_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.conversation_requests TO authenticated;
GRANT ALL ON public.conversation_requests TO service_role;

-- ---------------------------------------------------------------- reading it

/* The request a message of this conversation belongs to. */
CREATE OR REPLACE FUNCTION public.request_of_message(p_conversation_id uuid, p_at timestamptz)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT r.case_id FROM conversation_requests r
   WHERE r.conversation_id = p_conversation_id
   ORDER BY (r.from_at <= p_at) DESC, CASE WHEN r.from_at <= p_at THEN r.from_at END DESC, r.from_at
   LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.request_of_message(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_of_message(uuid, timestamptz) TO authenticated, service_role;

/* The last sign of life of a request before p_at: a message either way, a
   quote, work on its trip. */
CREATE OR REPLACE FUNCTION public.request_last_activity(p_case_id uuid, p_at timestamptz)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT greatest(
    s.opened_at, s.manual_quoted_at,
    (SELECT max(m.message_at) FROM unified_conversations u JOIN unified_messages m ON m.unified_conversation_id = u.id
      WHERE u.client_id = s.client_id AND m.message_at < p_at AND request_of_message(u.id, m.message_at) = s.id),
    (SELECT max(greatest(q.created_at, q.sent_at)) FROM b2c_quotes q
      WHERE q.client_id = s.client_id AND q.itinerary_id IS NOT DISTINCT FROM s.itinerary_id AND q.created_at < p_at),
    (SELECT i.updated_at FROM itineraries i WHERE i.id = s.itinerary_id AND i.updated_at < p_at))
    FROM sales_cases s WHERE s.id = p_case_id
$$;

/* Does a message at p_at still belong to this request? p_pinned: a person put
   the chat there, so a finished trip keeps it too. */
CREATE OR REPLACE FUNCTION public.request_is_live(p_case_id uuid, p_at timestamptz, p_pinned boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce((
    SELECT s.closed_as IS NULL AND CASE
             WHEN b.id IS NOT NULL AND b.status NOT IN ('cancelled', 'completed')
                  AND (b.end_date IS NULL OR b.end_date >= p_at::date) THEN true
             WHEN b.id IS NOT NULL AND NOT p_pinned THEN false
             ELSE request_last_activity(s.id, p_at) > p_at - interval '60 days' END
      FROM sales_cases s LEFT JOIN bookings b ON b.id = s.booking_id
     WHERE s.id = p_case_id), false)
$$;
REVOKE ALL ON FUNCTION public.request_last_activity(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.request_is_live(uuid, timestamptz, boolean) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------- a new request opens

/* From here on, the client's conversations are about the new request. */
CREATE OR REPLACE FUNCTION public.request_takes_conversations()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO conversation_requests (tenant_id, conversation_id, case_id, from_at)
  SELECT NEW.tenant_id, u.id, NEW.id,
         -- Never before a row that is there already: it would not be the current one.
         greatest(NEW.opened_at, (SELECT max(r.from_at) + interval '1 millisecond' FROM conversation_requests r WHERE r.conversation_id = u.id))
    FROM unified_conversations u
   WHERE u.client_id = NEW.client_id AND u.tenant_id = NEW.tenant_id
  ON CONFLICT (conversation_id, from_at) DO NOTHING;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.request_takes_conversations() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_request_takes_conversations ON public.sales_cases;
CREATE TRIGGER trg_request_takes_conversations AFTER INSERT ON public.sales_cases
  FOR EACH ROW EXECUTE FUNCTION public.request_takes_conversations();

/* A conversation that got its client (or another one): one row per request of
   that client, each from when it was opened. */
CREATE OR REPLACE FUNCTION public.file_conversation_requests(p_conversation_id uuid)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  DELETE FROM conversation_requests WHERE conversation_id = p_conversation_id;
  INSERT INTO conversation_requests (tenant_id, conversation_id, case_id, from_at)
  SELECT u.tenant_id, u.id, s.id, s.opened_at
    FROM unified_conversations u JOIN sales_cases s ON s.client_id = u.client_id AND s.tenant_id = u.tenant_id
   WHERE u.id = p_conversation_id
  ON CONFLICT (conversation_id, from_at) DO NOTHING;
$$;
REVOKE ALL ON FUNCTION public.file_conversation_requests(uuid) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------- first replies

/* Our first email or WhatsApp about this request that did not fail. */
CREATE OR REPLACE FUNCTION public.request_first_reply(p_case_id uuid)
RETURNS timestamptz LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT min(m.message_at) FROM sales_cases s
    JOIN unified_conversations u ON u.client_id = s.client_id
    JOIN unified_messages m ON m.unified_conversation_id = u.id
   WHERE s.id = p_case_id AND m.direction = 'outbound' AND m.channel IN ('email', 'whatsapp')
     AND m.status IS DISTINCT FROM 'failed' AND m.message_at > s.opened_at
     AND request_of_message(u.id, m.message_at) = s.id
$$;
REVOKE ALL ON FUNCTION public.request_first_reply(uuid) FROM PUBLIC, anon, authenticated;

/* The requests the client's conversations are about now, and their newest. */
CREATE OR REPLACE FUNCTION public.sales_refresh_first_reply(p_client_id uuid)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE sales_cases s SET first_reply_at = f.at, updated_by = NULL, updated_at = now()
    FROM (SELECT c.id, request_first_reply(c.id) AS at FROM sales_cases c
           WHERE c.client_id = p_client_id
             AND (c.id = (SELECT n.id FROM sales_cases n WHERE n.client_id = p_client_id ORDER BY n.opened_at DESC LIMIT 1)
                  OR c.id IN (SELECT request_of_message(u.id, 'infinity') FROM unified_conversations u WHERE u.client_id = p_client_id))) f
   WHERE s.id = f.id AND s.first_reply_at IS DISTINCT FROM f.at
$$;

-- --------------------------------------------------------- opening and filing

/* The one way a case is opened or found (507), with the owner's rule:
     p_kind 'lead'     a person was filed: opens their first case, nothing else
            'request'  a form, a brief or New request: their open request
                       without a booking, else a new one. One that was lost or
                       quiet for 60 days is over; "not an enquiry" reopens.
            'trip'     a quote, itinerary or booking was made: their request
                       without a booking, reopened if it was closed, else a new one
            'message'  they wrote and no request of theirs is live: a new one,
                       unless the last thing we said was "not an enquiry"
   NULL when the person has no place on the board (blocked, other company). */
CREATE OR REPLACE FUNCTION public.open_sales_case(
  p_tenant_id uuid, p_client_id uuid, p_kind text, p_source text, p_at timestamptz, p_by uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_case sales_cases;
BEGIN
  IF p_kind NOT IN ('lead', 'message', 'request', 'trip') THEN
    RAISE EXCEPTION 'unknown kind of sales case: %', p_kind;
  END IF;
  -- Two messages at once must not open two cases.
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || p_client_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM clients c
     WHERE c.id = p_client_id AND c.tenant_id = p_tenant_id AND c.status IS DISTINCT FROM 'blocked'
       AND NOT EXISTS (SELECT 1 FROM whatsapp_blocked_numbers w
                        WHERE w.tenant_id = c.tenant_id
                          AND contact_digits(w.phone_number) IN (contact_digits(c.phone), contact_digits(c.whatsapp)))
  ) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_case FROM sales_cases s
   WHERE s.client_id = p_client_id AND (p_kind NOT IN ('request', 'trip') OR s.booking_id IS NULL)
   ORDER BY (p_kind IN ('request', 'trip') AND s.closed_as IS NULL) DESC, s.opened_at DESC LIMIT 1;

  IF v_case.id IS NOT NULL AND (
       (p_kind = 'message' AND v_case.closed_as IS DISTINCT FROM 'not_enquiry'
          AND NOT request_is_live(v_case.id, coalesce(p_at, now())))
    OR (p_kind = 'request' AND v_case.closed_as IS DISTINCT FROM 'not_enquiry'
          AND NOT request_is_live(v_case.id, greatest(p_at, v_case.opened_at)))) THEN
    v_case := NULL;
  END IF;

  IF v_case.id IS NULL THEN
    INSERT INTO sales_cases (tenant_id, client_id, opened_at, source, updated_by)
    VALUES (p_tenant_id, p_client_id, coalesce(p_at, now()), sales_source(p_source), p_by)
    RETURNING * INTO v_case;
    UPDATE sales_cases SET first_reply_at = request_first_reply(v_case.id) WHERE id = v_case.id;
  ELSIF v_case.closed_as IS NOT NULL AND p_kind IN ('request', 'trip') THEN
    UPDATE sales_cases SET closed_as = NULL, closed_at = NULL, closed_by = NULL, lost_reason = NULL, lost_note = NULL,
           updated_by = p_by, updated_at = now()
     WHERE id = v_case.id;
  END IF;
  RETURN v_case.id;
END;
$$;

/* They wrote: the request it belongs to. The one the conversation is about
   when that is still live, else their newest live one, else a new one. */
CREATE OR REPLACE FUNCTION public.file_message_request(p_conversation_id uuid, p_source text, p_at timestamptz, p_opened_at timestamptz)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_talk unified_conversations;
  v_now conversation_requests;
  v_id uuid;
BEGIN
  SELECT * INTO v_talk FROM unified_conversations WHERE id = p_conversation_id;
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || v_talk.client_id::text, 0));
  SELECT * INTO v_now FROM conversation_requests r WHERE r.conversation_id = p_conversation_id ORDER BY r.from_at DESC LIMIT 1;
  IF v_now.id IS NOT NULL AND request_is_live(v_now.case_id, p_at, v_now.moved_by IS NOT NULL) THEN
    RETURN v_now.case_id;
  END IF;
  -- Written before the newest request was closed, and read only now.
  IF EXISTS (SELECT 1 FROM sales_cases s WHERE s.id = v_now.case_id AND s.closed_at >= p_at) THEN
    RETURN v_now.case_id;
  END IF;
  SELECT s.id INTO v_id FROM sales_cases s
   WHERE s.client_id = v_talk.client_id AND s.id IS DISTINCT FROM v_now.case_id AND request_is_live(s.id, p_at)
   ORDER BY s.opened_at DESC LIMIT 1;
  IF v_id IS NULL THEN
    -- Opening one files the client's conversations under it by itself.
    RETURN open_sales_case(v_talk.tenant_id, v_talk.client_id, 'message', p_source, p_opened_at);
  END IF;
  INSERT INTO conversation_requests (tenant_id, conversation_id, case_id, from_at)
  VALUES (v_talk.tenant_id, p_conversation_id, v_id, greatest(p_at, v_now.from_at + interval '1 millisecond'))
  ON CONFLICT (conversation_id, from_at) DO NOTHING;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.file_message_request(uuid, text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;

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
      CASE WHEN v_new AND sales_source(v_source) <> 'direct' THEN v_source ELSE NEW.last_message_channel END,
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

/* A quote, itinerary or booking joins the request it answers (507; a new
   quote still reopens a request that was closed). */
CREATE OR REPLACE FUNCTION public.sales_attach_trip(
  p_tenant_id uuid, p_client_id uuid, p_itinerary_id uuid, p_booking_id uuid, p_assigned_to uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || p_client_id::text, 0));
  -- The booking's own case, even when the booking moved to another client.
  SELECT s.id INTO v_id FROM sales_cases s WHERE s.booking_id = p_booking_id;
  IF v_id IS NOT NULL THEN
    UPDATE sales_cases SET client_id = p_client_id, itinerary_id = coalesce(p_itinerary_id, itinerary_id), updated_by = NULL, updated_at = now()
     WHERE id = v_id AND (client_id <> p_client_id OR itinerary_id IS DISTINCT FROM coalesce(p_itinerary_id, itinerary_id));
    RETURN v_id;
  END IF;
  -- The case of this very trip. A trip booked again takes the place of its
  -- cancelled booking; a second live booking of it is another case.
  SELECT s.id INTO v_id FROM sales_cases s
    LEFT JOIN bookings b ON b.id = s.booking_id
   WHERE s.itinerary_id = p_itinerary_id AND s.client_id = p_client_id
     AND (p_booking_id IS NULL OR s.booking_id IS NULL OR b.status = 'cancelled')
   ORDER BY s.opened_at DESC LIMIT 1;
  IF v_id IS NULL THEN
    v_id := open_sales_case(p_tenant_id, p_client_id, 'trip',
      (SELECT c.client_source FROM clients c WHERE c.id = p_client_id
        AND NOT EXISTS (SELECT 1 FROM sales_cases s WHERE s.client_id = c.id)), now());
  END IF;
  UPDATE sales_cases
     SET itinerary_id = coalesce(p_itinerary_id, itinerary_id), booking_id = coalesce(p_booking_id, booking_id),
         assigned_to = coalesce(assigned_to, p_assigned_to),
         closed_as = NULL, closed_at = NULL, closed_by = NULL, lost_reason = NULL, lost_note = NULL,
         updated_by = NULL, updated_at = now()
   WHERE id = v_id;
  RETURN v_id;
END;
$$;

/* A case that changed client leaves the old client's conversations. */
CREATE OR REPLACE FUNCTION public.request_changed_client()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM conversation_requests r USING unified_conversations u
   WHERE r.case_id = NEW.id AND u.id = r.conversation_id AND u.client_id IS DISTINCT FROM NEW.client_id;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.request_changed_client() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_request_changed_client ON public.sales_cases;
CREATE TRIGGER trg_request_changed_client AFTER UPDATE OF client_id ON public.sales_cases
  FOR EACH ROW WHEN (NEW.client_id IS DISTINCT FROM OLD.client_id
                     AND current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on')
  EXECUTE FUNCTION public.request_changed_client();

-- ------------------------------------------------------------ moving by hand

/* A person says the chat is about another of the client's requests: the
   current stretch of it moves there. That request is opened again if it was
   closed, and the one the message opened by itself goes if nothing is in it. */
CREATE OR REPLACE FUNCTION public.move_conversation_request(p_tenant_id uuid, p_conversation_id uuid, p_case_id uuid, p_by uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_client uuid;
  v_now conversation_requests;
BEGIN
  SELECT u.client_id INTO v_client FROM unified_conversations u WHERE u.id = p_conversation_id AND u.tenant_id = p_tenant_id;
  IF v_client IS NULL OR NOT EXISTS (
    SELECT 1 FROM sales_cases s WHERE s.id = p_case_id AND s.tenant_id = p_tenant_id AND s.client_id = v_client) THEN
    RAISE EXCEPTION 'request_not_found';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sales_case:' || v_client::text, 0));
  SELECT * INTO v_now FROM conversation_requests r WHERE r.conversation_id = p_conversation_id ORDER BY r.from_at DESC LIMIT 1;
  IF v_now.id IS NULL THEN
    INSERT INTO conversation_requests (tenant_id, conversation_id, case_id, from_at, moved_by) VALUES (p_tenant_id, p_conversation_id, p_case_id, now(), p_by);
  ELSE
    UPDATE conversation_requests SET case_id = p_case_id, moved_by = p_by WHERE id = v_now.id;
  END IF;
  UPDATE sales_cases SET closed_as = NULL, closed_at = NULL, closed_by = NULL, lost_reason = NULL, lost_note = NULL,
         updated_by = p_by, updated_at = now()
   WHERE id = p_case_id AND closed_as IS NOT NULL;
  DELETE FROM sales_cases s
   WHERE s.id = v_now.case_id AND s.id <> p_case_id
     AND s.publish_enquiry_id IS NULL AND s.concierge_brief_id IS NULL AND s.itinerary_id IS NULL AND s.booking_id IS NULL
     AND s.manual_quoted_at IS NULL AND s.updated_by IS NULL AND s.assigned_to IS NULL
     AND NOT EXISTS (SELECT 1 FROM sales_case_history h WHERE h.case_id = s.id)
     -- Still about nothing: no conversation has a message in it...
     AND NOT EXISTS (SELECT 1 FROM unified_conversations u JOIN unified_messages m ON m.unified_conversation_id = u.id
                      WHERE u.client_id = v_client AND request_of_message(u.id, m.message_at) = s.id)
     -- ...and no quote or plan was made since it opened.
     AND NOT EXISTS (SELECT 1 FROM b2c_quotes q WHERE q.client_id = v_client AND q.created_at >= s.opened_at)
     AND NOT EXISTS (SELECT 1 FROM trip_plans p WHERE p.client_id = v_client AND p.created_at >= s.opened_at);
  UPDATE sales_cases s SET first_reply_at = request_first_reply(s.id)
   WHERE s.id IN (p_case_id, v_now.case_id) AND s.first_reply_at IS DISTINCT FROM request_first_reply(s.id);
END;
$$;
REVOKE ALL ON FUNCTION public.move_conversation_request(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.move_conversation_request(uuid, uuid, uuid, uuid) TO service_role;

-- ------------------------------------------- the board reads the chat's request

/* 529's function; only the conversation (talk) is new. */
CREATE OR REPLACE FUNCTION public.sales_board_cards(
  p_tenant_id uuid, p_scope text, p_today date, p_from timestamptz DEFAULT NULL, p_case_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid, client_id uuid, client_name text, opened_at timestamptz, source text, assigned_to uuid,
  first_reply_at timestamptz, manual_quote_amount numeric, manual_quote_currency text, manual_quoted_at timestamptz,
  closed_as text, closed_at timestamptz, lost_reason text, lost_note text,
  conversation_id uuid, last_inbound_at timestamptz, awaiting_reply_since timestamptz,
  booking jsonb, itinerary jsonb, quotes jsonb, enquiry jsonb, brief jsonb, plan jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.id, s.client_id, coalesce(nullif(trim(c.full_name), ''), c.email, c.phone, c.whatsapp)::text, s.opened_at, s.source, s.assigned_to,
         s.first_reply_at, s.manual_quote_amount, s.manual_quote_currency, s.manual_quoted_at,
         s.closed_as, s.closed_at, s.lost_reason, s.lost_note,
         talk.id, talk.last_inbound_at, talk.awaiting_reply_since,
         CASE WHEN b.id IS NOT NULL THEN jsonb_build_object(
           'id', b.id, 'number', b.booking_number, 'status', b.status, 'trip_name', b.trip_name,
           'start_date', b.start_date, 'end_date', b.end_date, 'travellers', b.num_travelers,
           'total', b.total_amount, 'currency', b.currency, 'cancellation_reason', b.cancellation_reason) END,
         CASE WHEN i.id IS NOT NULL THEN jsonb_build_object(
           'id', i.id, 'status', i.status, 'trip_name', i.trip_name, 'start_date', i.start_date, 'end_date', i.end_date,
           'travellers', coalesce(i.num_travelers, nullif(coalesce(i.num_adults, 0) + coalesce(i.num_children, 0), 0))) END,
         coalesce(quoted.list, '[]'::jsonb),
         CASE WHEN e.id IS NOT NULL THEN jsonb_build_object(
           'id', e.id, 'tour', t.template_name, 'dates', e.dates, 'travellers', e.travellers, 'adults', e.adults,
           'children', e.children, 'page', e.landing_url, 'message', left(e.message, 2000), 'at', e.created_at) END,
         CASE WHEN f.id IS NOT NULL THEN jsonb_build_object(
           'id', f.id, 'dates', coalesce(f.dates_specific, f.dates_window), 'travellers', f.travelers_count,
           'days', f.trip_length_days, 'destinations', f.destinations, 'summary', left(f.brief_summary, 2000), 'at', f.received_at) END,
         planned.plan
    FROM sales_cases s
    JOIN clients c ON c.id = s.client_id
    LEFT JOIN bookings b ON b.id = s.booking_id
    LEFT JOIN itineraries i ON i.id = s.itinerary_id
    LEFT JOIN publish_enquiries e ON e.id = s.publish_enquiry_id
    LEFT JOIN tour_templates t ON t.id = e.tour_template_id
    LEFT JOIN concierge_briefs f ON f.id = s.concierge_brief_id
    -- The conversation to open: one about this request, else the client's
    -- latest. Who is waiting counts for the request the chat is about now.
    LEFT JOIN LATERAL (
      SELECT (array_agg(u.id ORDER BY (n.case_id = s.id) DESC NULLS LAST, had.it DESC, u.last_message_at DESC NULLS LAST))[1] AS id,
             max(u.last_inbound_at) FILTER (WHERE n.case_id = s.id) AS last_inbound_at,
             min(u.awaiting_reply_since) FILTER (WHERE n.case_id = s.id) AS awaiting_reply_since
        FROM unified_conversations u
        LEFT JOIN LATERAL (SELECT r.case_id FROM conversation_requests r WHERE r.conversation_id = u.id ORDER BY r.from_at DESC LIMIT 1) n ON true
       CROSS JOIN LATERAL (SELECT EXISTS (SELECT 1 FROM conversation_requests r WHERE r.conversation_id = u.id AND r.case_id = s.id) AS it) had
       WHERE u.client_id = s.client_id AND u.tenant_id = s.tenant_id
    ) talk ON true
    LEFT JOIN LATERAL (
      SELECT jsonb_agg(jsonb_build_object(
               'id', q.id, 'number', q.quote_number, 'status', q.status, 'total', q.selling_price, 'currency', q.currency,
               'travellers', q.num_travelers, 'created_at', q.created_at, 'sent_at', q.sent_at,
               'viewed_at', coalesce(l.viewed_at, q.viewed_at), 'declined_at', l.declined_at, 'decline_reason', l.decline_reason,
               'without_hotels_of', q.without_hotels_of,
               'variant_of', q.variant_of, 'variant_choices', q.variant_choices
             ) ORDER BY q.created_at DESC) AS list
        FROM b2c_quotes q
        LEFT JOIN LATERAL (
          SELECT max(k.last_viewed_at) AS viewed_at, max(k.declined_at) AS declined_at,
                 (array_agg(k.decline_reason ORDER BY k.declined_at DESC NULLS LAST))[1] AS decline_reason
            FROM quote_links k WHERE k.quote_id = q.id AND NOT k.hide_price
        ) l ON true
       WHERE q.tenant_id = s.tenant_id
         AND (q.client_id = s.client_id OR q.itinerary_id = s.itinerary_id)
         AND s.id = (SELECT o.id FROM sales_cases o
                      WHERE o.client_id = s.client_id
                      ORDER BY coalesce(o.itinerary_id = q.itinerary_id, false) DESC,
                               (o.opened_at <= q.created_at) DESC,
                               CASE WHEN o.opened_at <= q.created_at THEN o.opened_at END DESC,
                               o.opened_at
                      LIMIT 1)
    ) quoted ON true
    -- The newest trip plan of this request (528/529): a plan belongs to the
    -- newest case opened before it, as a quote does.
    LEFT JOIN LATERAL (
      SELECT jsonb_build_object(
               'id', p.id, 'name', p.name, 'status', p.status, 'chosen_option', p.chosen_option,
               'options', 1 + jsonb_array_length(p.options),
               'sent_at', (SELECT max(x.created_at) FROM trip_plan_sends x WHERE x.plan_id = p.id),
               'answer', (SELECT x.answer FROM trip_plan_sends x WHERE x.plan_id = p.id AND x.answer IS NOT NULL ORDER BY x.answered_at DESC LIMIT 1)
             ) AS plan
        FROM trip_plans p
       WHERE p.tenant_id = s.tenant_id AND p.client_id = s.client_id AND p.kind = 'plan' AND p.status <> 'archived'
         AND s.id = (SELECT o.id FROM sales_cases o
                      WHERE o.client_id = s.client_id
                      ORDER BY (o.opened_at <= p.created_at) DESC,
                               CASE WHEN o.opened_at <= p.created_at THEN o.opened_at END DESC,
                               o.opened_at
                      LIMIT 1)
       ORDER BY p.updated_at DESC
       LIMIT 1
    ) planned ON true
   WHERE s.tenant_id = p_tenant_id
     AND (p_case_id IS NULL OR s.id = p_case_id)
     AND (p_from IS NULL OR s.opened_at >= p_from)
     AND CASE p_scope
           WHEN 'open' THEN s.closed_as IS NULL AND c.status IS DISTINCT FROM 'blocked'
             AND (b.id IS NULL OR (b.status NOT IN ('cancelled', 'completed') AND b.end_date >= p_today))
           WHEN 'completed' THEN s.closed_as IS NULL AND b.id IS NOT NULL AND b.status <> 'cancelled'
             AND (b.status = 'completed' OR b.end_date < p_today)
           WHEN 'closed' THEN s.closed_as IS NOT NULL OR b.status = 'cancelled'
           WHEN 'any' THEN true
           ELSE false
         END
$$;

-- ------------------------------------------------- the chats that are there now

INSERT INTO public.conversation_requests (tenant_id, conversation_id, case_id, from_at)
SELECT u.tenant_id, u.id, s.id, s.opened_at
  FROM public.unified_conversations u
  JOIN public.sales_cases s ON s.client_id = u.client_id AND s.tenant_id = u.tenant_id
ON CONFLICT (conversation_id, from_at) DO NOTHING;

COMMIT;

NOTIFY pgrst, 'reload schema';
