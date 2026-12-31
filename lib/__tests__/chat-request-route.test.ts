// /api/conversations/request: which trip request a chat is about, and moving it.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const TALK = '00000000-0000-4000-8000-0000000000c1'
const NOW = '00000000-0000-4000-8000-0000000000a1'
const OLD = '00000000-0000-4000-8000-0000000000a2'

let talk: { id: string; client_id: string | null; contact_phone?: string } | null
const asked: Array<[string, string, unknown]> = []
const move = vi.fn(async () => ({ error: moveError }))
let moveError: { message: string } | null = null

const facts = (id: string, over: object = {}) => ({
  id, assigned_to: null, brief: null, enquiry: null, itinerary: null, booking: null, quotes: [], ...over,
})
function table(name: string) {
  const rows: Record<string, unknown> = {
    unified_conversations: talk, conversation_requests: { case_id: NOW },
    sales_cases: [{ id: NOW }, { id: OLD }], team_members: [{ id: 'm1', name: 'Sara' }],
  }
  const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => ok({ data: rows[name], error: null }) }
  for (const m of ['select', 'eq', 'in', 'ilike', 'order', 'limit']) q[m] = (...a: unknown[]) => { asked.push([name, m, a]); return q }
  q.maybeSingle = async () => ({ data: rows[name], error: null })
  return q
}
vi.mock('@/lib/whatsapp/supplier-sender', () => ({
  supplierSender: async (_: unknown, tenant: string, phone: string) => (tenant === 't1' && phone === '+201001234567' ? { id: 's1', name: 'Ali Cars' } : null),
}))
vi.mock('@/lib/supabase-server', () => ({ adminDb: () => ({ rpc: move }) }))
vi.mock('@/lib/sales/server', async () => {
  const { NextResponse } = await import('next/server')
  return {
    fail: (error: string, status = 400) => NextResponse.json({ success: false, error }, { status }),
    salesContext: async () => ({
      card: { today: '2026-12-27' },
      auth: {
        tenant_id: 't1', user: { id: 'u1' },
        supabase: {
          from: table,
          rpc: async (_: string, p: { p_case_id: string }) => ({
            data: [p.p_case_id === NOW ? facts(NOW, { assigned_to: 'm1', quotes: [{ id: 'q1', number: 'Q-7' }] }) : facts(OLD)], error: null,
          }),
        },
      },
    }),
  }
})
vi.mock('@/lib/sales/board', () => ({
  toCard: (f: { id: string }) => ({ id: f.id, trip: f.id === NOW ? 'Nile cruise' : null, stage: f.id === NOW ? 'quoted' : 'lost', dates: null, openedAt: '2026-12-01', bookingId: null }),
}))
import { GET, POST } from '@/app/api/conversations/request/route'

const get = (query: string) => GET({ nextUrl: new URL(`http://x/?${query}`) } as never).then(r => r.json())
const post = (body: unknown) => POST({ json: async () => body } as never)
beforeEach(() => { talk = { id: TALK, client_id: 'c1' }; asked.length = 0; move.mockClear(); moveError = null })

describe('the request a chat is about', () => {
  it('shows its stage, quote and person, and the other requests to move to', async () => {
    const { data } = await get(`conversation=${TALK}`)
    expect(data.current).toMatchObject({ id: NOW, title: 'Nile cruise', stage: 'Quoted', quote: { id: 'q1', number: 'Q-7' }, assignedTo: 'Sara' })
    expect(data.others).toEqual([expect.objectContaining({ id: OLD, title: 'Trip request', stage: 'Lost' })])
  })
  it('finds the chat by WhatsApp conversation or email, always inside the company', async () => {
    await get(`whatsapp=${TALK}`)
    await get('email=a_b%40example.com')
    const talks = asked.filter(a => a[0] === 'unified_conversations')
    expect(talks.filter(a => a[1] === 'eq' && (a[2] as string[])[0] === 'tenant_id')).toHaveLength(2)
    expect(talks).toContainEqual(['unified_conversations', 'eq', ['whatsapp_conversation_id', TALK]])
    expect(talks).toContainEqual(['unified_conversations', 'ilike', ['contact_email', 'a\\_b@example.com']])
  })
  it('nothing for an unknown chat, or one without a client', async () => {
    expect((await get('conversation=nope')).data).toBeNull()
    talk = { id: TALK, client_id: null }
    expect((await get(`conversation=${TALK}`)).data).toBeNull()
  })
  it('says when the chat is with a supplier', async () => {
    talk = { id: TALK, client_id: null, contact_phone: '+201001234567' }
    expect(await get(`conversation=${TALK}`)).toMatchObject({ data: null, supplier: { name: 'Ali Cars' } })
    talk = { id: TALK, client_id: null, contact_phone: '+441234567890' }
    expect((await get(`conversation=${TALK}`)).supplier).toBeNull()
  })
  it('moves inside the caller\'s company, under their name; says when it changed meanwhile', async () => {
    expect((await post({ conversation: TALK, request: OLD, tenant_id: 'other' })).status).toBe(200)
    expect(move).toHaveBeenCalledWith('move_conversation_request', { p_tenant_id: 't1', p_conversation_id: TALK, p_case_id: OLD, p_by: 'u1' })
    expect((await post({ conversation: TALK })).status).toBe(400)
    moveError = { message: 'request_not_found' }
    expect((await post({ conversation: TALK, request: OLD })).status).toBe(409)
  })
})
