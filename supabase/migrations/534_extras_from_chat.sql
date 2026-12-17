-- ============================================================================
-- 534: extras asked for or agreed in a chat
-- ============================================================================
-- An extra agreed in WhatsApp or by email reached the booking only when someone
-- remembered to open it and type it in.
-- 1. booking_extras says when an extra came from a conversation, and which.
-- 2. booking_extra_suggestions holds what the app noticed in a customer's
--    message and nobody has added yet. A suggestion is never money: a person
--    adds it (or not), and confirming stays the separate step it was.
-- ============================================================================

BEGIN;

ALTER TABLE public.booking_extras
  DROP CONSTRAINT IF EXISTS booking_extras_requested_via_check;
ALTER TABLE public.booking_extras
  ADD CONSTRAINT booking_extras_requested_via_check
  CHECK (requested_via IN ('portal', 'operator', 'chat'));

ALTER TABLE public.booking_extras
  ADD COLUMN IF NOT EXISTS from_chat JSONB;
COMMENT ON COLUMN public.booking_extras.from_chat IS
  'Where it was agreed: {channel, conversation_id, words}. For the office only, never shown to the customer.';

CREATE TABLE IF NOT EXISTS public.booking_extra_suggestions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  booking_id         UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  channel            TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  -- whatsapp_conversations.id or unified_conversations.id, by channel.
  conversation_id    UUID NOT NULL,
  source_message_id  TEXT NOT NULL,
  title              TEXT NOT NULL,
  -- The customer's own words.
  words              TEXT NOT NULL,
  -- true: they said yes. false: they asked.
  agreed             BOOLEAN NOT NULL DEFAULT false,
  -- An offer already on the booking that they said yes to; after adding, the
  -- extra it became.
  extra_id           UUID REFERENCES public.booking_extras(id) ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'added', 'dismissed')),
  resolved_by        UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at        TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The same thing is suggested once while it waits, and one message never
-- suggests it twice, whatever was decided the first time.
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_extra_suggestions_open
  ON public.booking_extra_suggestions (booking_id, lower(title)) WHERE status = 'open';
CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_extra_suggestions_message
  ON public.booking_extra_suggestions (tenant_id, source_message_id, lower(title));
CREATE INDEX IF NOT EXISTS idx_booking_extra_suggestions_waiting
  ON public.booking_extra_suggestions (tenant_id, created_at) WHERE status = 'open';

ALTER TABLE public.booking_extra_suggestions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS booking_extra_suggestions_select ON public.booking_extra_suggestions;
CREATE POLICY booking_extra_suggestions_select ON public.booking_extra_suggestions
  FOR SELECT USING (tenant_id = get_user_tenant_id());
DROP POLICY IF EXISTS booking_extra_suggestions_service_role ON public.booking_extra_suggestions;
CREATE POLICY booking_extra_suggestions_service_role ON public.booking_extra_suggestions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Only the server writes it.
REVOKE INSERT, UPDATE, DELETE ON public.booking_extra_suggestions FROM anon, authenticated;
GRANT ALL ON public.booking_extra_suggestions TO service_role;

COMMIT;
