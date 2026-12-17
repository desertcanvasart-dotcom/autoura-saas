-- ============================================================================
-- 537: the trip check hands its work to a seat
-- ============================================================================
-- Trip checker, stage C (docs/plans/TRIP-CHECKER.md).
--   * seats.takes_trip_checks: the one seat of a company that gets a task for
--     each trip with something to chase.
--   * tasks.woken_at: something new was found for the task, so its agent is
--     woken now instead of at its next follow-up.
--   * one open trip-check task per booking.
-- ============================================================================

BEGIN;

ALTER TABLE public.seats ADD COLUMN IF NOT EXISTS takes_trip_checks BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS seats_one_trip_check_per_company
  ON public.seats (tenant_id) WHERE takes_trip_checks;

ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS woken_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS tasks_one_open_trip_check
  ON public.tasks (linked_id)
  WHERE service_type = 'trip_check' AND linked_type = 'booking'
    AND status IN ('todo', 'in_progress') AND coalesce(archived, false) = false;

COMMIT;
