-- ============================================================================
-- 560: the app reads a chat and proposes the trip details
-- (docs/plans/CONVERSATIONAL-CRM.md, phase 3; owner, 2026-12-27)
-- ============================================================================
-- 1. tenant_features.reads_requests: on per company (decision 3.2). Off for all
--    until somebody switches it on.
-- 2. request_cards: the trip details of a request (a sales case). `suggested`
--    is what the AI read and nobody has confirmed; `details` is what a person
--    confirmed or typed. The AI never writes `details`.
-- 3. chat_readings: the chats waiting to be read. A message puts its chat here
--    for a minute from now, and each further message moves that on, so five
--    quick messages are read once (decision 3.1). Never more than ten minutes.
-- 4. ai_usage_days: what a company's AI work cost, per day, kind and model.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenant_features ADD COLUMN IF NOT EXISTS reads_requests BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN public.tenant_features.reads_requests IS 'The app reads customers'' chats and suggests the trip details on the request.';

-- ------------------------------------------------------------------ the card

CREATE TABLE IF NOT EXISTS public.request_cards (
  case_id UUID PRIMARY KEY REFERENCES public.sales_cases(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  suggested JSONB NOT NULL DEFAULT '{}'::jsonb,
  dismissed JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  read_failed_at TIMESTAMPTZ,
  updated_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.request_cards IS 'The trip details of a request: {field: {value, quote, at, by}}. details = confirmed by a person; suggested = read by the AI; dismissed = {field: value} a person turned down.';
CREATE INDEX IF NOT EXISTS request_cards_tenant ON public.request_cards (tenant_id);

ALTER TABLE public.request_cards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS request_cards_read ON public.request_cards;
CREATE POLICY request_cards_read ON public.request_cards FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE ALL ON public.request_cards FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.request_cards TO authenticated;
GRANT ALL ON public.request_cards TO service_role;

/* Two lists with the same things in another order are the same. */
CREATE OR REPLACE FUNCTION public.same_detail(a jsonb, b jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(a = b OR (jsonb_typeof(a) = 'array' AND jsonb_typeof(b) = 'array' AND a @> b AND b @> a), false)
$$;

/* What the AI read. A value that is confirmed already, or that a person
   turned down, is not suggested; nothing confirmed changes. */
CREATE OR REPLACE FUNCTION public.save_request_reading(p_tenant_id uuid, p_case_id uuid, p_found jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_card request_cards;
  v_key text;
  v_new jsonb;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM sales_cases s WHERE s.id = p_case_id AND s.tenant_id = p_tenant_id) THEN
    RAISE EXCEPTION 'request_not_found';
  END IF;
  INSERT INTO request_cards (case_id, tenant_id) VALUES (p_case_id, p_tenant_id) ON CONFLICT (case_id) DO NOTHING;
  SELECT * INTO v_card FROM request_cards WHERE case_id = p_case_id FOR UPDATE;
  FOR v_key, v_new IN SELECT key, value FROM jsonb_each(coalesce(p_found, '{}'::jsonb)) LOOP
    IF same_detail(v_card.details -> v_key -> 'value', v_new -> 'value') THEN
      v_card.suggested := v_card.suggested - v_key;
    ELSIF NOT same_detail(v_card.dismissed -> v_key, v_new -> 'value') THEN
      v_card.suggested := v_card.suggested || jsonb_build_object(v_key, v_new);
    END IF;
  END LOOP;
  UPDATE request_cards SET suggested = v_card.suggested, read_at = now(), read_failed_at = NULL, updated_at = now()
   WHERE case_id = p_case_id;
END;
$$;

/* A person confirms, corrects or turns down. p_set: {field: value}, a null
   value empties the field. p_drop: suggestions turned down. The client gets
   the nationality and language that were confirmed. */
CREATE OR REPLACE FUNCTION public.answer_request_card(
  p_tenant_id uuid, p_case_id uuid, p_set jsonb, p_drop text[], p_by uuid, p_passport text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_client uuid;
  v_card request_cards;
  v_key text;
  v_new jsonb;
  v_was jsonb;
BEGIN
  SELECT s.client_id INTO v_client FROM sales_cases s WHERE s.id = p_case_id AND s.tenant_id = p_tenant_id;
  IF v_client IS NULL THEN
    RAISE EXCEPTION 'request_not_found';
  END IF;
  INSERT INTO request_cards (case_id, tenant_id) VALUES (p_case_id, p_tenant_id) ON CONFLICT (case_id) DO NOTHING;
  SELECT * INTO v_card FROM request_cards WHERE case_id = p_case_id FOR UPDATE;

  FOR v_key, v_new IN SELECT key, value FROM jsonb_each(coalesce(p_set, '{}'::jsonb)) LOOP
    v_was := v_card.suggested -> v_key;
    IF v_was IS NOT NULL AND NOT same_detail(v_was -> 'value', v_new) THEN
      v_card.dismissed := v_card.dismissed || jsonb_build_object(v_key, v_was -> 'value');
    END IF;
    IF v_new = 'null'::jsonb THEN
      v_card.details := v_card.details - v_key;
    ELSE
      v_card.details := v_card.details || jsonb_build_object(v_key, jsonb_build_object(
        'value', v_new, 'at', now(), 'by', p_by,
        'quote', CASE WHEN same_detail(v_was -> 'value', v_new) THEN v_was -> 'quote' END));
    END IF;
    v_card.suggested := v_card.suggested - v_key;
  END LOOP;
  FOREACH v_key IN ARRAY coalesce(p_drop, '{}'::text[]) LOOP
    IF v_card.suggested ? v_key THEN
      v_card.dismissed := v_card.dismissed || jsonb_build_object(v_key, v_card.suggested -> v_key -> 'value');
      v_card.suggested := v_card.suggested - v_key;
    END IF;
  END LOOP;
  UPDATE request_cards SET details = v_card.details, suggested = v_card.suggested, dismissed = v_card.dismissed,
         updated_by = p_by, updated_at = now()
   WHERE case_id = p_case_id;

  IF jsonb_typeof(p_set -> 'nationality') = 'string' THEN
    UPDATE clients SET nationality = p_set ->> 'nationality', passport_type = coalesce(p_passport, passport_type)
     WHERE id = v_client AND tenant_id = p_tenant_id;
  END IF;
  IF jsonb_typeof(p_set -> 'language') = 'string' THEN
    UPDATE clients SET preferred_language = p_set ->> 'language' WHERE id = v_client AND tenant_id = p_tenant_id;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.save_request_reading(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.answer_request_card(uuid, uuid, jsonb, text[], uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_request_reading(uuid, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.answer_request_card(uuid, uuid, jsonb, text[], uuid, text) TO service_role;

-- ------------------------------------------------------ chats waiting to be read

CREATE TABLE IF NOT EXISTS public.chat_readings (
  conversation_id UUID PRIMARY KEY REFERENCES public.unified_conversations(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  due_at TIMESTAMPTZ NOT NULL,
  waiting_since TIMESTAMPTZ NOT NULL DEFAULT now(),
  tries INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS chat_readings_due ON public.chat_readings (due_at);
ALTER TABLE public.chat_readings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chat_readings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.chat_readings TO service_role;

/* They wrote: read the chat once it has been quiet for a minute. */
CREATE OR REPLACE FUNCTION public.queue_chat_reading()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NULL
     -- Old mail arriving with a sync is not somebody writing now.
     OR NEW.last_inbound_at IS NULL OR NEW.last_inbound_at < now() - interval '1 day'
     OR (TG_OP = 'UPDATE' AND NEW.client_id IS NOT DISTINCT FROM OLD.client_id AND NEW.last_inbound_at <= OLD.last_inbound_at)
     OR NOT EXISTS (SELECT 1 FROM tenant_features f WHERE f.tenant_id = NEW.tenant_id AND f.reads_requests) THEN
    RETURN NULL;
  END IF;
  INSERT INTO chat_readings AS r (conversation_id, tenant_id, due_at) VALUES (NEW.id, NEW.tenant_id, now() + interval '1 minute')
  ON CONFLICT (conversation_id) DO UPDATE
    SET due_at = least(now() + interval '1 minute', greatest(now(), r.waiting_since + interval '10 minutes')), tries = 0;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Never the message's problem.
  RAISE WARNING 'reading of conversation % not queued: %', NEW.id, SQLERRM;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.queue_chat_reading() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_queue_chat_reading ON public.unified_conversations;
CREATE TRIGGER trg_queue_chat_reading AFTER INSERT OR UPDATE OF last_inbound_at, client_id ON public.unified_conversations
  FOR EACH ROW EXECUTE FUNCTION public.queue_chat_reading();

/* Takes the chats that are due, for ten minutes: a reader that dies leaves
   them to the next one. A message meanwhile moves due_at, so the reader's
   "done" (which names the due_at it was given) leaves the chat waiting. */
CREATE OR REPLACE FUNCTION public.claim_chat_readings(p_limit integer)
RETURNS TABLE (conversation_id uuid, tenant_id uuid, due_at timestamptz, tries integer)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE chat_readings r
     SET due_at = now() + interval '10 minutes', waiting_since = now(), tries = r.tries + 1
   WHERE r.conversation_id IN (
     SELECT q.conversation_id FROM chat_readings q WHERE q.due_at <= now() ORDER BY q.due_at LIMIT p_limit FOR UPDATE SKIP LOCKED)
  RETURNING r.conversation_id, r.tenant_id, r.due_at, r.tries
$$;
REVOKE ALL ON FUNCTION public.claim_chat_readings(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_chat_readings(integer) TO service_role;

-- ---------------------------------------------------------------- AI cost

CREATE TABLE IF NOT EXISTS public.ai_usage_days (
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  kind TEXT NOT NULL,
  model TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  cost_usd NUMERIC(14, 6) NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, day, kind, model)
);
COMMENT ON TABLE public.ai_usage_days IS 'AI work per company and day. cost_usd is an estimate from list prices (lib/ai/models.ts).';
ALTER TABLE public.ai_usage_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_days FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_usage_days TO service_role;

CREATE OR REPLACE FUNCTION public.add_ai_usage(p_tenant_id uuid, p_kind text, p_model text, p_input bigint, p_output bigint, p_cost numeric)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO ai_usage_days AS d (tenant_id, day, kind, model, calls, input_tokens, output_tokens, cost_usd)
  VALUES (p_tenant_id, (now() AT TIME ZONE 'UTC')::date, p_kind, p_model, 1, p_input, p_output, p_cost)
  ON CONFLICT (tenant_id, day, kind, model) DO UPDATE
    SET calls = d.calls + 1, input_tokens = d.input_tokens + excluded.input_tokens,
        output_tokens = d.output_tokens + excluded.output_tokens, cost_usd = d.cost_usd + excluded.cost_usd
$$;
REVOKE ALL ON FUNCTION public.add_ai_usage(uuid, text, text, bigint, bigint, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_ai_usage(uuid, text, text, bigint, bigint, numeric) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
