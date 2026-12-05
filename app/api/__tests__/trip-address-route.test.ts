import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const state = vi.hoisted(() => ({
  role: 'admin',
  stored: { palette: { primary: '#123456' } } as Record<string, unknown> | null,
  takenBy: [] as Array<{ id: string }>,
  check: { ok: true } as { ok: boolean; reason?: string },
  updates: [] as unknown[],
  checked: [] as string[],
}))

vi.mock('@/lib/customer-page/address-check', () => ({
  checkTripAddress: vi.fn(async (host: string) => { state.checked.push(host); return state.check }),
}))
vi.mock('@/lib/api-role-gate', () => ({
  roleDenied: (role: string, need: string) =>
    need === 'admin' && !['owner', 'admin'].includes(role) ? new Response(JSON.stringify({ success: false }), { status: 403 }) : null,
}))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, role: state.role, tenant_id: 't1' }),
  createAdminClient: () => ({
    from: () => {
      const c: Record<string, unknown> = {}
      for (const k of ['select', 'eq', 'neq']) c[k] = () => c
      c.limit = async () => ({ data: state.takenBy })
      c.maybeSingle = async () => ({ data: { customer_page: state.stored }, error: null })
      c.update = (v: unknown) => { state.updates.push(v); return { eq: async () => ({ error: null }) } }
      return c
    },
  }),
}))

import { PUT } from '@/app/api/settings/customer-page/address/route'

const put = (body: unknown) => PUT(new NextRequest('http://localhost/api/settings/customer-page/address', { method: 'PUT', body: JSON.stringify(body) }))

beforeEach(() => {
  state.role = 'admin'; state.stored = { palette: { primary: '#123456' } }; state.takenBy = []
  state.check = { ok: true }; state.updates.length = 0; state.checked.length = 0
})

describe('Settings → trip address', () => {
  it('saves a ready address and keeps the look', async () => {
    const res = await put({ pageHost: ' https://Trips.Example.org/ ' })
    expect(res.status).toBe(200)
    expect(state.checked).toEqual(['trips.example.org'])
    expect(state.updates).toEqual([{ customer_page: { palette: { primary: '#123456' }, pageHost: 'trips.example.org' } }])
  })

  it('refuses an address not in the trips.<site> form', async () => {
    const res = await put({ pageHost: 'quotes.example.org' })
    expect(res.status).toBe(400)
    expect(state.updates).toHaveLength(0)
  })

  it("refuses another company's address", async () => {
    state.takenBy = [{ id: 't2' }]
    expect((await put({ pageHost: 'trips.example.org' })).status).toBe(409)
    expect(state.checked).toHaveLength(0)
    expect(state.updates).toHaveLength(0)
  })

  it('refuses an address that does not reach the app yet, with the reason', async () => {
    state.check = { ok: false, reason: "trips.example.org can't be opened over https yet." }
    const res = await put({ pageHost: 'trips.example.org' })
    expect(res.status).toBe(422)
    expect((await res.json()).error).toContain("can't be opened")
    expect(state.updates).toHaveLength(0)
  })

  it('remove clears only the address, with no check', async () => {
    state.stored = { palette: { primary: '#123456' }, pageHost: 'trips.example.org' }
    const res = await put({ pageHost: null })
    expect(res.status).toBe(200)
    expect(state.checked).toHaveLength(0)
    expect(state.updates).toEqual([{ customer_page: { palette: { primary: '#123456' } } }])
  })

  it('staff who are not admins cannot change it', async () => {
    state.role = 'staff'
    expect((await put({ pageHost: 'trips.example.org' })).status).toBe(403)
    expect(state.updates).toHaveLength(0)
  })
})
