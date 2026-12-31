// ============================================
// Saving a trip again: what must not change by itself
// ============================================
// Owner, 2026-12-30:
//   · BOOKED: the trip's cost lines are the booking's. Saving the trip again
//     from the Quote Builder replaced them (all of them, at today's rates)
//     while the booking's price stayed. Now it is refused, and staff may save
//     their changes as a new trip.
//   · SENT: the customer has the quote. Staff are asked each time: change the
//     quote they have, or make a new one and leave theirs as it is.
//
// Asked before anything is written. A read that fails refuses the save: "not
// booked" is never a guess.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'

/** The customer (or partner) has these: a price change is one they can see. */
export const SENT_STATUSES: Record<'b2c' | 'b2b', readonly string[]> = { b2c: ['sent', 'viewed'], b2b: ['sent'] }

export const isSentQuote = (type: 'b2c' | 'b2b', status: unknown): boolean => SENT_STATUSES[type].includes(String(status))

export type ResaveStop =
  | { reason: 'booked'; number: string; error: string }
  | { reason: 'sent'; quoteId: string; number: string; error: string }

/** The booking this trip has, if any (a cancelled one protects nothing). */
export async function bookingOfTrip(db: SupabaseClient, tenantId: string, itineraryId: string): Promise<string | null> {
  const { data, error } = await db
    .from('bookings').select('booking_number, status')
    .eq('tenant_id', tenantId).eq('itinerary_id', itineraryId)
  if (error) throw new Error(`Could not check whether this trip is booked: ${error.message}`)
  const live = ((data ?? []) as Array<{ booking_number: string | null; status: string | null }>).find(b => b.status !== 'cancelled')
  return live ? live.booking_number || 'A booking' : null
}

/** Why this save must stop and ask, or null. `updateSent`: staff said to change the quote already sent. */
export async function resaveStop(
  db: SupabaseClient, tenantId: string,
  trip: { itineraryId: string; type: 'b2c' | 'b2b' }, updateSent: boolean, { t }: Words = ENGLISH,
): Promise<ResaveStop | null> {
  const booked = await bookingOfTrip(db, tenantId, trip.itineraryId)
  if (booked) {
    return {
      reason: 'booked', number: booked,
      error: t('{number} is a booking of this trip, so its costs stay as they were agreed. Save your changes as a new trip instead.', { number: booked }),
    }
  }
  if (updateSent) return null
  const { data, error } = await db
    .from(trip.type === 'b2b' ? 'b2b_quotes' : 'b2c_quotes').select('id, quote_number, status')
    .eq('itinerary_id', trip.itineraryId)
    .in('status', trip.type === 'b2b' ? ['draft', 'sent'] : ['draft', 'sent', 'viewed'])
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw new Error(`Could not check whether the quote was sent: ${error.message}`)
  const open = (data as Array<{ id: string; quote_number: string; status: string }> | null)?.[0]
  if (!open || !isSentQuote(trip.type, open.status)) return null
  return {
    reason: 'sent', quoteId: open.id, number: open.quote_number,
    error: t('{number} was already sent. Say whether to change it or to make a new quote.', { number: open.quote_number }),
  }
}
