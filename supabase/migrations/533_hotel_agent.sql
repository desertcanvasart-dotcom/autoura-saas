-- ============================================================================
-- 533 — The hotel agent: rate requests, reminders, replies and notices
-- ============================================================================
-- docs/plans/AGENT-RATE-REQUESTS.md, stages B and C. An AI agent may now
-- PROPOSE, with the permission it already has for suppliers
-- (suppliers:propose), five more emails. Nothing is sent until a person
-- approves it in Approvals, as before:
--   rate.request     — ask a hotel or cruise on its task's trip for its rate
--   rate.remind      — follow up one that has not answered
--   rate.reply       — answer a supplier that replied (the approver may edit)
--   supplier.message — write to the supplier of a booked service (may edit)
--   supplier.cancel  — tell an asked supplier a service is no longer needed
--
-- A supplier's reply to a request an agent proposed wakes that agent
-- ('supplier.replied'), which may record a short summary on the request.
-- ============================================================================

BEGIN;

-- ---------- what can be proposed ----------

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_kind_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_kind_check CHECK (kind IN (
  'quote.send', 'supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel'));

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_target_table_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_target_table_check CHECK (target_table IN (
  'b2c_quotes', 'b2b_quotes', 'booking_supplier_status', 'accommodation_rates', 'nile_cruises', 'rate_requests'));

-- One hotel can be asked for two trips at once, so "one open proposal per
-- target" also looks at which stay it is for. Blank for every other kind.
ALTER TABLE public.action_intents ADD COLUMN IF NOT EXISTS target_key TEXT NOT NULL DEFAULT '';
ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_target_key_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_target_key_check CHECK (length(target_key) <= 400);
DROP INDEX IF EXISTS public.action_intents_one_open;
CREATE UNIQUE INDEX action_intents_one_open
  ON public.action_intents (tenant_id, kind, target_id, target_key) WHERE status = 'proposed';

CREATE OR REPLACE FUNCTION public.action_intent_scope(p_kind TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_kind = 'quote.send' THEN 'quotes:propose'
    WHEN p_kind IN ('supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel') THEN 'suppliers:propose'
  END
$$;

-- As 488, plus target_key: withdrawing changes the status only.
CREATE OR REPLACE FUNCTION public.action_intents_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user = 'authenticated' AND (
       NEW.payload IS DISTINCT FROM OLD.payload OR NEW.preview IS DISTINCT FROM OLD.preview
    OR NEW.target_id IS DISTINCT FROM OLD.target_id OR NEW.kind IS DISTINCT FROM OLD.kind
    OR NEW.target_table IS DISTINCT FROM OLD.target_table OR NEW.target_fingerprint IS DISTINCT FROM OLD.target_fingerprint
    OR NEW.agent_id IS DISTINCT FROM OLD.agent_id OR NEW.agent_name IS DISTINCT FROM OLD.agent_name
    OR NEW.reason IS DISTINCT FROM OLD.reason OR NEW.decided_by IS DISTINCT FROM OLD.decided_by
    OR NEW.decided_at IS DISTINCT FROM OLD.decided_at OR NEW.edited IS DISTINCT FROM OLD.edited
    OR NEW.edit_diff IS DISTINCT FROM OLD.edit_diff OR NEW.executed_at IS DISTINCT FROM OLD.executed_at
    OR NEW.result IS DISTINCT FROM OLD.result OR NEW.error IS DISTINCT FROM OLD.error
    OR NEW.expires_at IS DISTINCT FROM OLD.expires_at OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
    OR NEW.notified_at IS DISTINCT FROM OLD.notified_at OR NEW.target_key IS DISTINCT FROM OLD.target_key
  ) THEN
    RAISE EXCEPTION 'a proposal can only be withdrawn' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ---------- the requests themselves ----------

ALTER TABLE public.rate_requests
  -- The agent that proposed it (a person approved and sent it: created_by).
  ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  -- When the newest reply was matched here, which is later than the email's own time.
  ADD COLUMN IF NOT EXISTS last_reply_at TIMESTAMPTZ,
  -- The agent's reading of the replies: {availability, price, hold_until, cancellation, note, at, agent_name}
  ADD COLUMN IF NOT EXISTS agent_summary JSONB,
  -- What we wrote back: [{ body, sent_at, sent_by }]
  ADD COLUMN IF NOT EXISTS messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Prices from a reply were checked and saved into the rates.
  ADD COLUMN IF NOT EXISTS rates_saved_at TIMESTAMPTZ;

-- Agents read it on their own connection, under the policy of 526.
GRANT SELECT ON public.rate_requests TO authenticated;

UPDATE public.rate_requests SET last_reply_at = answered_at
 WHERE last_reply_at IS NULL AND jsonb_array_length(replies) > 0;

-- An agent records its reading of a reply: on a request it proposed, or one
-- of a task it holds. Only this one column; never a status, never a rate.
CREATE OR REPLACE FUNCTION public.agent_summarise_rate_request(p_request UUID, p_summary JSONB)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  IF NOT agent_write_allowed('suppliers:propose') THEN
    RAISE EXCEPTION 'suppliers:propose is not allowed here' USING ERRCODE = '42501';
  END IF;
  IF p_summary IS NULL OR jsonb_typeof(p_summary) <> 'object' OR length(p_summary::text) > 4000 THEN
    RAISE EXCEPTION 'a summary is an object of up to 4000 characters' USING ERRCODE = '23514';
  END IF;
  UPDATE rate_requests r SET agent_summary = p_summary, updated_at = now()
   WHERE r.id = p_request AND r.tenant_id = get_user_tenant_id()
     AND jsonb_array_length(r.replies) > 0
     AND (r.agent_id = auth.uid() OR EXISTS (
           SELECT 1 FROM tasks t WHERE t.id = r.task_id AND t.tenant_id = r.tenant_id
              AND agent_reaches_task(t.assigned_to, t.assigned_agent_id, t.seat_id)));
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.agent_summarise_rate_request(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_summarise_rate_request(uuid, jsonb) TO authenticated, service_role;

-- ---------- why a run started ----------

ALTER TABLE public.agent_task_runs DROP CONSTRAINT IF EXISTS agent_task_runs_trigger_check;
ALTER TABLE public.agent_task_runs ADD CONSTRAINT agent_task_runs_trigger_check
  CHECK (trigger IN ('run_now', 'task.assigned', 'follow_up', 'supplier.replied'));

COMMIT;

NOTIFY pgrst, 'reload schema';
