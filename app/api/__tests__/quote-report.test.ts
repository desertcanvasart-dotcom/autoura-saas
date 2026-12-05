import { describe, it, expect, vi, beforeEach } from 'vitest'

// POST /api/q/[token]/report: "Report a problem" on the trip page. Only a
// booked trip, and only a visitor holding the door-check cookie; tenant and
// itinerary come from the link, never from the body.

const filed: Array<Record<string, unknown>> = []
let link: { tenant_id: string; quote_id: string } | null = null
let itineraryId: string | null = 'it1'
let portalToken: string | null = 'P'.repeat(32)

vi.mock('@/lib/supabase-server', () => ({
  adminDb: () => ({
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { itinerary_id: itineraryId } }) }) }) }) }),
  }),
}))
vi.mock('@/lib/quotes/quote-page-data', () => ({ loadQuoteLink: async () => link }))
vi.mock('@/lib/trip-page/booked', () => ({
  loadBookedTrip: async () => (portalToken === undefined ? null : { booking: {}, portalToken }),
}))
vi.mock('@/lib/trip-page/report', () => ({
  fileTravellerReport: async (_db: unknown, opts: Record<string, unknown>) => { filed.push(opts); return { ok: true } },
}))

import { POST } from '@/app/api/q/[token]/report/route'
import { portalVerifyCookieName, portalVerifyCookieValue } from '@/lib/booking-portal'

let seq = 0
function call(body: unknown, opts: { cookie?: string } = {}) {
  seq++
  const t = `Q${seq}`.padEnd(32, 'x')
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-forwarded-for': `10.1.0.${seq}` }
  if (opts.cookie) headers.cookie = opts.cookie
  const req = new Request(`https://app.test/api/q/${t}/report`, { method: 'POST', headers, body: JSON.stringify(body) })
  // NextRequest's cookies, from the header
  ;(req as unknown as { cookies: unknown }).cookies = {
    get: (n: string) => {
      const hit = (opts.cookie ?? '').split('; ').map(p => p.split('=')).find(([k]) => k === n)
      return hit ? { value: hit[1] } : undefined
    },
  }
  return POST(req as never, { params: Promise.resolve({ token: t }) })
}
const passed = () => `${portalVerifyCookieName(portalToken!)}=${portalVerifyCookieValue(portalToken!)}`

beforeEach(() => {
  filed.length = 0
  link = { tenant_id: 't1', quote_id: 'q1' }
  itineraryId = 'it1'
  portalToken = 'P'.repeat(32)
})

describe('POST /api/q/[token]/report', () => {
  it('an unknown link is a plain 404', async () => {
    link = null
    expect((await call({ message: 'help' }, { cookie: passed() })).status).toBe(404)
    expect(filed).toHaveLength(0)
  })
  it('without the door-check cookie: refused, nothing filed', async () => {
    expect((await call({ message: 'help' })).status).toBe(403)
    expect((await call({ message: 'help' }, { cookie: `${portalVerifyCookieName(portalToken!)}=forged` })).status).toBe(403)
    expect(filed).toHaveLength(0)
  })
  it('a quote that is not booked (no door) is refused', async () => {
    portalToken = null
    expect((await call({ message: 'help' }, { cookie: 'x=y' })).status).toBe(403)
  })
  it('a verified visitor files the report on the link\'s own trip and company', async () => {
    const res = await call({ message: 'The driver is late', tenantId: 'evil', itineraryId: 'other' }, { cookie: passed() })
    expect(res.status).toBe(200)
    expect(filed[0]).toMatchObject({ tenantId: 't1', itineraryId: 'it1', via: 'the trip page' })
  })
})
