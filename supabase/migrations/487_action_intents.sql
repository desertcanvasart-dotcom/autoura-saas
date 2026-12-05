-- ============================================================================
-- 487 — The approval queue, stage A: agents propose, nothing runs yet
-- ============================================================================
-- docs/integrations/APPROVAL-QUEUE.md. An AI agent can PROPOSE an action that
-- reaches a customer or supplier; a person approves, edits (the channel only)
-- or rejects it, and approving runs exactly what was proposed (stage B).
--
-- First kinds (owner decision 2026-12-02):
--   quote.send        — send a quote to its client or partner (email or WhatsApp)
--   supplier.request  — ask a service line's supplier (or remind it)
--
-- What an agent may do here, and nothing more:
--   * insert a 'proposed' row for its own company, of a kind its token may
--     propose (quotes:propose / suppliers:propose), stamped with itself;
--   * read its own rows;
--   * withdraw ('cancelled') its own row while it is still proposed.
-- It can never approve, edit, execute, or touch another agent's proposal.
-- People read the company's queue; deciding goes through the app's routes
-- (stage B), which check that the person may do the action themselves.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.action_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  agent_name TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('quote.send', 'supplier.request')),
  target_table TEXT NOT NULL CHECK (target_table IN ('b2c_quotes', 'b2b_quotes', 'booking_supplier_status')),
  target_id UUID NOT NULL,
  -- What will run, exactly (channel, recipient…), and what the approver sees.
  payload JSONB NOT NULL,
  preview JSONB NOT NULL,
  -- The target's state when proposed; approval is refused if it has changed.
  target_fingerprint TEXT NOT NULL,
  -- The agent's note to the approver. Shown as the agent's words; never trusted.
  reason TEXT CHECK (reason IS NULL OR length(reason) <= 500),
  status TEXT NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'approved', 'executed', 'failed', 'rejected', 'expired', 'cancelled')),
  decided_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  decided_by_name TEXT,
  decided_at TIMESTAMPTZ,
  decision_note TEXT CHECK (decision_note IS NULL OR length(decision_note) <= 1000),
  edited BOOLEAN NOT NULL DEFAULT false,
  edit_diff JSONB,
  executed_at TIMESTAMPTZ,
  result JSONB,
  error TEXT,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One open proposal per target and kind.
CREATE UNIQUE INDEX IF NOT EXISTS action_intents_one_open
  ON public.action_intents (tenant_id, kind, target_id) WHERE status = 'proposed';
CREATE INDEX IF NOT EXISTS action_intents_queue ON public.action_intents (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS action_intents_agent ON public.action_intents (agent_id, created_at DESC) WHERE agent_id IS NOT NULL;

ALTER TABLE public.action_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.action_intents FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.action_intents TO authenticated;

-- Which permission proposes which kind.
CREATE OR REPLACE FUNCTION public.action_intent_scope(p_kind TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE p_kind WHEN 'quote.send' THEN 'quotes:propose' WHEN 'supplier.request' THEN 'suppliers:propose' END
$$;

DROP POLICY IF EXISTS action_intents_read ON public.action_intents;
CREATE POLICY action_intents_read ON public.action_intents FOR SELECT TO authenticated
  USING (
    tenant_id = get_user_tenant_id()
    -- An agent sees its own proposals; people see the company's queue.
    AND (NOT agent_is_current() OR agent_id = auth.uid())
  );

DROP POLICY IF EXISTS action_intents_propose ON public.action_intents;
CREATE POLICY action_intents_propose ON public.action_intents FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = get_user_tenant_id()
    AND agent_id = auth.uid()
    AND status = 'proposed'
    AND agent_write_allowed(action_intent_scope(kind))
    AND decided_by IS NULL AND decided_at IS NULL AND executed_at IS NULL AND result IS NULL
    AND edited = false AND edit_diff IS NULL
    AND expires_at <= now() + interval '7 days 1 minute'
  );

DROP POLICY IF EXISTS action_intents_withdraw ON public.action_intents;
CREATE POLICY action_intents_withdraw ON public.action_intents FOR UPDATE TO authenticated
  USING (tenant_id = get_user_tenant_id() AND agent_id = auth.uid() AND status = 'proposed' AND agent_is_current())
  WITH CHECK (tenant_id = get_user_tenant_id() AND agent_id = auth.uid() AND status = 'cancelled');

-- Withdrawing may change the status (and updated_at) only.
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
  ) THEN
    RAISE EXCEPTION 'a proposal can only be withdrawn' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS action_intents_guard ON public.action_intents;
CREATE TRIGGER action_intents_guard BEFORE UPDATE ON public.action_intents
  FOR EACH ROW EXECUTE FUNCTION public.action_intents_guard();

-- A proposal nobody answered in 7 days expires. Harmless to call: it only
-- ever moves overdue 'proposed' rows to 'expired'.
CREATE OR REPLACE FUNCTION public.action_intents_expire_due()
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  UPDATE action_intents SET status = 'expired', updated_at = now()
   WHERE status = 'proposed' AND expires_at < now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.action_intents_expire_due() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.action_intents_expire_due() TO authenticated, service_role;

COMMIT;
