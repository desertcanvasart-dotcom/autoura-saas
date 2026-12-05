-- ============================================================================
-- 492: Autoura runs agents itself (docs/integrations/RUNNING-AGENTS.md, stage A)
-- ============================================================================
--   * tenants.agent_runs_enabled: the company's kill switch for runs (off by
--     default; keys and the API are untouched by it).
--   * tenants.agent_run_token_cap: AI tokens a month across the company's
--     runs; a run that would start past it is refused (decision 3: start low).
--   * agents.runs_in_autoura / scopes / instructions / daily_run_limit: the
--     agent's own permissions now live on the agent (decision 8), backfilled
--     from its newest live key.
--   * agent_task_runs: one row per time Autoura wakes an agent for a task. Closed
--     to the browser, like agents (479): read with the service role, filtered
--     by company.
--   * agent_tokens.run_id: the short-lived key a run uses, so lists can hide it.
--   * tasks.needs_person: an agent handed the task back. Only people and the
--     service role change it.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS agent_runs_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS agent_run_token_cap BIGINT NOT NULL DEFAULT 2000000;
ALTER TABLE public.tenants DROP CONSTRAINT IF EXISTS tenants_agent_run_token_cap_check;
ALTER TABLE public.tenants ADD CONSTRAINT tenants_agent_run_token_cap_check CHECK (agent_run_token_cap >= 0);

ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS runs_in_autoura BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS scopes TEXT[];
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS instructions TEXT;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS daily_run_limit INTEGER NOT NULL DEFAULT 30;
ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_instructions_check;
ALTER TABLE public.agents ADD CONSTRAINT agents_instructions_check CHECK (instructions IS NULL OR length(instructions) <= 4000);
ALTER TABLE public.agents DROP CONSTRAINT IF EXISTS agents_daily_run_limit_check;
ALTER TABLE public.agents ADD CONSTRAINT agents_daily_run_limit_check CHECK (daily_run_limit BETWEEN 1 AND 200);

-- Decision 8: the agent carries its permissions. Start from its newest live key.
UPDATE public.agents a SET scopes = t.scopes
FROM (
  SELECT DISTINCT ON (agent_id) agent_id, scopes
  FROM public.agent_tokens
  WHERE revoked_at IS NULL AND expires_at > now()
  ORDER BY agent_id, created_at DESC
) t
WHERE t.agent_id = a.id AND a.scopes IS NULL;

CREATE TABLE IF NOT EXISTS public.agent_task_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('run_now', 'task.assigned', 'follow_up')),
  started_by UUID,
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'finished', 'handed_back', 'stopped', 'failed')),
  model TEXT,
  steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  summary TEXT CHECK (summary IS NULL OR length(summary) <= 2000),
  error TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  CHECK ((status = 'running') = (ended_at IS NULL))
);
-- One open run per task.
CREATE UNIQUE INDEX IF NOT EXISTS agent_task_runs_one_open ON public.agent_task_runs (task_id) WHERE status = 'running';
CREATE INDEX IF NOT EXISTS agent_task_runs_agent ON public.agent_task_runs (agent_id, started_at DESC);
CREATE INDEX IF NOT EXISTS agent_task_runs_tenant ON public.agent_task_runs (tenant_id, started_at DESC);
CREATE INDEX IF NOT EXISTS agent_task_runs_task ON public.agent_task_runs (task_id, started_at DESC) WHERE task_id IS NOT NULL;

ALTER TABLE public.agent_task_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agent_task_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.agent_task_runs TO service_role;

ALTER TABLE public.agent_tokens ADD COLUMN IF NOT EXISTS run_id UUID REFERENCES public.agent_task_runs(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS agent_tokens_run ON public.agent_tokens (run_id) WHERE run_id IS NOT NULL;

ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS needs_person BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.tasks_needs_person_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF agent_is_current() AND NEW.needs_person IS DISTINCT FROM OLD.needs_person THEN
    RAISE EXCEPTION 'an agent hands a task back through Autoura, not by setting needs_person' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.tasks_needs_person_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS tasks_needs_person_guard ON public.tasks;
CREATE TRIGGER tasks_needs_person_guard BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_needs_person_guard();

COMMIT;
