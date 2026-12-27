// /api/conversations/request-card: seeing, confirming and reading again.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const CASE = '00000000-0000-4000-8000-0000000000a1'
const TALK = '00000000-0000-4000-8000-0000000000c1'
let on = true
let about: string = CASE
const rpc = vi.fn(async (_f: string, _a: Record<string, unknown>) => ({ error: null as { message: string } | null }))
const upsert = vi.fn(async (_r: Record<string, unknown>) => ({ error: null }))
const table = (name: string) => {
  const q: Record<string, unknown> = { upsert }
  for (const m of ['select', 'eq', 'order', 'limit']) q[m] = () => q
  q.maybeSingle = async () => ({ error: null, data: name === 'tenant_features' ? { reads_requests: on } : name === 'conversation_requests' ? { case_id: about } : { details: { adults: { value: 2 } }, suggested: {}, read_at: null, read_failed_at: 'x' } })
  return q
}
vi.mock('@/lib/supabase-server', () => ({ adminDb: () => ({ from: table, rpc }) }))
vi.mock('@/lib/sales/server', async () => {
  const { NextResponse } = await import('next/server')
  return {
    fail: (error: string, status = 400) => NextResponse.json({ success: false, error }, { status }),
    salesContext: async () => ({ auth: { tenant_id: 't1', user: { id: 'u1' }, supabase: { from: table } } }),
  }
})
import { GET, POST } from '@/app/api/conversations/request-card/route'
const get = () => GET({ nextUrl: new URL(`http://x/?request=${CASE}`) } as never).then(r => r.json())
const post = (body: object) => POST({ json: async () => ({ request: CASE, ...body }) } as never)
beforeEach(() => { on = true; about = CASE; rpc.mockClear(); upsert.mockClear() })

describe('the card', () => {
  it('is there only where the company has its chats read', async () => {
    expect((await get()).data).toMatchObject({ details: { adults: { value: 2 } }, failed: true })
    on = false
    expect((await get()).data).toBeNull()
  })
  it('confirms cleaned values; the nationality says which passport', async () => {
    expect((await post({ set: { adults: '4', nationality: ' Spanish ', budget: '' }, drop: ['cities', 'nope'] })).status).toBe(200)
    expect(rpc).toHaveBeenCalledWith('answer_request_card', { p_tenant_id: 't1', p_case_id: CASE, p_set: { adults: 4, nationality: 'Spanish', budget: null }, p_drop: ['cities'], p_by: 'u1', p_passport: 'euro_passport' })
    await post({ set: { nationality: 'Mexican' } })
    expect(rpc.mock.calls[1][1].p_passport).toBe('other_passport')
  })
  it('refuses what is not a detail or not a value', async () => {
    for (const body of [{ set: { adults: 'many' } }, { set: { status: 'x' } }, {}, { request: 'x', set: { adults: 1 } }]) expect((await post(body)).status).toBe(400)
    expect(rpc).not.toHaveBeenCalled()
  })
  it('reads this request\'s own chat again, now', async () => {
    expect((await post({ read: TALK })).status).toBe(200)
    expect(upsert.mock.calls[0][0]).toMatchObject({ conversation_id: TALK, tenant_id: 't1', tries: 0 })
    about = 'another'
    expect((await post({ read: TALK })).status).toBe(409)
    about = CASE; on = false
    expect((await post({ read: TALK })).status).toBe(409)
  })
})
