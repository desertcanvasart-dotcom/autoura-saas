import { describe, it, expect } from 'vitest'
import { tripPageClosesAt, tripPageOpen, quoteLinkOpens, openTripLinkToken } from '@/lib/trip-page/one-link'
import { ensureQuoteLink } from '@/lib/quotes/quote-link'

// One link from quote to the end of the trip (docs/plans/TRIP-PAGE.md stage C
// part 3): a booked quote's link keeps opening until 30 days after the trip's
// last day, whatever the quote's own date, and nothing replaces it.

type Rows = Record<string, unknown[]>
function fakeDb(rows: Rows) {
  const writes: Array<{ table: string; op: string; row?: unknown }> = []
  const db = {
    from(table: string) {
      const filters: Array<[string, unknown]> = []
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (c: string, v: unknown) => { filters.push([c, v]); return q },
        is: (c: string, v: unknown) => { filters.push([c, v]); return q },
        order: () => q,
        limit: async () => ({ data: match() }),
        maybeSingle: async () => ({ data: match()[0] ?? null, error: null }),
        update: (row: unknown) => { writes.push({ table, op: 'update', row }); return { eq: async () => ({ error: null }) } },
        insert: (row: Record<string, unknown>) => {
          writes.push({ table, op: 'insert', row })
          return { select: () => ({ single: async () => ({ data: { ...row, id: 'new' }, error: null }) }) }
        },
        then: (res: (v: unknown) => unknown) => Promise.resolve({ data: match() }).then(res),
      }
      const match = () => (rows[table] ?? []).filter(r => filters.every(([c, v]) => (r as Record<string, unknown>)[c] === v))
      return q
    },
  }
  return { db: db as never, writes }
}

const now = new Date('2027-05-10T12:00:00Z')
const link = (over: Record<string, unknown> = {}) => ({
  id: 'l1', tenant_id: 't1', quote_id: 'q1', token: 'T'.repeat(32), revoked_at: null,
  expires_at: '2027-02-01T00:00:00Z', price_fingerprint: 'old', created_at: '2027-01-01T00:00:00Z', ...over,
})
const booking = (over: Record<string, unknown> = {}) => ({
  id: 'b1', tenant_id: 't1', quote_id: 'q1', status: 'confirmed', start_date: '2027-04-01', end_date: '2027-04-10', created_at: '2027-01-05T00:00:00Z', ...over,
})

describe('when the trip page closes', () => {
  it('30 days after the last day, that whole day included', () => {
    expect(tripPageClosesAt('2027-04-01', '2027-04-10')?.toISOString()).toBe('2027-05-10T23:59:59.000Z')
    expect(tripPageOpen({ start_date: '2027-04-01', end_date: '2027-04-10' }, now)).toBe(true)
    expect(tripPageOpen({ start_date: '2027-04-01', end_date: '2027-04-10' }, new Date('2027-05-11T00:00:01Z'))).toBe(false)
  })
  it('a day tour counts from its day; no dates stays open', () => {
    expect(tripPageClosesAt('2027-04-01', null)?.toISOString()).toBe('2027-05-01T23:59:59.000Z')
    expect(tripPageOpen({ start_date: null, end_date: null }, now)).toBe(true)
  })
})

describe('whether a quote link opens', () => {
  it('past its own date, a booked trip\'s link still opens until the page closes', async () => {
    const { db } = fakeDb({ bookings: [booking()] })
    expect(await quoteLinkOpens(db, link(), now)).toBe(true)
    expect(await quoteLinkOpens(db, link(), new Date('2027-05-12T00:00:00Z'))).toBe(false)
  })
  it('not booked, or the booking cancelled: the quote\'s own date decides', async () => {
    expect(await quoteLinkOpens(fakeDb({ bookings: [] }).db, link(), now)).toBe(false)
    expect(await quoteLinkOpens(fakeDb({ bookings: [booking({ status: 'cancelled' })] }).db, link(), now)).toBe(false)
    expect(await quoteLinkOpens(fakeDb({ bookings: [] }).db, link({ expires_at: '2027-06-01T00:00:00Z' }), now)).toBe(true)
  })
  it('a revoked link never opens; another company\'s booking does not count', async () => {
    expect(await quoteLinkOpens(fakeDb({ bookings: [booking()] }).db, link({ revoked_at: '2027-03-01T00:00:00Z' }), now)).toBe(false)
    expect(await quoteLinkOpens(fakeDb({ bookings: [booking({ tenant_id: 't2' })] }).db, link(), now)).toBe(false)
  })
  it('the old links find the token only when it opens', async () => {
    expect(await openTripLinkToken(fakeDb({ quote_links: [link()], bookings: [booking()] }).db, 't1', 'q1', now)).toBe('T'.repeat(32))
    expect(await openTripLinkToken(fakeDb({ quote_links: [link()], bookings: [] }).db, 't1', 'q1', now)).toBeNull()
  })
})

describe('a booked quote keeps its link', () => {
  it('a new send or a new price does not replace it', async () => {
    const { db, writes } = fakeDb({ quote_links: [link()] })
    const r = await ensureQuoteLink(db, { tenantId: 't1', quoteId: 'q1', fingerprint: 'new', validUntil: null, fresh: true, booked: true, now })
    expect(r.ok && r.link.id).toBe('l1')
    expect(writes).toHaveLength(0)
  })
  it('not booked, a send still replaces it as before', async () => {
    const { db, writes } = fakeDb({ quote_links: [link()] })
    await ensureQuoteLink(db, { tenantId: 't1', quoteId: 'q1', fingerprint: 'new', validUntil: null, fresh: true, now })
    expect(writes.map(w => w.op)).toEqual(['update', 'insert'])
  })
})

describe('the booked trip, once the page has closed', () => {
  it('says closed and makes no door link', async () => {
    const { loadBookedTrip } = await import('@/lib/trip-page/booked')
    const { db, writes } = fakeDb({ bookings: [booking({ booking_number: 'BK-1' })] })
    const got = await loadBookedTrip(db, 't1', 'q1', new Date('2027-06-01T00:00:00Z'))
    expect(got).toMatchObject({ closed: true, portalToken: null })
    expect(writes).toHaveLength(0)
  })
  it('while open, the door link lasts 30 days after the LAST day', async () => {
    const { loadBookedTrip } = await import('@/lib/trip-page/booked')
    const { db, writes } = fakeDb({ bookings: [booking()], booking_portal_links: [] })
    const got = await loadBookedTrip(db, 't1', 'q1', now)
    expect(got?.closed).toBe(false)
    const minted = writes.find(w => w.table === 'booking_portal_links' && w.op === 'insert')?.row as Record<string, unknown>
    expect(minted.expires_at).toBe('2027-05-10T23:59:59.000Z')
  })
})
