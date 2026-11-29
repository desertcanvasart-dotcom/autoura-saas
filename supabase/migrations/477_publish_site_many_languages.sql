-- ============================================================================
-- Publish: a site in English plus SEVERAL languages (Travel2Egypt, 2026-11-29)
-- ============================================================================
-- Owner decision "Allow 3+ languages": Travel2Egypt sells in English, Spanish
-- and Japanese. The rule of migration 440 allowed English plus at most ONE
-- more language. It now allows English plus any number of two-letter
-- languages, keeping the rest of the rule:
--   · English first;
--   · two-letter lower-case codes, no language twice;
--   · never a right-to-left language.
-- Existing sites ({en} and {en,xx}) pass unchanged. Changes no data.
-- Idempotent (drop-and-add of one CHECK constraint).

ALTER TABLE public.publish_sites DROP CONSTRAINT IF EXISTS publish_sites_languages;
ALTER TABLE public.publish_sites ADD CONSTRAINT publish_sites_languages CHECK (
  array_to_string(languages, ',') ~ '^en(,[a-z]{2})*$'
  -- no language twice (a CHECK cannot hold a subquery: a back-reference finds a repeat)
  AND array_to_string(languages, ',') !~ '(^|,)([a-z]{2}),(.*,)?\2(,|$)'
  AND NOT (languages && ARRAY['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'dv', 'ku'])
);
