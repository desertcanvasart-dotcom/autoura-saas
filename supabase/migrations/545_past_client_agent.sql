-- ============================================================================
-- 545: the past-client agent (docs/plans/PAST-CLIENT-AGENT.md, stage B)
-- ============================================================================
--   * seats.takes_past_clients: the one seat of a company that gets a task for
--     each past client due a message about a new trip (at most 5 a day).
--   * one open past-client task per client.
--   * client.past_trip: an agent may PROPOSE one personal email to a past
--     client, in its own words, with the permission it has to draft replies
--     (messages:draft). A person reads it, may change it, and approves it in
--     Approvals; nothing is sent before.
-- ============================================================================

BEGIN;

ALTER TABLE public.seats ADD COLUMN IF NOT EXISTS takes_past_clients BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS seats_one_past_clients_per_company
  ON public.seats (tenant_id) WHERE takes_past_clients;

CREATE UNIQUE INDEX IF NOT EXISTS tasks_one_open_past_client
  ON public.tasks (linked_id)
  WHERE service_type = 'past_client' AND linked_type = 'client'
    AND status IN ('todo', 'in_progress') AND coalesce(archived, false) = false;

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_kind_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_kind_check CHECK (kind IN (
  'quote.send', 'supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel',
  'whatsapp.follow_up', 'client.past_trip'));

ALTER TABLE public.action_intents DROP CONSTRAINT IF EXISTS action_intents_target_table_check;
ALTER TABLE public.action_intents ADD CONSTRAINT action_intents_target_table_check CHECK (target_table IN (
  'b2c_quotes', 'b2b_quotes', 'booking_supplier_status', 'accommodation_rates', 'nile_cruises', 'rate_requests',
  'whatsapp_conversations', 'suppliers', 'clients'));

CREATE OR REPLACE FUNCTION public.action_intent_scope(p_kind TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_kind = 'quote.send' THEN 'quotes:propose'
    WHEN p_kind IN ('whatsapp.follow_up', 'client.past_trip') THEN 'messages:draft'
    WHEN p_kind IN ('supplier.request', 'rate.request', 'rate.remind', 'rate.reply', 'supplier.message', 'supplier.cancel') THEN 'suppliers:propose'
  END
$$;

COMMIT;

NOTIFY pgrst, 'reload schema';
