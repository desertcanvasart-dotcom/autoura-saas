import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseReviewEmail, reviewEmailHtml, reviewLanguage, reviewMessage, reviewProblem, type ReviewBooking } from '../bookings/review-request'
import { attentionFingerprint, attentionKey, buildReviewItems } from '../dashboard/attention'

const TODAY = '2027-01-02'
const URL_ = 'https://reviews.example.com/write?a=1&b=2'
const booking = (o: Partial<ReviewBooking> = {}): ReviewBooking => ({
  status: 'confirmed', end_date: '2026-12-30', quote_type: null, partner_id: null, review_requested_at: null, ...o,
})

describe('who can be asked', () => {
  it('a customer whose trip has ended', () => expect(reviewProblem(booking(), TODAY, URL_)).toBe(null))
  it.each([
    ['a partner’s customer', booking({ partner_id: 'p' }), URL_],
    ['a B2B quote', booking({ quote_type: 'b2b' }), URL_],
    ['a cancelled booking', booking({ status: 'cancelled' }), URL_],
    ['a trip ending today', booking({ end_date: TODAY }), URL_],
    ['someone already asked', booking({ review_requested_at: '2027-01-01T00:00:00Z' }), URL_],
    ['anyone, without a review link', booking(), null],
  ])('not %s', (_, b, url) => expect(reviewProblem(b, TODAY, url)).toBeTruthy())
})

describe('the message', () => {
  it.each([['Spanish', 'es'], ['es-MX', 'es'], ['Japanese', 'ja'], ['ja', 'ja'], ['English', 'en'], ['Estonian', 'en'], [null, 'en']])('%s → %s', (p, l) =>
    expect(reviewLanguage(p)).toBe(l))
  it.each(['English', 'Spanish', 'Japanese'])('%s carries the name, the trip, the company and the link', language => {
    const m = reviewMessage({ name: 'Ana Ruiz', company: 'Nile Co', trip: 'Luxor Day', url: URL_, language })
    for (const part of ['Ana Ruiz', 'Nile Co', 'Luxor Day', URL_]) expect(m.body).toContain(part)
    expect(m.subject).toContain('Nile Co')
    expect(parseReviewEmail(m, URL_)).not.toHaveProperty('error')
  })
  it('refuses one without the link, and escapes what was typed', () => {
    expect(parseReviewEmail({ subject: 'Hi', body: 'Thanks!' }, URL_)).toHaveProperty('error')
    expect(parseReviewEmail({ subject: ' ', body: URL_ }, URL_)).toHaveProperty('error')
    const html = reviewEmailHtml(`<b>Hi</b>\n\nSee\n${URL_}`, URL_)
    expect(html).toContain('&lt;b&gt;Hi')
    expect(html).toContain('<a href="https://reviews.example.com/write?a=1&amp;b=2"')
  })
})

it('a dismissed reminder stays dismissed', () => {
  const [a] = buildReviewItems([{ id: 'b1', booking_number: 'B-1', trip_name: 'Luxor', end_date: '2026-12-30', itineraries: { client_name: 'Ana' } }])
  expect(a).toMatchObject({ clientName: 'Ana', href: '/bookings/b1?review=1' })
  expect([attentionKey(a), attentionFingerprint(a)]).toEqual(['review_request:b1', '[["endDate","2026-12-30"]]'])
})

const s = vi.hoisted(() => ({ row: {} as Record<string, unknown>, updates: [] as Array<Record<string, unknown>>, sent: [] as Array<{ to: string; replyTo?: string }>, broken: false }))
vi.mock('@/lib/send-guard', () => ({ sendGuard: async () => null }))
vi.mock('@/lib/sender-tenant', () => ({ loadSenderTenant: async () => ({ company_name: 'Nile Co', contact_email: 'team@example.com' }) }))
vi.mock('@/lib/customer-page/load-look', () => ({ loadCustomerLook: async () => ({ reviewUrl: URL_ }) }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => TODAY }))
vi.mock('@/lib/email', () => ({ sendSystemEmail: async (m: { to: string }) => { if (s.broken) throw new Error('down'); s.sent.push(m); return { sent: true } } }))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, tenant_id: 'T', role: 'manager', user: { id: 'U' } }),
  createAdminClient: () => ({
    from: () => {
      let patch: Record<string, unknown> | null = null
      let onlyIfNotAsked = false
      const q: Record<string, unknown> = {
        update: (p: Record<string, unknown>) => { patch = p; return q }, eq: () => q, is: () => { onlyIfNotAsked = true; return q },
        select: () => q, maybeSingle: async () => ({ data: { ...s.row }, error: null }),
        then: (ok: (v: unknown) => void) => {
          const hit = !(onlyIfNotAsked && s.row.review_requested_at)
          if (hit && patch) { Object.assign(s.row, patch); s.updates.push(patch) }
          ok({ data: hit ? [{ id: 'b1' }] : [], error: null })
        },
      }
      return q
    },
  }),
}))

describe('sending', () => {
  beforeEach(() => {
    s.row = { id: 'b1', ...booking(), trip_name: 'Luxor', client_id: null, clients: { full_name: 'Ana', email: 'ana@example.com' }, itineraries: null }
    s.updates = []; s.sent = []; s.broken = false
  })
  const post = async (body: unknown) => {
    const { POST } = await import('@/app/api/bookings/[id]/review-request/route')
    return (await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }) as never, { params: Promise.resolve({ id: 'b1' }) })).status
  }
  const email = { action: 'email', subject: 'Thank you', body: `Hello ${URL_}` }

  it('sends once, even when two people press Send together', async () => {
    expect((await Promise.all([post(email), post(email)])).sort()).toEqual([200, 409])
    expect(s.sent).toEqual([expect.objectContaining({ to: 'ana@example.com', replyTo: 'team@example.com' })])
    expect(s.row.review_requested_via).toBe('email')
  })
  it('an email that failed can be tried again', async () => {
    s.broken = true
    expect(await post(email)).toBe(502)
    expect(s.row.review_requested_at).toBe(null)
  })
  it('asked another way is only marked', async () => {
    expect(await post({ action: 'mark' })).toBe(200)
    expect(s.sent).toEqual([])
    expect(s.row.review_requested_via).toBe('other')
  })
  it.each([[{ action: 'email', subject: 'x', body: 'no link' }, 400], [{}, 400]])('refuses %j', async (b, status) => {
    expect(await post(b)).toBe(status)
    expect(s.updates).toEqual([])
  })
})
