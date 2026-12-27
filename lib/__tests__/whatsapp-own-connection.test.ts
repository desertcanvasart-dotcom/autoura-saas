import { clientRpc } from './_client-rpc'
import crypto from 'crypto'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

// ============================================================================
// Two companies, each on its own WhatsApp account (migration 552)
// ============================================================================
// docs/plans/CONNECT-WHATSAPP.md, stage A. A company's connection is used for
// all it does (send, receive, media, templates) and nothing of another
// company's, or the platform's, is ever used in its place.

type Row = Record<string, unknown>
const db: { connections: Row[]; tenants: Row[]; error: { message: string; code?: string } | null } = { connections: [], tenants: [], error: null }
const stored: Row[] = []

vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    rpc: clientRpc({ clients: () => [], insert: () => ({ id: 'new' }) }),
    from: (table: string) => {
      const where: Array<[string, unknown]> = []
      let inserted = false
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'in', 'is', 'or', 'order', 'limit', 'update', 'upsert', 'neq', 'gte']) c[m] = () => c
      c.eq = (k: string, v: unknown) => { where.push([k, v]); return c }
      c.insert = (v: Row) => { inserted = true; if (table === 'whatsapp_messages') stored.push(v); return c }
      const one = async () => {
        if (table === 'whatsapp_connections' && db.error) return { data: null, error: db.error }
        const rows = table === 'whatsapp_connections' ? db.connections : table === 'tenants' ? db.tenants : null
        if (rows) return { data: rows.find(r => where.every(([k, v]) => r[k] === v)) ?? null, error: null }
        if (table === 'whatsapp_conversations') {
          const tenant = where.find(([k]) => k === 'tenant_id')?.[1] ?? null
          return { data: { id: `conv-${tenant}`, tenant_id: tenant, client_id: 'cl-1' }, error: null }
        }
        return { data: inserted ? { id: 'new' } : null, error: null }
      }
      c.maybeSingle = one
      c.single = one
      c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok)
      return c
    },
  }),
}))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: () => {} }))
vi.mock('@supabase/supabase-js', async (orig) => ({ ...(await orig<typeof import('@supabase/supabase-js')>()) }))
vi.mock('@/lib/twilio-signature', () => ({ isValidTwilioSignature: () => true }))
vi.mock('@/lib/whatsapp-blocked', () => ({ inboundIsBlocked: async () => false }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async () => {}, bellSnippet: (s: string) => s }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => {} }))
vi.mock('@/lib/whatsapp-ai-agent', () => ({ processIncomingMessage: async () => ({ success: false }) }))
vi.mock('@/lib/whatsapp-outbound', () => ({ recordOutboundWhatsApp: vi.fn(async () => undefined) }))
const twilioSend = vi.fn(async () => ({ success: true, messageId: 'SM1' }))
vi.mock('../twilio-whatsapp', async (orig) => ({
  ...(await orig<typeof import('../twilio-whatsapp')>()),
  sendWhatsAppMessage: () => twilioSend(),
  sendWhatsAppTemplate: () => twilioSend(),
}))

import { sealToken } from '../token-crypto'
import { sendWhatsAppMessage, sendWhatsAppTemplate, providerForTenant } from '../whatsapp'
import { connectionForTenant, RECONNECT_MESSAGE } from '../whatsapp-connection'
import { fetchMetaMedia } from '../whatsapp-cloud-api'
import { clearMetaNumberCache } from '../whatsapp-meta-numbers'
import { templateAccountFor } from '../whatsapp-template-account'
import { fetchMetaTemplate, listMetaTemplates } from '../whatsapp-templates-meta'
import { POST } from '@/app/api/whatsapp/webhook/route'

const NILE = '+201000000001'
const DELTA = '+201000000002'
const OLD = '+201000000003'
const SHARED = '+201000000009'
const CUSTOMER = '447700900123'

type Call = { url: string; auth: string }
let calls: Call[] = []

beforeEach(() => {
  vi.stubEnv('TOKEN_ENCRYPTION_KEY', 'a-test-key-that-is-long-enough')
  vi.stubEnv('WHATSAPP_PROVIDER', '')
  vi.stubEnv('TWILIO_WHATSAPP_FROM', `whatsapp:${SHARED}`)
  vi.stubEnv('TWILIO_AUTH_TOKEN', 't')
  vi.stubEnv('META_WHATSAPP_NUMBERS', '')
  vi.stubEnv('META_WHATSAPP_APP_SECRET', 'secret')
  vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'platform-token')
  vi.stubEnv('META_WHATSAPP_PHONE_NUMBER_ID', '999')
  vi.stubEnv('META_WHATSAPP_BUSINESS_ACCOUNT_ID', '9000')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  clearMetaNumberCache()
  twilioSend.mockClear()
  stored.length = 0
  calls = []
  db.error = null
  const own = (tenant: string, n: string, number: string, state = 'active') => ({
    tenant_id: tenant, state, waba_id: `10${n}`, phone_number_id: `20${n}`, number, access_token_sealed: sealToken(`token-${tenant}`),
  })
  db.connections = [own('nile', '1', NILE), own('delta', '2', DELTA)]
  db.tenants = [
    { id: 'nile', whatsapp_number: NILE, operating_country: 'EG' },
    { id: 'delta', whatsapp_number: DELTA, operating_country: 'EG' },
    { id: 'old', whatsapp_number: OLD, operating_country: 'EG' },
  ]
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({ url, auth: init?.headers?.Authorization ?? '' })
    if (url.includes('/message_templates')) return new Response(JSON.stringify({ data: [{ id: '1', name: 'follow_up', language: 'en', status: 'APPROVED', components: [{ type: 'BODY', text: 'Hi' }] }] }))
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }))
  }))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const send = (tenantId: string) => sendWhatsAppMessage({ to: `+${CUSTOMER}`, body: 'hello', tenantId, chat: 'none' })

describe('sending', () => {
  it('each company sends from its own number with its own token', async () => {
    expect((await send('nile')).success).toBe(true)
    expect((await send('delta')).success).toBe(true)
    expect(calls).toEqual([
      { url: expect.stringContaining('/201/messages'), auth: 'Bearer token-nile' },
      { url: expect.stringContaining('/202/messages'), auth: 'Bearer token-delta' },
    ])
    expect(twilioSend).not.toHaveBeenCalled()
  })

  it('templates too', async () => {
    const r = await sendWhatsAppTemplate({ to: `+${CUSTOMER}`, template: { meta: { name: 'x', language: 'en' } }, variables: {}, text: 'x', tenantId: 'delta' })
    expect(r.success).toBe(true)
    expect(calls).toEqual([{ url: expect.stringContaining('/202/messages'), auth: 'Bearer token-delta' }])
  })

  it('a company without a connection goes on through Twilio', async () => {
    expect(await providerForTenant('old')).toBe('twilio')
    expect((await send('old')).success).toBe(true)
    expect(twilioSend).toHaveBeenCalledTimes(1)
    expect(calls).toHaveLength(0)
  })

  it('an unfinished sign-up changes nothing', async () => {
    db.connections = [{ tenant_id: 'old', state: 'pending', number: OLD }]
    expect(await providerForTenant('old')).toBe('twilio')
  })

  it.each([
    ['Meta refused it', { state: 'needs_attention' }],
    ['its token cannot be opened', { access_token_sealed: 'enc:v1:damaged' }],
  ])('sends nothing, by any other way, when %s', async (_why, broken) => {
    Object.assign(db.connections[0], broken)
    expect(await send('nile')).toEqual({ success: false, error: RECONNECT_MESSAGE })
    expect(calls).toHaveLength(0)
    expect(twilioSend).not.toHaveBeenCalled()
  })

  it('sends nothing when the connection could not be checked', async () => {
    db.error = { message: 'database is down' }
    const r = await send('nile')
    expect(r.success).toBe(false)
    expect(r.error).not.toContain('database')
    expect(calls).toHaveLength(0)
    expect(twilioSend).not.toHaveBeenCalled()
  })

  it('before migration 552 no company has one', async () => {
    db.error = { message: 'no such table', code: 'PGRST205' }
    expect(await connectionForTenant('nile')).toBeNull()
  })
})

describe('receiving', () => {
  const viaMeta = (to: string, message: Row = { type: 'text', text: { body: 'Hello' } }) => {
    const body = JSON.stringify({ entry: [{ changes: [{ field: 'messages', value: {
      metadata: { display_phone_number: to.replace('+', '') },
      messages: [{ id: `wamid.${to}`, from: CUSTOMER, timestamp: '1', ...message }],
    } }] }] })
    const signature = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex')
    return POST(new NextRequest('http://x/api/whatsapp/webhook', { method: 'POST', headers: { 'x-hub-signature-256': signature, 'content-type': 'application/json' }, body }))
  }
  const viaTwilio = (to: string) => POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST',
    headers: { 'x-twilio-signature': 's', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ From: `whatsapp:+${CUSTOMER}`, To: `whatsapp:${to}`, Body: 'Hello', MessageSid: 'SM-copy' }).toString(),
  }))

  it('a message to each number is filed with its own company', async () => {
    await viaMeta(NILE)
    await viaMeta(DELTA)
    expect(stored.map(m => [m.message_sid, m.tenant_id])).toEqual([[`wamid.${NILE}`, 'nile'], [`wamid.${DELTA}`, 'delta']])
  })

  it('a connected number is heard from Meta only, without being listed', async () => {
    await viaTwilio(NILE)
    expect(stored).toHaveLength(0)
    await viaMeta(OLD)
    expect(stored).toHaveLength(0)
    await viaTwilio(OLD)
    expect(stored).toHaveLength(1)
  })

  it('asks for the message again when the connection could not be checked', async () => {
    db.error = { message: 'database is down' }
    expect((await viaMeta(NILE)).status).toBe(500)
    expect((await viaTwilio(NILE)).status).toBe(500)
    expect(stored).toHaveLength(0)
  })

  describe('while the number is still being connected', () => {
    const signUp = (hoursAgo: number, state = 'pending') => {
      db.connections[0].state = state
      db.connections[0].updated_at = new Date(Date.now() - hoursAgo * 3_600_000).toISOString()
    }

    it('Meta is asked to deliver the message again, and it is stored once connected', async () => {
      signUp(0)
      expect((await viaMeta(NILE)).status).toBe(500)
      expect(stored).toHaveLength(0)
      signUp(0, 'active')
      expect((await viaMeta(NILE)).status).toBe(200)
      expect(stored.map(m => [m.message_sid, m.tenant_id])).toEqual([[`wamid.${NILE}`, 'nile']])
    })

    it('other companies’ messages are not held up', async () => {
      signUp(0)
      expect((await viaMeta(DELTA)).status).toBe(200)
      expect(stored.map(m => m.tenant_id)).toEqual(['delta'])
    })

    it('a sign-up left for more than a day is not asked for again', async () => {
      signUp(25)
      expect((await viaMeta(NILE)).status).toBe(200)
      expect(stored).toHaveLength(0)
    })
  })

  it('a photo is fetched with the token of the company it was sent to', async () => {
    await viaMeta(DELTA, { type: 'image', image: { id: 'm1', mime_type: 'image/jpeg' } })
    expect(calls[0]).toEqual({ url: expect.stringContaining('/m1'), auth: 'Bearer token-delta' })
    expect(calls.some(c => c.auth.includes('platform') || c.auth.includes('nile'))).toBe(false)
  })

  it('a photo is not fetched with the platform’s token when the company’s is broken', async () => {
    db.connections[0].state = 'needs_attention'
    expect(await fetchMetaMedia('m1', await connectionForTenant('nile'))).toBeNull()
    expect(calls).toHaveLength(0)
  })
})

describe('templates', () => {
  it('are the company’s own account’s, read with its own token', async () => {
    const account = await templateAccountFor('nile', null)
    expect(account).toEqual({ available: true, wabaId: '101', number: NILE, shared: false, ownToken: 'token-nile' })
    await listMetaTemplates('101', undefined, 'token-nile')
    await fetchMetaTemplate('follow_up', 'en', undefined, { wabaId: '101', token: 'token-nile' })
    expect(calls).toHaveLength(2)
    for (const c of calls) {
      expect(c.url).toContain('/101/message_templates')
      expect(c.auth).toBe('Bearer token-nile')
    }
  })

  it('a broken connection says so and never shows the platform’s', async () => {
    db.connections[0].state = 'needs_attention'
    expect(await templateAccountFor('nile', null)).toEqual({ available: false, reason: RECONNECT_MESSAGE })
    expect(calls).toHaveLength(0)
  })
})
