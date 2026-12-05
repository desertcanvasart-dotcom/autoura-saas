import { describe, it, expect, vi, beforeEach } from 'vitest'

// GET /api/q/[token]/documents/[kind]/[id]: a PDF only for a booked trip,
// only with the door-check cookie, only for this trip's document.

let link: { tenant_id: string; quote_id: string } | null
let portalToken: string | null
let doc: unknown
const asked: unknown[] = []

vi.mock('@/lib/supabase-server', () => ({
  adminDb: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { itinerary_id: 'it1' } }) }) }) }) }) }),
}))
vi.mock('@/lib/quotes/quote-page-data', () => ({ loadQuoteLink: async () => link }))
vi.mock('@/lib/trip-page/booked', () => ({
  loadBookedTrip: async () => (portalToken === undefined ? null : { booking: { id: 'b1', booking_number: 'BK-1' }, portalToken, closed: false }),
}))
vi.mock('@/lib/trip-page/documents', () => ({
  loadTripDocument: async (_db: unknown, scope: unknown, kind: unknown, id: unknown) => { asked.push({ scope, kind, id }); return doc },
}))
vi.mock('@/lib/sender-tenant', () => ({ loadSenderTenant: async () => ({ company_name: 'Sillage', logo_url: null }) }))
vi.mock('@/lib/pdf/jspdf-font-server', () => ({ serverPdfFontFor: async () => null }))
vi.mock('@/lib/invoice-pdf-generator', () => ({ generateInvoicePDF: () => ({ output: () => new ArrayBuffer(4) }) }))
vi.mock('@/lib/receipt-pdf-generator', () => ({ generateReceiptPDF: () => ({ output: () => new ArrayBuffer(4) }) }))

import { GET } from '@/app/api/q/[token]/documents/[kind]/[id]/route'
import { portalVerifyCookieName, portalVerifyCookieValue } from '@/lib/booking-portal'

const DOC_ID = '00000000-0000-4000-8000-000000000001'
let seq = 0
function call(kind: string, id: string, cookie?: string) {
  seq++
  const t = `D${seq}`.padEnd(32, 'x')
  const req = new Request(`https://app.test/api/q/${t}/documents/${kind}/${id}`, { headers: { 'x-forwarded-for': `10.2.0.${seq}` } })
  ;(req as unknown as { cookies: unknown }).cookies = {
    get: (n: string) => { const hit = (cookie ?? '').split('; ').map(p => p.split('=')).find(([k]) => k === n); return hit ? { value: hit[1] } : undefined },
  }
  return GET(req as never, { params: Promise.resolve({ token: t, kind, id }) })
}
const passed = () => `${portalVerifyCookieName(portalToken!)}=${portalVerifyCookieValue(portalToken!)}`

beforeEach(() => {
  link = { tenant_id: 't1', quote_id: 'q1' }
  portalToken = 'P'.repeat(32)
  doc = { kind: 'invoice', invoice: { invoice_number: 'INV-1' } }
  asked.length = 0
})

describe('trip document download', () => {
  it('without the door-check cookie: refused, nothing read', async () => {
    expect((await call('invoice', DOC_ID)).status).toBe(403)
    expect(asked).toHaveLength(0)
  })
  it('a bad kind or id, or a dead link, is not found', async () => {
    expect((await call('passport', DOC_ID, passed())).status).toBe(404)
    expect((await call('invoice', 'not-a-uuid', passed())).status).toBe(404)
    link = null
    expect((await call('invoice', DOC_ID, passed())).status).toBe(404)
  })
  it('a document not of this trip is not found', async () => {
    doc = null
    expect((await call('invoice', DOC_ID, passed())).status).toBe(404)
  })
  it('a verified visitor gets the PDF, scoped to the link\'s trip and booking, not cached', async () => {
    const res = await call('invoice', DOC_ID, passed())
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/pdf')
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(asked[0]).toMatchObject({ scope: { tenantId: 't1', itineraryId: 'it1', bookingId: 'b1', bookingNumber: 'BK-1' }, kind: 'invoice' })
  })
})
