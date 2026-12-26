import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'

// ============================================================================
// Each number chooses Twilio or Meta (docs/plans/META-WHATSAPP.md, step A.0)
// ============================================================================
// Numbers move to Meta one at a time. A number listed in META_WHATSAPP_NUMBERS
// sends through Meta; every other number keeps Twilio, so Travel2Egypt goes on
// as before while GetAutoura's shared number moves. Templates go through the
// same connection, by Meta's name or Twilio's HX id.

const ownNumber: { value: string | null } = { value: null }
// Whether a company with no number of its own is one already on the shared number (migration 549).
const onShared = { value: true }
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { whatsapp_number: ownNumber.value, whatsapp_shared_number: onShared.value, operating_country: 'EG' }, error: null }) }),
      }),
    }),
  }),
}))
vi.mock('@/lib/whatsapp-outbound', () => ({ recordOutboundWhatsApp: vi.fn(async () => undefined) }))
type Sent = { success: boolean; messageId: string }
const twilioSend = vi.fn<(m: unknown) => Promise<Sent>>(async () => ({ success: true, messageId: 'SM1' }))
const twilioTemplate = vi.fn<(m: unknown) => Promise<Sent>>(async () => ({ success: true, messageId: 'SM2' }))
vi.mock('../twilio-whatsapp', async (orig) => ({
  ...(await orig<typeof import('../twilio-whatsapp')>()),
  sendWhatsAppMessage: (m: unknown) => twilioSend(m),
  sendWhatsAppTemplate: (m: unknown) => twilioTemplate(m),
}))

import { providerForNumber, metaWhatsAppNumbers } from '../whatsapp-tenant'
import { providerForTenant, sendWhatsAppMessage, sendWhatsAppTemplate } from '../whatsapp'
import { clearMetaNumberCache } from '../whatsapp-meta-numbers'
import { readFollowUpTemplates } from '../whatsapp-templates'
import { pickLanguage } from '../whatsapp-templates-meta'

const SHARED = '+201503040468'
const T2E = '+201551772258'
const SID = 'HXda9fbe8be06291db903fa24d9654d856'

type Call = { url: string; body: Record<string, unknown> | null }
function stubGraph(): Call[] {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body) : null })
    if (url.includes('/phone_numbers')) {
      return new Response(JSON.stringify({ data: [
        { id: '900001', display_phone_number: '+20 15 0304 0468', status: 'CONNECTED' },
        { id: '900002', display_phone_number: '+20 15 5177 2258', status: 'CONNECTED' },
      ] }), { status: 200 })
    }
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 })
  }))
  return calls
}

beforeEach(() => {
  clearMetaNumberCache()
  ownNumber.value = null
  twilioSend.mockClear()
  twilioTemplate.mockClear()
  vi.stubEnv('WHATSAPP_PROVIDER', '')
  vi.stubEnv('TWILIO_WHATSAPP_FROM', `whatsapp:${SHARED}`)
  vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'test-token')
  vi.stubEnv('META_WHATSAPP_PHONE_NUMBER_ID', '')
  vi.stubEnv('META_WHATSAPP_BUSINESS_ACCOUNT_ID', '1450439080513235')
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('which connection a number uses', () => {
  it('is Twilio for every number until one is listed', () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', '')
    expect(providerForNumber(SHARED)).toBe('twilio')
    expect(providerForNumber(T2E)).toBe('twilio')
  })

  it('is Meta only for the listed numbers, written any way', () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', '+20 15 0304 0468, +44 7700 900123')
    expect([...metaWhatsAppNumbers()]).toEqual([SHARED, '+447700900123'])
    expect(providerForNumber(`whatsapp:${SHARED}`)).toBe('meta')
    expect(providerForNumber(T2E)).toBe('twilio')
    expect(providerForNumber(null)).toBe('twilio')
  })

  it('WHATSAPP_PROVIDER=meta still moves every number', () => {
    vi.stubEnv('WHATSAPP_PROVIDER', 'meta')
    expect(providerForNumber(T2E)).toBe('meta')
  })

  it('a company follows its own number; one without follows the shared number', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    ownNumber.value = T2E
    expect(await providerForTenant('t2e')).toBe('twilio')
    ownNumber.value = null
    expect(await providerForTenant('other')).toBe('meta')
    expect(await providerForTenant(null)).toBe('meta')
  })
})

describe('sending', () => {
  it('Travel2Egypt stays on Twilio while the shared number is on Meta', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    const calls = stubGraph()
    ownNumber.value = T2E
    const r = await sendWhatsAppMessage({ to: '+447700900123', body: 'hello', tenantId: 't2e' })
    expect(r.success).toBe(true)
    expect(twilioSend).toHaveBeenCalledTimes(1)
    expect(calls.filter(c => c.url.includes('/messages'))).toHaveLength(0)
  })

  it('a company on the shared number sends from its Meta ID', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    const calls = stubGraph()
    const r = await sendWhatsAppMessage({ to: '+447700900123', body: 'hello', tenantId: 'other' })
    expect(r.success).toBe(true)
    expect(twilioSend).not.toHaveBeenCalled()
    expect(calls.find(c => c.url.includes('/messages'))?.url).toContain('/900001/messages')
  })

  it('a company with its own number never sends from the shared one', async () => {
    vi.stubEnv('WHATSAPP_PROVIDER', 'meta')
    vi.stubEnv('META_WHATSAPP_PHONE_NUMBER_ID', '111222333')
    const calls = stubGraph()
    ownNumber.value = '+201099990001' // not in Meta
    const r = await sendWhatsAppMessage({ to: '+447700900123', body: 'hello', tenantId: 'x' })
    expect(r.success).toBe(false)
    expect(calls.filter(c => c.url.includes('/messages'))).toHaveLength(0)
  })
})

describe('templates', () => {
  it('on Meta: by name and language, variables in order, code button for a sign-in code', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    const calls = stubGraph()
    const r = await sendWhatsAppTemplate({
      to: '+447700900123', template: { contentSid: SID, meta: { name: 'supplier_code', language: 'en' } },
      variables: { 2: 'b', 1: 'a' }, text: 'x', tenantId: null, code: '123456',
    })
    expect(r).toEqual({ success: true, messageId: 'wamid.1' })
    expect(twilioTemplate).not.toHaveBeenCalled()
    const body = calls.find(c => c.url.includes('/900001/messages'))!.body!
    expect(body).toMatchObject({
      to: '447700900123', type: 'template',
      template: { name: 'supplier_code', language: { code: 'en' }, components: [
        { type: 'body', parameters: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] },
        { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: '123456' }] },
      ] },
    })
  })

  it('on Twilio: by the HX id, as before', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    stubGraph()
    ownNumber.value = T2E
    const r = await sendWhatsAppTemplate({ to: '+447700900123', template: { contentSid: SID }, variables: {}, text: 'x', tenantId: 't2e' })
    expect(r.success).toBe(true)
    expect(twilioTemplate).toHaveBeenCalledWith(expect.objectContaining({ contentSid: SID }))
  })

  it('refuses with a reason when the template has no id for the number’s connection', async () => {
    vi.stubEnv('META_WHATSAPP_NUMBERS', SHARED)
    stubGraph()
    const r = await sendWhatsAppTemplate({ to: '+447700900123', template: { contentSid: SID }, variables: {}, text: 'x', tenantId: null })
    expect(r.success).toBe(false)
    expect(r.error).toMatch(/Meta name/)
  })

  it('a saved follow-up may hold a Twilio id, a Meta name, or both', () => {
    expect(readFollowUpTemplates({ whatsapp_templates: { follow_up: {
      en: { contentSid: SID, body: 'Hi' },
      es: { meta: { name: 'follow_up_es', language: 'es' }, body: 'Hola' },
      ja: { meta: { name: 'Bad Name', language: 'ja' }, body: 'x' },
    } } })).toEqual({
      en: { contentSid: SID, body: 'Hi' },
      es: { meta: { name: 'follow_up_es', language: 'es' }, body: 'Hola' },
    })
  })

  it('a Meta language "en" finds a template in en_US; an exact match wins', () => {
    expect(pickLanguage([{ language: 'en_US' }], 'en')).toEqual({ language: 'en_US' })
    expect(pickLanguage([{ language: 'en_US' }, { language: 'en' }], 'en')).toEqual({ language: 'en' })
    expect(pickLanguage([{ language: 'es' }], 'en')).toBeNull()
  })
})
