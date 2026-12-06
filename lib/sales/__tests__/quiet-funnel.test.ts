import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BookingFacts, CaseFacts, QuoteFacts } from '../stage'
import { quietSince, type RecentSteps } from '../quiet'
import { furthestStep, summariseSales } from '../funnel'

const NOW = new Date('2026-12-07T12:00:00Z')
const TODAY = '2026-12-07'
const ago = (days: number) => new Date(NOW.getTime() - days * 864e5).toISOString()
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const facts = (o: Partial<CaseFacts> = {}): CaseFacts => ({
  id: ID(1), client_id: 'p1', client_name: 'Ana', opened_at: ago(30), source: 'website', assigned_to: null,
  first_reply_at: null, manual_quote_amount: null, manual_quote_currency: null, manual_quoted_at: null,
  closed_as: null, closed_at: null, lost_reason: null, lost_note: null, conversation_id: null, last_inbound_at: null,
  awaiting_reply_since: null, booking: null, itinerary: null, quotes: [], enquiry: null, brief: null, ...o,
})
const quote = (o: Partial<QuoteFacts> = {}): QuoteFacts => ({
  id: 'q1', number: 'Q-1', status: 'sent', total: 1000, currency: 'EUR', travellers: 2, created_at: ago(29),
  sent_at: ago(29), viewed_at: null, declined_at: null, decline_reason: null, ...o,
})
const booking = (status: string): BookingFacts => ({
  id: 'b1', number: 'B-1', status, trip_name: 'Nile', start_date: '2026-12-01', end_date: '2026-12-20',
  travellers: 2, total: 5000, currency: 'USD', cancellation_reason: null,
})
const none: RecentSteps = { clients: new Set(), cases: new Set() }

describe('gone quiet', () => {
  it('21 days after the last thing that happened', () => {
    expect(quietSince(facts(), none, NOW)).toBe(ago(30))
    expect(quietSince(facts({ first_reply_at: ago(25), last_inbound_at: ago(22) }), none, NOW)).toBe(ago(22))
    expect(quietSince(facts({ opened_at: ago(20) }), none, NOW)).toBe(null)
  })
  it.each([
    ['they wrote', facts({ last_inbound_at: ago(3) }), none],
    ['they opened the quote', facts({ quotes: [quote({ viewed_at: ago(3) })] }), none],
    ['a price by message', facts({ manual_quoted_at: ago(3) }), none],
    ['we wrote, or worked on the itinerary', facts(), { ...none, clients: new Set(['p1']) }],
    ['somebody assigned or reopened it', facts(), { ...none, cases: new Set([ID(1)]) }],
    ['it is booked', facts({ booking: booking('pending_deposit') }), none],
    ['it is closed', facts({ closed_as: 'lost' }), none],
  ])('not when %s', (_, c, recent) => expect(quietSince(c, recent, NOW)).toBe(null))
})

describe('how far requests get', () => {
  it.each([
    ['asked', facts()],
    ['answered', facts({ first_reply_at: ago(29) })],
    ['quoted', facts({ quotes: [quote()] })],
    ['quoted', facts({ quotes: [quote()], closed_as: 'lost', lost_reason: 'too_expensive' })],
    ['booked', facts({ booking: booking('pending_deposit') })],
    ['booked', facts({ booking: booking('cancelled') })],
    ['deposit', facts({ booking: booking('confirmed') })],
    ['deposit', facts({ booking: booking('completed') })],
  ])('%s', (step, c) => expect(furthestStep(c, TODAY)).toBe(step))

  it('counts each step or beyond, leaves out what was no enquiry, and lists lost ones by when they closed', () => {
    const r = summariseSales([
      facts(),
      facts({ first_reply_at: ago(29) }),
      facts({ booking: booking('confirmed') }), // never quoted in Autoura: it still passed that step
      facts({ closed_as: 'not_enquiry', closed_at: ago(1) }),
      facts({ quotes: [quote()], closed_as: 'lost', closed_at: ago(1), lost_reason: 'too_expensive' }),
      facts({ opened_at: ago(90), closed_as: 'lost', closed_at: ago(1), lost_reason: 'too_expensive' }),
      facts({ opened_at: ago(90), closed_as: 'lost', closed_at: ago(60), lost_reason: 'other' }),
      facts({ opened_at: ago(90) }),
    ], new Date(ago(40)), TODAY)
    expect(r.steps.map(s => s.count)).toEqual([4, 3, 2, 1, 1])
    expect(r.stillOpen).toBe(2)
    expect(r.notEnquiries).toBe(1)
    expect(r.lost).toEqual({ total: 2, reasons: [{ reason: 'too_expensive', count: 2, quoted: 1 }] })
  })
})

const s = vi.hoisted(() => ({ open: [] as unknown[], recent: null as unknown, updates: [] as unknown[][] }))
vi.mock('@/lib/sales/server', async () => {
  const { NextResponse } = await import('next/server')
  return {
    salesContext: async () => ({ auth: { supabase: {}, tenant_id: 'T', user: { id: 'U' } }, card: { now: NOW, today: TODAY } }),
    fail: (error: string, status = 400) => NextResponse.json({ success: false, error }, { status }),
  }
})
vi.mock('@/lib/sales/read', () => ({
  isLostReason: async (_: unknown, __: unknown, key: string) => key === 'no_reply',
  readCases: async () => ({ data: s.open, error: null }),
  recentSteps: async () => { if (s.recent instanceof Error) throw s.recent; return s.recent },
}))
vi.mock('@/lib/supabase-server', () => ({
  adminDb: () => {
    const calls: unknown[] = []
    let ids: string[] = []
    const q: Record<string, unknown> = {
      from: () => q, update: (v: unknown) => { calls.push(v); return q }, in: (_: string, v: string[]) => { ids = v; calls.push(v); return q },
      eq: (...a: unknown[]) => { calls.push(a); return q }, is: (...a: unknown[]) => { calls.push(a); return q },
      select: async () => { s.updates.push(calls); return { data: ids.map(id => ({ id })), error: null } },
    }
    return q
  },
}))

describe('closing several at once', () => {
  beforeEach(() => { s.open = [facts(), facts({ id: ID(2), last_inbound_at: ago(1) })]; s.recent = none; s.updates = [] })
  const post = async (body: unknown) => {
    const { POST } = await import('@/app/api/sales-board/close/route')
    const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }) as never)
    return { status: res.status, ...(await res.json()) }
  }

  it('closes only what is still quiet, in this company', async () => {
    const r = await post({ ids: [ID(1), ID(2), ID(3)], action: 'lost', reason: 'no_reply' })
    expect(r.data).toEqual({ closed: 1, left: 2 })
    expect(s.updates[0]).toContainEqual([ID(1)])
    expect(s.updates[0]).toContainEqual(['tenant_id', 'T'])
    expect(s.updates[0]).toContainEqual(['booking_id', null])
  })
  it('closes nothing when it cannot tell what is quiet', async () => {
    s.recent = new Error('down')
    expect((await post({ ids: [ID(1)], action: 'not_enquiry' })).status).toBe(500)
    expect(s.updates).toEqual([])
  })
  it.each([
    [{ ids: [], action: 'not_enquiry' }], [{ ids: ['x'], action: 'not_enquiry' }], [{ ids: [ID(1)], action: 'reopen' }],
    [{ ids: [ID(1)], action: 'lost' }], [{ ids: [ID(1)], action: 'lost', reason: 'made_up' }],
  ])('refuses %j', async body => {
    expect((await post(body)).status).toBe(400)
    expect(s.updates).toEqual([])
  })
})
