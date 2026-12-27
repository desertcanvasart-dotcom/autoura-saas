import { beforeEach, describe, expect, it, vi } from 'vitest'

// docs/plans/CONVERSATIONAL-CRM.md, phase 5: the customer's Accept and the
// staff's "They said yes" make the booking.

const capacity = vi.hoisted(() => ({ problems: [] as unknown[] }))
const bells = vi.hoisted(() => [] as Array<{ title: string; message: string; link: string }>)
vi.mock('@/lib/capacity/booking-capacity', () => ({ bookingCapacityProblems: async () => capacity.problems, describeCapacityProblems: () => 'full on 3 Mar' }))
vi.mock('@/lib/bookings/booking-suppliers', () => ({ syncBookingSuppliers: async () => ({ ok: true }) }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => '2027-01-10' }))
vi.mock('@/lib/quotes/quote-variants', () => ({ otherVersionBooking: async () => null, otherVersionAccepted: async () => false }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: { title: string; message: string; link: string }) => { bells.push(n) } }))
vi.mock('@/lib/quotes/quote-page-data', () => ({ loadQuoteRow: async () => ({ ...tables.b2c_quotes[0], clients: { full_name: 'Ana' } }) }))
vi.mock('@/lib/quotes/quote-link', async o => ({ ...(await o<object>()), quotePageState: () => 'open' }))

import { bookQuote } from '@/lib/bookings/book-quote'
import { bookAccepted } from '@/lib/bookings/book-accepted'
import { acceptQuote } from '@/lib/quotes/quote-page-actions'

type Row = Record<string, unknown>
let tables: Record<string, Row[]> = {}

/** Just enough of the client: eq/in/is filters, update, insert, one row or all. */
function db() {
  const from = (name: string) => {
    let rows = () => tables[name] ?? []
    let change: Row | null = null
    const run = () => { const found = rows(); if (change) found.forEach(r => Object.assign(r, change)); return found }
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => { const r = rows; rows = () => r().filter(x => x[k] === v); return q },
      is: (k: string, v: unknown) => { const r = rows; rows = () => r().filter(x => (x[k] ?? null) === v); return q },
      in: (k: string, v: unknown[]) => { const r = rows; rows = () => r().filter(x => v.includes(x[k])); return q },
      update: (c: Row) => { change = c; return q },
      insert: (c: Row) => { const row = { id: 'booking-1', ...c }; (tables[name] ??= []).push(row); rows = () => [row]; return q },
      single: async () => { const [r] = run(); return r ? { data: r, error: null } : { data: null, error: { code: 'PGRST116', message: 'none' } } },
      maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
    }
    return q
  }
  return { from, rpc: async () => ({ data: 'BK-2027-0001', error: null }) } as never
}

beforeEach(() => {
  capacity.problems = []
  bells.length = 0
  tables = {
    tenants: [{ id: 't', deposit_percent: 10, deposit_due_days: 7 }],
    tenant_features: [{ tenant_id: 't', book_on_accept: true }],
    b2c_quotes: [{ id: 'q', tenant_id: 't', status: 'viewed', quote_number: 'Q-1', itinerary_id: 'i', client_id: 'c', selling_price: 1000, num_travelers: 2, currency: 'EUR', services_snapshot: null }],
    itineraries: [{ id: 'i', tenant_id: 't', trip_name: 'Nile', start_date: '2027-03-01', end_date: '2027-03-08', total_days: 8 }],
    bookings: [], quote_links: [{ id: 'l', quote_id: 'q', tenant_id: 't' }],
  }
})
const quote = () => tables.b2c_quotes[0]
const ask = (over: object = {}) => bookQuote(db(), { tenant_id: 't', quote_id: 'q', quote_type: 'b2c', userId: 'u', role: 'member', ...over })

describe('"They said yes"', () => {
  it('marks an open quote accepted and books it, waiting for the deposit', async () => {
    const r = await ask({ saidYes: true })
    expect(r.status).toBe(200)
    expect(quote().status).toBe('accepted')
    expect(tables.bookings[0]).toMatchObject({ status: 'pending_deposit', deposit_amount: 100, total_amount: 1000, payment_deadline: '2027-01-17', created_by: 'u' })
  })

  it('no deposit asked: confirmed at once, with no payment deadline', async () => {
    tables.tenants[0].deposit_percent = 0
    await ask({ saidYes: true })
    expect(tables.bookings[0]).toMatchObject({ status: 'confirmed', deposit_amount: 0, payment_deadline: null })
    expect(tables.bookings[0].payment_terms).not.toMatch(/deposit/)
  })

  it('a refusal changes nothing: a full day, a closed quote, a booked trip', async () => {
    capacity.problems = [{}]
    expect((await ask({ saidYes: true })).json).toMatchObject({ success: false, can_override: false })
    expect(quote().status).toBe('viewed')
    capacity.problems = []
    quote().status = 'rejected'
    expect((await ask({ saidYes: true })).status).toBe(409)
    expect(quote().status).toBe('rejected')
    quote().status = 'viewed'
    tables.bookings = [{ id: 'b0', tenant_id: 't', itinerary_id: 'i', quote_type: null, booking_number: 'BK-0' }]
    expect((await ask({ saidYes: true })).json).toMatchObject({ success: false, booking_id: 'b0' })
    expect(tables.bookings).toHaveLength(1)
    expect(quote().status).toBe('viewed')
  })

  it('only a manager books over a full day', async () => {
    capacity.problems = [{}]
    expect((await ask({ saidYes: true, overrideCapacity: true })).status).toBe(409)
    expect((await ask({ saidYes: true, overrideCapacity: true, role: 'manager' })).status).toBe(200)
  })

  it('a trip in the past is not booked, and the quote stays open; today still is', async () => {
    tables.itineraries[0].start_date = '2026-03-01'
    const r = await ask({ saidYes: true })
    expect(r.status).toBe(400)
    expect(r.json.error).toBe("The trip's first day, 1 Mar 2026, is in the past. Correct the trip's dates first.")
    expect(tables.bookings).toHaveLength(0)
    expect(quote().status).toBe('viewed')
    tables.itineraries[0].start_date = '2027-01-10'
    expect((await ask({ saidYes: true })).status).toBe(200)
  })

  it('without it, an open quote is still not booked', async () => {
    expect((await ask()).status).toBe(400)
    expect(tables.bookings).toHaveLength(0)
  })
})

describe('the customer presses Accept', () => {
  const accept = () => acceptQuote(db(), tables.quote_links[0] as never, 'Ana')

  it('books it and tells the team where', async () => {
    expect(await accept()).toEqual({ ok: true })
    expect(tables.bookings).toHaveLength(1)
    expect(bells[0]).toMatchObject({ title: 'Ana accepted quote Q-1: booked as BK-2027-0001', link: '/bookings/booking-1' })
  })

  it('cannot be booked: accepted all the same, and the team hears why', async () => {
    capacity.problems = [{}]
    expect(await accept()).toEqual({ ok: true })
    expect(quote().status).toBe('accepted')
    expect(tables.bookings).toHaveLength(0)
    expect(bells[0].title).toMatch(/not booked yet/)
    expect(bells[0].message).toMatch(/full on 3 Mar/)
  })

  it('a trip in the past: accepted, not booked, and the team hears which date', async () => {
    tables.itineraries[0].start_date = '2026-03-01'
    expect(await accept()).toEqual({ ok: true })
    expect(tables.bookings).toHaveLength(0)
    expect(bells[0].message).toMatch(/1 Mar 2026, is in the past/)
  })

  it('switched off, or the switch unreadable: no booking', async () => {
    tables.tenant_features[0].book_on_accept = false
    await accept()
    expect(tables.bookings).toHaveLength(0)
    expect(bells[0].message).toMatch(/convert it to a booking/)
    tables.tenant_features = []
    quote().status = 'accepted'
    expect(await bookAccepted(db(), 't', 'q')).toEqual({ kind: 'off' })
  })

  it('never books twice', async () => {
    quote().status = 'accepted'
    expect((await bookAccepted(db(), 't', 'q')).kind).toBe('booked')
    expect((await bookAccepted(db(), 't', 'q')).kind).toBe('already')
    expect(tables.bookings).toHaveLength(1)
  })
})
