-- ============================================================================
-- 485 — More outbound events (Phase 4)
-- ============================================================================
-- docs/integrations/PLAN.md, Part A. Same queue, same switches, same
-- ids-and-status payloads as 478; nine more event types:
--
--   quote.created            a quote was made (either book)
--   quote.viewed             a quote was marked viewed
--   message.received         a WhatsApp or email message came in
--   message.sent             one went out
--   service_line.transitioned a booking's service line changed status
--                            (service_booking_events, the one history every
--                            change writes; a new line is null → pending)
--   supplier.replied         the supplier itself moved a line (its link,
--                            WhatsApp or email)
--   supplier.deadline_missed a requested line passed its reply deadline
--                            (the deadline job moves it to expired)
--   expense.created          a supplier expense was recorded
--   document.generated       a supplier document (voucher, service order,
--                            guide assignment) was made
--
-- Mail sync also files old messages (a new mailbox, a catch-up after a gap):
-- a message more than a day older than its arrival in Autoura is history,
-- not news, and makes no event.
--
-- Not here: lead.classified. Nothing stores a classification as a change.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.events_record_change()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_old TEXT;
  v_new TEXT;
  v_at TIMESTAMPTZ;
  v_dir TEXT;
BEGIN
  BEGIN
    -- Cheapest checks first: most writes belong to companies with no receiver.
    IF events_suppressed() OR NOT events_is_watched(NEW.tenant_id) THEN
      RETURN NEW;
    END IF;

    -- ---------- inserts only, no status of their own (485) ----------

    IF TG_TABLE_NAME IN ('whatsapp_messages', 'email_messages') THEN
      IF TG_TABLE_NAME = 'whatsapp_messages' THEN
        v_at := coalesce(NEW.sent_at, NEW.created_at);
      ELSE
        v_at := coalesce(NEW.received_at, NEW.sent_at, NEW.created_at);
      END IF;
      IF v_at IS NOT NULL AND v_at < now() - interval '1 day' THEN
        RETURN NEW; -- an old message filed by mail sync
      END IF;
      v_dir := lower(trim(coalesce(NEW.direction, '')));
      IF v_dir = 'inbound' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'message.received', TG_TABLE_NAME, NEW.id, NULL, v_dir, 'trigger');
      ELSIF v_dir = 'outbound' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'message.sent', TG_TABLE_NAME, NEW.id, NULL, v_dir, 'trigger');
      END IF;
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'service_booking_events' THEN
      v_old := nullif(lower(trim(coalesce(NEW.from_status, ''))), '');
      v_new := nullif(lower(trim(coalesce(NEW.to_status, ''))), '');
      IF v_new IS NOT NULL AND v_new IS DISTINCT FROM v_old THEN
        PERFORM events_enqueue(NEW.tenant_id, 'service_line.transitioned', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;
      IF NEW.actor_kind = 'supplier' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'supplier.replied', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      ELSIF NEW.actor_kind = 'system' AND v_new = 'expired' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'supplier.deadline_missed', TG_TABLE_NAME, NEW.id, v_old, v_new, 'trigger');
      END IF;
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'expenses' THEN
      PERFORM events_enqueue(NEW.tenant_id, 'expense.created', TG_TABLE_NAME, NEW.id, NULL, lower(NEW.status), 'trigger');
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'supplier_documents' THEN
      PERFORM events_enqueue(NEW.tenant_id, 'document.generated', TG_TABLE_NAME, NEW.id, NULL, lower(NEW.status), 'trigger');
      RETURN NEW;
    END IF;

    IF TG_TABLE_NAME = 'invoice_payments' THEN
      -- No status column: every recorded row is a payment.
      PERFORM events_enqueue(NEW.tenant_id, 'payment.recorded', TG_TABLE_NAME, NEW.id, NULL, NULL, 'trigger');
      RETURN NEW;
    END IF;

    -- ---------- status changes (478) ----------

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
      IF TG_OP = 'INSERT' THEN
        PERFORM events_enqueue(NEW.tenant_id, 'quote.created', TG_TABLE_NAME, NEW.id, NULL, v_new, 'trigger');
      END IF;
      IF v_new IN ('sent', 'viewed', 'accepted', 'rejected', 'expired') THEN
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
REVOKE ALL ON FUNCTION public.events_record_change() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  t TEXT;
BEGIN
  -- Inserts only: each row is the event.
  FOREACH t IN ARRAY ARRAY['whatsapp_messages', 'email_messages', 'service_booking_events', 'expenses', 'supplier_documents']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS events_change_%I ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER events_change_%I AFTER INSERT ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.events_record_change()', t, t);
  END LOOP;
END;
$$;

COMMIT;
