-- ============================================================================
-- 529 — Trip plans, stage C: up to 3 options, and "Plan sent" on the board
-- ============================================================================
-- docs/plans/TRIP-PLAN-FIRST.md, decisions 4 and 9 (owner, 2026-12-14).
--
-- 1. A plan can have up to 3 options ("Nile cruise", "Hotels and train").
--    The first option stays in days (named by option_label), so everything
--    that reads days keeps working; the other one or two are in options, as
--    [{label, days}]. The customer picks one on the plan page
--    (trip_plan_sends.answer_option); the plan keeps it in chosen_option, and
--    only that one is priced.
-- 2. sales_board_cards() returns the request's newest trip plan, so the board
--    can show a "Plan sent" column between In conversation and Quoted. Its
--    columns change, so it is dropped and made again (same grants as 507).
-- ============================================================================

BEGIN;

ALTER TABLE public.trip_plans
  ADD COLUMN IF NOT EXISTS option_label TEXT CHECK (option_label IS NULL OR char_length(option_label) <= 80),
  ADD COLUMN IF NOT EXISTS options JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS chosen_option SMALLINT;

ALTER TABLE public.trip_plans DROP CONSTRAINT IF EXISTS trip_plans_options_shape;
ALTER TABLE public.trip_plans ADD CONSTRAINT trip_plans_options_shape
  CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) <= 2);
ALTER TABLE public.trip_plans DROP CONSTRAINT IF EXISTS trip_plans_chosen_option_range;
ALTER TABLE public.trip_plans ADD CONSTRAINT trip_plans_chosen_option_range
  CHECK (chosen_option IS NULL OR chosen_option BETWEEN 0 AND jsonb_array_length(options));

ALTER TABLE public.trip_plan_sends
  ADD COLUMN IF NOT EXISTS answer_option SMALLINT CHECK (answer_option IS NULL OR answer_option BETWEEN 0 AND 2);

DROP FUNCTION IF EXISTS public.sales_board_cards(uuid, text, date, timestamptz, uuid);

/* 517's function, with the newest trip plan of the request. */
CREATE FUNCTION public.sales_board_cards(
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
    -- The conversation to open; who is waiting counts for the newest case only.
    LEFT JOIN LATERAL (
      SELECT (array_agg(u.id ORDER BY u.last_message_at DESC NULLS LAST))[1] AS id,
             CASE WHEN newest.is THEN max(u.last_inbound_at) END AS last_inbound_at,
             CASE WHEN newest.is THEN min(u.awaiting_reply_since) END AS awaiting_reply_since
        FROM unified_conversations u
       CROSS JOIN (SELECT NOT EXISTS (SELECT 1 FROM sales_cases later
                                       WHERE later.client_id = s.client_id AND later.opened_at > s.opened_at) AS is) newest
       WHERE u.client_id = s.client_id AND u.tenant_id = s.tenant_id
       GROUP BY newest.is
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

REVOKE ALL ON FUNCTION public.sales_board_cards(uuid, text, date, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sales_board_cards(uuid, text, date, timestamptz, uuid) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
