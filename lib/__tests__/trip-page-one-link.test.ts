import { describe, it, expect } from 'vitest'
import { tripPageClosesAt, tripPageOpen, quoteLinkOpens, openTripLinkToken, quoteBooking } from '@/lib/trip-page/one-link'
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
  expires_at: '2027-02-01T00:00:00Z', price_fingerprint: 'old', created_at: '2027-01-01T00:00:00Z', hide_price: false, ...over,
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

describe('the link without the price (migration 501)', () => {
  const base = { tenantId: 't1', quoteId: 'q1', fingerprint: 'new', validUntil: '2027-12-31', now }

  it('lives beside the client\'s link: making it never revokes the priced one', async () => {
    const { db, writes } = fakeDb({ quote_links: [link({ expires_at: '2027-12-01T00:00:00Z' })] })
    const got = await ensureQuoteLink(db, { ...base, fresh: false, noPrice: true })
    expect(got.ok).toBe(true)
    expect(writes.filter(w => w.op === 'update')).toHaveLength(0)
    expect(writes.find(w => w.op === 'insert')?.row).toMatchObject({ hide_price: true })
  })

  it('a new price keeps the live no-price link (it shows no price)', async () => {
    const bare = link({ id: 'l2', hide_price: true, expires_at: '2027-12-01T00:00:00Z', price_fingerprint: 'old' })
    const { db, writes } = fakeDb({ quote_links: [bare] })
    const got = await ensureQuoteLink(db, { ...base, fresh: false, noPrice: true })
    expect(got.ok && got.link.id).toBe('l2')
    expect(writes).toHaveLength(0)
  })

  it('the client\'s link is made apart and leaves the no-price link alone', async () => {
    const bare = link({ id: 'l2', hide_price: true, expires_at: '2027-12-01T00:00:00Z' })
    const { db, writes } = fakeDb({ quote_links: [bare] })
    await ensureQuoteLink(db, { ...base, fresh: true })
    expect(writes.filter(w => w.op === 'update')).toHaveLength(0)
    expect(writes.find(w => w.op === 'insert')?.row).toMatchObject({ hide_price: false })
  })

  it('is never the trip page the old links send customers to', async () => {
    const bare = link({ id: 'l2', hide_price: true, expires_at: '2027-12-01T00:00:00Z' })
    expect(await openTripLinkToken(fakeDb({ quote_links: [bare] }).db, 't1', 'q1', now)).toBeNull()
  })
})

describe('a booking made straight from the itinerary (no quote_id)', () => {
  const quote = { id: 'q1', tenant_id: 't1', itinerary_id: 'it1' }
  const loose = (over: Record<string, unknown> = {}) => booking({ quote_id: null, itinerary_id: 'it1', ...over })

  it('counts as the quote\'s booking: the link keeps opening as the trip page', async () => {
    const { db } = fakeDb({ bookings: [loose()], b2c_quotes: [quote] })
    expect(await quoteBooking(db, 't1', 'q1')).toMatchObject({ id: 'b1' })
    expect(await quoteLinkOpens(db, link(), now)).toBe(true)
  })

  it('a booking tied to another quote of the same itinerary never does', async () => {
    const { db } = fakeDb({ bookings: [booking({ quote_id: 'q2', itinerary_id: 'it1' })], b2c_quotes: [quote] })
    expect(await quoteBooking(db, 't1', 'q1')).toBeNull()
  })

  it('a booking tied to the quote wins over an unlinked one', async () => {
    const { db } = fakeDb({ bookings: [loose({ id: 'b-loose', created_at: '2027-03-01T00:00:00Z' }), booking({ id: 'b-direct' })], b2c_quotes: [quote] })
    expect(await quoteBooking(db, 't1', 'q1')).toMatchObject({ id: 'b-direct' })
  })

  it('another company\'s booking, a cancelled one, or a quote with no itinerary: none', async () => {
    expect(await quoteBooking(fakeDb({ bookings: [loose({ tenant_id: 't2' })], b2c_quotes: [quote] }).db, 't1', 'q1')).toBeNull()
    expect(await quoteBooking(fakeDb({ bookings: [loose({ status: 'cancelled' })], b2c_quotes: [quote] }).db, 't1', 'q1')).toBeNull()
    expect(await quoteBooking(fakeDb({ bookings: [loose()], b2c_quotes: [{ ...quote, itinerary_id: null }] }).db, 't1', 'q1')).toBeNull()
  })
})
