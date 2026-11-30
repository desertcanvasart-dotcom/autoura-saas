-- ============================================================================
-- 478 — Outbound events: the queue, webhook subscriptions, deliveries
-- ============================================================================
-- docs/integrations/PLAN.md, Part A / Phase 1. A company's own systems are told
-- when something happens in Autoura (a lead arrives, a quote is accepted, a
-- booking is confirmed, a payment is recorded), by signed webhooks.
--
-- How it works
--   * Thin triggers on the source tables decide only WHICH event happened and
--     write one row to outbound_event_log: (event_type, entity, company, the
--     status before and after). No payload is built in SQL — the worker
--     (lib/events) builds it in TypeScript from the catalogue.
--   * Events that are not row changes (a customer opening a shared trip) are
--     written by the route itself through events_record_code_event().
--   * The worker claims unbuilt rows, builds each payload once, and fans it
--     out to the company's subscriptions (events_fan_out); then claims due
--     deliveries, signs and POSTs them, and records the outcome.
--
-- Two switches decide whether a trigger writes anything:
--   * app.suppress_events = 'on' (SET LOCAL in a migration, backfill, import
--     or manual fix) — nothing is written. Without it a backfill would send a
--     thousand "booking confirmed" events to every receiver.
--   * the company has no webhook subscription — nothing is written, so
--     companies that do not use this pay nothing.
--
-- A trigger never blocks the write it observes: its body is wrapped in an
-- EXCEPTION block that only warns (same rule as migration 439).
--
-- Server-only: every table here is closed to anon and authenticated. The app
-- reads and writes them with the service role from admin-only API routes.
-- ============================================================================

BEGIN;

-- ---------- webhook subscriptions ----------

CREATE TABLE IF NOT EXISTS public.event_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  url TEXT NOT NULL CHECK (url ~ '^https://'),
  description TEXT,
  event_types TEXT[] NOT NULL CHECK (cardinality(event_types) > 0),
  -- The signing secret, sealed with EVENTS_SECRET_KEY (AES-256-GCM,
  -- lib/events/secrets.ts). Kept recoverable because signing needs it.
  secret_ciphertext TEXT NOT NULL,
  -- After a rotation the old secret also signs, until it expires.
  previous_secret_ciphertext TEXT,
  previous_secret_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'disabled_failing')),
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  -- First failure since the last success; cleared by a success.
  failing_since TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_failure_at TIMESTAMPTZ,
  disabled_reason TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS event_subscriptions_tenant ON public.event_subscriptions (tenant_id);

-- ---------- the queue (outbox) ----------

CREATE TABLE IF NOT EXISTS public.outbound_event_log (
  id BIGSERIAL PRIMARY KEY,
  company_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  entity_table TEXT NOT NULL,
  entity_id UUID NOT NULL,
  -- A transition can only be seen inside the trigger; by the time the worker
  -- runs the row may have moved on. Everything else is read by the worker.
  from_status TEXT,
  to_status TEXT,
  source TEXT NOT NULL CHECK (source IN ('trigger', 'code')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  -- Set by the worker, once: every receiver and every retry gets these bytes.
  payload JSONB,
  schema_version INTEGER,
  built_at TIMESTAMPTZ,
  -- A row that cannot be built (unknown type, invalid payload) is set aside
  -- with the reason, never retried forever.
  build_error TEXT,
  claimed_until TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS outbound_event_log_unbuilt
  ON public.outbound_event_log (id) WHERE built_at IS NULL AND build_error IS NULL;
CREATE INDEX IF NOT EXISTS outbound_event_log_company
  ON public.outbound_event_log (company_id, id);
CREATE INDEX IF NOT EXISTS outbound_event_log_occurred
  ON public.outbound_event_log (occurred_at);

-- ---------- deliveries: one per (event, subscription) ----------

CREATE TABLE IF NOT EXISTS public.event_deliveries (
  id BIGSERIAL PRIMARY KEY,
  event_id BIGINT NOT NULL REFERENCES public.outbound_event_log(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES public.event_subscriptions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'delivering', 'delivered', 'failed', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ,
  last_http_status INTEGER,
  last_error TEXT,
  last_duration_ms INTEGER,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, subscription_id)
);
CREATE INDEX IF NOT EXISTS event_deliveries_due
  ON public.event_deliveries (next_attempt_at) WHERE status IN ('pending', 'failed', 'delivering');
CREATE INDEX IF NOT EXISTS event_deliveries_subscription
  ON public.event_deliveries (subscription_id, id DESC);

-- ---------- the always-on worker's heartbeat (one row) ----------

CREATE TABLE IF NOT EXISTS public.events_worker_heartbeat (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  beat_at TIMESTAMPTZ,
  last_summary TEXT,
  -- Set when the backup cron alerted that the worker stopped; cleared when it
  -- beats again, so a stop is announced once.
  alerted_at TIMESTAMPTZ
);

-- ---------- closed to the browser ----------

ALTER TABLE public.event_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbound_event_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events_worker_heartbeat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_subscriptions, public.outbound_event_log,
  public.event_deliveries, public.events_worker_heartbeat FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.outbound_event_log_id_seq, public.event_deliveries_id_seq FROM anon, authenticated;

-- ---------- helpers ----------

-- SET LOCAL app.suppress_events = 'on' before a bulk change that must not
-- notify anyone.
CREATE OR REPLACE FUNCTION public.events_suppressed()
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT lower(coalesce(current_setting('app.suppress_events', true), '')) IN ('on', 'true', '1')
$$;

-- A company is watched while it has any subscription (a paused or failing
-- one still queues, so it can catch up when it is fixed).
CREATE OR REPLACE FUNCTION public.events_is_watched(p_company UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_company IS NOT NULL
     AND EXISTS (SELECT 1 FROM event_subscriptions WHERE tenant_id = p_company)
$$;

-- The client stage a stored status means (lib/client-stage.ts
-- normalizeClientStage: unknown or empty is a lead).
CREATE OR REPLACE FUNCTION public.events_client_stage(p_status TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE lower(trim(coalesce(p_status, '')))
    WHEN 'active' THEN 'active'
    WHEN 'inactive' THEN 'inactive'
    WHEN 'blocked' THEN 'blocked'
    WHEN 'blacklisted' THEN 'blocked'
    ELSE 'lead'
  END
$$;

-- The one writer of the queue. Both switches apply to triggers and code alike.
CREATE OR REPLACE FUNCTION public.events_enqueue(
  p_company UUID, p_type TEXT, p_entity_table TEXT, p_entity_id UUID,
  p_from TEXT, p_to TEXT, p_source TEXT
) RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id BIGINT;
BEGIN
  IF events_suppressed() OR NOT events_is_watched(p_company) OR p_entity_id IS NULL THEN
    RETURN NULL;
  END IF;
  INSERT INTO outbound_event_log (company_id, event_type, entity_table, entity_id, from_status, to_status, source)
  VALUES (p_company, p_type, p_entity_table, p_entity_id, p_from, p_to, p_source)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- For events that are not row changes. Called by the server (service role).
CREATE OR REPLACE FUNCTION public.events_record_code_event(
  p_company UUID, p_type TEXT, p_entity_table TEXT, p_entity_id UUID
) RETURNS BIGINT LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT events_enqueue(p_company, p_type, p_entity_table, p_entity_id, NULL, NULL, 'code')
$$;

-- ---------- the trigger: which event, nothing more ----------

CREATE OR REPLACE FUNCTION public.events_record_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_old TEXT;
  v_new TEXT;
BEGIN
  BEGIN
    -- Cheapest checks first: most writes belong to companies with no receiver.
    IF events_suppressed() OR NOT events_is_watched(NEW.tenant_id) THEN
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'invoice_payments' THEN
      -- No status column: every recorded row is a payment.
      PERFORM events_enqueue(NEW.tenant_id, 'payment.recorded', TG_TABLE_NAME, NEW.id, NULL, NULL, 'trigger');
      RETURN NEW;
    END IF;

    v_new := lower(trim(coalesce(NEW.status, '')));
    v_old := CASE WHEN TG_OP = 'UPDATE' THEN lower(trim(coalesce(OLD.status, ''))) END;
    IF TG_OP = 'UPDATE' AND v_old = v_new AND TG_TABLE_NAME <> 'clients' THEN
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'clients' THEN
      v_new := events_client_stage(NEW.status);
      v_old := CASE WHEN TG_OP = 'UPDATE' THEN events_client_stage(OLD.status) END;
      IF TG_OP = 'INSERT' AND v_new = 'lead' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'lead.created', TG_TABLE_NAME, NEW.id, NULL, v_new, 'trigger');
      ELSIF TG_OP = 'UPDATE' AND v_old = 'lead' AND v_new = 'active' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'lead.converted', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;

    ELSIF TG_TABLE_NAME IN ('b2c_quotes', 'b2b_quotes') THEN
      -- 'viewed' is not an event: nothing records a quote view today.
      IF v_new IN ('sent', 'accepted', 'rejected', 'expired') THEN
        PERFORM events_enqueue(NEW.tenant_id, 'quote.' || v_new, TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;

    ELSIF TG_TABLE_NAME = 'bookings' THEN
      IF TG_OP = 'INSERT' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'booking.created', TG_TABLE_NAME, NEW.id, NULL, v_new, 'trigger');
      END IF;
      -- Confirmed = the money reached the deposit (migration 388) or the
      -- booking was made confirmed; paid_full is confirmed too. Moving between
      -- those, or on to in_progress / completed, is not a new confirmation.
      IF v_new IN ('confirmed', 'paid_full')
         AND (TG_OP = 'INSERT' OR v_old NOT IN ('confirmed', 'paid_full', 'in_progress', 'completed')) THEN
        PERFORM events_enqueue(NEW.tenant_id, 'booking.confirmed', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      ELSIF v_new = 'cancelled' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'booking.cancelled', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;

    ELSIF TG_TABLE_NAME = 'payments' THEN
      IF v_new = 'completed' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'payment.recorded', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;

    ELSIF TG_TABLE_NAME = 'booking_payments' THEN
      IF v_new IN ('received', 'cleared') AND (TG_OP = 'INSERT' OR v_old NOT IN ('received', 'cleared')) THEN
        PERFORM events_enqueue(NEW.tenant_id, 'payment.recorded', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;

    ELSIF TG_TABLE_NAME = 'invoices' THEN
      IF v_new = 'paid' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'invoice.paid', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'events_record_change on %: %', TG_TABLE_NAME, SQLERRM;
  END;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  -- Status-carrying tables: on insert, and on a change of status only.
  FOREACH t IN ARRAY ARRAY[
    'clients', 'b2c_quotes', 'b2b_quotes', 'bookings', 'payments', 'booking_payments', 'invoices'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS events_change_%I ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER events_change_%I AFTER INSERT OR UPDATE OF status ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.events_record_change()', t, t);
  END LOOP;
  -- No status column: inserts only.
  DROP TRIGGER IF EXISTS events_change_invoice_payments ON public.invoice_payments;
  CREATE TRIGGER events_change_invoice_payments AFTER INSERT ON public.invoice_payments
    FOR EACH ROW EXECUTE FUNCTION public.events_record_change();
END;
$$;

-- ---------- the worker's operations (service role only) ----------

-- Unbuilt rows, oldest first, leased so the worker and the backup cron never
-- build the same row twice.
CREATE OR REPLACE FUNCTION public.events_claim_unbuilt(p_limit INTEGER, p_lease_seconds INTEGER DEFAULT 60)
RETURNS SETOF public.outbound_event_log LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE outbound_event_log SET claimed_until = clock_timestamp() + make_interval(secs => p_lease_seconds)
   WHERE id IN (
     SELECT id FROM outbound_event_log
      WHERE built_at IS NULL AND build_error IS NULL
        AND (claimed_until IS NULL OR claimed_until < clock_timestamp())
      ORDER BY id
      LIMIT p_limit
      FOR UPDATE SKIP LOCKED)
  RETURNING *
$$;

-- Store the built payload and create one delivery per subscription of the
-- SAME company that listens to this type — in one transaction.
CREATE OR REPLACE FUNCTION public.events_fan_out(p_event_id BIGINT, p_payload JSONB, p_schema_version INTEGER)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_event outbound_event_log%ROWTYPE;
  v_count INTEGER;
BEGIN
  UPDATE outbound_event_log
     SET payload = p_payload, schema_version = p_schema_version, built_at = clock_timestamp(), claimed_until = NULL
   WHERE id = p_event_id AND built_at IS NULL
  RETURNING * INTO v_event;
  IF NOT FOUND THEN
    RETURN 0; -- already built by another run
  END IF;
  INSERT INTO event_deliveries (event_id, subscription_id, tenant_id)
  SELECT v_event.id, s.id, s.tenant_id
    FROM event_subscriptions s
   WHERE s.tenant_id = v_event.company_id
     AND v_event.event_type = ANY (s.event_types)
  ON CONFLICT (event_id, subscription_id) DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.events_set_build_error(p_event_id BIGINT, p_error TEXT)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE outbound_event_log SET build_error = left(p_error, 500), claimed_until = NULL WHERE id = p_event_id
$$;

-- Due deliveries of ACTIVE subscriptions, leased. A delivery whose worker died
-- mid-send (still 'delivering' past its lease) is due again.
CREATE OR REPLACE FUNCTION public.events_claim_deliveries(p_limit INTEGER, p_lease_seconds INTEGER DEFAULT 60)
RETURNS TABLE (
  delivery_id BIGINT, event_id BIGINT, subscription_id UUID, tenant_id UUID, attempts INTEGER,
  event_type TEXT, schema_version INTEGER, payload JSONB,
  url TEXT, secret_ciphertext TEXT, previous_secret_ciphertext TEXT, previous_secret_expires_at TIMESTAMPTZ
) LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH due AS (
    SELECT d.id FROM event_deliveries d
      JOIN event_subscriptions s ON s.id = d.subscription_id
     WHERE s.status = 'active'
       AND ((d.status IN ('pending', 'failed') AND d.next_attempt_at <= clock_timestamp())
            OR (d.status = 'delivering' AND d.locked_until < clock_timestamp()))
     ORDER BY d.next_attempt_at, d.id
     LIMIT p_limit
     FOR UPDATE OF d SKIP LOCKED
  ), claimed AS (
    UPDATE event_deliveries d
       SET status = 'delivering', locked_until = clock_timestamp() + make_interval(secs => p_lease_seconds)
      FROM due WHERE d.id = due.id
    RETURNING d.*
  )
  SELECT c.id, c.event_id, c.subscription_id, c.tenant_id, c.attempts,
         e.event_type, e.schema_version, e.payload,
         s.url, s.secret_ciphertext, s.previous_secret_ciphertext, s.previous_secret_expires_at
    FROM claimed c
    JOIN outbound_event_log e ON e.id = c.event_id
    JOIN event_subscriptions s ON s.id = c.subscription_id
$$;

-- Record one attempt and keep the subscription's failure counters. Returns
-- the counters so the worker can decide whether to disable the subscription.
CREATE OR REPLACE FUNCTION public.events_finish_delivery(
  p_delivery_id BIGINT, p_ok BOOLEAN, p_http_status INTEGER, p_error TEXT,
  p_duration_ms INTEGER, p_next_attempt_at TIMESTAMPTZ, p_dead BOOLEAN
) RETURNS TABLE (subscription_id UUID, consecutive_failures INTEGER, failing_since TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_sub UUID;
BEGIN
  UPDATE event_deliveries d SET
    attempts = d.attempts + 1,
    status = CASE WHEN p_ok THEN 'delivered' WHEN p_dead THEN 'dead' ELSE 'failed' END,
    next_attempt_at = CASE WHEN p_ok OR p_dead THEN d.next_attempt_at ELSE p_next_attempt_at END,
    locked_until = NULL,
    last_http_status = p_http_status,
    last_error = CASE WHEN p_ok THEN NULL ELSE left(p_error, 500) END,
    last_duration_ms = p_duration_ms,
    delivered_at = CASE WHEN p_ok THEN clock_timestamp() ELSE d.delivered_at END
  WHERE d.id = p_delivery_id
  RETURNING d.subscription_id INTO v_sub;

  IF v_sub IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE event_subscriptions s SET
    consecutive_failures = CASE WHEN p_ok THEN 0 ELSE s.consecutive_failures + 1 END,
    failing_since = CASE WHEN p_ok THEN NULL ELSE coalesce(s.failing_since, clock_timestamp()) END,
    last_success_at = CASE WHEN p_ok THEN clock_timestamp() ELSE s.last_success_at END,
    last_failure_at = CASE WHEN p_ok THEN s.last_failure_at ELSE clock_timestamp() END,
    updated_at = clock_timestamp()
  WHERE s.id = v_sub
  RETURNING s.id, s.consecutive_failures, s.failing_since;
END;
$$;

-- Drop built events (and their deliveries) older than the retention period,
-- and rows set aside with a build error after the same period.
CREATE OR REPLACE FUNCTION public.events_prune(p_keep_days INTEGER)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_count INTEGER;
BEGIN
  DELETE FROM outbound_event_log
   WHERE occurred_at < clock_timestamp() - make_interval(days => p_keep_days)
     AND (built_at IS NOT NULL OR build_error IS NOT NULL);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

DO $$
DECLARE
  f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'public.events_suppressed()',
    'public.events_is_watched(uuid)',
    'public.events_client_stage(text)',
    'public.events_enqueue(uuid, text, text, uuid, text, text, text)',
    'public.events_record_code_event(uuid, text, text, uuid)',
    'public.events_record_change()',
    'public.events_claim_unbuilt(integer, integer)',
    'public.events_fan_out(bigint, jsonb, integer)',
    'public.events_set_build_error(bigint, text)',
    'public.events_claim_deliveries(integer, integer)',
    'public.events_finish_delivery(bigint, boolean, integer, text, integer, timestamptz, boolean)',
    'public.events_prune(integer)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
  END LOOP;
  FOREACH f IN ARRAY ARRAY[
    'public.events_record_code_event(uuid, text, text, uuid)',
    'public.events_claim_unbuilt(integer, integer)',
    'public.events_fan_out(bigint, jsonb, integer)',
    'public.events_set_build_error(bigint, text)',
    'public.events_claim_deliveries(integer, integer)',
    'public.events_finish_delivery(bigint, boolean, integer, text, integer, timestamptz, boolean)',
    'public.events_prune(integer)'
  ]
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END;
$$;

COMMIT;
