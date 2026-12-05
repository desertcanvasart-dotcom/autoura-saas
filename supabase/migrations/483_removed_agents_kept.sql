-- ============================================================================
-- 483 — A removed AI agent stays listed with its activity
-- ============================================================================
-- Removing an agent deleted its agents row. Its agent_activity rows survived
-- (they carry no foreign key), but nothing on Settings › AI agents could reach
-- them any more: the company lost the record of what the agent did.
--
-- Now removing marks the row 'removed' (removed_at, removed_by) instead of
-- deleting it. Its tokens are revoked, its membership and login are still
-- deleted, so it can never call /api/v1 again: agent_authenticate already
-- refuses any status but 'active'. A removed agent does not count toward the
-- two-per-company limit, and is dropped once its activity has aged out
-- (agent_prune_activity, 90 days).
-- ============================================================================

BEGIN;

ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_status_check;
ALTER TABLE public.agents ADD CONSTRAINT agents_status_check CHECK (status IN ('active', 'suspended', 'removed'));
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS removed_at TIMESTAMPTZ;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS removed_by UUID;
ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_removed_at_check;
ALTER TABLE public.agents ADD CONSTRAINT agents_removed_at_check CHECK ((status = 'removed') = (removed_at IS NOT NULL));

-- Agents removed before 483 left activity with no agent row: list them again,
-- under a plain name, so that activity can be opened until it ages out.
INSERT INTO public.agents (id, tenant_id, name, status, removed_at, created_at, updated_at)
SELECT a.agent_id, (array_agg(a.tenant_id ORDER BY a.at DESC))[1], 'Removed agent', 'removed', max(a.at), min(a.at), now()
  FROM public.agent_activity a
 WHERE NOT EXISTS (SELECT 1 FROM public.agents g WHERE g.id = a.agent_id)
 GROUP BY a.agent_id
ON CONFLICT (id) DO NOTHING;

-- Activity lives 90 days, idempotency keys 24 hours; a removed agent goes
-- once it is older than the activity it could show.
CREATE OR REPLACE FUNCTION public.agent_prune_activity(p_keep_days INTEGER DEFAULT 90)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  DELETE FROM agent_activity WHERE at < now() - make_interval(days => greatest(p_keep_days, 1));
  GET DIAGNOSTICS n = ROW_COUNT;
  DELETE FROM agent_idempotency WHERE created_at < now() - interval '24 hours';
  DELETE FROM agents WHERE status = 'removed' AND removed_at < now() - make_interval(days => greatest(p_keep_days, 1));
  RETURN n;
END;
$$;

COMMIT;
