-- ============================================================================
-- 543: rooming lists (docs/plans/ROOMING-LISTS.md)
-- ============================================================================
-- Who sleeps with whom, for the whole trip: a room number per traveller on
-- the booking, and the room's type. Each hotel and Nile cruise line of the
-- booking remembers when its rooming list was sent, and a fingerprint of
-- what was sent, so a later change to names or rooms shows "Changed since
-- sent". The older room_type / roommate_id stay but are no longer used.
-- ============================================================================

BEGIN;

ALTER TABLE public.booking_passengers ADD COLUMN IF NOT EXISTS room_no INTEGER;
ALTER TABLE public.booking_passengers ADD COLUMN IF NOT EXISTS room_kind TEXT;
ALTER TABLE public.booking_passengers DROP CONSTRAINT IF EXISTS booking_passengers_room_no_check;
ALTER TABLE public.booking_passengers ADD CONSTRAINT booking_passengers_room_no_check CHECK (room_no IS NULL OR room_no BETWEEN 1 AND 500);
ALTER TABLE public.booking_passengers DROP CONSTRAINT IF EXISTS booking_passengers_room_kind_check;
ALTER TABLE public.booking_passengers ADD CONSTRAINT booking_passengers_room_kind_check
  CHECK (room_kind IS NULL OR room_kind IN ('double', 'twin', 'single', 'triple', 'family'));

ALTER TABLE public.booking_supplier_status ADD COLUMN IF NOT EXISTS rooming_sent_at TIMESTAMPTZ;
ALTER TABLE public.booking_supplier_status ADD COLUMN IF NOT EXISTS rooming_sent_hash TEXT;

COMMENT ON COLUMN public.booking_passengers.room_no IS 'Rooming list: the room this traveller shares, numbered per booking (docs/plans/ROOMING-LISTS.md).';
COMMENT ON COLUMN public.booking_supplier_status.rooming_sent_hash IS 'Fingerprint of the rooming list last sent to this hotel or cruise, to tell when it changed.';

COMMIT;

NOTIFY pgrst, 'reload schema';
