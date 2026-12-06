-- ============================================================================
-- 505: a deposit for day tours of its own (owner, 2026-12-06).
--
-- Travel2Egypt asks 10% to confirm a day tour; a package's deposit is agreed
-- case by case. tenants.deposit_percent (325) is one figure for everything.
-- day_tour_deposit_percent, when set, is the deposit of a Day Trips quote and
-- booking; anything else keeps deposit_percent (blank = agreed per booking,
-- the booking default 30% until the operator changes it).
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS day_tour_deposit_percent NUMERIC
  CONSTRAINT tenants_day_tour_deposit_percent_check
    CHECK (day_tour_deposit_percent IS NULL OR (day_tour_deposit_percent >= 0 AND day_tour_deposit_percent <= 100));

COMMIT;
