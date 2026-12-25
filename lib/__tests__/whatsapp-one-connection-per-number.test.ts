import crypto from 'crypto'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

// ============================================================================
// A message that arrives from Twilio AND Meta is taken once
// ============================================================================
// Both numbers sit in one WhatsApp account, and Meta sends an app every message
// of the account. Once our app is subscribed, a message to Travel2Egypt (still
// on Twilio) comes from both, with different IDs. Each number listens only to
// the connection it sends through (docs/plans/META-WHATSAPP.md, step D1).
// The real parser and Meta signature check run here.

const SHARED = '+201503040468'
const T2E = '+201551772258'
const CUSTOMER = '447700900123'

const stored: Array<{ message_sid: unknown }> = []
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let inserted = false
      const row = () => {
        if (table === 'tenants') return { id: 'ten-1' }
        if (table === 'whatsapp_conversations') return { id: 'conv-1', tenant_id: 'ten-1', client_id: 'cl-1' }
        return inserted ? { id: 'new-1' } : null
      }
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'is', 'or', 'order', 'limit', 'update', 'upsert', 'neq', 'gte']) c[m] = () => c
      c.insert = (v: { message_sid: unknown }) => {
        inserted = true
        if (table === 'whatsapp_messages') stored.push(v)
        return c
      }
      c.maybeSingle = async () => ({ data: row(), error: null })
      c.single = async () => ({ data: row(), error: null })
      c.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok)
      return c
    },
  }),
}))
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: () => {} }))
vi.mock('@/lib/twilio-signature', () => ({ isValidTwilioSignature: () => true }))
vi.mock('@/lib/whatsapp-blocked', () => ({ inboundIsBlocked: async () => false }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async () => {}, bellSnippet: (s: string) => s }))
vi.mock('@/lib/copilot-suggest', () => ({ generateDraftReplies: async () => {} }))
vi.mock('@/lib/whatsapp-ai-agent', () => ({ processIncomingMessage: async () => ({ success: false }) }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async () => ({ success: true }) }))
const fetchMetaMedia = vi.fn(async () => null)
vi.mock('@/lib/whatsapp-cloud-api', async (orig) => ({
  ...(await orig<typeof import('@/lib/whatsapp-cloud-api')>()),
  fetchMetaMedia: () => fetchMetaMedia(),
}))

import { POST } from '@/app/api/whatsapp/webhook/route'
import { arrivesThrough } from '../whatsapp-tenant'

const viaTwilio = (to: string) => POST(new NextRequest('http://x/api/whatsapp/webhook', {
  method: 'POST',
  headers: { 'x-twilio-signature': 's', 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ From: `whatsapp:+${CUSTOMER}`, To: `whatsapp:${to}`, Body: 'Hello', MessageSid: 'SM-copy', ProfileName: 'Test' }).toString(),
}))

/** One Meta delivery; `to` may name several numbers, as one payload can. */
const viaMeta = (to: string[], message: Record<string, unknown> = { type: 'text', text: { body: 'Hello' } }) => {
  const body = JSON.stringify({ entry: [{ changes: to.map((n, i) => ({
    field: 'messages',
    value: {
      metadata: { display_phone_number: n.replace('+', '') },
      contacts: [{ profile: { name: 'Test' } }],
      messages: [{ id: `wamid.copy${i}`, from: CUSTOMER, timestamp: '1', ...message }],
    },
  })) }] })
  const signature = 'sha256=' + crypto.createHmac('sha256', 'secret').update(body).digest('hex')
  return POST(new NextRequest('http://x/api/whatsapp/webhook', {
    method: 'POST', headers: { 'x-hub-signature-256': signature, 'content-type': 'application/json' }, body,
  }))
}
const sids = () => stored.map(m => m.message_sid)

beforeEach(() => {
  stored.length = 0
  fetchMetaMedia.mockClear()
  vi.stubEnv('WHATSAPP_PROVIDER', '')
  vi.stubEnv('META_WHATSAPP_NUMBERS', '')
  vi.stubEnv('META_WHATSAPP_APP_SECRET', 'secret')
  vi.stubEnv('TWILIO_AUTH_TOKEN', 'token')
  vi.stubEnv('WHATSAPP_AI_ENABLED', '')
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('a message that arrives from both connections', () => {
  it('before any number moves: only Twilio counts, for both numbers', async () => {
    for (const number of [T2E, SHARED]) {
      stored.length = 0
      expect((await viaTwilio(number)).status).toBe(200)
      expect((await viaMeta([number])).status).toBe(200)
      expect(sids()).toEqual(['SM-copy'])
    }
  })

  it('after GetAutoura moves: its messages come from Meta only', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    expect((await viaTwilio(SHARED)).status).toBe(200)
    expect((await viaMeta([SHARED])).status).toBe(200)
    expect(sids()).toEqual(['wamid.copy0'])
  })

  it('after GetAutoura moves: Travel2Egypt still comes from Twilio only', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    await viaTwilio(T2E)
    await viaMeta([T2E])
    expect(sids()).toEqual(['SM-copy'])
  })

  it('one Meta delivery for both numbers: only the moved one is kept', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    await viaMeta([T2E, SHARED])
    expect(sids()).toEqual(['wamid.copy1'])
  })

  it('downloads no attachment for an ignored copy', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    const photo = { type: 'image', image: { id: 'media-1', mime_type: 'image/jpeg' } }
    await viaMeta([T2E], photo)
    expect(fetchMetaMedia).not.toHaveBeenCalled()
    await viaMeta([SHARED], photo)
    expect(fetchMetaMedia).toHaveBeenCalledTimes(1)
  })

  it('WHATSAPP_PROVIDER=meta: every number comes from Meta', async () => {
    vi.stubEnv('WHATSAPP_PROVIDER', 'meta')
    await viaTwilio(T2E)
    await viaMeta([T2E])
    expect(sids()).toEqual(['wamid.copy0'])
  })

  it('a number is taken from exactly one connection, however it is written', () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', '+20 15 0304 0468')
    for (const n of [SHARED, `whatsapp:${SHARED}`, '201503040468', T2E, '201551772258', '', null]) {
      expect(arrivesThrough('twilio', n)).toBe(!arrivesThrough('meta', n))
    }
    expect(arrivesThrough('meta', '201503040468')).toBe(true)
  })
})
