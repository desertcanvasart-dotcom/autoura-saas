import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// ============================================
// WhatsApp's rules, asked before every send (lib/whatsapp-rules, migration 557)
// ============================================

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  state: null as Record<string, unknown> | null, broken: false, own: null as { number: string } | null, asked: [] as unknown[],
  templates: [] as Record<string, unknown>[], sent: [] as Record<string, unknown>[], chat: [] as Record<string, unknown>[], recorded: [] as Record<string, unknown>[],
}))
vi.mock('@/lib/supabase-server', () => ({
  createAdminClient: () => ({
    rpc: async (name: string, args: unknown) => (h.asked.push(args), name === 'whatsapp_send_state' && !h.broken ? { data: h.state ? [h.state] : [], error: null } : { data: null, error: { message: 'down' } }),
    from: (table: string) => {
      const q: Row = {}
      for (const m of ['select', 'eq', 'in', 'not', 'limit', 'order']) q[m] = () => q
      q.maybeSingle = async () => ({ data: table === 'whatsapp_conversations' ? { client_id: 'c1' } : table === 'clients' ? { preferred_language: 'Spanish' } : null, error: null })
      q.then = (ok: (v: unknown) => unknown) => ok({ data: table === 'whatsapp_templates' ? h.templates : [], error: null })
      return q
    },
  }),
}))
vi.mock('../twilio-whatsapp', () => ({
  formatWhatsAppNumber: (n: string) => n,
  sendWhatsAppMessage: async (m: Row) => { h.sent.push({ way: 'typed', ...m }); return { success: true, messageId: `SM${h.sent.length}` } },
  sendWhatsAppTemplate: async (m: Row) => { h.sent.push({ way: 'template', ...m }); return { success: true, messageId: `SM${h.sent.length}` } },
}))
vi.mock('@/lib/whatsapp-connection', () => ({ connectionForTenant: async () => h.own }))
vi.mock('@/lib/whatsapp-outbound', () => ({ recordOutboundWhatsApp: async (r: Row) => { h.recorded.push(r) } }))
vi.mock('@/lib/whatsapp-chat-record', () => ({ saveSendInChat: async (r: Row) => { h.chat.push(r) } }))

import { sendStopNotice, sendWhatsAppMessage, sendWhatsAppTemplate } from '../whatsapp'

const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString()
const SID = `HX${'a'.repeat(32)}`
const quote = {
  to: '+15550100', body: 'Your quote, in full', tenantId: 't1', chat: 'save' as const, mediaUrl: 'https://files/q.pdf',
  orTemplate: { purpose: 'quote_ready' as const, values: { first_name: 'Maria', link: 'https://q/1' } },
}
const template = (over: Row = {}) => ({ purpose: 'quote_ready', language: 'en', body: 'Hello {{1}}: {{2}}', fields: ['first_name', 'link'], content_sid: SID, status: 'approved', category: 'UTILITY', ...over })

beforeEach(() => {
  Object.assign(h, { state: { last_inbound_at: ago(1), stopped_at: null }, broken: false, own: null, asked: [], templates: [], sent: [], chat: [], recorded: [] })
  vi.stubEnv('WHATSAPP_PROVIDER', ''); vi.stubEnv('META_WHATSAPP_NUMBERS', '')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks() })

describe('a typed message', () => {
  it('goes within 24 hours of their last one', async () => {
    expect(await sendWhatsAppMessage(quote)).toMatchObject({ success: true })
    expect(h.sent).toEqual([expect.objectContaining({ way: 'typed', body: 'Your quote, in full' })])
  })
  it('is refused after 24 hours, or when they never wrote, and nothing leaves', async () => {
    for (const last of [ago(25), null]) {
      h.state = { last_inbound_at: last, stopped_at: null }
      expect(await sendWhatsAppMessage({ ...quote, orTemplate: undefined })).toMatchObject({ success: false, code: 'window_closed' })
    }
    expect([h.sent, h.chat]).toEqual([[], []])
  })
  it('is refused after STOP, even in the 24 hours, and so is a template', async () => {
    h.state = { last_inbound_at: ago(1), stopped_at: ago(1) }
    h.templates = [template()]
    expect(await sendWhatsAppMessage(quote)).toMatchObject({ success: false, code: 'stopped', error: expect.stringContaining('asked to stop') })
    expect(await sendWhatsAppTemplate({ to: '+15550100', template: { contentSid: SID }, variables: {}, text: 'x', tenantId: 't1' })).toMatchObject({ success: false, code: 'stopped' })
    expect(h.sent).toEqual([])
  })
  it('is refused when the rules cannot be read, or the number has no country', async () => {
    h.broken = true
    expect(await sendWhatsAppMessage(quote)).toMatchObject({ success: false, code: 'check_failed' })
    expect(await sendWhatsAppMessage({ ...quote, to: '0100 123 4567' })).toMatchObject({ success: false, code: 'bad_number' })
    expect(h.sent).toEqual([])
  })
  it('of the platform itself (a sign-in code, a test) asks no company’s rules', async () => {
    h.broken = true
    expect(await sendWhatsAppMessage({ to: '+15550100', body: 'x', tenantId: null, chat: 'none' })).toMatchObject({ success: true })
  })
})

describe('after 24 hours, with an approved template for it', () => {
  beforeEach(() => { h.state = { last_inbound_at: ago(30), stopped_at: null } })
  it('that goes instead: saved in the chat as sent, counted as a template, and the sender is told', async () => {
    h.templates = [template()]
    const r = await sendWhatsAppMessage(quote)
    expect(r).toMatchObject({ success: true, sentTemplate: 'Hello Maria: https://q/1', warning: expect.stringContaining('Quote ready') })
    expect(h.sent).toEqual([expect.objectContaining({ way: 'template', contentSid: SID, variables: { 1: 'Maria', 2: 'https://q/1' } })])
    expect(h.chat).toEqual([expect.objectContaining({ body: 'Hello Maria: https://q/1' })])
    expect(h.recorded).toEqual([expect.objectContaining({ template: { name: SID, category: 'UTILITY' } })])
  })
  it('in the client’s own language when there is one', async () => {
    h.templates = [template(), template({ language: 'es', body: 'Hola {{1}}: {{2}}' })]
    expect((await sendWhatsAppMessage(quote)).sentTemplate).toBe('Hola Maria: https://q/1')
  })
  it('a guide’s is not put in a customer chat', async () => {
    h.templates = [template()]
    await sendWhatsAppMessage({ ...quote, chat: 'none' })
    expect(h.sent).toHaveLength(1)
    expect(h.chat).toEqual([])
  })
  it('not one that waits, was refused, or has nothing for a blank: says which is missing', async () => {
    for (const t of [template({ status: 'pending' }), template({ status: 'rejected' }), template({ fields: ['company', 'link'] })]) {
      h.templates = [t]
      expect(await sendWhatsAppMessage(quote)).toMatchObject({ success: false, code: 'window_closed', error: expect.stringContaining('“Quote ready”') })
    }
    expect(h.sent).toEqual([])
  })
})

it('the stop notice goes to somebody who just stopped, and is kept in the chat', async () => {
  h.state = { last_inbound_at: ago(0), stopped_at: ago(0) }
  expect(await sendStopNotice({ tenantId: 't1', to: '+15550100', body: 'Done.' })).toMatchObject({ success: true })
  expect(h.chat).toEqual([expect.objectContaining({ body: 'Done.' })])
})

describe('a company with its own Meta number, and an old one that still receives', () => {
  beforeEach(() => {
    h.own = { number: '+20150000002' }
    h.state = { last_inbound_at: null, elsewhere_at: ago(0.1), stopped_at: null }
  })
  it('the rules are asked about the number it sends from', async () => {
    await sendWhatsAppMessage(quote)
    expect(h.asked[0]).toEqual({ p_tenant_id: 't1', p_phone: '+15550100', p_number: '+20150000002', p_meta: true })
  })
  it('somebody who wrote to the old number is not typed to, and the sender reads why', async () => {
    const r = await sendWhatsAppMessage({ ...quote, orTemplate: undefined })
    expect(r).toMatchObject({ success: false, code: 'window_closed', error: expect.stringContaining('your other WhatsApp number, not to +20150000002') })
    expect(h.sent).toEqual([])
  })
  it('their STOP is not answered from the new number, and the chat does not say it was', async () => {
    h.state = { ...h.state, stopped_at: ago(0.1) }
    expect(await sendStopNotice({ tenantId: 't1', to: '+15550100', body: 'Done.' })).toMatchObject({ success: false, code: 'window_closed' })
    expect([h.sent, h.chat]).toEqual([[], []])
  })
})

describe('no way around it', () => {
  const grep = (pattern: string) => {
    try { return execFileSync('git', ['grep', '-lE', '--untracked', pattern, '--', 'app', 'lib', 'components'], { encoding: 'utf8' }).trim().split('\n').filter(f => !f.includes('__tests__')).sort() } catch { return [] }
  }
  it('only the dispatcher calls a connection’s own send', () => {
    const importers = grep(`from '(@/lib|\\.|\\.\\.)/twilio-whatsapp'|sendViaMeta|sendTemplateViaMeta`)
    const direct = importers.filter(f => !['lib/whatsapp.ts', 'lib/whatsapp-cloud-api.ts'].includes(f)
      && /sendWhatsApp(Message|Template)[^;]*from '[^']*twilio-whatsapp'|send(Template)?ViaMeta\(/.test(readFileSync(f, 'utf8')))
    expect(direct).toEqual([])
  })
  it('the exception for STOP is used in one place', () => {
    expect(grep('sendStopNotice')).toEqual(['lib/whatsapp-consent.ts', 'lib/whatsapp.ts'])
  })
  it('a send for a company names it: null is for the platform only', () => {
    // A supplier's sign-in code, and the connections' own test message.
    expect(grep('sendWhatsApp(Message|Template)\\(').filter(f => /tenantId: null/.test(readFileSync(f, 'utf8'))))
      .toEqual(['app/api/supplier-auth/code/route.ts', 'lib/twilio-whatsapp.ts', 'lib/whatsapp.ts'])
  })
})
