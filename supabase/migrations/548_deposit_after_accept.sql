-- ============================================================================
-- 548: the deposit link on the quote page, after Accept (owner, 2026-12-19).
--
-- "Accept the offer, and the payment link for the 10% deposit is there at
-- once; the rest is paid on arrival" — the default for every trip.
--   * tenants.balance_due — when the rest is paid: 'on_arrival' or
--     'before_trip' (balance_days_before days ahead); NULL = "before or on
--     arrival, as agreed" (the page's wording until now).
--   * tenants.deposit_pay_link — a general payment link, used when a quote
--     has none of its own (optional).
--   * b2c_quotes.deposit_pay_link — this customer's own link (a Tab link is
--     made per customer), pasted on the quote.
-- Payments are still recorded by hand: nothing here takes money.
-- ============================================================================

BEGIN;

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS balance_due TEXT
    CONSTRAINT tenants_balance_due_check CHECK (balance_due IS NULL OR balance_due IN ('on_arrival', 'before_trip')),
  ADD COLUMN IF NOT EXISTS balance_days_before INTEGER
    CONSTRAINT tenants_balance_days_before_check CHECK (balance_days_before IS NULL OR (balance_days_before >= 1 AND balance_days_before <= 365)),
  ADD COLUMN IF NOT EXISTS deposit_pay_link TEXT
    CONSTRAINT tenants_deposit_pay_link_check CHECK (deposit_pay_link IS NULL OR (deposit_pay_link ~* '^https?://' AND length(deposit_pay_link) <= 1000));

ALTER TABLE public.b2c_quotes
  ADD COLUMN IF NOT EXISTS deposit_pay_link TEXT
    CONSTRAINT b2c_quotes_deposit_pay_link_check CHECK (deposit_pay_link IS NULL OR (deposit_pay_link ~* '^https?://' AND length(deposit_pay_link) <= 1000));

COMMIT;
