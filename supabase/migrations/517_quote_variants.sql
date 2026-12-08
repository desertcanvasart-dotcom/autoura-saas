-- ============================================================================
-- 517 — A quote with up to three other versions
-- ============================================================================
-- docs/plans/QUOTE-VERSIONS.md, stage 1. 514 linked a quote to ONE version of
-- itself, without hotels. A main quote can now have three, each with its own
-- differences: without hotels, guides in another language, without
-- restaurants, or several of these together.
--   b2c_quotes.variant_of       the main quote this one is a version of.
--   b2c_quotes.variant_choices  what is different (lib/quotes/quote-variants):
--                               {"hotels": "without",
--                                "guide": {"language": "Spanish", "main": "English", "except": [5]},
--                                "restaurants": {"except": []}}
--                               It stays when a closed version is unlinked:
--                               the customer's page still says what is left out.
-- "variant", because b2c_quote_versions is the history of one quote.
-- Accepting one closes every other, in the same transaction, whoever accepts.
-- without_hotels_of stays while the app that writes it is still running: what
-- that app saves is carried over to variant_of. New versions leave it empty,
-- and a later migration drops it.
-- The existing pairs are moved over. No price or status changes.

BEGIN;

ALTER TABLE public.b2c_quotes
  ADD COLUMN IF NOT EXISTS variant_of UUID REFERENCES public.b2c_quotes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS variant_choices JSONB
    CONSTRAINT b2c_quotes_variant_choices_check CHECK (jsonb_typeof(variant_choices) = 'object');

CREATE INDEX IF NOT EXISTS idx_b2c_quotes_variant_of ON public.b2c_quotes (variant_of) WHERE variant_of IS NOT NULL;

-- Before the triggers, so the copy fires none of them.
UPDATE public.b2c_quotes SET variant_of = without_hotels_of, variant_choices = '{"hotels": "without"}'
 WHERE without_hotels_of IS NOT NULL AND variant_of IS NULL;

DROP TRIGGER IF EXISTS trg_quote_pair_check ON public.b2c_quotes;
DROP TRIGGER IF EXISTS trg_quote_pair_accepted ON public.b2c_quotes;
DROP FUNCTION IF EXISTS public.quote_pair_check();
DROP FUNCTION IF EXISTS public.quote_pair_accepted();

/* The link: same company, never a version of a version, three at most. */
CREATE OR REPLACE FUNCTION public.quote_variant_check()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_old_variant UUID := CASE WHEN TG_OP = 'UPDATE' THEN OLD.variant_of END;
  v_old_without UUID := CASE WHEN TG_OP = 'UPDATE' THEN OLD.without_hotels_of END;
BEGIN
  IF NEW.variant_of IS NOT DISTINCT FROM v_old_variant AND NEW.without_hotels_of IS DISTINCT FROM v_old_without THEN
    -- Written by the app as it was before 517.
    NEW.variant_of := NEW.without_hotels_of;
    IF NEW.variant_of IS NOT NULL THEN NEW.variant_choices := '{"hotels": "without"}'; END IF;
  ELSIF NEW.variant_of IS DISTINCT FROM NEW.without_hotels_of THEN
    NEW.without_hotels_of := NULL;
  END IF;

  IF NEW.variant_of IS NULL THEN RETURN NEW; END IF;
  -- The main quote's row is the lock for the whole set: two versions saved at
  -- once are counted one after the other.
  PERFORM 1 FROM b2c_quotes m
    WHERE m.id = NEW.variant_of AND m.id <> NEW.id AND m.tenant_id = NEW.tenant_id AND m.variant_of IS NULL
    FOR UPDATE;
  IF NOT FOUND OR EXISTS (SELECT 1 FROM b2c_quotes v WHERE v.variant_of = NEW.id) THEN
    RAISE EXCEPTION 'This quote cannot be the main quote of another version.' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.variant_choices IS NULL THEN
    RAISE EXCEPTION 'A version of a quote must say what is different.' USING ERRCODE = 'check_violation';
  END IF;
  IF (SELECT count(*) FROM b2c_quotes v WHERE v.variant_of = NEW.variant_of AND v.id <> NEW.id) >= 3 THEN
    RAISE EXCEPTION 'A quote can have three other versions at most.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_quote_variant_check ON public.b2c_quotes;
CREATE TRIGGER trg_quote_variant_check BEFORE INSERT OR UPDATE OF variant_of, variant_choices, without_hotels_of, tenant_id ON public.b2c_quotes
  FOR EACH ROW EXECUTE FUNCTION public.quote_variant_check();

/* One is accepted: refuse if another already is, else close the rest. They
   become 'expired', never 'rejected': the customer turned nothing down, and
   quote.rejected must not go out. Two accepted at the same moment wait for
   each other's row, and Postgres lets exactly one through. */
CREATE OR REPLACE FUNCTION public.quote_variant_accepted()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_main UUID := coalesce(NEW.variant_of, NEW.id);
  v_taken TEXT;
BEGIN
  IF NEW.status IS DISTINCT FROM 'accepted' OR OLD.status IS NOT DISTINCT FROM 'accepted' THEN RETURN NULL; END IF;
  -- The main quote first, whichever was accepted.
  PERFORM 1 FROM b2c_quotes q WHERE q.id = v_main FOR UPDATE;
  PERFORM 1 FROM b2c_quotes q WHERE q.variant_of = v_main ORDER BY q.id FOR UPDATE;
  SELECT q.quote_number INTO v_taken FROM b2c_quotes q
   WHERE (q.id = v_main OR q.variant_of = v_main) AND q.id <> NEW.id AND q.status = 'accepted' LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Quote %, another version of this trip, is already accepted. Only one can be.', v_taken
      USING ERRCODE = 'check_violation';
  END IF;
  UPDATE b2c_quotes q SET status = 'expired', updated_at = now()
   WHERE (q.id = v_main OR q.variant_of = v_main) AND q.id <> NEW.id AND q.status IN ('draft', 'sent', 'viewed');
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_quote_variant_accepted ON public.b2c_quotes;
CREATE TRIGGER trg_quote_variant_accepted AFTER UPDATE OF status ON public.b2c_quotes
  FOR EACH ROW EXECUTE FUNCTION public.quote_variant_accepted();

REVOKE ALL ON FUNCTION public.quote_variant_check() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.quote_variant_accepted() FROM PUBLIC, anon, authenticated;

/* 514's function, with the link and the differences on each quote. */
CREATE OR REPLACE FUNCTION public.sales_board_cards(
  p_tenant_id uuid, p_scope text, p_today date, p_from timestamptz DEFAULT NULL, p_case_id uuid DEFAULT NULL)
RETURNS TABLE (
  id uuid, client_id uuid, client_name text, opened_at timestamptz, source text, assigned_to uuid,
  first_reply_at timestamptz, manual_quote_amount numeric, manual_quote_currency text, manual_quoted_at timestamptz,
  closed_as text, closed_at timestamptz, lost_reason text, lost_note text,
  conversation_id uuid, last_inbound_at timestamptz, awaiting_reply_since timestamptz,
  booking jsonb, itinerary jsonb, quotes jsonb, enquiry jsonb, brief jsonb)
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
           'days', f.trip_length_days, 'destinations', f.destinations, 'summary', left(f.brief_summary, 2000), 'at', f.received_at) END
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

COMMIT;

NOTIFY pgrst, 'reload schema';
