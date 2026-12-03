-- ============================================================================
-- 491 — a person may give a task to an AI agent
-- ============================================================================
-- 489's tasks_seat_guard checks that a task's agent is the company's own. It
-- ran as the caller, and people cannot read `agents` (479), so any person's
-- write that set assigned_agent_id — generating tasks when a department's
-- seat is held by an agent — failed with "permission denied for table agents".
-- It only reads seats and agents to check the row, so it runs as its owner.
-- ============================================================================

BEGIN;

ALTER FUNCTION public.tasks_seat_guard() SECURITY DEFINER;
REVOKE ALL ON FUNCTION public.tasks_seat_guard() FROM PUBLIC, anon, authenticated;

COMMIT;
