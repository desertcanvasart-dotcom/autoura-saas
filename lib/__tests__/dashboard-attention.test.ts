import { describe, it, expect } from 'vitest'
import { buildAttentionItems, type AttentionBooking } from '../dashboard/attention'
import type { TripFacts } from '../trip-check/rules'

// C4: the exceptions list. The trip rules themselves are pinned in
// trip-check-rules.test.ts; here, what the dashboard makes of them.

const TODAY = '2026-09-01'
const booking = (over: Partial<AttentionBooking> = {}): AttentionBooking => ({
  id: 'b1', booking_number: 'BKG-1', trip_name: 'Nile Discovery', client_id: 'c1',
  start_date: '2026-09-20', end_date: '2026-09-28', status: 'confirmed', itinerary_id: 'i1',
  balance_due: 0, payment_deadline: null, ...over,
})
const facts = (over: Partial<TripFacts> = {}): TripFacts => ({ travellers: null, flights: null, lines: null, resources: null, itinerary: null, clashes: null, ...over })
const build = (bookings: AttentionBooking[], f: Record<string, TripFacts> = {}, over = {}) => buildAttentionItems({
  bookings, facts: new Map(Object.entries(f)), changeRequests: [], clientNames: new Map([['c1', 'Rania Haddad']]), today: TODAY, ...over,
})

describe('the dashboard list', () => {
  it('a late check is urgent, a due one is soon, and both name the trip and link to the fix', () => {
    const { items } = build([booking({ balance_due: 1200, payment_deadline: '2026-08-25' })], { b1: facts({ lines: [], resources: [], itinerary: { assigned_guide_id: null, assigned_vehicle_id: null } }) })
    expect(items.map(i => [i.type, i.severity])).toEqual([['balance_due', 'urgent'], ['no_guide', 'soon']])
    expect(items[0]).toMatchObject({ clientName: 'Rania Haddad', tripName: 'Nile Discovery', href: '/bookings/b1?tab=payments' })
  })

  it('what is fine or not due yet stays off it', () => {
    expect(build([booking({ balance_due: 500, payment_deadline: '2026-12-01', start_date: '2027-01-10', end_date: '2027-01-20' })], { b1: facts() }).items).toEqual([])
  })

  it('a booking whose facts were not read raises only what is on the booking itself', () => {
    expect(build([booking()]).items).toEqual([])
  })

  it('a cancelled booking is never chased', () => {
    expect(build([booking({ status: 'cancelled', balance_due: 5000 })], {}, { changeRequests: [{ booking_id: 'b1' }] }).items).toEqual([])
  })

  it('a pending request is always urgent: a customer is waiting', () => {
    const { items } = build([booking({ start_date: '2027-03-01', end_date: '2027-03-09' })], {}, { changeRequests: [{ booking_id: 'b1', kind: 'add_traveller', requested_count: 2 }] })
    expect(items[0]).toMatchObject({ type: 'change_request', severity: 'urgent', detail: { requestedCount: 2 } })
  })

  it('urgent first, then the soonest departure', () => {
    const owing = (id: string, start: string, deadline: string) => booking({ id, start_date: start, end_date: '2026-12-30', balance_due: 10, payment_deadline: deadline })
    const { items, scannedBookings } = build([owing('far', '2026-11-10', '2026-09-10'), owing('near', '2026-10-10', '2026-09-10'), owing('late', '2026-12-10', '2026-08-30')])
    expect(items.map(i => i.bookingId)).toEqual(['late', 'near', 'far'])
    expect(scannedBookings).toBe(3)
  })
})
