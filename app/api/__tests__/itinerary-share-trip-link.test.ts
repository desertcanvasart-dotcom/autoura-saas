import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

// The itinerary's Share button gives the client's trip page when a quote made
// from the itinerary has one (docs/plans/TRIP-PAGE.md stage C), and makes no
// /share link for it; otherwise it works as before.

const tripToken = vi.hoisted(() => ({ value: null as string | null }))
const inserts = vi.hoisted(() => [] as unknown[])
const updates = vi.hoisted(() => [] as { table: string; row: unknown; or?: string }[])
const status = vi.hoisted(() => ({ value: 'quoted' }))
const quotes = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))
const adminUpdates = vi.hoisted(() => [] as { table: string; row: unknown }[])
const ensured = vi.hoisted(() => [] as unknown[])

vi.mock('@/lib/trip-page/one-link', () => ({
  openTripLinkForItinerary: vi.fn(async () => tripToken.value),
  quoteBooking: vi.fn(async () => null),
}))
vi.mock('@/lib/quotes/quote-link', async (orig) => ({
  ...(await orig<typeof import('@/lib/quotes/quote-link')>()),
  ensureQuoteLink: vi.fn(async (_a: unknown, opts: unknown) => { ensured.push(opts); return { ok: true, link: { token: 'quoteTok' } } }),
}))
function adminChain(table: string) {
  const c: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'not', 'order']) c[k] = () => c
  c.limit = async () => ({ data: table === 'b2c_quotes' ? quotes.rows : [], error: null })
  c.update = (row: unknown) => { adminUpdates.push({ table, row }); return { eq: () => ({ eq: async () => ({ error: null }) }) } }
  return c
}
vi.mock('@/lib/customer-page/host-check', () => ({
  customerLinkBaseFor: vi.fn(async () => 'https://trips.example.org'),
}))
vi.mock('@/lib/pricing/itinerary-completeness', () => ({
  loadItineraryCompleteness: vi.fn(async () => ({ ok: true, completeness: { complete: true, gaps: [] }, services: [] })),
}))
// Prices outside their dates have their own test (expired-prices.test.ts).
const expired = vi.hoisted(() => ({ value: null as null | { status: number; json: Record<string, unknown> } }))
vi.mock('@/lib/pricing/expired-check', () => ({ expiredGate: vi.fn(async () => expired.value) }))
vi.mock('@/lib/itinerary-client-total', () => ({ effectiveItineraryTotal: () => 1000 }))
vi.mock('@/lib/pricing-guards', () => ({ checkAmountDeliverable: () => ({ ok: true }) }))

function chain(table: string) {
  const c: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'is']) c[k] = () => c
  let pending: { table: string; row: unknown; or?: string } | null = null
  c.update = (row: unknown) => { pending = { table, row }; updates.push(pending); return c }
  c.or = (f: string) => { if (pending) pending.or = f; return Promise.resolve({ error: null }) }
  c.maybeSingle = async () => {
    if (table === 'itineraries') return { data: { id: 'it1', status: status.value, total_cost: 1000, currency: 'EUR', tenant_id: 't1' }, error: null }
    if (table === 'itinerary_shares') return { data: { token: 'shareTok' }, error: null }
    return { data: null, error: null }
  }
  c.insert = async (row: unknown) => { inserts.push(row); return { error: null } }
  return c
}
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, supabase: { from: (t: string) => chain(t) }, tenant_id: 't1', user: { id: 'u1' } }),
  createAdminClient: () => ({ from: (t: string) => adminChain(t) }),
}))

import { GET, POST } from '@/app/api/itineraries/[id]/share/route'

const params = { params: Promise.resolve({ id: 'it1' }) }
const req = (method = 'GET') => new NextRequest('http://localhost/api/itineraries/it1/share', { method, body: method === 'POST' ? '{}' : undefined })

beforeEach(() => { expired.value = null; tripToken.value = null; inserts.length = 0; updates.length = 0; status.value = 'quoted'; quotes.rows = []; adminUpdates.length = 0; ensured.length = 0 })

describe('the itinerary Share button', () => {
  it('reads the trip page when the client has one', async () => {
    tripToken.value = 'tripTok'
    const body = await (await GET(req(), params)).json()
    expect(body).toMatchObject({ success: true, kind: 'trip', url: 'https://trips.example.org/q/tripTok' })
  })

  it('copies the trip page and makes no share link', async () => {
    tripToken.value = 'tripTok'
    const body = await (await POST(req('POST'), params)).json()
    expect(body).toMatchObject({ kind: 'trip', url: 'https://trips.example.org/q/tripTok' })
    expect(inserts).toHaveLength(0)
  })

  it('with no trip page, gives the share link as before', async () => {
    const got = await (await GET(req(), params)).json()
    expect(got).toMatchObject({ kind: 'share', url: 'https://trips.example.org/share/shareTok' })
    const made = await (await POST(req('POST'), params)).json()
    expect(made).toMatchObject({ kind: 'share', url: 'https://trips.example.org/share/shareTok' })
  })

  it('a priced trip saved as draft gets its link, and moves to sent', async () => {
    status.value = 'draft'
    const made = await (await POST(req('POST'), params)).json()
    expect(made).toMatchObject({ success: true, kind: 'share', url: 'https://trips.example.org/share/shareTok' })
    const sent = updates.find(u => u.table === 'itineraries')
    expect(sent?.row).toMatchObject({ status: 'sent' })
    expect(sent?.or).toBe('status.is.null,status.in.(draft,quoted)')
  })

  it('an itinerary with a client quote gives the quote page (with Accept), not the old share page', async () => {
    status.value = 'draft'
    quotes.rows = [{ id: 'q1', status: 'draft', selling_price: 1000, currency: 'EUR', num_travelers: 2, tier: 'standard', valid_until: null }]
    const made = await (await POST(req('POST'), params)).json()
    expect(made).toMatchObject({ success: true, kind: 'trip', url: 'https://trips.example.org/q/quoteTok' })
    expect(inserts).toHaveLength(0)
    expect(ensured[0]).toMatchObject({ tenantId: 't1', quoteId: 'q1', fresh: false, booked: false })
    expect(adminUpdates.find(u => u.table === 'b2c_quotes')?.row).toMatchObject({ status: 'sent' })
    expect(updates.find(u => u.table === 'itineraries')?.row).toMatchObject({ status: 'sent' })
  })

  it('prices outside their dates stop the link until confirmed', async () => {
    expired.value = { status: 422, json: { success: false, expired: [{ key: 'k1' }] } }
    const res = await POST(req('POST'), params)
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ expired: [{ key: 'k1' }] })
    expect([inserts, updates]).toEqual([[], []])
  })

  it('a quote already sent keeps its status', async () => {
    quotes.rows = [{ id: 'q1', status: 'sent', selling_price: 1000, currency: 'EUR', valid_until: null }]
    const made = await (await POST(req('POST'), params)).json()
    expect(made).toMatchObject({ kind: 'trip', url: 'https://trips.example.org/q/quoteTok' })
    expect(adminUpdates.filter(u => u.table === 'b2c_quotes')).toHaveLength(0)
  })
})
