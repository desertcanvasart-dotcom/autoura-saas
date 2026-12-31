-- ============================================================================
-- 566: a jeep's price by the number of people in it
-- ============================================================================
-- Owner, 2026-12-29: a 4x4 in Siwa or Bahariya takes 4 people at most, and its
-- price differs for 1, 2, 3 and 4. A transport card held one price per vehicle.
--
-- people_prices is that list: the price of the WHOLE car with 1 person in it,
-- with 2, and so on; its length is how many people one car takes. NULL = one
-- price whatever the number, as before. base_rate_eur keeps the full car's
-- price, so every list that shows one price still has one. In rate_currency,
-- like the row's other amounts. The rule: lib/pricing/people-prices.ts.
-- ============================================================================

BEGIN;

ALTER TABLE public.transportation_rates ADD COLUMN IF NOT EXISTS people_prices JSONB;

ALTER TABLE public.transportation_rates DROP CONSTRAINT IF EXISTS transportation_rates_people_prices_list;
ALTER TABLE public.transportation_rates ADD CONSTRAINT transportation_rates_people_prices_list
  CHECK (people_prices IS NULL OR CASE WHEN jsonb_typeof(people_prices) = 'array' THEN jsonb_array_length(people_prices) BETWEEN 1 AND 12 ELSE false END);

COMMENT ON COLUMN public.transportation_rates.people_prices IS 'The whole car''s price with 1 person, 2, 3 … in it; the length is what one car takes. NULL = one price (base_rate_eur).';

COMMIT;

NOTIFY pgrst, 'reload schema';
