-- ============================================================================
-- Publish: the public rate PER GUIDE LANGUAGE (Travel2Egypt, 2026-11-29)
-- ============================================================================
-- "Autoura should carry a price per guide language." A tour guided in Spanish
-- or Japanese costs more than in English — the guide rate differs — so the
-- approved public rate (migration 443) now exists once per language: the
-- page in language X sells the tour with an X-speaking guide, priced by the
-- engine with that guide's rate, and approved by a manager on its own.
--
-- public_rates: { "<lang>": { tier, currency, bands: [{ minPax, maxPax, perPerson }],
--                             approvedAt, approvedBy, approverName, carried? } }
--   A language with no entry has no public price: its page shows "price on
--   request" — never another language's price.
--
-- public_rate (443) stays, written alongside the English entry, for the
-- readers that want the English rate (the email copilot) and for a deploy
-- running one version behind. Nothing is dropped.
--
-- Backfill: the one rate approved so far was priced with an English guide and
-- shown on every language of the page. It is kept as each of those languages'
-- rate so no live page changes; entries other than English are marked
-- carried=true, and the review screen asks a manager to check them against
-- that language's guide price and publish again.
-- Additive and idempotent.

ALTER TABLE public.publish_pages ADD COLUMN IF NOT EXISTS public_rates JSONB;

COMMENT ON COLUMN public.publish_pages.public_rates IS
  'Approved public rate per guide language: { lang: { tier, currency, bands, approvedAt, approvedBy, approverName, carried? } }. lib/publish/public-rate.ts';

ALTER TABLE public.publish_pages DROP CONSTRAINT IF EXISTS publish_pages_public_rates_shape;
ALTER TABLE public.publish_pages ADD CONSTRAINT publish_pages_public_rates_shape CHECK (
  public_rates IS NULL OR (kind = 'tour' AND jsonb_typeof(public_rates) = 'object')
);

UPDATE public.publish_pages p
SET public_rates = (
  SELECT jsonb_object_agg(lang, p.public_rate || jsonb_build_object(
    'approvedAt', p.public_rate_approved_at,
    'approvedBy', p.public_rate_approved_by,
    'approverName', p.public_rate_approver_name
  ) || CASE WHEN lang = 'en' THEN '{}'::jsonb ELSE '{"carried": true}'::jsonb END)
  FROM (
    SELECT 'en' AS lang
    UNION
    SELECT l.language FROM public.publish_page_locales l WHERE l.page_id = p.id
  ) langs
)
WHERE p.public_rate IS NOT NULL
  AND p.public_rate_approved_at IS NOT NULL
  AND p.public_rates IS NULL;
