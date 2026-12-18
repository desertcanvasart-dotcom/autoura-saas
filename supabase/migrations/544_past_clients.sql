-- ============================================================================
-- 544: past clients, stage A (docs/plans/PAST-CLIENT-AGENT.md)
-- ============================================================================
-- "Don't contact again" on a client, with when it was set. A client brought
-- in from before Autoura keeps the date their last trip ended and a few words
-- on it. And when somebody last wrote to them about a new trip, so nobody is
-- written to more than once in 12 months.
-- ============================================================================

BEGIN;

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS do_not_contact BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS do_not_contact_at TIMESTAMPTZ;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS last_trip_ended_on DATE;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS last_trip_note TEXT;
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS past_client_written_at TIMESTAMPTZ;

ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_last_trip_note_length;
ALTER TABLE public.clients ADD CONSTRAINT clients_last_trip_note_length CHECK (last_trip_note IS NULL OR length(last_trip_note) <= 500);

COMMENT ON COLUMN public.clients.do_not_contact IS 'The client asked not to be written to about new trips (or a person decided so). Checked before every past-client message.';
COMMENT ON COLUMN public.clients.do_not_contact_at IS 'When do_not_contact was set.';
COMMENT ON COLUMN public.clients.last_trip_ended_on IS 'For a client from before Autoura: the day their last trip ended, from the past-clients upload. Trips booked in Autoura are read from bookings.';
COMMENT ON COLUMN public.clients.last_trip_note IS 'For a client from before Autoura: a few words on that trip, from the upload.';
COMMENT ON COLUMN public.clients.past_client_written_at IS 'When somebody last wrote to this client about a new trip (Past clients list or the agent).';

COMMIT;

NOTIFY pgrst, 'reload schema';
