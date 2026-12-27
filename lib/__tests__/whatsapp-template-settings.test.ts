import { it, expect, vi, beforeEach, describe } from 'vitest'

// ============================================
// A company's WhatsApp templates: saved, refreshed, and Meta's news (migration 557)
// ============================================

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>, role: 'admin', provider: 'twilio' as 'twilio' | 'meta', theirs: { approval: 'approved', body: 'Hello {{1}}', category: 'utility', rejectionReason: null as string | null }, created: [] as unknown[],
}))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', role: h.role, user: { id: 'u1' }, supabase: {} }),
  createAdminClient: () => ({
    from: (table: string) => {
      const all = (h.rows[table] ??= [])
      const tests: Array<(r: Row) => boolean> = []
      let change: ((hit: Row[]) => void) | null = null
      const q: Row = {}
      Object.assign(q, {
        select: () => q,
        eq: (c: string, v: unknown) => { tests.push(r => r[c] === v); return q },
        in: (c: string, v: unknown[]) => { tests.push(r => v.includes(r[c])); return q },
        update: (v: Row) => { change = hit => hit.forEach(r => Object.assign(r, v)); return q },
        delete: () => { change = hit => { h.rows[table] = all.filter(r => !hit.includes(r)) }; return q },
        upsert: (v: Row) => { const was = all.find(r => ['tenant_id', 'purpose', 'language'].every(k => r[k] === v[k])); if (was) Object.assign(was, v); else all.push({ id: `r${all.length + 1}`, ...v }); return q },
        then: (ok: (v: unknown) => unknown) => { const hit = all.filter(r => tests.every(t => t(r))); change?.(hit); return Promise.resolve({ data: hit, error: null }).then(ok) },
      })
      return q
    },
  }),
}))
vi.mock('@/lib/whatsapp', () => ({ providerForTenant: async () => h.provider }))
vi.mock('@/lib/whatsapp-connection', () => ({ connectionForTenant: async () => null, connectionToken: () => 'x' }))
vi.mock('@/lib/whatsapp-meta-numbers', () => ({ metaBusinessAccountIds: () => ['platform'] }))
vi.mock('@/lib/whatsapp-templates-twilio', () => ({ fetchTwilioTemplate: async () => h.theirs }))
vi.mock('@/lib/whatsapp-templates-meta', () => ({
  fetchMetaTemplate: async (name: string) => ({ ...h.theirs, name, language: 'en' }), listMetaTemplates: async () => [],
  createMetaTemplate: async (...a: unknown[]) => { h.created.push(a); return { ok: true, id: '1', status: 'pending', category: 'utility' } },
}))
vi.mock('@/lib/whatsapp-template-account', () => ({ templateAccountFor: async () => ({ available: true, wabaId: 'w', number: '+1', shared: false, ownToken: null }) }))

import { GET, PUT } from '@/app/api/settings/whatsapp-templates/route'
import { POST as create } from '@/app/api/settings/whatsapp-templates/meta/route'
import { applyTemplateUpdate } from '../whatsapp-template-store'
import { parseMetaWebhook } from '../whatsapp-cloud-api'

const SID = `HX${'a'.repeat(32)}`
const call = async (fn: typeof PUT, body: Row) => { const r = await fn(new Request('http://x', { method: 'PUT', body: JSON.stringify(body) }) as never); return { status: r.status, ...(await r.json()) } }
const put = (o: Row) => call(PUT, { purpose: 'follow_up', language: 'en', ...o })
const saved = () => h.rows.whatsapp_templates
const row = (o: Row = {}) => ({ id: 'r1', tenant_id: 't1', purpose: 'follow_up', language: 'en', body: 'Hello {{1}}', fields: ['first_name'], content_sid: null, meta_name: 'fu', meta_language: 'en', status: 'approved', category: 'utility', rejection_reason: null, ...o })

beforeEach(() => { Object.assign(h, { rows: { whatsapp_templates: [] }, role: 'admin', provider: 'twilio', theirs: { approval: 'approved', body: 'Hello {{1}}', category: 'utility', rejectionReason: null }, created: [] }) })

describe('adding one that exists already', () => {
  it('its text is kept, and the one blank of a follow-up is the name', async () => {
    expect(await put({ contentSid: SID })).toMatchObject({ status: 200, data: { template: { problem: null, fields: ['first_name'] } } })
    expect(saved()).toEqual([expect.objectContaining({ tenant_id: 't1', body: 'Hello {{1}}', content_sid: SID, status: 'approved' })])
  })
  it('for another purpose the blanks are asked, and only what fits it is taken', async () => {
    h.theirs.body = '{{1}} {{2}}'
    expect((await put({ purpose: 'quote_ready', contentSid: SID })).data.template.problem).toMatch(/each blank/)
    expect((await put({ purpose: 'quote_ready', fields: ['first_name', 'booking_number'] })).status).toBe(400)
    expect((await put({ purpose: 'quote_ready', fields: ['first_name'] })).status).toBe(400)
    expect((await put({ purpose: 'quote_ready', fields: ['first_name', 'link'] })).data.template.problem).toBeNull()
  })
  it('one still being read waits; a refused one is not saved', async () => {
    h.theirs.approval = 'pending'
    expect((await put({ contentSid: SID })).data.template.problem).toMatch(/Waiting/)
    h.theirs.approval = 'rejected'
    expect((await put({ language: 'es', contentSid: SID })).status).toBe(400)
    expect(saved()).toHaveLength(1)
  })
  it('removing one id keeps the other; removing the last removes the row', async () => {
    h.rows.whatsapp_templates = [row({ content_sid: SID })]
    await put({ metaName: '' })
    expect(saved()).toEqual([expect.objectContaining({ content_sid: SID, meta_name: null })])
    await put({ contentSid: '' })
    expect(saved()).toEqual([])
  })
  it('only admins change them', async () => {
    h.role = 'manager'
    expect((await put({ contentSid: SID })).status).toBe(403)
    expect(saved()).toEqual([])
  })
})

it('opening the page asks WhatsApp again, and keeps a changed answer', async () => {
  h.provider = 'meta'
  h.rows.whatsapp_templates = [row(), row({ id: 'r2', tenant_id: 't2' })]
  h.theirs.approval = 'paused'
  const { data } = await (await GET()).json()
  expect(data.templates).toEqual([expect.objectContaining({ status: 'paused', problem: expect.stringContaining('paused') })])
  expect(saved().map(r => r.status)).toEqual(['paused', 'approved']) // the other company's is not touched
})

describe('creating one', () => {
  const fresh = { name: 'quote_ready', language: 'en', category: 'UTILITY', body: 'Hello {{1}}, see {{2}} here.', examples: ['a', 'b'], purpose: 'quote_ready', fields: ['first_name', 'link'] }
  it('is saved for its purpose and waits; the one in use is not replaced', async () => {
    expect((await call(create, fresh)).data.saved).toBe(true)
    expect(saved()).toEqual([expect.objectContaining({ purpose: 'quote_ready', meta_name: 'quote_ready', status: 'pending' })])
    saved()[0].status = 'approved'
    expect((await call(create, { ...fresh, name: 'quote_ready_2' })).data.saved).toBe(false)
    expect(saved()[0].meta_name).toBe('quote_ready')
  })
  it('a quote without a blank for its link never reaches Meta', async () => {
    expect((await call(create, { ...fresh, fields: ['first_name', 'company'] })).status).toBe(400)
    expect(h.created).toEqual([])
  })
})

describe('Meta’s news', () => {
  const news = (event: string, waba = 'nile') => parseMetaWebhook({ object: 'whatsapp_business_account', entry: [{ id: waba, changes: [{ field: 'message_template_status_update', value: { event, message_template_name: 'fu', message_template_language: 'en', reason: event === 'REJECTED' ? 'INVALID_FORMAT' : 'NONE' } }] }] }).templates
  it('reaches the company whose account it is, and no other with the same name', async () => {
    h.rows = {
      whatsapp_connections: [{ tenant_id: 't1', waba_id: 'nile', state: 'active' }, { tenant_id: 't2', waba_id: 'delta', state: 'active' }],
      whatsapp_templates: [row(), row({ id: 'r2', tenant_id: 't2' }), row({ id: 'r3', tenant_id: 't3' })],
    }
    for (const u of news('REJECTED')) await applyTemplateUpdate(u)
    expect(saved().map(r => r.status)).toEqual(['rejected', 'approved', 'approved'])
    expect(saved()[0].rejection_reason).toBe('INVALID_FORMAT')
    // The platform's account is for the companies without their own.
    for (const u of news('PAUSED', 'platform')) await applyTemplateUpdate(u)
    expect(saved().map(r => r.status)).toEqual(['rejected', 'approved', 'paused'])
    for (const u of news('APPROVED')) await applyTemplateUpdate(u)
    expect(saved()[0]).toMatchObject({ status: 'approved', rejection_reason: null })
  })
})
