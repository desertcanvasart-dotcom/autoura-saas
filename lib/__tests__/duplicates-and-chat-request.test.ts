import { describe, it, expect, vi, beforeEach } from 'vitest'
import { groupPairs, suggestedFirst, whySame, type DuplicateClient } from '@/lib/clients/duplicates'
import { stretchesOf } from '@/lib/sales/chat-request'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const C = '00000000-0000-4000-8000-00000000000c'

let role = 'owner'
let found = 3
let rpcError: { message: string } | null = null
const rpc = vi.fn(async () => ({ data: 'merge-1', error: rpcError }))
const upsert = vi.fn(async () => ({ error: null }))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({
    error: null, role, tenant_id: 't1', user: { id: 'u1' },
    supabase: { from: () => ({ select: () => ({ eq: () => ({ in: async (_: string, ids: string[]) => ({ data: ids.slice(0, found).map(id => ({ id })), error: null }) }) }) }) },
  }),
  adminDb: () => ({ rpc, from: () => ({ upsert }) }),
}))
import { GET, POST } from '@/app/api/clients/duplicates/route'

const post = (body: unknown) => POST({ json: async () => body } as never)
beforeEach(() => { role = 'owner'; found = 3; rpcError = null; rpc.mockClear(); upsert.mockClear() })

describe('likely duplicates', () => {
  const pair = (client_a: string, client_b: string, same_email = false, same_phone = true) => ({ client_a, client_b, same_email, same_phone })
  it('pairs that touch are one group, in whatever order they come', () => {
    const groups = groupPairs([pair(A, B), pair('x', 'y', true, false), pair('z', C), pair(B, C, true, false)])
    expect(groups.map(g => [...g.ids].sort())).toEqual([['x', 'y'], [A, B, C, 'z']])
    expect(groups.map(whySame)).toEqual(['Same email', 'Same email and phone number'])
  })
  it('suggests the record with bookings, then quotes, then the oldest', () => {
    const c = (id: string, bookings: number, quotes: number, createdAt: string) => ({ id, bookings, quotes, createdAt }) as DuplicateClient
    expect(suggestedFirst([c('new', 0, 0, '2026-05'), c('old', 0, 0, '2026-01'), c('quoted', 0, 2, '2026-06'), c('booked', 1, 0, '2026-07')]).map(x => x.id))
      .toEqual(['booked', 'quoted', 'old', 'new'])
  })
})

describe('merging is for owners and admins', () => {
  it.each(['manager', 'member', 'viewer'])('%s: neither the list nor a merge', async r => {
    role = r
    expect((await GET()).status).toBe(403)
    expect((await post({ keep: A, remove: B })).status).toBe(403)
    expect(rpc).not.toHaveBeenCalled()
  })
  it.each(['owner', 'admin'])('%s: merges inside their own company, under their name', async r => {
    role = r
    expect((await post({ keep: A, remove: B, tenant_id: 'other' })).status).toBe(200)
    expect(rpc).toHaveBeenCalledWith('merge_clients', { p_tenant_id: 't1', p_keep: A, p_remove: B, p_by: 'u1' })
  })
  it('refuses the same record twice, and says when one is gone', async () => {
    expect((await post({ keep: A, remove: A })).status).toBe(400)
    expect((await post({ keep: A })).status).toBe(400)
    expect((await post(null)).status).toBe(400)
    rpcError = { message: 'merge_client_not_found' }
    expect((await post({ keep: A, remove: B })).status).toBe(409)
  })
  it('"different people" is kept for every pair, smaller id first; not for a client of another company', async () => {
    expect((await post({ different: [C, A, B] })).status).toBe(200)
    expect((upsert.mock.calls[0] as unknown as [Array<{ client_a: string; client_b: string }>])[0].map(p => [p.client_a, p.client_b])).toEqual([[A, B], [A, C], [B, C]])
    upsert.mockClear(); found = 2
    expect((await post({ different: [A, B, C] })).status).toBe(409)
    expect(upsert).not.toHaveBeenCalled()
  })
})

describe('the part of a chat that is about a request', () => {
  const row = (conversation_id: string, case_id: string, from_at: string) => ({ conversation_id, case_id, from_at })
  it('runs until the next request; the first one takes what came before it, and a chat can come back', () => {
    const rows = [row('w', 'r2', '2026-06-01'), row('w', 'r1', '2026-01-01'), row('w', 'r1', '2026-09-01'), row('e', 'r2', '2026-06-01')]
    expect(stretchesOf(rows, 'r1')).toEqual([
      { conversationId: 'w', from: null, to: '2026-06-01' }, { conversationId: 'w', from: '2026-09-01', to: null }])
    expect(stretchesOf(rows, 'r2')).toEqual([
      { conversationId: 'w', from: '2026-06-01', to: '2026-09-01' }, { conversationId: 'e', from: null, to: null }])
    expect(stretchesOf(rows, 'r3')).toEqual([])
  })
})
