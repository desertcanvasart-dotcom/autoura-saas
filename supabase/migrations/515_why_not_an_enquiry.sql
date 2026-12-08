-- ============================================================================
-- 515: why a request was not an enquiry (docs/plans/SALES-BOARD.md, stage E)
-- ============================================================================
-- "Not an enquiry" now says what it was: a supplier, a job seeker, spam or
-- something else. It is kept where the lost reason is (lost_reason), so the
-- functions of 507 that record, reopen and show a closing carry it as they
-- are; closed_as says which list the word is from. Unlike the lost reasons
-- the list is fixed. Requests closed before this keep none.
-- ============================================================================

BEGIN;

ALTER TABLE public.sales_cases DROP CONSTRAINT IF EXISTS sales_cases_closing;
ALTER TABLE public.sales_cases ADD CONSTRAINT sales_cases_closing CHECK (
  (closed_as IS NULL) = (closed_at IS NULL)
  AND CASE closed_as
        WHEN 'lost' THEN lost_reason IS NOT NULL
        WHEN 'not_enquiry' THEN lost_reason IS NULL OR lost_reason IN ('supplier', 'job_seeker', 'spam', 'other')
        ELSE lost_reason IS NULL
      END);
COMMENT ON COLUMN public.sales_cases.lost_reason IS
  'Why it was closed: the company''s own word (vocabulary lost_reason) when lost; supplier, job_seeker, spam or other when not an enquiry.';

COMMIT;

NOTIFY pgrst, 'reload schema';
