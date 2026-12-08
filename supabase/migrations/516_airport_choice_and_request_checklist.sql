-- ============================================================================
-- 516: airport pick-up and drop-off per trip; the request kept with the quote
-- ============================================================================
-- Airport transfers used to come with the package: only Full Package and
-- Cruise + Land had them, and both sell hotels, so a day tour ending at the
-- airport fitted no package and lost its transfer (2026-12-08). The airport
-- is now the trip's own choice, on any package. NULL = what the package
-- usually has (lib/package-types: airportChoice).
--
-- Full Package is then Land Package with both, so it is retired: the trips
-- saved as one become that. No price or day is touched. The CHECK of 322
-- keeps the old word, for a tab opened before the change; the app reads it as
-- Land Package.
--
-- request_checklist: what the customer asked for, item by item, and how each
-- stood at the last save (lib/requests/checklist). The request itself goes in
-- source_conversation, which was there and never written.
-- ============================================================================

BEGIN;

ALTER TABLE public.itineraries
  ADD COLUMN IF NOT EXISTS airport_pickup boolean,
  ADD COLUMN IF NOT EXISTS airport_dropoff boolean,
  ADD COLUMN IF NOT EXISTS request_checklist jsonb;

COMMENT ON COLUMN public.itineraries.airport_pickup IS 'The trip starts with an airport pick-up. NULL = as its package usually does.';
COMMENT ON COLUMN public.itineraries.airport_dropoff IS 'The trip ends with an airport drop-off. NULL = as its package usually does.';
COMMENT ON COLUMN public.itineraries.request_checklist IS 'What the customer asked for, item by item, with its status at the last save. Internal: never shown to the customer.';

UPDATE public.itineraries
   SET package_type = 'land-package', airport_pickup = true, airport_dropoff = true
 WHERE package_type = 'full-package';

COMMIT;

NOTIFY pgrst, 'reload schema';
