-- ============================================================================
-- 511 — Markup by type of service: the company's own, and partner quotes
-- ============================================================================
-- docs/plans/PARTNER-PRICING.md, stage A (part 2). 510 gave a trip and its
-- lines their markup; this adds:
--   tenants.markup_by_type    percentages on cost for the types of service that
--                             have their own: {"stay": 15, "tickets": 0}. NULL
--                             (every company today) = default_margin_percent
--                             for everything. Read by tours, website prices,
--                             AI agents' quotes and booking extras.
--   b2b_quotes.markup_rules   the percentages a partner quote was priced with,
--                             as itineraries.markup_rules. NULL = one markup.
--                             The single supplement is sold at its "stay".
-- Nothing is filled in, so no existing price changes.

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS markup_by_type JSONB
    CONSTRAINT tenants_markup_by_type_check CHECK (jsonb_typeof(markup_by_type) = 'object');

ALTER TABLE public.b2b_quotes
  ADD COLUMN IF NOT EXISTS markup_rules JSONB;

COMMENT ON COLUMN public.tenants.markup_by_type IS
  'Markup on cost per type of service (lib/pricing/markup.ts). NULL = default_margin_percent for everything (511).';
COMMENT ON COLUMN public.b2b_quotes.markup_rules IS
  'The general markup and the types with their own that priced this quote. NULL = one markup, margin_percent (511).';

COMMIT;
