import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createHmac } from 'node:crypto'
import { NextRequest } from 'next/server'

// ============================================================================
// Meta's news about a company's own WhatsApp account (stage C)
// ============================================================================
// Payloads shaped as in Meta's reference (read 2026-12-27).

type Row = Record<string, unknown>
let connections: Row[]
let dbDown = false
const told: Array<{ tenant_id: string; title: string; message: string; roles?: string[] }> = []

vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    from: () => {
      const filters: Array<[string, unknown]> = []
      let patch: Row | null = null
      const c: Record<string, unknown> = {
        select: () => c,
        eq: (k: string, v: unknown) => { filters.push([k, v]); return c },
        update: (p: Row) => { patch = p; return c },
        then: (ok: (v: unknown) => unknown) => {
          const hits = connections.filter(r => filters.every(([k, v]) => r[k] === v))
          if (patch) hits.forEach(r => Object.assign(r, patch))
          return Promise.resolve(dbDown ? { data: null, error: { message: 'down' } } : { data: hits.map(r => ({ ...r })), error: null }).then(ok)
        },
      }
      return c
    },
  }),
}))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: (typeof told)[number]) => { told.push(n) }, bellSnippet: (s: string) => s }))

import { readAccountNotices } from '@/lib/whatsapp-account-notices'
import { POST } from '@/app/api/whatsapp/webhook/route'

const WABA = '980198427658004'
const NOW = Math.floor(Date.parse('2027-01-10T10:00:00Z') / 1000)
const payload = (field: string, value: Row, id = WABA, time = NOW) => ({ object: 'whatsapp_business_account', entry: [{ id, time, changes: [{ field, value }] }] })
// The envelope's ID is the partner's business here, as in Meta's own example.
const removed = (time = NOW) => payload('account_update', { event: 'PARTNER_REMOVED', waba_info: { waba_id: WABA, owner_business_id: '55' } }, '2949482758682047', time)
const send = async (body: unknown, secret = 'app-secret') => {
  const raw = JSON.stringify(body)
  const res = await POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST', body: raw,
    headers: { 'content-type': 'application/json', 'x-hub-signature-256': `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}` },
  }))
  return res.status
}

let meta: { status: number; code?: number } | 'down'
beforeEach(() => {
  vi.stubEnv('META_WHATSAPP_APP_SECRET', 'app-secret')
  vi.stubEnv('META_APP_ID', '777')
  for (const m of ['error', 'warn', 'log'] as const) vi.spyOn(console, m).mockImplementation(() => {})
  dbDown = false
  told.length = 0
  meta = { status: 400, code: 190 }
  const row = (tenant_id: string, waba_id: string, number: string) => ({
    tenant_id, waba_id, number, phone_number_id: '21', state: 'active', connected_at: '2027-01-01T00:00:00Z', access_token_sealed: `token-${tenant_id}`, problem: null,
  })
  connections = [row('nile', WABA, '+201000000001'), row('delta', '222', '+201000000002')]
  vi.stubGlobal('fetch', vi.fn(async () => {
    if (meta === 'down') throw new Error('network')
    return new Response(JSON.stringify(meta.code ? { error: { code: meta.code } } : { id: '21' }), { status: meta.status })
  }))
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('reading', () => {
  const one = (field: string, value: Row) => readAccountNotices(payload(field, value))[0]

  it('finds the account of a removal inside it, never in the envelope', () => {
    expect(readAccountNotices(removed())).toMatchObject([{ kind: 'removed', wabaId: WABA, number: null, at: new Date(NOW * 1000) }])
    expect(readAccountNotices(payload('account_update', { event: 'PARTNER_REMOVED' }))).toEqual([])
  })

  it('another app of theirs being removed is not our news', () => {
    const gone = (partner_app_id: string) => readAccountNotices(payload('account_update', { event: 'PARTNER_APP_UNINSTALLED', waba_info: { waba_id: WABA, partner_app_id } }))
    expect(gone('123')).toEqual([])
    expect(gone('777')).toHaveLength(1)
  })

  it('says a limit in plain words, with its end, and leaves out calls', () => {
    const n = one('account_update', { event: 'ACCOUNT_RESTRICTION', restriction_info: [
      { restriction_type: 'RESTRICTED_BIZ_INITIATED_MESSAGING', expiration: Date.parse('2027-01-17T00:00:00Z') / 1000 }, { restriction_type: 'RESTRICTED_USER_INITIATED_CALLING' }] })
    expect(n.message).toMatch(/write first to a customer.*until 17 January 2027/)
    expect(n.message).not.toMatch(/RESTRICTED|call/i)
    expect(readAccountNotices(payload('account_update', { event: 'ACCOUNT_RESTRICTION', restriction_info: [{ restriction_type: 'RESTRICTED_USER_INITIATED_CALLING' }] }))).toEqual([])
  })

  it.each([['DISABLE', /switched off/], ['SCHEDULE_FOR_DISABLE', /will switch off/], ['REINSTATE', /works again/]])('account %s', (state, title) => {
    expect(one('account_update', { event: 'DISABLED_UPDATE', ban_info: { waba_ban_state: state } }).title).toMatch(title)
    expect(one('account_update', { event: 'DISABLED_UPDATE', ban_info: { waba_ban_state: [state] } }).title).toMatch(title)
  })

  it('a name refused says why; approved is good news; pending is nothing', () => {
    const name = (decision: string, rejection_reason: string | null = null) => readAccountNotices(payload('phone_number_name_update', { display_phone_number: '201000000001', decision, requested_verified_name: 'Nile Co', rejection_reason }))
    expect(name('REJECTED', 'NAME_ENDCLIENT_NOTRELATED')[0]).toMatchObject({ number: '+201000000001', message: expect.stringMatching(/“Nile Co”: it does not match your business/) })
    expect(name('APPROVED')[0].title).toMatch(/approved/)
    expect(name('PENDING')).toEqual([])
  })

  it('what we do not know, or cannot read, gives nothing', () => {
    for (const p of [null, {}, { entry: [null, { changes: [null, { field: 'account_update' }] }] }, payload('account_update', { event: 'VOLUME_BASED_PRICING_TIER_UPDATE' }),
      payload('phone_number_quality_update', { event: 'THROUGHPUT_UPGRADE', display_phone_number: '201000000001' }), payload('phone_number_quality_update', { event: 'FLAGGED', display_phone_number: 'x' })]) {
      expect(readAccountNotices(p)).toEqual([])
    }
  })
})

describe('acting on it', () => {
  it('a removal stops that company’s connection only, and tells its owners and admins', async () => {
    expect(await send(removed())).toBe(200)
    expect(connections.map(c => c.state)).toEqual(['needs_attention', 'active'])
    expect(connections[0].problem).toMatch(/Reconnect/)
    expect(told).toEqual([expect.objectContaining({ tenant_id: 'nile', roles: ['owner', 'admin'], link: '/settings/whatsapp', title: 'WhatsApp is disconnected' })])
  })

  it('a number that still answers keeps working; they are asked to look', async () => {
    meta = { status: 200 }
    expect(await send(removed())).toBe(200)
    expect(connections[0].state).toBe('active')
    expect(told[0].title).toBe('Check your WhatsApp connection')
  })

  it('an old removal, delivered again after they reconnected, does nothing', async () => {
    connections[0].connected_at = '2027-01-10T10:00:05Z'
    expect(await send(removed())).toBe(200)
    expect(connections[0].state).toBe('active')
    expect(told).toHaveLength(0)
  })

  it('when Meta or the database cannot be asked, Meta is told to deliver it again', async () => {
    meta = 'down'
    expect(await send(removed())).toBe(500)
    expect(connections[0].state).toBe('active')
    dbDown = true
    expect(await send(removed())).toBe(500)
    expect(told).toHaveLength(0)
  })

  it('a warning about one number goes to the company with that number, and stops nothing', async () => {
    connections.push({ ...connections[0], tenant_id: 'sister', number: '+201000000003' })
    await send(payload('phone_number_quality_update', { event: 'FLAGGED', display_phone_number: '+20 100 000 0003' }))
    expect(told.map(t => t.tenant_id)).toEqual(['sister'])
    expect(connections.every(c => c.state === 'active')).toBe(true)
  })

  it('an unfinished sign-up, an account of no company, and a forged notice change nothing', async () => {
    connections[0].state = 'pending'
    await send(removed())
    connections[0].state = 'active'
    await send(payload('account_update', { event: 'ACCOUNT_DELETED' }, '999'))
    expect(await send(removed(), 'wrong')).toBe(403)
    expect(told).toHaveLength(0)
    expect(connections[0].state).toBe('active')
  })
})
