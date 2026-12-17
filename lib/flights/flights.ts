// ============================================
// A booking's arrival and departure flight
// ============================================
// Migration 536. The traveller fills them in on the trip page, or the office
// on the booking; both go through here, so both are checked the same way.

import { createAdminClient } from '@/lib/supabase-server'
import { FLIGHT_COLS, type Direction, type Flight, type FlightFields } from '@/lib/flights/flight'

type Admin = ReturnType<typeof createAdminClient>

/** Arrival first. Null when they could not be read. */
export async function readFlights(admin: Admin, tenantId: string, bookingId: string): Promise<Flight[] | null> {
  const { data, error } = await admin.from('booking_flights').select(FLIGHT_COLS)
    .eq('tenant_id', tenantId).eq('booking_id', bookingId).order('direction')
  if (error) { console.error('flights: could not read them:', error.message); return null }
  return data as unknown as Flight[]
}

/** Save one direction; null fields take it off the booking. */
export async function saveFlight(admin: Admin, o: {
  tenantId: string; bookingId: string; direction: Direction; fields: FlightFields | null; via: 'office' | 'traveller'
}): Promise<boolean> {
  const { error } = o.fields
    ? await admin.from('booking_flights').upsert({
        tenant_id: o.tenantId, booking_id: o.bookingId, direction: o.direction, ...o.fields,
        entered_via: o.via, updated_at: new Date().toISOString(),
      }, { onConflict: 'booking_id,direction' })
    : await admin.from('booking_flights').delete().eq('tenant_id', o.tenantId).eq('booking_id', o.bookingId).eq('direction', o.direction)
  if (error) console.error('flights: could not save:', error.message)
  return !error
}
