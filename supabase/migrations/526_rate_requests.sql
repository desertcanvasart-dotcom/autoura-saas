-- ============================================================================
-- 526: rate requests (docs/plans/AGENT-RATE-REQUESTS.md, stage A)
-- ============================================================================
-- One email asking a hotel or a Nile cruise for its rate and availability,
-- sent from an itinerary's Accommodation task. The reference (RQ-XXXX) rides
-- in the subject so the supplier's reply can be matched when the mailbox
-- syncs. A request is Sent until a reply is matched (Answered), the reply
-- time passes (No reply), or a person marks it Declined or Cancelled.
--
-- Read by the company's members; written only by the server (service role),
-- which checks the caller's role and rebuilds every detail from the
-- itinerary and the rate record. The recipient is always the address on file.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.rate_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  task_id              UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  itinerary_id         UUID REFERENCES public.itineraries(id) ON DELETE CASCADE,
  -- The itinerary row it asks about (lib/rate-requests: kind, service, first date).
  row_key              TEXT NOT NULL,
  kind                 TEXT NOT NULL CONSTRAINT rate_requests_kind_check CHECK (kind IN ('hotel', 'cruise')),
  -- The rate record asked about: the row's own, or an alternative of the same city and tier.
  rate_table           TEXT CONSTRAINT rate_requests_rate_table_check CHECK (rate_table IN ('accommodation_rates', 'nile_cruises')),
  rate_id              UUID,
  is_alternative       BOOLEAN NOT NULL DEFAULT false,
  supplier_id          UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  supplier_name        TEXT NOT NULL,
  recipient_email      TEXT NOT NULL,
  reference            TEXT NOT NULL,
  -- What was asked: dates, guests, rooms or cabins, meal plan.
  details              JSONB NOT NULL DEFAULT '{}'::jsonb,
  subject              TEXT NOT NULL,
  body                 TEXT NOT NULL,
  status               TEXT NOT NULL DEFAULT 'sent'
                         CONSTRAINT rate_requests_status_check CHECK (status IN ('sent', 'answered', 'no_reply', 'declined', 'cancelled')),
  sent_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  reply_due_at         TIMESTAMPTZ NOT NULL,
  reminded_at          TIMESTAMPTZ,
  no_reply_notified_at TIMESTAMPTZ,
  answered_at          TIMESTAMPTZ,
  -- Matched replies: [{ message_id, thread_id, from, subject, snippet, received_at, matched_by }]
  replies              JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by           UUID,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT rate_requests_reference_key UNIQUE (tenant_id, reference)
);

CREATE INDEX IF NOT EXISTS rate_requests_task_idx ON public.rate_requests (tenant_id, task_id);
CREATE INDEX IF NOT EXISTS rate_requests_itinerary_idx ON public.rate_requests (tenant_id, itinerary_id);
CREATE INDEX IF NOT EXISTS rate_requests_waiting_idx ON public.rate_requests (reply_due_at) WHERE status = 'sent';
CREATE INDEX IF NOT EXISTS rate_requests_open_recipient_idx ON public.rate_requests (tenant_id, lower(recipient_email))
  WHERE status IN ('sent', 'no_reply');

COMMENT ON TABLE public.rate_requests IS
  'A rate and availability request emailed to a hotel or Nile cruise from an itinerary task (docs/plans/AGENT-RATE-REQUESTS.md).';

ALTER TABLE public.rate_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rate_requests_tenant_read ON public.rate_requests;
CREATE POLICY rate_requests_tenant_read ON public.rate_requests
  FOR SELECT TO authenticated
  USING (tenant_id = get_user_tenant_id());

DROP POLICY IF EXISTS rate_requests_service_role ON public.rate_requests;
CREATE POLICY rate_requests_service_role ON public.rate_requests
  FOR ALL TO service_role
  USING (true) WITH CHECK (true);

REVOKE INSERT, UPDATE, DELETE ON public.rate_requests FROM authenticated;
REVOKE ALL ON public.rate_requests FROM anon;

COMMIT;

NOTIFY pgrst, 'reload schema';
