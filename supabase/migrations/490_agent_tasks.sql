-- ============================================================================
-- 490 — Seats and tasks, stage B: an AI agent works its own tasks
-- ============================================================================
-- docs/integrations/SEATS-AND-TASKS.md. Stage A (489) let a seat be held by
-- an agent and gave tasks an agent assignee. Here:
--
--   * Row security: an agent sees and changes ONLY its own tasks — assigned
--     to it, or nobody's task of a seat it holds (agent_reaches_task). Never
--     creates or deletes a task. Changing one needs the tasks:write
--     permission inside an /api/v1 write (agent_write_allowed, 481).
--   * tasks_agent_guard: what an agent may change on a task — its status
--     (todo → in_progress → done), notes, checklist and deliverables. Taking
--     a nobody's seat task puts it on the agent; finishing stamps
--     completed_by_agent_id and completed_at. Nothing else (title, dates,
--     who, which seat).
--   * action_intents.task_id: a proposal may say which task it is for (same
--     company, and a task the agent reaches).
--   * Two events, ids only: task.assigned (a new task with someone on it,
--     or its person / agent / seat changed) and task.completed (→ done).
-- ============================================================================

BEGIN;

-- ---------- which tasks an agent reaches ----------

-- The caller (an agent) reaches a task assigned to it, or a task of a seat
-- it holds that nobody has. Answers only about the caller.
CREATE OR REPLACE FUNCTION public.agent_reaches_task(p_assigned_to UUID, p_assigned_agent UUID, p_seat UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_assigned_agent = auth.uid()
      OR (p_assigned_to IS NULL AND p_assigned_agent IS NULL AND p_seat IS NOT NULL AND EXISTS (
            SELECT 1 FROM seats s WHERE s.id = p_seat AND s.holder_agent_id = auth.uid()))
$$;
REVOKE ALL ON FUNCTION public.agent_reaches_task(uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agent_reaches_task(uuid, uuid, uuid) TO authenticated, service_role;

-- Restrictive: people are untouched (agent_is_current() is false for them).
DROP POLICY IF EXISTS "Agents read their own tasks" ON public.tasks;
CREATE POLICY "Agents read their own tasks" ON public.tasks AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT agent_is_current() OR agent_reaches_task(assigned_to, assigned_agent_id, seat_id));

DROP POLICY IF EXISTS "Agents change their own tasks" ON public.tasks;
CREATE POLICY "Agents change their own tasks" ON public.tasks AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT agent_is_current() OR (agent_write_allowed('tasks:write') AND agent_reaches_task(assigned_to, assigned_agent_id, seat_id)))
  WITH CHECK (NOT agent_is_current() OR (agent_write_allowed('tasks:write') AND agent_reaches_task(assigned_to, assigned_agent_id, seat_id)));

DROP POLICY IF EXISTS "Agents never create tasks" ON public.tasks;
CREATE POLICY "Agents never create tasks" ON public.tasks AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (NOT agent_is_current());

DROP POLICY IF EXISTS "Agents never delete tasks" ON public.tasks;
CREATE POLICY "Agents never delete tasks" ON public.tasks AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT agent_is_current());

-- ---------- what an agent may change ----------

CREATE OR REPLACE FUNCTION public.tasks_agent_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- People and the service role pass; only an agent's own request is held
  -- (auth.uid() is the agent's, from the claims withAgent set).
  IF NOT agent_is_current() THEN
    RETURN NEW;
  END IF;
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.description IS DISTINCT FROM OLD.description OR NEW.due_date IS DISTINCT FROM OLD.due_date
     OR NEW.priority IS DISTINCT FROM OLD.priority OR NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
     OR NEW.seat_id IS DISTINCT FROM OLD.seat_id OR NEW.department_id IS DISTINCT FROM OLD.department_id
     OR NEW.linked_type IS DISTINCT FROM OLD.linked_type OR NEW.linked_id IS DISTINCT FROM OLD.linked_id
     OR NEW.service_type IS DISTINCT FROM OLD.service_type OR NEW.generation_snapshot IS DISTINCT FROM OLD.generation_snapshot
     OR NEW.archived IS DISTINCT FROM OLD.archived OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
     OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'an agent may change only a task''s status, notes, checklist and deliverables' USING ERRCODE = '42501';
  END IF;
  -- Its own agent only: taking a nobody's seat task, never giving one away.
  IF NEW.assigned_agent_id IS DISTINCT FROM OLD.assigned_agent_id
     AND NOT (OLD.assigned_agent_id IS NULL AND NEW.assigned_agent_id = auth.uid()) THEN
    RAISE EXCEPTION 'an agent may only take a task for itself' USING ERRCODE = '42501';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status = 'todo' AND NEW.status IN ('in_progress', 'done'))
    OR (OLD.status = 'in_progress' AND NEW.status = 'done')) THEN
    RAISE EXCEPTION 'an agent moves a task todo → in_progress → done, never back' USING ERRCODE = '42501';
  END IF;
  -- Working on a nobody's seat task makes it the agent's.
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.assigned_to IS NULL AND NEW.assigned_agent_id IS NULL THEN
    NEW.assigned_agent_id := auth.uid();
  END IF;
  IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' THEN
    NEW.completed_by_agent_id := auth.uid();
    NEW.completed_at := coalesce(NEW.completed_at, now());
  ELSIF NEW.completed_by_agent_id IS DISTINCT FROM OLD.completed_by_agent_id THEN
    RAISE EXCEPTION 'completed_by_agent_id is set by finishing a task' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.tasks_agent_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS tasks_agent_guard ON public.tasks;
CREATE TRIGGER tasks_agent_guard BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_agent_guard();

-- ---------- a proposal says which task it is for ----------

ALTER TABLE public.action_intents ADD COLUMN IF NOT EXISTS task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS action_intents_task ON public.action_intents (task_id) WHERE task_id IS NOT NULL;

-- Same company, and (for an agent) a task it reaches. Set when proposing only.
CREATE OR REPLACE FUNCTION public.action_intents_task_guard()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t tasks%ROWTYPE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Only the service role (no signed-in caller) may change it afterwards.
    IF NEW.task_id IS DISTINCT FROM OLD.task_id AND auth.uid() IS NOT NULL THEN
      RAISE EXCEPTION 'a proposal''s task is set when proposing' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.task_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO t FROM tasks WHERE id = NEW.task_id;
  IF NOT FOUND OR t.tenant_id <> NEW.tenant_id THEN
    RAISE EXCEPTION 'task belongs to another company' USING ERRCODE = '23514';
  END IF;
  IF agent_is_current()
     AND NOT agent_reaches_task(t.assigned_to, t.assigned_agent_id, t.seat_id) THEN
    RAISE EXCEPTION 'not one of this agent''s tasks' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.action_intents_task_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS action_intents_task_guard ON public.action_intents;
CREATE TRIGGER action_intents_task_guard BEFORE INSERT OR UPDATE OF task_id ON public.action_intents
  FOR EACH ROW EXECUTE FUNCTION public.action_intents_task_guard();

-- ---------- task.assigned / task.completed ----------

-- Ids only (lib/events/catalogue.ts). Never breaks the write it rides on.
CREATE OR REPLACE FUNCTION public.tasks_events()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_to TEXT;
BEGIN
  BEGIN
    v_to := CASE WHEN NEW.assigned_agent_id IS NOT NULL THEN 'agent'
                 WHEN NEW.assigned_to IS NOT NULL THEN 'person'
                 WHEN NEW.seat_id IS NOT NULL THEN 'seat' END;
    IF TG_OP = 'INSERT' THEN
      IF v_to IS NOT NULL THEN
        PERFORM events_enqueue(NEW.tenant_id, 'task.assigned', 'tasks', NEW.id, NULL, v_to, 'trigger');
      END IF;
      IF NEW.status = 'done' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'task.completed', 'tasks', NEW.id, NULL, 'done', 'trigger');
      END IF;
    ELSE
      IF v_to IS NOT NULL AND (NEW.assigned_to IS DISTINCT FROM OLD.assigned_to
          OR NEW.assigned_agent_id IS DISTINCT FROM OLD.assigned_agent_id
          OR NEW.seat_id IS DISTINCT FROM OLD.seat_id) THEN
        PERFORM events_enqueue(NEW.tenant_id, 'task.assigned', 'tasks', NEW.id,
          CASE WHEN OLD.assigned_agent_id IS NOT NULL THEN 'agent' WHEN OLD.assigned_to IS NOT NULL THEN 'person'
               WHEN OLD.seat_id IS NOT NULL THEN 'seat' END, v_to, 'trigger');
      END IF;
      IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'task.completed', 'tasks', NEW.id, OLD.status, 'done', 'trigger');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'tasks_events: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.tasks_events() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS tasks_events ON public.tasks;
CREATE TRIGGER tasks_events AFTER INSERT OR UPDATE OF assigned_to, assigned_agent_id, seat_id, status ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_events();

COMMIT;
