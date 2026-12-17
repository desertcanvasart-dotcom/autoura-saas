-- ============================================================================
-- 538: the enquiry agent follows up requests
-- ============================================================================
-- docs/plans/ENQUIRY-AGENT.md, stage A.
--   * seats.takes_enquiries: the one seat of a company that gets a task for a
--     request nobody answered, or a customer who went silent.
--   * one open enquiry task per client.
--   * whatsapp.follow_up: an agent may PROPOSE the company's own approved
--     follow-up template, with the permission it has to draft replies
--     (messages:draft). A person approves it in Approvals, as ever.
-- ============================================================================

BEGIN;

ALTER TABLE public.seats ADD COLUMN IF NOT EXISTS takes_enquiries BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS seats_one_enquiry_per_company
  ON public.seats (tenant_id) WHERE takes_enquiries;

CREATE UNIQUE INDEX IF NOT EXISTS tasks_one_open_enquiry
  ON public.tasks (linked_id)
  WHERE service_type = 'enquiry' AND linked_type = 'client'
    AND status IN ('todo', 'in_progress') AND coalesce(archived, false) = false;

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_kind_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_kind_check CHECK (kind IN (
  'quote.send', 'supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel',
  'whatsapp.follow_up'));

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_target_table_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_target_table_check CHECK (target_table IN (
  'b2c_quotes', 'b2b_quotes', 'booking_supplier_status', 'accommodation_rates', 'nile_cruises', 'rate_requests',
  'whatsapp_conversations'));

CREATE OR REPLACE FUNCTION public.action_intent_scope(p_kind TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_kind = 'quote.send' THEN 'quotes:propose'
    WHEN p_kind = 'whatsapp.follow_up' THEN 'messages:draft'
    WHEN p_kind IN ('supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel') THEN 'suppliers:propose'
  END
$$;

COMMIT;
