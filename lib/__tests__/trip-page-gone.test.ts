import { describe, it, expect } from 'vitest'
import { quoteLinkGone, quotePagePathToken } from '@/lib/trip-page/one-link'

// A quote link that exists but no longer opens answers 410 Gone with a short
// page saying why (docs/plans/TRIP-PAGE.md §8.3). A token that was never a
// link stays a plain 404.

const TOKEN = 'ZaGxoEltfZPclLnbu6UR-geqF8YvkGuk'
const NOW = new Date('2027-06-01T12:00:00Z')

type Link = { tenant_id: string; quote_id: string; revoked_at: string | null; expires_at: string }
type Booking = { tenant_id: string; quote_id: string; status: string; start_date: string | null; end_date: string | null; created_at: string }

function db(link: Link | null, bookings: Booking[] = []) {
  return {
    from(table: string) {
      const c: Record<string, unknown> = {}
      for (const k of ['select', 'eq']) c[k] = () => c
      c.maybeSingle = async () => ({ data: table === 'quote_links' ? (link ? { ...link, token: TOKEN } : null) : null })
      c.then = (ok: (v: unknown) => unknown) => ok({ data: table === 'bookings' ? bookings : [] })
      return c
    },
  } as never
}

const link = (over: Partial<Link> = {}): Link => ({ tenant_id: 't1', quote_id: 'q1', revoked_at: null, expires_at: '2027-07-01T00:00:00Z', ...over })
const booking = (over: Partial<Booking> = {}): Booking => ({ tenant_id: 't1', quote_id: 'q1', status: 'confirmed', start_date: '2027-03-01', end_date: '2027-03-10', created_at: '2027-01-01', ...over })

describe('quoteLinkGone', () => {
  it('a link that opens is not gone', async () => {
    expect(await quoteLinkGone(db(link()), TOKEN, NOW)).toBeNull()
  })

  it('a token that was never a link is not gone (it stays a 404)', async () => {
    expect(await quoteLinkGone(db(null), TOKEN, NOW)).toBeNull()
    expect(await quoteLinkGone(db(link()), 'not-a-token', NOW)).toBeNull()
  })

  it('a replaced link is gone: revoked', async () => {
    expect((await quoteLinkGone(db(link({ revoked_at: '2027-05-01T00:00:00Z' })), TOKEN, NOW))?.reason).toBe('revoked')
  })

  it('past its dates and never booked: expired', async () => {
    expect((await quoteLinkGone(db(link({ expires_at: '2027-05-01T00:00:00Z' })), TOKEN, NOW))?.reason).toBe('expired')
  })

  it('a cancelled booking does not keep it open', async () => {
    const got = await quoteLinkGone(db(link({ expires_at: '2027-05-01T00:00:00Z' }), [booking({ status: 'cancelled', end_date: '2027-06-20' })]), TOKEN, NOW)
    expect(got?.reason).toBe('expired')
  })

  it('booked: open until 30 days after the trip, then ended', async () => {
    const past = link({ expires_at: '2027-02-01T00:00:00Z' })
    // Trip ended 10 May: open until 9 June.
    expect(await quoteLinkGone(db(past, [booking({ end_date: '2027-05-10' })]), TOKEN, NOW)).toBeNull()
    // Trip ended 10 March: closed on 9 April.
    expect((await quoteLinkGone(db(past, [booking()]), TOKEN, NOW))?.reason).toBe('ended')
  })
})

describe('quotePagePathToken', () => {
  it('only the quote page itself', () => {
    expect(quotePagePathToken(`/q/${TOKEN}`)).toBe(TOKEN)
    expect(quotePagePathToken(`/q/${TOKEN}/`)).toBe(TOKEN)
    expect(quotePagePathToken(`/api/q/${TOKEN}/view`)).toBeNull()
    expect(quotePagePathToken(`/q/${TOKEN}/pdf`)).toBeNull()
    expect(quotePagePathToken('/q/short')).toBeNull()
  })
})
