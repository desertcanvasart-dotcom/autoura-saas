import { describe, it, expect } from 'vitest'
import { pickBooking, tripPhase, asConfirmation, BOOKED_TRIP_COLUMNS, type BookedTripRow } from '@/lib/trip-page/booked'
import { confirmationLines } from '@/lib/bookings/confirmation-message'

const row = (over: Partial<BookedTripRow> = {}): BookedTripRow => ({
  id: 'b1', tenant_id: 't1', quote_id: 'q1', booking_number: 'BK-2027-0001', trip_name: 'Nile', start_date: '2027-03-21',
  end_date: '2027-03-30', num_travelers: 3, status: 'pending_deposit', currency: 'EUR', total_amount: 6000,
  total_paid: 1000, balance_due: 5000, deposit_amount: 1500, payment_deadline: '2027-02-01', created_at: '2026-12-05T10:00:00Z',
  ...over,
})

describe('pickBooking', () => {
  it('takes the quote\'s own booking', () => {
    expect(pickBooking([row()], 't1', 'q1')?.id).toBe('b1')
  })
  it('never another company\'s or another quote\'s', () => {
    expect(pickBooking([row({ tenant_id: 't2' }), row({ quote_id: 'q2' })], 't1', 'q1')).toBeNull()
  })
  it('a cancelled booking leaves the page a quote', () => {
    expect(pickBooking([row({ status: 'cancelled' })], 't1', 'q1')).toBeNull()
  })
  it('with several, the newest still going', () => {
    const got = pickBooking([
      row({ id: 'old', created_at: '2026-12-01T00:00:00Z' }),
      row({ id: 'new', created_at: '2026-12-04T00:00:00Z' }),
      row({ id: 'gone', status: 'cancelled', created_at: '2026-12-05T00:00:00Z' }),
    ], 't1', 'q1')
    expect(got?.id).toBe('new')
  })
})

describe('tripPhase', () => {
  const at = (d: string) => new Date(`${d}T12:00:00Z`)
  it('before, during (first and last day included) and after', () => {
    expect(tripPhase('2027-03-21', '2027-03-30', at('2027-03-20'))).toBe('before')
    expect(tripPhase('2027-03-21', '2027-03-30', at('2027-03-21'))).toBe('during')
    expect(tripPhase('2027-03-21', '2027-03-30', at('2027-03-30'))).toBe('during')
    expect(tripPhase('2027-03-21', '2027-03-30', at('2027-03-31'))).toBe('after')
  })
  it('a day tour with no end date ends on its day; no dates is before', () => {
    expect(tripPhase('2027-03-21', null, at('2027-03-22'))).toBe('after')
    expect(tripPhase(null, null, at('2027-03-22'))).toBe('before')
  })
})

describe('the booking on the page', () => {
  it('shows total, paid, balance and the due date', () => {
    const lines = confirmationLines(asConfirmation(row()))
    expect(lines.map(l => l.label)).toEqual(expect.arrayContaining(['Total', 'Paid', 'Balance due', 'Deposit due now', 'Payment due by']))
  })
  it('never reads the booking\'s notes, costs or margin', () => {
    for (const col of ['internal_notes', 'base_total_cost', 'special_requests', 'status_override']) {
      expect(BOOKED_TRIP_COLUMNS).not.toContain(col)
    }
  })
})
