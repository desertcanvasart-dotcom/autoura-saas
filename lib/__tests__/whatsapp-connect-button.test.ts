import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

// ============================================================================
// "Connect WhatsApp": from Meta's code to a working number
// ============================================================================
// docs/plans/CONNECT-WHATSAPP.md, stage B. Meta is a fake; no real call.

type Row = Record<string, unknown>
const db: Record<string, Row[]> = {}
let session: { tenant_id: string; role: string }

const adminClient = {
  from: (table: string) => {
    const filters: Array<(r: Row) => boolean> = []
    let write: ((rows: Row[]) => { code?: string; message: string } | null) | null = null
    const rows = () => (db[table] ??= [])
    const hits = () => rows().filter(r => filters.every(f => f(r)))
    const run = () => {
      if (write) { const error = write(hits()); return { data: null, error } }
      return { data: hits(), error: null }
    }
    const c: Record<string, unknown> = {
      select: () => c, limit: () => c,
      eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return c },
      neq: (k: string, v: unknown) => { filters.push(r => r[k] !== v); return c },
      update: (patch: Row) => { write = found => { found.forEach(r => Object.assign(r, patch)); return null }; return c },
      delete: () => { write = found => { db[table] = rows().filter(r => !found.includes(r)); return null }; return c },
      upsert: (row: Row) => {
        write = () => {
          const mine = rows().find(r => r.tenant_id === row.tenant_id)
          if (mine) Object.assign(mine, row); else rows().push({ ...row })
          return null
        }
        return c
      },
      maybeSingle: async () => ({ data: hits()[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    }
    return c
  },
  // Migration 554's function, as its own test proves it on Postgres.
  rpc: async (name: string, p: { p_tenant_id: string; p_phone_number_id: string }) => {
    if (name === 'disconnect_whatsapp_connection') { // migration 561, likewise
      if (rpcDown) return { error: { message: 'down' } }
      const gone = db.whatsapp_connections.find(r => r.tenant_id === p.p_tenant_id && r.phone_number_id === p.p_phone_number_id && r.state !== 'pending')
      if (!gone) return { error: { message: 'whatsapp_connection_changed' } }
      db.whatsapp_connections = db.whatsapp_connections.filter(r => r !== gone)
      db.tenants.find(r => r.id === p.p_tenant_id)!.whatsapp_number = null
      ;(db.whatsapp_old_numbers ??= []).push({ number: gone.number, tenant_id: p.p_tenant_id, pin_sealed: gone.pin_sealed })
      return { error: null }
    }
    const row = db.whatsapp_connections.find(r => r.tenant_id === p.p_tenant_id && r.phone_number_id === p.p_phone_number_id)
    const tenant = db.tenants.find(r => r.id === p.p_tenant_id)
    if (!row || !tenant) return { error: { message: 'whatsapp_connection_changed' } }
    if (tenant.whatsapp_number && tenant.whatsapp_number !== row.number) return { error: { message: 'whatsapp_other_number' } }
    Object.assign(row, { state: 'active', problem: null })
    tenant.whatsapp_number = row.number
    return { error: null }
  },
}
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => adminClient,
  requireAuth: async () => ({ error: null, status: 200, tenant_id: session.tenant_id, role: session.role, user: { id: 'u1' }, supabase: {} }),
}))
let superAdmin = true
let rpcDown = false
const told: Row[] = []
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: Row) => { told.push(n) }, markTeamNotificationsRead: async () => {} }))
vi.mock('@/lib/super-admin', () => ({
  requireSuperAdmin: async () => superAdmin
    ? { error: null, status: 200, user: { id: 'su' }, adminClient }
    : { error: 'Forbidden', status: 403, user: null, adminClient: null },
}))

import { openToken } from '@/lib/token-crypto'
import { GET, POST } from '@/app/api/settings/whatsapp-connection/route'
import { PUT as switchPut } from '@/app/api/super-admin/tenants/[id]/whatsapp-connect/route'
import { readWindowMessage, signupOptions, stoppedMessage } from '@/lib/whatsapp-signup-window'

const NILE = '+201000000001'
const DELTA = '+201000000002'

// What Meta holds. Tests change it.
let world: {
  numbers: Record<string, Array<{ id: string; display_phone_number: string }>>
  manage: string[]; message: string[]; appId: string; valid: boolean; onApp: boolean; status: string
  fail: Record<string, { code: number; status?: number } | 'down'>
}
let calls: Array<{ path: string; method: string; auth: string; body: Row | null }>

const post = async (body: Row) => {
  const res = await POST(new NextRequest('http://x/api/settings/whatsapp-connection', { method: 'POST', body: JSON.stringify(body) }))
  return { status: res.status, json: await res.json() }
}
const connect = (extra: Row = {}) => post({ action: 'connect', code: 'the-code', phoneNumberId: '201', ...extra })
const row = (tenant = 'nile') => db.whatsapp_connections.find(r => r.tenant_id === tenant)
const did = (end: string) => calls.filter(c => c.path.split('?')[0].endsWith(end))

let logged: string[]
beforeEach(() => {
  vi.stubEnv('TOKEN_ENCRYPTION_KEY', 'a-test-key-that-is-long-enough')
  vi.stubEnv('META_APP_ID', '777')
  vi.stubEnv('META_EMBEDDED_SIGNUP_CONFIG_ID', '888')
  vi.stubEnv('META_WHATSAPP_APP_SECRET', 'app-secret')
  vi.stubEnv('META_WHATSAPP_BUSINESS_ACCOUNT_ID', '9000')
  vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'platform-token')
  vi.stubEnv('META_WHATSAPP_NUMBERS', '')
  vi.stubEnv('TWILIO_WHATSAPP_FROM', 'whatsapp:+201000000009')
  logged = []
  for (const m of ['error', 'warn'] as const) vi.spyOn(console, m).mockImplementation((...a) => { logged.push(JSON.stringify(a)) })
  session = { tenant_id: 'nile', role: 'owner' }
  superAdmin = true
  rpcDown = false
  told.length = 0
  db.whatsapp_old_numbers = []
  db.tenants = [{ id: 'nile', company_name: 'Nile Co', whatsapp_number: null, settings: {} }, { id: 'delta', company_name: 'Delta Co', whatsapp_number: null, settings: {} }]
  db.whatsapp_connections = []
  db.whatsapp_connect_access = [{ tenant_id: 'nile' }, { tenant_id: 'delta' }]
  world = {
    numbers: { '101': [{ id: '201', display_phone_number: '+20 100 000 0001' }], '102': [{ id: '202', display_phone_number: '+20 100 000 0002' }] },
    manage: ['101'], message: ['101'], appId: '777', valid: true, onApp: false, status: 'CONNECTED', fail: {},
  }
  calls = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const path = url.replace(/^https:\/\/graph\.facebook\.com\/v[\d.]+\//, '')
    const name = path.split('?')[0]
    calls.push({ path, method: init?.method ?? 'GET', auth: init?.headers?.Authorization ?? '', body: init?.body ? JSON.parse(init.body) : null })
    const bad = Object.entries(world.fail).find(([end]) => name.endsWith(end))?.[1]
    if (bad === 'down') throw new Error('network')
    if (bad) return new Response(JSON.stringify({ error: { code: bad.code, message: 'Meta text naming app 777' } }), { status: bad.status ?? 400 })
    const answer = name === 'oauth/access_token' ? { access_token: 'company-token' }
      : name === 'debug_token' ? { data: { app_id: world.appId, is_valid: world.valid, expires_at: 0, granular_scopes: [
        { scope: 'whatsapp_business_management', target_ids: world.manage }, { scope: 'whatsapp_business_messaging', target_ids: world.message }] } }
      : name.endsWith('/phone_numbers') ? { data: world.numbers[name.split('/')[0]] ?? [] }
      : name.endsWith('/message_templates') ? (init?.method === 'POST' ? { id: 't', status: 'PENDING' } : { data: [] })
      : name.endsWith('/subscribed_apps') || name.endsWith('/register') ? { success: true }
      : { is_on_biz_app: world.onApp, status: world.status, verified_name: 'Nile Co', name_status: 'PENDING_REVIEW', quality_rating: 'GREEN' }
    return new Response(JSON.stringify(answer))
  }))
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('connecting', () => {
  it('goes from the code to a working number, in the order of the plan', async () => {
    const { status, json } = await connect()
    expect(status).toBe(200)
    expect(json.data).toEqual({ number: NILE, templates: { sent: 3, failed: 0 } })
    expect(row()).toMatchObject({ state: 'active', waba_id: '101', phone_number_id: '201', number: NILE, connected_by: 'u1' })
    expect(db.tenants[0].whatsapp_number).toBe(NILE)
    expect(calls.slice(0, 6).map(c => c.path.split('?')[0])).toEqual(
      ['oauth/access_token', 'debug_token', '101/phone_numbers', '201', '101/subscribed_apps', '201/register'])
    // The company's own token everywhere after the check, never the platform's.
    expect(calls.slice(2).every(c => c.auth === 'Bearer company-token')).toBe(true)
  })

  it('keeps the token and the PIN sealed, and sends neither to the browser nor the log', async () => {
    const { json } = await connect()
    const pin = did('/register')[0].body?.pin as string
    expect(pin).toMatch(/^\d{6}$/)
    expect(row()?.access_token_sealed).not.toContain('company-token')
    expect(openToken(row()?.access_token_sealed as string)).toBe('company-token')
    expect(openToken(row()?.pin_sealed as string)).toBe(pin)
    const seen = JSON.stringify([json, await (await GET()).json(), logged])
    for (const secret of ['company-token', 'app-secret', `"${pin}"`, 'enc:']) expect(seen).not.toContain(secret)
  })

  it('takes the company from the session, whatever the request says', async () => {
    await connect({ tenant_id: 'delta', tenantId: 'delta' })
    expect(row('nile')?.state).toBe('active')
    expect(row('delta')).toBeUndefined()
  })

  it('two companies keep their own numbers', async () => {
    await connect()
    session.tenant_id = 'delta'
    world.manage = world.message = ['102']
    expect((await connect({ phoneNumberId: '202' })).status).toBe(200)
    expect(db.tenants.map(t => t.whatsapp_number)).toEqual([NILE, DELTA])
  })
})

describe('who may', () => {
  it.each(['manager', 'member', 'viewer'])('a %s may neither see nor connect', async role => {
    session.role = role
    expect((await GET()).status).toBe(403)
    expect((await connect()).status).toBe(403)
    expect(calls).toHaveLength(0)
  })

  it('a company that is not switched on is refused, and gets nothing to open the window with', async () => {
    db.whatsapp_connect_access = []
    expect((await connect()).status).toBe(403)
    expect((await (await GET()).json()).data).toMatchObject({ allowed: false, signup: null, connection: null })
    expect(calls).toHaveLength(0)
  })

  it('switched off later, a connected company stays connected and may repair it', async () => {
    await connect()
    db.whatsapp_connect_access = []
    expect((await (await GET()).json()).data.allowed).toBe(true)
    expect((await connect()).status).toBe(200)
  })

  it('there is no button without the settings, or in production without the encryption key', async () => {
    vi.stubEnv('META_EMBEDDED_SIGNUP_CONFIG_ID', '')
    expect((await (await GET()).json()).data.signup).toBeNull()
    expect((await connect()).status).toBe(503)
    vi.stubEnv('META_EMBEDDED_SIGNUP_CONFIG_ID', '888')
    vi.stubEnv('TOKEN_ENCRYPTION_KEY', '')
    vi.stubEnv('NODE_ENV', 'production')
    expect((await connect()).status).toBe(503)
    expect(calls).toHaveLength(0)
  })

  it('only the Autoura team switches it', async () => {
    const put = () => switchPut(new NextRequest('http://x', { method: 'PUT', body: '{"enabled":true}' }), { params: Promise.resolve({ id: 'new' }) })
    superAdmin = false
    expect((await put()).status).toBe(403)
    expect(db.whatsapp_connect_access).toHaveLength(2)
    superAdmin = true
    expect(await (await put()).json()).toEqual({ success: true, enabled: true })
    expect(db.whatsapp_connect_access).toContainEqual({ tenant_id: 'new', enabled_by: 'su' })
  })
})

describe('what Meta says counts, not the browser', () => {
  it.each<[string, () => void]>([
    ['a number Meta does not list', () => { world.numbers['101'] = [{ id: '555', display_phone_number: '+201000000005' }] }],
    ['a token of another app', () => { world.appId = '666' }],
    ['a token that is not valid', () => { world.valid = false }],
    ['an account without the messaging permission', () => { world.message = [] }],
    ['a number in the WhatsApp Business app', () => { world.onApp = true }],
    ['two numbers and no word on which', () => { world.numbers['101'].push({ id: '203', display_phone_number: '+201000000003' }) }],
  ])('refuses %s, and saves nothing', async (name, change) => {
    change()
    const { status, json } = await connect(name.startsWith('two') ? { phoneNumberId: null } : {})
    expect(status).toBeGreaterThanOrEqual(400)
    expect(json.success).toBe(false)
    expect(db.whatsapp_connections).toHaveLength(0)
    expect(db.tenants[0].whatsapp_number).toBeNull()
    expect(did('/register')).toHaveLength(0)
  })

  it('without a hint, the only number is the one', async () => {
    expect((await connect({ phoneNumberId: null })).status).toBe(200)
  })
})

describe('a number that is taken', () => {
  it.each<[string, () => void]>([
    ['another company’s number', () => { db.tenants[1].whatsapp_number = NILE }],
    ['another company’s connection', () => { db.whatsapp_connections.push({ tenant_id: 'delta', number: NILE, state: 'pending' }) }],
    ['the shared Autoura number', () => { vi.stubEnv('TWILIO_WHATSAPP_FROM', `whatsapp:${NILE}`) }],
    ['a number on the platform’s Meta list', () => { vi.stubEnv('META_WHATSAPP_NUMBERS', NILE) }],
    ['a number in the platform’s own account', () => { vi.stubEnv('META_WHATSAPP_BUSINESS_ACCOUNT_ID', '101') }],
  ])('refuses %s before touching it at Meta', async (_, change) => {
    change()
    expect((await connect()).status).toBe(409)
    expect(row('nile')).toBeUndefined()
    expect(did('/subscribed_apps')).toHaveLength(0)
    expect(did('/register')).toHaveLength(0)
  })

  it('a company with a number from the Autoura team is told to ask, and its code is not used', async () => {
    db.tenants[0].whatsapp_number = DELTA
    expect((await connect()).status).toBe(409)
    expect(calls).toHaveLength(0)
  })
})

describe('when a step fails', () => {
  it('keeps the row as not finished, says why, and Try again continues with the same PIN', async () => {
    world.fail['/register'] = { code: 133016 }
    const first = await connect()
    expect(first.json.error).toMatch(/too many attempts/)
    expect(first.json.error).not.toMatch(/777/)
    expect(row()).toMatchObject({ state: 'pending', problem: first.json.error })
    expect(db.tenants[0].whatsapp_number).toBeNull()

    world.fail = {}
    expect((await post({ action: 'retry' })).status).toBe(200)
    const pins = did('/register').map(c => c.body?.pin)
    expect(pins).toHaveLength(2)
    expect(pins[0]).toBe(pins[1])
    expect(did('oauth/access_token')).toHaveLength(1)
    expect(row()).toMatchObject({ state: 'active', problem: null })
  })

  it('waits a minute for the registration, which is slow at Meta, and 15 seconds for the rest', async () => {
    const wait = vi.spyOn(AbortSignal, 'timeout')
    await connect()
    const register = calls.findIndex(c => c.path.endsWith('/register'))
    expect(wait.mock.calls[register][0]).toBe(60_000)
    expect(new Set(wait.mock.calls.slice(0, register).map(([ms]) => ms))).toEqual(new Set([15_000]))
  })

  it('a PIN set before: says where to turn it off', async () => {
    world.fail['/register'] = { code: 133005 }
    expect((await connect()).json.error).toMatch(/two-step verification/i)
  })

  it('Meta not answering, or a code that ran out, is said plainly', async () => {
    world.fail['oauth/access_token'] = 'down'
    expect((await connect()).json.error).toMatch(/did not answer/)
    world.fail['oauth/access_token'] = { code: 100 }
    expect((await connect()).json.error).toMatch(/five minutes/)
    expect(logged.join()).not.toMatch(/app-secret|the-code/)
  })

  it('templates that Meta refuses do not undo the connection', async () => {
    world.fail['/message_templates'] = { code: 200, status: 403 }
    const { status, json } = await connect()
    expect(status).toBe(200)
    expect(json.data.templates.failed).toBe(3)
    expect(row()?.state).toBe('active')
  })

  it('Try again with nothing to finish is refused', async () => {
    expect((await post({ action: 'retry' })).status).toBe(409)
  })
})

describe('reconnecting', () => {
  it('keeps the connection the company’s while it is repaired, and does not register again', async () => {
    await connect()
    row()!.state = 'needs_attention'
    calls.length = 0
    world.fail['/subscribed_apps'] = { code: 2, status: 500 }
    expect((await connect()).status).toBe(502)
    expect(row()?.state).toBe('needs_attention') // never 'pending': that would open the old path
    world.fail = {}
    expect((await connect()).status).toBe(200)
    expect(row()?.state).toBe('active')
    expect(did('/register')).toHaveLength(0)
  })

  it('registers again when Meta no longer shows the number as connected', async () => {
    await connect()
    world.status = 'DISCONNECTED'
    await connect()
    expect(did('/register')).toHaveLength(2)
  })

  it('refuses a different number', async () => {
    await connect()
    world.manage = world.message = ['102']
    const { status, json } = await connect({ phoneNumberId: '202' })
    expect(status).toBe(409)
    expect(json.error).toContain(NILE)
    expect(row()?.number).toBe(NILE)
  })
})

describe('the card', () => {
  it('shows Meta’s word on the name; a slow Meta is not a broken connection, a refused token is', async () => {
    await connect()
    const view = async () => (await (await GET()).json()).data.connection
    expect(await view()).toMatchObject({ state: 'active', number: NILE, name: 'Nile Co', nameStatus: 'PENDING_REVIEW' })
    world.fail['201'] = 'down'
    expect(await view()).toMatchObject({ state: 'active', name: null })
    world.fail['201'] = { code: 190, status: 401 }
    expect(await view()).toMatchObject({ state: 'needs_attention', problem: expect.stringMatching(/reconnect/i) })
  })

  it('a report from the window is logged without free text', async () => {
    await post({ action: 'report', outcome: 'error', errorCode: 3441069, sessionId: 'abc-1', step: 'Maria Lopez +34 600' })
    expect(logged.join()).toContain('3441069')
    expect(logged.join()).not.toContain('Maria')
  })
})

describe('Meta’s window', () => {
  const from = 'https://www.facebook.com'
  const say = (event: string, data: Row, origin = from) => readWindowMessage(origin, JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data }))

  it('is asked for version 5, without WhatsApp Business app numbers', () => {
    expect(signupOptions('888')).toMatchObject({
      config_id: '888', response_type: 'code', override_default_response_type: true,
      extras: { version: 'v5', features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }] },
    })
  })

  it('reads its four outcomes', () => {
    expect(say('FINISH', { phone_number_id: '201', is_on_biz_app: false })).toEqual({ outcome: 'finish', phoneNumberId: '201' })
    expect(say('FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING', {})).toEqual({ outcome: 'business_app' })
    expect(say('CANCEL', { current_step: 'PHONE_NUMBER_SETUP' })).toEqual({ outcome: 'cancel', step: 'PHONE_NUMBER_SETUP' })
    expect(say('ERROR', { error_code: 5, error_message: 'x', session_id: 's' })).toEqual({ outcome: 'error', errorCode: '5', sessionId: 's' })
  })

  it('ignores every other sender and message', () => {
    for (const origin of ['https://evilfacebook.com', 'http://www.facebook.com', 'https://facebook.com.evil.net', 'null']) {
      expect(say('FINISH', { phone_number_id: '1' }, origin)).toBeNull()
    }
    expect(readWindowMessage(from, 'not json')).toBeNull()
    expect(readWindowMessage(from, { type: 'other' })).toBeNull()
  })

  it('says where it was closed, and stays plain for a step it does not know', () => {
    expect(stoppedMessage({ outcome: 'cancel', step: 'PHONE_NUMBER_VERIFICATION' })).toContain('entering the code')
    expect(stoppedMessage({ outcome: 'cancel', step: 'NEW_STEP' })).not.toContain('NEW_STEP')
    expect(stoppedMessage(null)).toContain('Nothing was saved')
  })

  it('may be loaded by the strict browser list, once that is switched on', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { reportOnly } = (require('../security/csp.js') as typeof import('../security/csp.js')).buildCsp()
    const part = (name: string) => reportOnly.split('; ').find((d: string) => d.startsWith(name))
    expect(part('script-src')).toContain('https://connect.facebook.net')
    expect(part('frame-src')).toContain('https://www.facebook.com')
    expect(part('connect-src')).toContain('https://graph.facebook.com')
  })

  it('is loaded by the card only, and by no shared layout', () => {
    expect(readFileSync(join(process.cwd(), 'app/layout.tsx'), 'utf8')).not.toContain('connect.facebook.net')
  })
})

describe('disconnecting', () => {
  const off = (number = NILE) => post({ action: 'disconnect', number })

  it('deletes the connection, then stops listening, with the company’s own token', async () => {
    await connect()
    calls.length = 0
    expect((await off()).json).toEqual({ success: true, data: { number: NILE } })
    expect(row()).toBeUndefined()
    expect(db.tenants[0].whatsapp_number).toBeNull()
    expect(calls).toEqual([{ path: '101/subscribed_apps', method: 'DELETE', auth: 'Bearer company-token', body: null }])
    expect(told).toEqual([expect.objectContaining({ tenant_id: 'nile', roles: ['owner', 'admin'] })])
  })

  it('works when the button is switched off, or Meta does not answer', async () => {
    await connect()
    db.whatsapp_connect_access = []
    world.fail['/subscribed_apps'] = 'down'
    expect((await off()).status).toBe(200)
    expect(row()).toBeUndefined()
    expect(logged.join()).not.toMatch(/company-token/)
  })

  it('keeps listening while another company has a number in the same account', async () => {
    await connect()
    db.whatsapp_connections.push({ tenant_id: 'delta', waba_id: '101', phone_number_id: '209', number: DELTA, state: 'active' })
    calls.length = 0
    expect((await off()).status).toBe(200)
    expect(calls).toHaveLength(0)
    expect(row('delta')?.state).toBe('active')
  })

  it('refuses a number that is not the one shown, an unfinished sign-up, no connection, and who is no admin', async () => {
    expect((await off()).status).toBe(409)
    await connect()
    expect((await off(DELTA)).status).toBe(409)
    session.role = 'manager'
    expect((await off()).status).toBe(403)
    session.role = 'owner'
    row()!.state = 'pending'
    expect((await off()).status).toBe(409)
    expect(row()).toBeDefined()
  })

  it('a failure leaves it connected and still listening', async () => {
    await connect()
    calls.length = 0
    rpcDown = true
    expect((await off()).json.error).toMatch(/still connected/)
    expect(row()?.state).toBe('active')
    expect(calls).toHaveLength(0)
  })

  it('connecting the same number again uses the PIN it was registered with', async () => {
    await connect()
    await off()
    expect((await connect()).status).toBe(200)
    const pins = did('/register').map(c => c.body?.pin)
    expect(pins).toHaveLength(2)
    expect(pins[0]).toBe(pins[1])
  })
})
