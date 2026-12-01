-- ============================================================================
-- 481 — Agent seats, Phase 3: agents may write (scoped, keyed, attributed)
-- ============================================================================
-- docs/integrations/PLAN.md, Part B / Phase 3. Until now every write check
-- refused an agent: member_can_write() lists owner/admin/manager/member only,
-- and the manager-gated policies use user_has_role(). That stays the default.
--
-- An agent may write only inside an /api/v1 transaction that the web service
-- opened for a WRITE permission the token holds. lib/agents/db.ts (withAgent)
-- then puts, in that transaction's request.jwt.claims:
--     agent_scopes  — the token's permissions
--     agent_write   — true: this call is a write the token may make
--     agent_manage  — true: this write is one people need a manager for
--                     (recording a payment, moving service lines on)
-- Nothing else can set these: the claims of a person's request come from a
-- JWT signed by Supabase Auth, and an agent's auth user is banned from ever
-- getting one. Every check below ALSO requires the caller to be an active
-- 'agent' member of the company (agent_is_current()).
--
-- Also here:
--   * agent_idempotency — every /v1 write carries an Idempotency-Key; a retry
--     with the same key and body gets the first answer, a different body 409.
--   * agent_authenticate(hash, per_minute, write, writes_per_hour) — a write
--     budget per token, on top of the per-minute limit.
--   * communication_drafts.agent_id / agent_name — "Drafted by <agent>".
--   * agent_record_booking_payment — the company comes from the agent, never
--     from a parameter (record_booking_payment takes any tenant id).
-- ============================================================================

BEGIN;

-- ---------- what the claims say ----------

CREATE OR REPLACE FUNCTION public.agent_claim(p_key TEXT)
RETURNS JSONB LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb -> p_key
$$;

-- May the current agent make this write now? Only inside a withAgent write.
CREATE OR REPLACE FUNCTION public.agent_write_allowed(p_scope TEXT)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT agent_is_current()
     AND coalesce((agent_claim('agent_write'))::text = 'true', false)
     AND coalesce(agent_claim('agent_scopes') ? p_scope, false)
$$;
REVOKE ALL ON FUNCTION public.agent_write_allowed(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_write_allowed(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.agent_claim(text) TO authenticated, service_role;

-- ---------- the write checks admit an agent, only when flagged ----------

CREATE OR REPLACE FUNCTION public.member_can_write(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM tenant_members
    WHERE user_id = auth.uid()
      AND tenant_id = p_tenant
      AND status = 'active'
      AND (
        role IN ('owner', 'admin', 'manager', 'member')
        -- 481: an agent, inside an /api/v1 write the web service vouched for.
        OR (role = 'agent' AND coalesce((agent_claim('agent_write'))::text = 'true', false))
      )
  )
$function$;

CREATE OR REPLACE FUNCTION public.user_has_role(required_role character varying)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM tenant_members
    WHERE user_id = auth.uid()
    AND tenant_id = get_user_tenant_id()
    AND status = 'active'
    AND (
      role = required_role
      OR role = 'owner'  -- Owners have all permissions
      OR role = 'admin'  -- Admins have all permissions
      -- 481: an agent on a manager-level write its token may make.
      OR (role = 'agent' AND required_role IN ('manager', 'member')
          AND coalesce((public.agent_claim('agent_write'))::text = 'true', false)
          AND coalesce((public.agent_claim('agent_manage'))::text = 'true', false))
    )
  );
END;
$function$;

-- ---------- idempotency keys ----------

CREATE TABLE IF NOT EXISTS public.agent_idempotency (
  token_id UUID NOT NULL REFERENCES public.agent_tokens(id) ON DELETE CASCADE,
  key TEXT NOT NULL CHECK (length(key) BETWEEN 1 AND 200),
  request_hash TEXT NOT NULL,
  status_code INTEGER,
  response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (token_id, key)
);
CREATE INDEX IF NOT EXISTS agent_idempotency_created ON public.agent_idempotency (created_at);
ALTER TABLE public.agent_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_idempotency FROM anon, authenticated;

-- Claim a key inside the write's own transaction. A concurrent request with
-- the same key waits on the primary key until this one commits, then sees
-- its stored answer. Answers: new | replay (with the stored response) |
-- mismatch (same key, different request).
CREATE OR REPLACE FUNCTION public.agent_idempotency_claim(p_token UUID, p_key TEXT, p_hash TEXT)
RETURNS TABLE (state TEXT, status_code INTEGER, response JSONB)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r agent_idempotency%ROWTYPE;
BEGIN
  IF NOT agent_is_current() OR NOT EXISTS (SELECT 1 FROM agent_tokens t WHERE t.id = p_token AND t.agent_id = auth.uid()) THEN
    RAISE EXCEPTION 'not this agent''s token' USING ERRCODE = '42501';
  END IF;
  INSERT INTO agent_idempotency (token_id, key, request_hash) VALUES (p_token, p_key, p_hash)
  ON CONFLICT (token_id, key) DO NOTHING;
  IF FOUND THEN
    RETURN QUERY SELECT 'new'::text, NULL::integer, NULL::jsonb; RETURN;
  END IF;
  SELECT * INTO r FROM agent_idempotency a WHERE a.token_id = p_token AND a.key = p_key;
  IF r.request_hash <> p_hash THEN
    RETURN QUERY SELECT 'mismatch'::text, NULL::integer, NULL::jsonb; RETURN;
  END IF;
  RETURN QUERY SELECT 'replay'::text, r.status_code, r.response;
END;
$$;

CREATE OR REPLACE FUNCTION public.agent_idempotency_store(p_token UUID, p_key TEXT, p_status INTEGER, p_response JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT agent_is_current() OR NOT EXISTS (SELECT 1 FROM agent_tokens t WHERE t.id = p_token AND t.agent_id = auth.uid()) THEN
    RAISE EXCEPTION 'not this agent''s token' USING ERRCODE = '42501';
  END IF;
  UPDATE agent_idempotency SET status_code = p_status, response = p_response WHERE token_id = p_token AND key = p_key;
END;
$$;

REVOKE ALL ON FUNCTION public.agent_idempotency_claim(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agent_idempotency_store(uuid, text, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_idempotency_claim(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.agent_idempotency_store(uuid, text, integer, jsonb) TO authenticated, service_role;

-- Keys live 24 hours; the activity log 90 days.
CREATE OR REPLACE FUNCTION public.agent_prune_activity(p_keep_days INTEGER DEFAULT 90)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM agent_activity WHERE at < now() - make_interval(days => greatest(p_keep_days, 1));
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM agent_idempotency WHERE created_at < now() - interval '24 hours';
  RETURN n;
END;
$$;

-- ---------- a write budget per token ----------

CREATE OR REPLACE FUNCTION public.agent_authenticate(p_token_hash TEXT, p_per_minute INTEGER, p_write BOOLEAN, p_writes_per_hour INTEGER)
RETURNS TABLE (ok BOOLEAN, reason TEXT, token_id UUID, tenant_id UUID, agent_id UUID, scopes TEXT[], agent_name TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r RECORD;
  v_writes INTEGER;
  v_name TEXT;
BEGIN
  SELECT * INTO r FROM agent_authenticate(p_token_hash, p_per_minute) a;
  IF r.ok AND p_write THEN
    SELECT count(*) INTO v_writes FROM agent_activity a
     WHERE a.token_id = r.token_id AND a.method <> 'GET' AND a.at > clock_timestamp() - interval '1 hour';
    IF v_writes >= greatest(p_writes_per_hour, 1) THEN
      RETURN QUERY SELECT false, 'write_limited'::text, r.token_id, r.tenant_id, r.agent_id, NULL::text[], NULL::text; RETURN;
    END IF;
  END IF;
  -- The agent's own name (the agents table is closed to it): "Drafted by <name>".
  IF r.ok THEN SELECT a.name INTO v_name FROM agents a WHERE a.id = r.agent_id; END IF;
  RETURN QUERY SELECT r.ok, r.reason, r.token_id, r.tenant_id, r.agent_id, r.scopes, v_name;
END;
$$;
REVOKE ALL ON FUNCTION public.agent_authenticate(text, integer, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_authenticate(text, integer, boolean, integer) TO autoura_agent_api, service_role;

-- ---------- "Drafted by <agent>" ----------

ALTER TABLE public.communication_drafts ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.communication_drafts ADD COLUMN IF NOT EXISTS agent_name TEXT;

-- ---------- recording a payment ----------

-- record_booking_payment trusts its p_tenant_id (it is called with the service
-- role). For an agent the company is the agent's own, and the permission is
-- checked here, inside the database.
CREATE OR REPLACE FUNCTION public.agent_record_booking_payment(
  p_booking_id UUID, p_amount NUMERIC, p_payment_type TEXT, p_payment_method TEXT,
  p_payment_date DATE, p_transaction_reference TEXT, p_notes TEXT
) RETURNS TABLE(payment_id uuid, payment_number text, new_total_paid numeric, new_balance_due numeric, new_status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT agent_write_allowed('payments:write') THEN
    RAISE EXCEPTION 'payments:write is not allowed here' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM record_booking_payment(
    p_booking_id, get_user_tenant_id(), generate_payment_number()::text, p_amount, p_payment_type,
    p_payment_method, p_payment_date, p_transaction_reference, p_notes, auth.uid());
END;
$$;
REVOKE ALL ON FUNCTION public.agent_record_booking_payment(uuid, numeric, text, text, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_record_booking_payment(uuid, numeric, text, text, date, text, text) TO authenticated, service_role;

COMMIT;
