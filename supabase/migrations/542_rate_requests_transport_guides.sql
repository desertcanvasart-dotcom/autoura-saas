-- ============================================================================
-- 542: rate requests to transport companies and guides
--      (docs/plans/RATE-REQUESTS-TRANSPORT-GUIDES.md)
-- ============================================================================
-- A request may now go to a transport company or a guide: one per supplier
-- per trip, listing every line or day of theirs. The supplier asked is the
-- suppliers row itself (rate_table 'suppliers', rate_id = the supplier's id).
--
-- A guide or driver with only a phone can be asked on WhatsApp: a person
-- copies the text (with its reference) and sends it from their own phone.
-- Such a request has channel 'whatsapp', a phone and no email; nothing is
-- sent by the app. The agent still asks by email only.
-- ============================================================================

BEGIN;

ALTER TABLE public.rate_requests DROP CONSTRAINT IF EXISTS rate_requests_kind_check;
ALTER TABLE public.rate_requests ADD CONSTRAINT rate_requests_kind_check
  CHECK (kind IN ('hotel', 'cruise', 'transport', 'guide'));

ALTER TABLE public.rate_requests DROP CONSTRAINT IF EXISTS rate_requests_rate_table_check;
ALTER TABLE public.rate_requests ADD CONSTRAINT rate_requests_rate_table_check
  CHECK (rate_table IN ('accommodation_rates', 'nile_cruises', 'suppliers'));

ALTER TABLE public.rate_requests ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'email';
ALTER TABLE public.rate_requests DROP CONSTRAINT IF EXISTS rate_requests_channel_check;
ALTER TABLE public.rate_requests ADD CONSTRAINT rate_requests_channel_check CHECK (channel IN ('email', 'whatsapp'));
ALTER TABLE public.rate_requests ADD COLUMN IF NOT EXISTS recipient_phone TEXT;
ALTER TABLE public.rate_requests ALTER COLUMN recipient_email DROP NOT NULL;
ALTER TABLE public.rate_requests DROP CONSTRAINT IF EXISTS rate_requests_recipient_check;
ALTER TABLE public.rate_requests ADD CONSTRAINT rate_requests_recipient_check CHECK (
  (channel = 'email' AND recipient_email IS NOT NULL) OR (channel = 'whatsapp' AND recipient_phone IS NOT NULL));

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_target_table_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_target_table_check CHECK (target_table IN (
  'b2c_quotes', 'b2b_quotes', 'booking_supplier_status', 'accommodation_rates', 'nile_cruises', 'rate_requests',
  'whatsapp_conversations', 'suppliers'));

COMMIT;

NOTIFY pgrst, 'reload schema';
