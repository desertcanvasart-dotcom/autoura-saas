-- ============================================================================
-- 489 — Seats and tasks, stage A: who holds each kind of work
-- ============================================================================
-- docs/integrations/SEATS-AND-TASKS.md (owner decisions 2026-12-03). Step 5
-- of the My Company spec.
--
--   * tenants.my_company_enabled — switched on per company (Travel2Egypt
--     first), as agents were (479).
--   * seats — a named job inside a department ("Reservations desk"), held by
--     one person (team_members) or one AI agent (agents), or vacant. At most
--     one seat per department takes that department's generated tasks.
--   * tasks gain seat_id, assigned_agent_id (a task has a person OR an agent),
--     deliverables (what finishing it produced) and completed_by_agent_id.
--   * Staff (role member) also see and work the tasks of seats they hold. A
--     task an agent holds is no longer "unassigned" to them.
--   * Removing an agent vacates its seats; its open tasks go back to nobody.
--
-- Seats are written only through the app's routes (service role, the
-- caller's company, owner/admin), so the browser gets read access alone.
-- The agent's own task access comes in stage B (490).
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS my_company_enabled BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.seats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  description TEXT CHECK (description IS NULL OR length(description) <= 300),
  holder_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  holder_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  takes_generated BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT seats_one_holder CHECK (holder_member_id IS NULL OR holder_agent_id IS NULL)
);

CREATE INDEX IF NOT EXISTS seats_tenant ON public.seats (tenant_id, department_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS seats_one_generated_per_department ON public.seats (department_id) WHERE takes_generated;
CREATE UNIQUE INDEX IF NOT EXISTS seats_name_per_department ON public.seats (department_id, lower(btrim(name)));
CREATE INDEX IF NOT EXISTS seats_holder_member ON public.seats (holder_member_id) WHERE holder_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS seats_holder_agent ON public.seats (holder_agent_id) WHERE holder_agent_id IS NOT NULL;

-- Everything a seat points at is its own company's, and a removed agent
-- holds nothing.
CREATE OR REPLACE FUNCTION public.seats_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM departments d WHERE d.id = NEW.department_id AND d.tenant_id = NEW.tenant_id) THEN
    RAISE EXCEPTION 'seat department belongs to another company' USING ERRCODE = '23514';
  END IF;
  IF NEW.holder_member_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM team_members m WHERE m.id = NEW.holder_member_id AND m.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'seat holder belongs to another company' USING ERRCODE = '23514';
  END IF;
  IF NEW.holder_agent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM agents a WHERE a.id = NEW.holder_agent_id AND a.tenant_id = NEW.tenant_id AND a.status <> 'removed'
  ) THEN
    RAISE EXCEPTION 'seat agent is not an agent of this company' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS seats_guard ON public.seats;
CREATE TRIGGER seats_guard BEFORE INSERT OR UPDATE ON public.seats
  FOR EACH ROW EXECUTE FUNCTION public.seats_guard();

ALTER TABLE public.seats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS seats_read ON public.seats;
CREATE POLICY seats_read ON public.seats FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());
REVOKE INSERT, UPDATE, DELETE ON public.seats FROM anon, authenticated;
GRANT SELECT ON public.seats TO authenticated;

-- Tasks: a seat, an agent assignee, what it produced.
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS seat_id UUID REFERENCES public.seats(id) ON DELETE SET NULL;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS assigned_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS completed_by_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS deliverables JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_one_assignee;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_one_assignee CHECK (assigned_to IS NULL OR assigned_agent_id IS NULL);
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_deliverables_shape;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_deliverables_shape
  CHECK (jsonb_typeof(deliverables) = 'array' AND jsonb_array_length(deliverables) <= 10);

CREATE INDEX IF NOT EXISTS idx_tasks_seat ON public.tasks (seat_id) WHERE seat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_agent ON public.tasks (assigned_agent_id) WHERE assigned_agent_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.tasks_seat_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.seat_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM seats s WHERE s.id = NEW.seat_id AND s.tenant_id = NEW.tenant_id) THEN
    RAISE EXCEPTION 'task seat belongs to another company' USING ERRCODE = '23514';
  END IF;
  IF NEW.assigned_agent_id IS NOT NULL
     AND NEW.assigned_agent_id IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.assigned_agent_id END)
     AND NOT EXISTS (
       SELECT 1 FROM agents a WHERE a.id = NEW.assigned_agent_id AND a.tenant_id = NEW.tenant_id AND a.status <> 'removed'
     ) THEN
    RAISE EXCEPTION 'task agent is not an agent of this company' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tasks_seat_guard ON public.tasks;
CREATE TRIGGER tasks_seat_guard BEFORE INSERT OR UPDATE OF seat_id, assigned_agent_id, tenant_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_seat_guard();

-- Removing an agent: its seats go vacant, its open tasks go back to nobody
-- (they keep their seat). Done ones keep who did them.
CREATE OR REPLACE FUNCTION public.agents_vacate_on_remove()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'removed' AND OLD.status IS DISTINCT FROM 'removed' THEN
    UPDATE seats SET holder_agent_id = NULL WHERE holder_agent_id = NEW.id;
    UPDATE tasks SET assigned_agent_id = NULL, updated_at = now()
      WHERE assigned_agent_id = NEW.id AND status IN ('todo', 'in_progress');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.agents_vacate_on_remove() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS agents_vacate_on_remove ON public.agents;
CREATE TRIGGER agents_vacate_on_remove AFTER UPDATE OF status ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.agents_vacate_on_remove();

-- Staff (457): their own tasks, nobody's tasks, and the tasks of seats they
-- hold. A task an agent holds is not "nobody's".
CREATE OR REPLACE FUNCTION public.staff_reaches_task(p_assigned_to UUID, p_assigned_agent UUID, p_seat UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (p_assigned_to IS NULL AND p_assigned_agent IS NULL)
      OR EXISTS (SELECT 1 FROM team_members tm WHERE tm.id = p_assigned_to AND tm.user_id = auth.uid())
      OR EXISTS (
           SELECT 1 FROM seats s JOIN team_members tm ON tm.id = s.holder_member_id
           WHERE s.id = p_seat AND tm.user_id = auth.uid()
         )
$$;
REVOKE ALL ON FUNCTION public.staff_reaches_task(UUID, UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_reaches_task(UUID, UUID, UUID) TO authenticated;

DROP POLICY IF EXISTS "Staff read own or unassigned tasks" ON tasks;
CREATE POLICY "Staff read own or unassigned tasks" ON tasks
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT public.is_staff_member(tenant_id) OR public.staff_reaches_task(assigned_to, assigned_agent_id, seat_id));

DROP POLICY IF EXISTS "Staff change own or unassigned tasks" ON tasks;
CREATE POLICY "Staff change own or unassigned tasks" ON tasks
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT public.is_staff_member(tenant_id) OR public.staff_reaches_task(assigned_to, assigned_agent_id, seat_id))
  WITH CHECK (NOT public.is_staff_member(tenant_id) OR public.staff_reaches_task(assigned_to, assigned_agent_id, seat_id));

DROP POLICY IF EXISTS "Staff delete own or unassigned tasks" ON tasks;
CREATE POLICY "Staff delete own or unassigned tasks" ON tasks
  AS RESTRICTIVE FOR DELETE TO authenticated
  USING (NOT public.is_staff_member(tenant_id) OR public.staff_reaches_task(assigned_to, assigned_agent_id, seat_id));

COMMIT;
