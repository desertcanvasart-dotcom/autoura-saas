-- ============================================================================
-- 498 — customer pages: a company's website look, and the quote web page link
-- ============================================================================
--
-- docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md. A quote can go out as a branded web
-- page, as the PDF, or both (the person sending chooses). The page and the
-- itinerary share page wear the company's own website look so the customer
-- is never confused about who they are dealing with.
--
--   * tenants.customer_page — the look (palette, fonts, logo, website links),
--     validated in code (lib/customer-page/look.ts); a bad value falls back
--     field by field, it never breaks a customer's page.
--   * quote_links — the unguessable link to one quote's page. Same security
--     shape as itinerary_shares (253): no anon policies, the public page reads
--     through the service role and an allowlist projection, revoked or
--     expired tokens are a plain 404.
--   * b2c_quotes.send_parts — the last choice made in the Send dialog, per
--     channel ({"email":"both","whatsapp":"page"}), so the next send starts
--     from it. sent_parts — what the latest send carried.
-- ============================================================================

BEGIN;

ALTER TABLE tenants ADD COLUMN IF NOT EXISTS customer_page JSONB;

COMMENT ON COLUMN tenants.customer_page IS
  'The look of the pages customers open (quote page, itinerary share page): '
  'palette, fonts, logo, website links. Validated by lib/customer-page/look.ts.';

ALTER TABLE b2c_quotes ADD COLUMN IF NOT EXISTS send_parts JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE b2c_quotes ADD COLUMN IF NOT EXISTS sent_parts TEXT;
ALTER TABLE b2c_quotes DROP CONSTRAINT IF EXISTS b2c_quotes_sent_parts_check;
ALTER TABLE b2c_quotes ADD CONSTRAINT b2c_quotes_sent_parts_check
  CHECK (sent_parts IS NULL OR sent_parts IN ('page', 'pdf', 'both'));

CREATE TABLE IF NOT EXISTS quote_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  quote_id UUID NOT NULL REFERENCES b2c_quotes(id) ON DELETE CASCADE,
  -- What was priced when the link was sent (total, per person, currency,
  -- travellers, validity), as lib/quotes/quote-link.ts priceFingerprint
  -- writes it. A quote re-priced since shows no price on this link: "this
  -- quote was updated" (owner decision 6). b2c_quotes.version is never
  -- bumped by anything, so it cannot tell.
  price_fingerprint TEXT,

  -- Base64url of 24 random bytes (192 bits), made in code, never here.
  token TEXT NOT NULL UNIQUE,

  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- valid_until + 30 days (owner decision 3). Past it, a plain 404.
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,

  view_count INTEGER NOT NULL DEFAULT 0,
  first_viewed_at TIMESTAMPTZ,
  last_viewed_at TIMESTAMPTZ,

  accepted_at TIMESTAMPTZ,
  accepted_name TEXT CHECK (accepted_name IS NULL OR char_length(accepted_name) <= 120),
  declined_at TIMESTAMPTZ,
  decline_reason TEXT CHECK (decline_reason IS NULL OR char_length(decline_reason) <= 1000)
);

-- One live link per quote: a new page send revokes the one before it.
CREATE UNIQUE INDEX IF NOT EXISTS uq_quote_links_active
  ON quote_links (quote_id)
  WHERE revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_quote_links_tenant ON quote_links (tenant_id);

ALTER TABLE quote_links ENABLE ROW LEVEL SECURITY;

-- Staff READ their company's links (views, accepted). Every write is the
-- server's: the send, the public page's view and accept routes.
DROP POLICY IF EXISTS quote_links_tenant_read ON quote_links;
CREATE POLICY quote_links_tenant_read ON quote_links
  FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());

DROP POLICY IF EXISTS quote_links_service_role ON quote_links;
CREATE POLICY quote_links_service_role ON quote_links
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON quote_links FROM authenticated;
REVOKE ALL ON quote_links FROM anon;

COMMENT ON TABLE quote_links IS
  'Public links to a quote''s branded web page. Token-gated via /q/[token] '
  '(service role, allowlist projection) — never readable with the anon key. '
  'One live link per quote; revocation keeps the row, kills the link.';

COMMIT;
