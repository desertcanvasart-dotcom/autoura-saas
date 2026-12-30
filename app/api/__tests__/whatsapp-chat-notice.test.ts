import { it, expect, vi, beforeEach } from 'vitest'

// ============================================
// What the chat says about the 24 hours, for a company with an old and a new number
// ============================================

const h = vi.hoisted(() => ({ state: {} as Record<string, unknown>, asked: [] as unknown[], broken: false }))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({
    error: null, status: 200, tenant_id: 't1', user: { id: 'u1' }, role: 'member',
    supabase: {
      rpc: async (_: string, args: unknown) => { h.asked.push(args); return { data: [h.state], error: null } },
      from: () => { const q: Record<string, unknown> = {}; q.select = q.eq = () => q; q.maybeSingle = async () => ({ data: { id: 'k', client_id: null, phone_number: '15550100' } }); return q },
    },
  }),
}))
vi.mock('@/lib/send-guard', () => ({ sendGuard: async () => null }))
vi.mock('@/lib/whatsapp', () => ({ replyNumberFor: async () => { if (h.broken) throw new Error('down'); return { number: '+20150000002', meta: true } } }))
vi.mock('@/lib/whatsapp/follow-up', () => ({ sendFollowUp: async () => ({}) }))
vi.mock('@/lib/whatsapp-template-store', () => ({ companyTemplates: async () => [] }))

import { GET } from '@/app/api/whatsapp/conversations/[id]/follow-up/route'

const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString()
const get = async () => { const r = await GET({} as never, { params: Promise.resolve({ id: 'k' }) }); return { status: r.status, ...(await r.json()) } }
beforeEach(() => { h.asked = []; h.broken = false })

it('asks about the number answers go from, and names it when they wrote to the other one', async () => {
  const at = ago(1)
  h.state = { last_inbound_at: ago(90), elsewhere_at: at, stopped_at: null }
  expect((await get()).data).toMatchObject({ window: { open: false }, otherNumber: { wroteAt: at, sendsFrom: '+20150000002' } })
  expect(h.asked).toEqual([{ p_tenant_id: 't1', p_phone: '+15550100', p_number: '+20150000002', p_meta: true }])
})
it('says nothing of another number once they write to this one, or when they last wrote here', async () => {
  h.state = { last_inbound_at: ago(2), elsewhere_at: ago(1), stopped_at: null }
  expect((await get()).data).toMatchObject({ window: { open: true }, otherNumber: null })
  h.state = { last_inbound_at: ago(40), elsewhere_at: ago(90), stopped_at: null }
  expect((await get()).data).toMatchObject({ window: { open: false }, otherNumber: null })
})
it('does not guess when the number could not be checked', async () => {
  h.broken = true
  expect((await get()).status).toBe(500)
})
