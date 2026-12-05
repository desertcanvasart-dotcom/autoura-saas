-- ============================================================================
-- 500 — retire b2b_transport_packages (Transport packages)
-- ============================================================================
--
-- Transport packages priced a cruise's sightseeing, a day tour or a road
-- journey as one vehicle price. Transport rates by pickup area (city zones,
-- migrations 469–472) now price the same days, so the operator removed the
-- packages on 2026-12-05: two ways of pricing one thing.
--
--   · Luxor and Aswan days aboard a cruise take the city's own day-tour rate;
--   · Edfu, Kom Ombo and Esna days aboard need no vehicle — the ship docks at
--     the temple; Edfu's horse carriage is an activity (lib/pricing/cruise-stops);
--   · the page (/b2b/pricing-rules), its API, the engine's package steps, the
--     B2B calculator's package lookup and the Pricing Grid's package options
--     were removed with this migration.
--
-- Nothing references this table by foreign key (its only FK is its own
-- tenant_id -> tenants). No quote line was ever priced from it. RLS policies
-- and triggers drop with the table.
--
-- Pre-check (live, 2026-12-05): 2 rows, both one company's, both inactive.
--   SELECT count(*), count(*) FILTER (WHERE is_active) FROM b2b_transport_packages;

BEGIN;

DROP TABLE IF EXISTS b2b_transport_packages;

COMMIT;

-- ----------------------------------------------------------------------------
-- Post-check:
--   SELECT to_regclass('public.b2b_transport_packages');   -- expected: NULL
