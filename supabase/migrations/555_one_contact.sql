-- ============================================================================
-- 555: one rule for "who is this?", and joining two records of one person
-- (docs/plans/CONVERSATIONAL-CRM.md, phase 1A; owner, 2026-12-27)
-- ============================================================================
-- WhatsApp, the website form, the concierge, email and the pricing grid each
-- looked a sender up in their own way, so the same person could be filed
-- twice, and two quick first messages opened two clients.
--
-- 1. client_matches(): the rule. Email in any case, phone and WhatsApp as
--    digits, and what a merged record used to be reached on.
--    client_for_contact() (506) now reads it, and still answers only when
--    exactly one client matches.
-- 2. find_or_create_client(): every door a lead comes in by. It waits its turn
--    per email and per number, so two messages at once find one client.
-- 3. Indexes for the rule.
-- 4. duplicate_clients(), merge_clients(), client_merges, and
--    client_not_duplicates for "these are two people". The app suggests and an
--    owner or admin decides: nothing merges by itself.
-- ============================================================================

BEGIN;

-- ------------------------------------------------------ the log of the merges

CREATE TABLE IF NOT EXISTS public.client_merges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  -- A later merge of the kept record moves this row along with everything else.
  kept_client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  removed_client_id UUID NOT NULL,
  removed_name TEXT,
  removed_email TEXT,
  removed_phone TEXT,
  removed_whatsapp TEXT,
  removed_record JSONB NOT NULL,
  moved JSONB NOT NULL DEFAULT '{}'::jsonb,
  merged_by UUID,
  merged_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.client_merges IS 'Two records of one person joined: who did it, the whole record that went, and what moved. Its email and numbers still find the kept client.';
CREATE INDEX IF NOT EXISTS client_merges_kept ON public.client_merges (kept_client_id);
CREATE INDEX IF NOT EXISTS client_merges_tenant ON public.client_merges (tenant_id, merged_at DESC);

CREATE TABLE IF NOT EXISTS public.client_not_duplicates (
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  client_a UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  client_b UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  decided_by UUID,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (client_a, client_b),
  CHECK (client_a < client_b)
);
COMMENT ON TABLE public.client_not_duplicates IS 'Two clients who share an email or a number and are two people (a couple, a family).';

ALTER TABLE public.client_merges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_not_duplicates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS client_merges_read ON public.client_merges;
CREATE POLICY client_merges_read ON public.client_merges FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS client_not_duplicates_read ON public.client_not_duplicates;
CREATE POLICY client_not_duplicates_read ON public.client_not_duplicates FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.client_merges, public.client_not_duplicates FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.client_merges, public.client_not_duplicates TO authenticated;
GRANT ALL ON public.client_merges, public.client_not_duplicates TO service_role;

-- ---------------------------------------------------------------- 3. indexes

CREATE INDEX IF NOT EXISTS clients_match_email ON public.clients (tenant_id, lower(trim(email)));
CREATE INDEX IF NOT EXISTS clients_match_phone ON public.clients (tenant_id, contact_digits(phone));
CREATE INDEX IF NOT EXISTS clients_match_whatsapp ON public.clients (tenant_id, contact_digits(whatsapp));

-- --------------------------------------------------------------- 1. the rule

/* The company's clients with this email or number, the best one first: by
   email before by number, then the oldest record. SECURITY INVOKER: the
   caller's row-level security applies. */
CREATE OR REPLACE FUNCTION public.client_matches(p_tenant_id uuid, p_email text, p_phone text)
RETURNS TABLE (id uuid, full_name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH hit AS (
    SELECT c.id, 1 AS how FROM clients c
     WHERE c.tenant_id = p_tenant_id AND lower(trim(c.email)) = nullif(lower(trim(p_email)), '')
    UNION ALL
    SELECT c.id, 2 FROM clients c
     WHERE c.tenant_id = p_tenant_id AND contact_digits(c.phone) = contact_digits(p_phone)
    UNION ALL
    SELECT c.id, 2 FROM clients c
     WHERE c.tenant_id = p_tenant_id AND contact_digits(c.whatsapp) = contact_digits(p_phone)
    UNION ALL
    SELECT m.kept_client_id, CASE WHEN lower(trim(m.removed_email)) = nullif(lower(trim(p_email)), '') THEN 1 ELSE 2 END
      FROM client_merges m
     WHERE m.tenant_id = p_tenant_id
       AND (   lower(trim(m.removed_email)) = nullif(lower(trim(p_email)), '')
            OR contact_digits(p_phone) IN (contact_digits(m.removed_phone), contact_digits(m.removed_whatsapp)))
  )
  SELECT c.id, c.full_name::text
    FROM (SELECT hit.id, min(hit.how) AS how FROM hit GROUP BY hit.id) h
    JOIN clients c ON c.id = h.id
   ORDER BY h.how, c.created_at, c.id
$$;
REVOKE ALL ON FUNCTION public.client_matches(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.client_matches(uuid, text, text) TO authenticated, service_role;

/* The company's one client with this email or phone; NULL when none or several. */
CREATE OR REPLACE FUNCTION public.client_for_contact(p_tenant_id uuid, p_email text, p_phone text)
RETURNS uuid LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE WHEN count(*) = 1 THEN (array_agg(m.id))[1] END FROM client_matches(p_tenant_id, p_email, p_phone) m
$$;

-- ------------------------------------------------------------ 2. every door in

/* The client with this email or number, else a new one from p_new (column →
   value; columns left out keep their defaults). Someone filed twice already is
   not filed a third time: the best match is used. SECURITY INVOKER. */
CREATE OR REPLACE FUNCTION public.find_or_create_client(p_tenant_id uuid, p_email text, p_phone text, p_new jsonb)
RETURNS TABLE (id uuid, full_name text, created boolean)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  v_email text := nullif(lower(trim(p_email)), '');
  v_digits text := contact_digits(p_phone);
  v_row jsonb := coalesce(p_new, '{}'::jsonb) - 'id' || jsonb_build_object('tenant_id', p_tenant_id);
  v_columns text;
BEGIN
  -- Always the email first, then the number, so two of these never wait for
  -- each other.
  IF v_email IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('client:' || p_tenant_id::text || ':' || v_email, 0));
  END IF;
  IF v_digits IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('client:' || p_tenant_id::text || ':' || v_digits, 0));
  END IF;

  RETURN QUERY SELECT m.id, m.full_name, false FROM client_matches(p_tenant_id, p_email, p_phone) m LIMIT 1;
  IF FOUND THEN
    RETURN;
  END IF;

  SELECT string_agg(quote_ident(k), ', ') INTO v_columns FROM jsonb_object_keys(v_row) k;
  RETURN QUERY EXECUTE format(
    'INSERT INTO public.clients (%1$s) SELECT %1$s FROM jsonb_populate_record(NULL::public.clients, $1) RETURNING id, full_name::text, true',
    v_columns) USING v_row;
END;
$$;
REVOKE ALL ON FUNCTION public.find_or_create_client(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_or_create_client(uuid, text, text, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------- 4. merging

/* Pairs of clients who share an email or a number, without the pairs somebody
   said are two people. */
CREATE OR REPLACE FUNCTION public.duplicate_clients(p_tenant_id uuid)
RETURNS TABLE (client_a uuid, client_b uuid, same_email boolean, same_phone boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH reach AS (
    SELECT c.id, 'e' AS kind, nullif(lower(trim(c.email)), '') AS value FROM clients c WHERE c.tenant_id = p_tenant_id
    UNION SELECT c.id, 'p', contact_digits(c.phone) FROM clients c WHERE c.tenant_id = p_tenant_id
    UNION SELECT c.id, 'p', contact_digits(c.whatsapp) FROM clients c WHERE c.tenant_id = p_tenant_id
  )
  SELECT a.id, b.id, bool_or(a.kind = 'e'), bool_or(a.kind = 'p')
    FROM reach a JOIN reach b ON b.kind = a.kind AND b.value = a.value AND a.id < b.id
   WHERE NOT EXISTS (SELECT 1 FROM client_not_duplicates n WHERE n.client_a = a.id AND n.client_b = b.id)
   GROUP BY a.id, b.id
$$;
REVOKE ALL ON FUNCTION public.duplicate_clients(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.duplicate_clients(uuid) TO authenticated, service_role;

/* Everything of p_remove moves to p_keep, the kept record takes what it was
   missing, and the other record goes (whole, into client_merges). Every table
   with a key to clients is found by itself, so a table added later is moved
   too. All or nothing. Returns the merge. */
CREATE OR REPLACE FUNCTION public.merge_clients(p_tenant_id uuid, p_keep uuid, p_remove uuid, p_by uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_keep clients;
  v_gone clients;
  v_moved jsonb := '{}'::jsonb;
  v_count bigint;
  v_merge uuid;
  v_fill text;
  r RECORD;
BEGIN
  IF p_keep = p_remove THEN
    RAISE EXCEPTION 'merge_same_client';
  END IF;
  -- Both rows, always in the same order.
  PERFORM 1 FROM clients c WHERE c.id IN (p_keep, p_remove) ORDER BY c.id FOR UPDATE;
  SELECT * INTO v_keep FROM clients c WHERE c.id = p_keep AND c.tenant_id = p_tenant_id;
  SELECT * INTO v_gone FROM clients c WHERE c.id = p_remove AND c.tenant_id = p_tenant_id;
  IF v_keep.id IS NULL OR v_gone.id IS NULL THEN
    RAISE EXCEPTION 'merge_client_not_found';
  END IF;

  -- Records changing hands are not somebody writing or booking today: the
  -- sales board's triggers stay quiet (see their WHEN below).
  PERFORM set_config('autoura.merging_clients', 'on', true);

  -- One row of preferences per client: the kept client's own stays.
  IF EXISTS (SELECT 1 FROM client_preferences WHERE client_id = p_keep) THEN
    DELETE FROM client_preferences WHERE client_id = p_remove;
  END IF;
  DELETE FROM client_not_duplicates WHERE p_remove IN (client_a, client_b);

  FOR r IN
    SELECT k.conrelid::regclass::text AS tbl, a.attname AS col
      FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
     WHERE k.contype = 'f' AND k.confrelid = 'public.clients'::regclass AND cardinality(k.conkey) = 1
    UNION
    -- The three that hold a client without a key.
    SELECT v.tbl, v.col FROM (VALUES ('template_send_log', 'client_id'), ('tour_promotion_uses', 'client_id'),
                                     ('clients', 'referred_by_client_id')) v(tbl, col)
     ORDER BY 1, 2
  LOOP
    EXECUTE format('UPDATE %s SET %I = $1 WHERE %I = $2', r.tbl, r.col, r.col) USING p_keep, p_remove;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count > 0 THEN
      v_moved := v_moved || jsonb_build_object(r.tbl, coalesce((v_moved ->> r.tbl)::bigint, 0) + v_count);
    END IF;
  END LOOP;

  INSERT INTO client_merges (tenant_id, kept_client_id, removed_client_id, removed_name, removed_email, removed_phone, removed_whatsapp, removed_record, moved, merged_by)
  VALUES (p_tenant_id, p_keep, p_remove, v_gone.full_name, v_gone.email, v_gone.phone, v_gone.whatsapp, to_jsonb(v_gone), v_moved, p_by)
  RETURNING id INTO v_merge;
  DELETE FROM clients WHERE id = p_remove;

  -- What the kept record did not have. Empty text counts as missing; the
  -- values the app files a new lead with are not somebody's answer.
  SELECT string_agg(format('%1$I = coalesce(nullif(k.%1$I::text, %2$L), g.%1$I)::%3$s', a.attname,
                           CASE WHEN a.attname = 'nationality' THEN 'Unknown' ELSE '' END, format_type(a.atttypid, a.atttypmod)), ', ')
    INTO v_fill
    FROM pg_attribute a
   WHERE a.attrelid = 'public.clients'::regclass
     AND a.attname IN ('email', 'phone', 'whatsapp', 'nationality', 'address', 'city', 'country', 'alternative_phone',
                       'address_line1', 'address_line2', 'postal_code', 'preferred_contact_method', 'best_time_to_contact',
                       'timezone', 'preferred_accommodation_level', 'company_name', 'job_title');
  EXECUTE format('UPDATE clients SET %s FROM clients k, jsonb_populate_record(NULL::clients, $2) g WHERE clients.id = $1 AND k.id = $1', v_fill)
    USING p_keep, to_jsonb(v_gone);
  UPDATE clients c SET
    date_of_birth = coalesce(c.date_of_birth, v_gone.date_of_birth),
    special_interests = coalesce(c.special_interests, v_gone.special_interests),
    dietary_restrictions = coalesce(c.dietary_restrictions, v_gone.dietary_restrictions),
    accessibility_needs = coalesce(c.accessibility_needs, v_gone.accessibility_needs),
    preferences = coalesce(c.preferences, v_gone.preferences),
    tags = coalesce(c.tags, v_gone.tags),
    notes = nullif(concat_ws(E'\n\n', nullif(c.notes, ''), nullif(v_gone.notes, '')), ''),
    internal_notes = nullif(concat_ws(E'\n\n', nullif(c.internal_notes, ''), nullif(v_gone.internal_notes, '')), ''),
    -- Someone who asked us to stop writing, on either record, still did.
    do_not_contact = c.do_not_contact OR v_gone.do_not_contact,
    do_not_contact_at = coalesce(c.do_not_contact_at, v_gone.do_not_contact_at),
    vip_status = coalesce(c.vip_status, false) OR coalesce(v_gone.vip_status, false),
    -- A customer on either record is a customer.
    status = CASE WHEN c.status IN ('lead', 'prospect') AND v_gone.status = 'active' THEN 'active' ELSE c.status END,
    last_contacted_at = greatest(c.last_contacted_at, v_gone.last_contacted_at),
    past_client_written_at = greatest(c.past_client_written_at, v_gone.past_client_written_at),
    last_trip_ended_on = greatest(c.last_trip_ended_on, v_gone.last_trip_ended_on),
    last_trip_note = coalesce(nullif(c.last_trip_note, ''), v_gone.last_trip_note),
    created_at = least(c.created_at, v_gone.created_at)
   WHERE c.id = p_keep;
  PERFORM set_config('autoura.merging_clients', '', true);
  RETURN v_merge;
END;
$$;
REVOKE ALL ON FUNCTION public.merge_clients(uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_clients(uuid, uuid, uuid, uuid) TO service_role;

-- The sales board's triggers (507), quiet while two clients become one.
DROP TRIGGER IF EXISTS trg_sales_case_conversation ON public.unified_conversations;
CREATE TRIGGER trg_sales_case_conversation
  AFTER INSERT OR UPDATE OF client_id, last_inbound_at, last_outbound_at ON public.unified_conversations
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_conversation();
DROP TRIGGER IF EXISTS trg_sales_case_enquiry ON public.publish_enquiries;
CREATE TRIGGER trg_sales_case_enquiry AFTER INSERT OR UPDATE OF client_id ON public.publish_enquiries
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_enquiry();
DROP TRIGGER IF EXISTS trg_sales_case_brief ON public.concierge_briefs;
CREATE TRIGGER trg_sales_case_brief AFTER INSERT OR UPDATE OF client_id ON public.concierge_briefs
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_brief();
DROP TRIGGER IF EXISTS trg_sales_case_itinerary ON public.itineraries;
CREATE TRIGGER trg_sales_case_itinerary AFTER INSERT OR UPDATE OF client_id ON public.itineraries
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_itinerary();
DROP TRIGGER IF EXISTS trg_sales_case_quote ON public.b2c_quotes;
CREATE TRIGGER trg_sales_case_quote AFTER INSERT OR UPDATE OF client_id, itinerary_id, status ON public.b2c_quotes
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_quote();
DROP TRIGGER IF EXISTS trg_sales_case_booking ON public.bookings;
CREATE TRIGGER trg_sales_case_booking AFTER INSERT OR UPDATE OF client_id, itinerary_id ON public.bookings
  FOR EACH ROW WHEN (current_setting('autoura.merging_clients', true) IS DISTINCT FROM 'on') EXECUTE FUNCTION public.sales_on_booking();

COMMIT;

NOTIFY pgrst, 'reload schema';
