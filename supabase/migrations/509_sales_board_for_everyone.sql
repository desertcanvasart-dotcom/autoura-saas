-- ============================================================================
-- 509: the sales board for every company (docs/plans/SALES-BOARD.md, 7.6).
--
-- Travel2Egypt, Sawa, Sillage and Afford had it first. The public site now
-- shows it as part of every plan, so it is on for the other companies and for
-- new sign-ups. The switch itself stays, for turning one company off.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants ALTER COLUMN sales_board_enabled SET DEFAULT true;

UPDATE public.tenants SET sales_board_enabled = true WHERE NOT sales_board_enabled;

COMMIT;

NOTIFY pgrst, 'reload schema';
