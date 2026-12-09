import { describe, it, expect } from 'vitest'
import { loadTravellerTrips, identityKnown, findBooking } from '@/lib/traveller-trips'

// ============================================================================
// The trip-matching rule (docs/plans/TRAVELLER-ACCOUNT.md §4) on an in-memory
// stand-in for the database: only this company, only exact matches, the lead
// sees payments, a listed traveller does not, cancelled trips are hidden.
// ============================================================================

type Row = Record<string, unknown>
const like = (pattern: string) => new RegExp(`^${pattern.replace(/\\([\\%_])/g, '\u0000$1').replace(/[.*+?^${}()|[\]]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.').replace(/\u0000(.)/g, (_, c) => (c === '%' ? '%' : c === '_' ? '_' : '\\\\'))}$`, 'i')

function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    let rows = [...(tables[name] ?? [])]
    let max = Infinity
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => { rows = rows.filter(r => r[c] === v); return q },
      in: (c: string, vs: unknown[]) => { rows = rows.filter(r => vs.includes(r[c])); return q },
      is: (c: string, v: unknown) => { rows = rows.filter(r => (r[c] ?? null) === v); return q },
      ilike: (c: string, p: string) => { rows = rows.filter(r => typeof r[c] === 'string' && like(p).test(r[c] as string)); return q },
      or: (expr: string) => {
        const parts = expr.split(',').map(e => { const [c, , ...p] = e.split('.'); return { c, re: like(p.join('.')) } })
        rows = rows.filter(r => parts.some(({ c, re }) => typeof r[c] === 'string' && re.test(r[c] as string)))
        return q
      },
      order: () => q,
      limit: (n: number) => { max = n; return q },
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows.slice(0, max), error: null }).then(ok),
    }
    return q
  }
  return { from } as never
}

const T = 'tenant-a', OTHER = 'tenant-b'
const db = fakeDb({
  tenants: [{ id: T, operating_country: 'Egypt' }, { id: OTHER, operating_country: 'Egypt' }],
  clients: [
    { id: 'c1', tenant_id: T, email: 'Anna@Example.com', phone: null, whatsapp: '+44 7700 900123', alternative_phone: null },
    { id: 'c2', tenant_id: T, email: 'anna@example.com.au', phone: null, whatsapp: null, alternative_phone: null },
    { id: 'c3', tenant_id: OTHER, email: 'anna@example.com', phone: null, whatsapp: null, alternative_phone: null },
  ],
  booking_passengers: [
    { id: 'p1', tenant_id: T, booking_id: 'b4', email: 'tom@example.com', phone: null, is_lead_passenger: false },
    { id: 'p2', tenant_id: T, booking_id: 'b5', email: 'tom@example.com', phone: null, is_lead_passenger: true },
  ],
  bookings: [
    { id: 'b1', tenant_id: T, client_id: 'c1', booking_number: 'B1', trip_name: 'Nile', start_date: '2027-03-01', end_date: '2027-03-10', status: 'confirmed', quote_id: 'q1', balance_due: 500, currency: 'EUR' },
    { id: 'b2', tenant_id: T, client_id: 'c1', booking_number: 'B2', trip_name: 'Cairo', start_date: '2025-01-01', end_date: '2025-01-05', status: 'completed', quote_id: null, balance_due: 0, currency: 'EUR' },
    { id: 'b3', tenant_id: T, client_id: 'c1', booking_number: 'B3', trip_name: 'Old', start_date: '2027-05-01', end_date: '2027-05-05', status: 'cancelled', quote_id: null, balance_due: 0, currency: 'EUR' },
    { id: 'b4', tenant_id: T, client_id: 'c2', booking_number: 'B4', trip_name: 'Family', start_date: '2027-04-01', end_date: '2027-04-08', status: 'confirmed', quote_id: null, balance_due: 900, currency: 'EUR' },
    { id: 'b5', tenant_id: T, client_id: 'c2', booking_number: 'B5', trip_name: 'Lead', start_date: '2027-06-01', end_date: '2027-06-08', status: 'confirmed', quote_id: null, balance_due: 100, currency: 'EUR' },
    { id: 'b9', tenant_id: OTHER, client_id: 'c3', booking_number: 'X', trip_name: 'Other company', start_date: '2027-03-01', end_date: '2027-03-10', status: 'confirmed', quote_id: null, balance_due: 1, currency: 'EUR' },
  ],
  b2c_quotes: [
    { id: 'q1', tenant_id: T, client_id: 'c1', quote_number: 'Q1', itinerary_id: 'i1', valid_until: null, status: 'accepted', variant_of: null, without_hotels_of: null },
    { id: 'q2', tenant_id: T, client_id: 'c1', quote_number: 'Q2', itinerary_id: 'i2', valid_until: '2027-01-31', status: 'sent', variant_of: null, without_hotels_of: null },
    { id: 'q3', tenant_id: T, client_id: 'c1', quote_number: 'Q3', itinerary_id: 'i2', valid_until: null, status: 'sent', variant_of: 'q2', without_hotels_of: null },
    { id: 'q4', tenant_id: T, client_id: 'c1', quote_number: 'Q4', itinerary_id: 'i2', valid_until: null, status: 'draft', variant_of: null, without_hotels_of: null },
  ],
  quote_links: [
    { quote_id: 'q1', tenant_id: T, expires_at: null, revoked_at: null, hide_price: false },
    { quote_id: 'q2', tenant_id: T, expires_at: '2099-01-01T00:00:00Z', revoked_at: null, hide_price: false },
    { quote_id: 'q3', tenant_id: T, expires_at: null, revoked_at: null, hide_price: false },
  ],
  itineraries: [{ id: 'i2', tenant_id: T, trip_name: 'Red Sea', start_date: '2027-08-01', end_date: '2027-08-08' }],
})
const now = new Date('2026-12-09T10:00:00Z')

describe('a traveller sees their own trips with this company only', () => {
  it('by email: their client’s bookings and sent quotes; not another company’s, not a near-miss address', async () => {
    const t = await loadTravellerTrips(db, T, { kind: 'email', value: 'anna@example.com' }, now)
    expect(t.upcoming.map(b => b.id)).toEqual(['b1'])
    expect(t.past.map(b => b.id)).toEqual(['b2'])
    expect(t.now).toEqual([])
    expect(t.quotes.map(q => q.id)).toEqual(['q2'])
    expect(t.quotes[0].tripName).toBe('Red Sea')
    const all = [...t.now, ...t.upcoming, ...t.past].map(b => b.id)
    expect(all).not.toContain('b9')
    expect(all).not.toContain('b3')
    expect(all).not.toContain('b4')
  })
  it('the lead sees what is still to pay', async () => {
    const t = await loadTravellerTrips(db, T, { kind: 'email', value: 'anna@example.com' }, now)
    expect(t.upcoming[0]).toMatchObject({ role: 'lead', balanceDue: 500, currency: 'EUR' })
  })
  it('by WhatsApp number, in any stored format', async () => {
    const t = await loadTravellerTrips(db, T, { kind: 'phone', value: '447700900123' }, now)
    expect(t.upcoming.map(b => b.id)).toEqual(['b1'])
  })
  it('a listed traveller sees the trip but no payments; their lead row makes them lead', async () => {
    const t = await loadTravellerTrips(db, T, { kind: 'email', value: 'tom@example.com' }, now)
    const family = findBooking(t, 'b4')!
    expect(family).toMatchObject({ role: 'traveller', passengerId: 'p1', balanceDue: null, currency: null })
    expect(findBooking(t, 'b5')).toMatchObject({ role: 'lead', balanceDue: 100 })
    expect(t.quotes).toEqual([])
  })
  it('the same address in another company sees only that company', async () => {
    const t = await loadTravellerTrips(db, OTHER, { kind: 'email', value: 'anna@example.com' }, now)
    expect([...t.now, ...t.upcoming, ...t.past].map(b => b.id)).toEqual(['b9'])
  })
  it('a code goes only to someone the company knows', async () => {
    expect(await identityKnown(db, T, { kind: 'email', value: 'anna@example.com' })).toBe(true)
    expect(await identityKnown(db, T, { kind: 'email', value: 'stranger@example.com' })).toBe(false)
    expect(await identityKnown(db, T, { kind: 'email', value: 'anna%' })).toBe(false)
  })
})
