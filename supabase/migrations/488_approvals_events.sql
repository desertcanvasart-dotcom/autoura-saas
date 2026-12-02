-- ============================================================================
-- 488 — The approval queue, stage C: the bell and two events
-- ============================================================================
-- docs/integrations/APPROVAL-QUEUE.md.
--
--   * notified_at — when the team was told a proposal is waiting (the bell).
--     The events worker's tick tells them within seconds and stamps it, so a
--     proposal rings once.
--   * intent.proposed — an agent proposed something (insert).
--   * intent.decided  — its status moved: approved, executed, failed,
--     rejected, expired or cancelled (each move is one event; to_status says
--     which). Ids only, as every event (lib/events/catalogue.ts).
-- ============================================================================

BEGIN;

ALTER TABLE public.action_intents ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS action_intents_to_notify ON public.action_intents (created_at)
  WHERE status = 'proposed' AND notified_at IS NULL;

-- An agent may not set it (487's propose policy lists what it may set; this
-- column is new, so say so), and withdrawing may not touch it.
DROP POLICY IF EXISTS action_intents_propose ON public.action_intents;
CREATE POLICY action_intents_propose ON public.action_intents FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = get_user_tenant_id()
    AND agent_id = auth.uid()
    AND status = 'proposed'
    AND agent_write_allowed(action_intent_scope(kind))
    AND decided_by IS NULL AND decided_at IS NULL AND executed_at IS NULL AND result IS NULL
    AND edited = false AND edit_diff IS NULL AND notified_at IS NULL
    AND expires_at <= now() + interval '7 days 1 minute'
  );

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
    OR NEW.notified_at IS DISTINCT FROM OLD.notified_at
  ) THEN
    RAISE EXCEPTION 'a proposal can only be withdrawn' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- The two events. Never breaks the write it rides on.
CREATE OR REPLACE FUNCTION public.action_intents_events()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' THEN
      PERFORM events_enqueue(NEW.tenant_id, 'intent.proposed', 'action_intents', NEW.id, NULL, NEW.status, 'trigger');
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      PERFORM events_enqueue(NEW.tenant_id, 'intent.decided', 'action_intents', NEW.id, OLD.status, NEW.status, 'trigger');
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'action_intents_events: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.action_intents_events() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS action_intents_events ON public.action_intents;
CREATE TRIGGER action_intents_events AFTER INSERT OR UPDATE OF status ON public.action_intents
  FOR EACH ROW EXECUTE FUNCTION public.action_intents_events();

COMMIT;
