-- 501: a quote web page link without the price (docs/plans/TRIP-PAGE.md §7.2)
--
-- For a B2B partner who wants to show the trip to their own customers: the
-- sender makes a separate link that shows the design, the days and the
-- story, and hides the price, Accept/Decline, the PDF, the chat and every
-- booking and payment part (app/q/[token]/page.tsx).
--
-- A quote may now hold one live link of each kind: the client's priced
-- link and one without price. Sending or copying the priced link never
-- touches the no-price one, and the reverse.

BEGIN;

ALTER TABLE quote_links ADD COLUMN IF NOT EXISTS hide_price BOOLEAN NOT NULL DEFAULT false;

DROP INDEX IF EXISTS uq_quote_links_active;
CREATE UNIQUE INDEX IF NOT EXISTS uq_quote_links_active
  ON quote_links (quote_id, hide_price)
  WHERE revoked_at IS NULL;

COMMIT;
