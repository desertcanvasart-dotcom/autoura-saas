// ============================================
// The customer pressed Accept: the booking makes itself (migration 563)
// ============================================
// Owner, 2026-12-27: every quote accepted on the quote page becomes a booking
// by the same steps as Convert to Booking, with a switch for each company
// (tenant_features.book_on_accept). When it cannot, the quote stays accepted
// and the team is told why; the customer reads "We are confirming your
// booking". Nothing here may turn their Accept into an error.

import type { SupabaseClient } from '@supabase/supabase-js'
import { bookQuote } from './book-quote'

export type Booked =
  | { kind: 'booked'; bookingId: string; number: string; deposit: boolean }
  /** `already`: the trip had a booking before they accepted. */
  | { kind: 'already'; bookingId: string; number: string }
  | { kind: 'not_booked'; reason: string }
  /** The company books by hand. */
  | { kind: 'off' }

export async function booksOnAccept(db: SupabaseClient, tenantId: string): Promise<boolean> {
  const { data, error } = await db.from('tenant_features').select('book_on_accept').eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(error.message)
  return (data as { book_on_accept?: boolean } | null)?.book_on_accept === true
}

export async function bookAccepted(db: SupabaseClient, tenantId: string, quoteId: string): Promise<Booked> {
  try {
    if (!(await booksOnAccept(db, tenantId))) return { kind: 'off' }
    const { json } = await bookQuote(db as never, { tenant_id: tenantId, quote_id: quoteId, quote_type: 'b2c', userId: null, role: null })
    if (json.success && json.data) {
      return { kind: 'booked', bookingId: json.data.id, number: json.data.booking_number, deposit: json.data.status === 'pending_deposit' }
    }
    if (json.booking_id) return { kind: 'already', bookingId: json.booking_id, number: json.booking_number ?? '' }
    return { kind: 'not_booked', reason: json.error || 'The booking could not be made.' }
  } catch (e) {
    console.error('Booking an accepted quote failed:', e instanceof Error ? e.message : e)
    return { kind: 'not_booked', reason: 'Something went wrong while making the booking.' }
  }
}
