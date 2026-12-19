-- ============================================================================
-- 547 — Trip cash, stage C: a receipt photo sent on WhatsApp
-- ============================================================================
-- docs/plans/TRIP-CASH.md. A photo from the number of someone carrying cash
-- on a trip running now is read by AI into a payment that waits for the
-- office, like one sent from their link (546).
--   * entered_via gains 'whatsapp'.
--   * whatsapp_message_id: the message it was read from; one payment per
--     message, so a message delivered twice is read once.
-- ============================================================================

BEGIN;

ALTER TABLE public.trip_cash_spends DROP CONSTRAINT IF EXISTS trip_cash_spends_entered_via_check;
ALTER TABLE public.trip_cash_spends ADD CONSTRAINT trip_cash_spends_entered_via_check
  CHECK (entered_via IN ('office', 'holder', 'whatsapp'));

ALTER TABLE public.trip_cash_spends
  ADD COLUMN IF NOT EXISTS whatsapp_message_id UUID REFERENCES public.whatsapp_messages(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS trip_cash_spends_one_per_message
  ON public.trip_cash_spends (whatsapp_message_id) WHERE whatsapp_message_id IS NOT NULL;

COMMENT ON COLUMN public.trip_cash_spends.whatsapp_message_id IS 'The WhatsApp photo this payment was read from (547); one payment per message.';

COMMIT;

NOTIFY pgrst, 'reload schema';
