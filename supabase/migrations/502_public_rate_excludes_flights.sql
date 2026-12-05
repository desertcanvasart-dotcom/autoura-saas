-- ============================================================================
-- 502 — A company's public price may leave flights out (land-only)
-- ============================================================================
-- Travel2Egypt, 2026-12-01: "flights are never in a website price". A tour
-- that really flies (Luxor → Cairo on a 7-day package) must keep the flight
-- in its programme, so operations book it and its airport assistance is
-- priced; only the PUBLIC rate leaves the fare out.
--
-- public_rate_excludes_flights: when true, the public rate (Publish, the
-- website's per-language rate, lib/publish/public-rate.ts) is priced with
-- the engine's flightsNotIncluded option: every traveller's flight fare is
-- left out; airport assistance at either end, transfers and the guide stay
-- in. Quotes and itineraries are unaffected — they price what is sold.
-- NOT NULL DEFAULT false: nothing changes for any company until it chooses.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS public_rate_excludes_flights boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.tenants.public_rate_excludes_flights IS
  'Public rate is land-only: flight fares left out, airport assistance and transfers kept (502).';

COMMIT;
