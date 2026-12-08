import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CaseFacts } from '../stage'
import type { RecentSteps } from '../quiet'

// POST /api/sales-board/bulk: what it writes, to which cards, and who may.

const NOW = new Date('2026-12-07T12:00:00Z')
const ago = (days: number) => new Date(NOW.getTime() - days * 864e5).toISOString()
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const facts = (o: Partial<CaseFacts> = {}): CaseFacts => ({
  id: ID(1), client_id: 'p1', client_name: 'Ana', opened_at: ago(30), source: 'website', assigned_to: null,
  first_reply_at: null, manual_quote_amount: null, manual_quote_currency: null, manual_quoted_at: null,
  closed_as: null, closed_at: null, lost_reason: null, lost_note: null, conversation_id: null, last_inbound_at: null,
  awaiting_reply_since: null, booking: null, itinerary: null, quotes: [], enquiry: null, brief: null, ...o,
})
const none: RecentSteps = { clients: new Set(), cases: new Set() }

interface Call { table: string; verb: string; value?: unknown; where: unknown[][] }
const s = vi.hoisted(() => ({
  open: [] as unknown[], recent: null as unknown, role: 'manager', calls: [] as unknown[],
  answer: null as null | ((c: { table: string; verb: string; where: unknown[][] }) => unknown[]),
}))
const calls = () => s.calls as Call[]

vi.mock('@/lib/sales/server', async () => {
  const { NextResponse } = await import('next/server')
  return {
    salesContext: async () => ({ auth: { supabase: {}, tenant_id: 'T', role: s.role, user: { id: 'U' } }, card: { now: NOW, today: '2026-12-07' } }),
    fail: (error: string, status = 400) => NextResponse.json({ success: false, error }, { status }),
  }
})
vi.mock('@/lib/sales/read', () => ({
  isLostReason: async (_: unknown, __: unknown, key: string) => key === 'no_reply',
  isActiveMember: async (_: unknown, __: unknown, id: string) => id === '00000000-0000-4000-8000-000000000009',
  readCases: async () => ({ data: s.open, error: null }),
  recentSteps: async () => { if (s.recent instanceof Error) throw s.recent; return s.recent },
  contactsOf: async () => new Map([['p1', { contact: [], blockable: '+201000000001' }], ['p2', { contact: [], blockable: null }]]),
}))
vi.mock('@/lib/supabase-server', () => ({
  adminDb: () => ({
    from: (table: string) => {
      const call: Call = { table, verb: '', where: [] }
      const verb = (name: string) => (value?: unknown) => { if (!call.verb) { call.verb = name; call.value = value; s.calls.push(call) } return q }
      const where = (op: string) => (...a: unknown[]) => { call.where.push([op, ...a]); return q }
      const q: Record<string, unknown> = {
        select: verb('select'), update: verb('update'), delete: verb('delete'), upsert: verb('upsert'),
        in: where('in'), eq: where('eq'), is: where('is'), gte: where('gte'),
        then: (done: (r: unknown) => unknown) => {
          const ids = call.where.find(w => w[0] === 'in' && w[1] === 'id')?.[2] as string[] | undefined
          return Promise.resolve({ data: s.answer?.(call) ?? (ids ?? []).map(id => ({ id })), error: null }).then(done)
        },
      }
      return q
    },
  }),
}))

const post = async (body: unknown) => {
  const { POST } = await import('@/app/api/sales-board/bulk/route')
  const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }) as never)
  return { status: res.status, ...(await res.json()) }
}
beforeEach(() => { s.open = [facts(), facts({ id: ID(2), last_inbound_at: ago(1) })]; s.recent = none; s.role = 'manager'; s.calls = []; s.answer = null })

describe('closing and assigning several at once', () => {
  it('closes open cards of this company without a booking, and keeps what it was', async () => {
    const r = await post({ ids: [ID(1), ID(2), ID(2)], action: 'not_enquiry', kind: 'supplier' })
    expect(r.data).toEqual({ changed: [ID(1), ID(2)], left: 0, blocked: [] })
    expect(calls()[0]).toMatchObject({ table: 'sales_cases', verb: 'update', value: { closed_as: 'not_enquiry', lost_reason: 'supplier', closed_by: 'U' } })
    expect(calls()[0].where).toEqual([['in', 'id', [ID(1), ID(2)]], ['eq', 'tenant_id', 'T'], ['is', 'closed_as', null], ['is', 'booking_id', null]])
  })
  it('assigns cards with a booking too', async () => {
    expect((await post({ ids: [ID(1)], assigned_to: ID(9) })).status).toBe(200)
    expect(calls()[0].value).toMatchObject({ assigned_to: ID(9) })
    expect(calls()[0].where).not.toContainEqual(['is', 'booking_id', null])
  })
  it('from Gone quiet, closes only what is still quiet', async () => {
    const r = await post({ ids: [ID(1), ID(2), ID(3)], action: 'lost', reason: 'no_reply', quiet: true })
    expect(r.data).toEqual({ changed: [ID(1)], left: 2, blocked: [] })
  })
  it('closes nothing when it cannot tell what is quiet', async () => {
    s.recent = new Error('down')
    expect((await post({ ids: [ID(1)], action: 'not_enquiry', kind: 'other', quiet: true })).status).toBe(500)
    expect(s.calls).toEqual([])
  })
  it.each([
    [{ ids: [], action: 'not_enquiry', kind: 'spam' }], [{ ids: ['x'], action: 'not_enquiry', kind: 'spam' }],
    [{ ids: [ID(1)], action: 'not_enquiry' }], [{ ids: [ID(1)], action: 'not_enquiry', kind: 'made_up' }],
    [{ ids: [ID(1)], action: 'reopen' }], [{ ids: [ID(1)], action: 'lost' }], [{ ids: [ID(1)], action: 'lost', reason: 'made_up' }],
    [{ ids: [ID(1)], assigned_to: ID(8) }],
  ])('refuses %j', async body => {
    expect((await post(body)).status).toBe(400)
    expect(s.calls).toEqual([])
  })
})

describe('blocking', () => {
  it('blocks the numbers there are and closes those cards as spam', async () => {
    s.answer = c => c.verb === 'select' ? [{ id: ID(1), client_id: 'p1' }, { id: ID(2), client_id: 'p2' }]
      : c.verb === 'upsert' ? [{ phone_number: '+201000000001' }] : [{ id: ID(1) }]
    const r = await post({ ids: [ID(1), ID(2)], action: 'block' })
    expect(r.data).toEqual({ changed: [ID(1)], left: 1, blocked: ['+201000000001'] })
    expect(calls()[1].value).toMatchObject([{ tenant_id: 'T', phone_number: '+201000000001', blocked_by: 'U' }])
    expect(calls()[2]).toMatchObject({ verb: 'update', value: { closed_as: 'not_enquiry', lost_reason: 'spam' } })
    expect(calls()[2].where[0]).toEqual(['in', 'id', [ID(1)]])
  })
  it('is for managers', async () => {
    s.role = 'agent'
    expect((await post({ ids: [ID(1)], action: 'block' })).status).toBe(403)
    expect((await post({ ids: [ID(1)], action: 'undo', unblock: ['+201000000001'] })).status).toBe(403)
    expect(s.calls).toEqual([])
  })
})

describe('undo', () => {
  const since = new Date(NOW.getTime() - 600_000).toISOString()
  it("takes back the caller's own closing of the last minutes, and its trace", async () => {
    const r = await post({ ids: [ID(1)], action: 'undo', unblock: ['+201000000001'] })
    expect(r.data.changed).toEqual([ID(1)])
    const [blocks, cases, history] = calls()
    expect(blocks).toMatchObject({ table: 'whatsapp_blocked_numbers', verb: 'delete' })
    expect(blocks.where).toEqual(expect.arrayContaining([['eq', 'tenant_id', 'T'], ['eq', 'blocked_by', 'U'], ['gte', 'created_at', since]]))
    expect(cases).toMatchObject({ table: 'sales_cases', verb: 'update', value: { closed_as: null, lost_reason: null } })
    expect(cases.where).toEqual(expect.arrayContaining([['eq', 'tenant_id', 'T'], ['eq', 'closed_by', 'U'], ['gte', 'closed_at', since]]))
    expect(history).toMatchObject({ table: 'sales_case_history', verb: 'delete' })
    expect(history.where).toEqual(expect.arrayContaining([['eq', 'tenant_id', 'T'], ['eq', 'actor', 'U'], ['gte', 'created_at', since]]))
  })
  it('says so when it is too late, and leaves the history alone', async () => {
    s.answer = () => []
    expect((await post({ ids: [ID(1)], action: 'undo' })).status).toBe(409)
    expect(calls().map(c => c.table)).toEqual(['sales_cases'])
  })
})
