// ============================================
// The one link, once the trip is booked (docs/plans/TRIP-PAGE.md §3, stage C)
// ============================================
// The quote's link (/q/<token>) keeps working after Accept. When the quote has
// a booking (bookings.quote_id), the same page becomes "Your trip": the
// itinerary stays as it was, the price section becomes the booking's
// payments, and the travellers' details (passports) sit behind the portal's
// door check (booking number or the lead's family name, rate-limited, signed
// cookie): the very same check, cookie and forms as /portal, so there is one
// set of rules for who may see a passport.
//
// No new table: the link reaches the booking through bookings.quote_id, and the
// door check through the booking's one booking-level portal link, made on the
// first visit when staff have not made it yet (mintOrReusePassengerLink keeps
// the one-live-link rule).

import type { SupabaseClient } from '@supabase/supabase-js'
import { mintOrReusePassengerLink, portalLinkState } from '@/lib/booking-portal'
import type { ConfirmationBooking } from '@/lib/bookings/confirmation-message'
import { tripPageOpen } from '@/lib/trip-page/one-link'

/** What the page reads from the booking. Its notes, costs and margin are not selected. */
export const BOOKED_TRIP_COLUMNS =
  'id, tenant_id, quote_id, booking_number, trip_name, start_date, end_date, num_travelers, status, currency, total_amount, total_paid, balance_due, deposit_amount, payment_deadline, created_at'

export interface BookedTripRow {
  id: string
  tenant_id: string
  quote_id: string | null
  booking_number: string
  trip_name: string | null
  start_date: string | null
  end_date: string | null
  num_travelers: number | null
  status: string | null
  currency: string | null
  total_amount: number | string | null
  total_paid: number | string | null
  balance_due: number | string | null
  deposit_amount: number | string | null
  payment_deadline: string | null
  created_at: string | null
}

/**
 * The booking that carries this quote, if there is one still going. A
 * cancelled booking does not turn the page into a trip: the quote's own
 * state (accepted, closed) shows instead. With several, the newest.
 */
export function pickBooking(rows: BookedTripRow[], tenantId: string, quoteId: string): BookedTripRow | null {
  const live = rows
    .filter(r => r.tenant_id === tenantId && r.quote_id === quoteId && r.status !== 'cancelled')
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
  return live[0] ?? null
}

export type TripPhase = 'before' | 'during' | 'after'

/** Where the trip is today, by its dates (UTC calendar days). */
export function tripPhase(start: string | null, end: string | null, now: Date): TripPhase {
  const today = now.toISOString().slice(0, 10)
  const s = start?.slice(0, 10) ?? null
  const e = (end ?? start)?.slice(0, 10) ?? null
  if (e && today > e) return 'after'
  if (s && today >= s) return 'during'
  return 'before'
}

/** The booking in the shape the confirmation message reads (lib/bookings/confirmation-message). */
export function asConfirmation(b: BookedTripRow): ConfirmationBooking {
  return {
    booking_number: b.booking_number,
    trip_name: b.trip_name,
    start_date: b.start_date,
    end_date: b.end_date,
    num_travelers: b.num_travelers,
    currency: b.currency,
    total_amount: b.total_amount,
    total_paid: b.total_paid,
    balance_due: b.balance_due,
    deposit_amount: b.deposit_amount,
    payment_deadline: b.payment_deadline,
  }
}

export interface BookedTrip {
  booking: BookedTripRow
  /** The booking-level portal link behind the door check, or null when it is closed (expired, revoked). */
  portalToken: string | null
  /** The trip ended more than TRIP_PAGE_DAYS_AFTER days ago: the page shows that it has ended. */
  closed: boolean
}

/** The quote's booking and its door, or null while the quote is not booked. */
export async function loadBookedTrip(admin: SupabaseClient, tenantId: string, quoteId: string, now = new Date()): Promise<BookedTrip | null> {
  const { data } = await admin
    .from('bookings')
    .select(BOOKED_TRIP_COLUMNS)
    .eq('tenant_id', tenantId)
    .eq('quote_id', quoteId)
  const booking = pickBooking((data ?? []) as BookedTripRow[], tenantId, quoteId)
  if (!booking) return null
  // Past the trip page's last day: nothing is opened or made for it any more.
  if (!tripPageOpen(booking, now)) return { booking, portalToken: null, closed: true }

  const minted = await mintOrReusePassengerLink(admin, {
    tenantId,
    bookingId: booking.id,
    passengerId: null,
    // The door stays open as long as the page (30 days after the LAST day);
    // the helper adds its 30 days to the date it is given.
    startDate: booking.end_date ?? booking.start_date,
    createdBy: null,
  })
  if ('error' in minted) return { booking, portalToken: null, closed: false }
  const { data: link } = await admin
    .from('booking_portal_links')
    .select('revoked_at, expires_at')
    .eq('token', minted.token)
    .maybeSingle()
  return { booking, portalToken: portalLinkState(link as { revoked_at: string | null; expires_at: string | null } | null).usable ? minted.token : null, closed: false }
}
