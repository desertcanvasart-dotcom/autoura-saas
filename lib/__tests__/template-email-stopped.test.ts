import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ============================================
// A template email to somebody who asked us to stop writing (owner, 2026-12-27):
// no offers or follow-ups; a message about a trip they booked still goes.
// ============================================

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({ clients: [] as Record<string, unknown>[], error: null as { message: string } | null, asked: [] as unknown[][] }))
vi.mock('@/lib/supabase-server', () => {
  const from = (table: string) => {
    const q: Row = {}
    for (const m of ['select', 'eq', 'in', 'limit', 'order', 'update', 'insert', 'ilike']) q[m] = (...a: unknown[]) => { if (table === 'clients') h.asked.push([m, ...a]); return q }
    q.maybeSingle = q.single = async () => ({ data: table === 'gmail_tokens' ? { access_token: 'a', refresh_token: 'r', email: 'me@x.com' } : null, error: null })
    q.then = (ok: (v: unknown) => unknown) => ok(table === 'clients' ? { data: h.clients, error: h.error } : { data: [], error: null })
    return q
  }
  return {
    requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', role: 'member', user: { id: 'u1' }, supabase: { from } }),
    createAdminClient: () => ({ from }),
  }
})
vi.mock('@/lib/rate-limit', () => ({ rateLimitResponse: () => null }))
vi.mock('@/lib/rate-limit-shared', () => ({ checkSharedRateLimit: async () => ({ allowed: true, success: true }) }))

import { POST } from '@/app/api/templates/send/route'
import { postTemplate } from '../templates/post-template'

const mails = vi.fn(async () => new Response(JSON.stringify({ success: true, messageId: 'm' })))
const send = async (o: Row = {}) => {
  const res = await POST(new Request('http://x/api/templates/send', { method: 'POST', headers: { cookie: 'a=b' }, body: JSON.stringify({ channel: 'email', recipientId: 'c1', recipientType: 'client', recipient: 'a_b@x.com', subject: 'S', body: 'Hello', ...o }) }) as never)
  return { status: res.status, body: await res.json() }
}
beforeEach(() => { h.clients = [{ id: 'c1' }]; h.error = null; h.asked = []; mails.mockClear(); vi.stubGlobal('fetch', mails); vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('stops and asks; only a yes that it is about their trip sends it', async () => {
  expect(await send()).toMatchObject({ status: 409, body: { code: 'asked_to_stop' } })
  expect(mails).not.toHaveBeenCalled()
  expect((await send({ about_their_trip: true })).status).toBe(200)
  expect(mails).toHaveBeenCalledTimes(1)
})
it('nobody who did not ask to stop is held up; when it cannot be checked, nothing goes', async () => {
  h.clients = []
  expect((await send()).status).toBe(200)
  h.error = { message: 'down' }
  expect((await send()).status).toBe(500)
  expect(mails).toHaveBeenCalledTimes(1)
})
it('an address typed by hand is looked up as it is written', async () => {
  await send({ recipientId: undefined, recipientType: undefined })
  expect(h.asked).toContainEqual(['ilike', 'email', 'a\\_b@x.com'])
})

describe('the button', () => {
  const answers = (...list: Array<[number, Row]>) => vi.stubGlobal('fetch', vi.fn(async () => { const [status, body] = list.shift()!; return new Response(JSON.stringify(body), { status }) }))
  it('shows the question, and sends again only on yes', async () => {
    const stop: [number, Row] = [409, { code: 'asked_to_stop', error: 'Send it?' }]
    answers(stop)
    expect(await postTemplate({}, async () => false)).toEqual({ ok: false, cancelled: true })
    answers(stop, [200, {}])
    const ask = vi.fn(async () => true)
    expect(await postTemplate({}, ask)).toEqual({ ok: true })
    expect(ask).toHaveBeenCalledWith('Send it?')
    answers([500, { error: 'No mailbox' }])
    expect(await postTemplate({}, ask)).toEqual({ ok: false, error: 'No mailbox' })
  })
})
