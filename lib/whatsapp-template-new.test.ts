import { describe, it, expect, afterEach, vi } from 'vitest'
import { readFileSync } from 'fs'
import { checkNewTemplate, examplesNeeded, metaTemplatePayload } from './whatsapp-template-new'
import { createMetaTemplate, listMetaTemplates } from './whatsapp-templates-meta'

const good = { name: 'trip_follow_up', language: 'en', category: 'utility', body: 'Hello {{1}}, your {{2}} trip details are ready. Reply here with any questions.', examples: ['Maria', 'Nile'] }

describe('checkNewTemplate', () => {
  it('accepts a good template and upper-cases the kind', () => {
    const r = checkNewTemplate(good)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.template.category).toBe('UTILITY')
  })
  it('refuses names Meta would refuse', () => {
    expect(checkNewTemplate({ ...good, name: 'Trip Follow' }).ok).toBe(false)
    expect(checkNewTemplate({ ...good, name: '' }).ok).toBe(false)
  })
  it('refuses unknown languages and kinds (authentication codes stay out)', () => {
    expect(checkNewTemplate({ ...good, language: 'xx' }).ok).toBe(false)
    expect(checkNewTemplate({ ...good, category: 'AUTHENTICATION' }).ok).toBe(false)
  })
  it('wants blanks numbered with none missing', () => {
    const r = checkNewTemplate({ ...good, body: 'Hello {{1}}, see {{3}} here.', examples: ['a', 'b', 'c'] })
    expect(r.ok).toBe(false)
  })
  it('refuses a blank at the very start or end', () => {
    expect(checkNewTemplate({ ...good, body: '{{1}}, hello there', examples: ['a'] }).ok).toBe(false)
    expect(checkNewTemplate({ ...good, body: 'Hello there {{1}}.', examples: ['a'] }).ok).toBe(false)
  })
  it('wants a sample for each blank, and drops extra samples', () => {
    expect(checkNewTemplate({ ...good, examples: ['Maria'] }).ok).toBe(false)
    const r = checkNewTemplate({ ...good, examples: ['Maria', 'Nile', 'extra'] })
    expect(r.ok && r.template.examples).toEqual(['Maria', 'Nile'])
  })
  it('refuses a message over 1024 characters', () => {
    expect(checkNewTemplate({ ...good, body: 'a'.repeat(1025), examples: [] }).ok).toBe(false)
  })
  it('counts the samples a body needs', () => {
    expect(examplesNeeded('no blanks')).toBe(0)
    expect(examplesNeeded('a {{2}} b {{1}} c')).toBe(2)
  })
})

describe('metaTemplatePayload', () => {
  it('is the shape Meta takes, samples only when there are blanks', () => {
    const r = checkNewTemplate(good)
    if (!r.ok) throw new Error('bad')
    expect(metaTemplatePayload(r.template)).toEqual({
      name: 'trip_follow_up', language: 'en', category: 'UTILITY',
      components: [{ type: 'BODY', text: good.body, example: { body_text: [['Maria', 'Nile']] } }],
    })
    const plain = checkNewTemplate({ ...good, body: 'Thanks for writing to us today.', examples: [] })
    if (!plain.ok) throw new Error('bad')
    expect(metaTemplatePayload(plain.template).components[0]).not.toHaveProperty('example')
  })
})

describe('Meta calls', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('lists templates with their body and verdict', async () => {
    vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'tok')
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ data: [
      { id: '1', name: 'a', language: 'en', status: 'APPROVED', category: 'UTILITY', components: [{ type: 'BODY', text: 'Hi' }], rejected_reason: 'NONE' },
      { id: '2', name: 'b', language: 'es', status: 'REJECTED', components: [], rejected_reason: 'INVALID_FORMAT' },
    ] }) }))
    const rows = await listMetaTemplates('waba1', fetchImpl)
    expect(fetchImpl.mock.calls[0][0]).toContain('/waba1/message_templates')
    expect(rows[0]).toMatchObject({ status: 'approved', body: 'Hi', rejectionReason: null })
    expect(rows[1]).toMatchObject({ status: 'rejected', body: '', rejectionReason: 'INVALID_FORMAT' })
  })

  it('creates a template and passes back Meta’s own reason when refused', async () => {
    vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', 'tok')
    const ok = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: '99', status: 'PENDING', category: 'UTILITY' }) }))
    expect(await createMetaTemplate('waba1', { name: 'x' }, ok)).toEqual({ ok: true, id: '99', status: 'pending', category: 'UTILITY' })
    const init = (ok.mock.calls[0] as unknown as [string, { method: string; body: string }])[1]
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({ name: 'x' })
    const refused = vi.fn(async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'x', error_user_msg: 'Name already used' } }) }))
    expect(await createMetaTemplate('waba1', {}, refused)).toEqual({ ok: false, error: 'Name already used' })
  })

  it('does not call Meta without a token', async () => {
    vi.stubEnv('META_WHATSAPP_ACCESS_TOKEN', '')
    const f = vi.fn()
    expect((await createMetaTemplate('w', {}, f)).ok).toBe(false)
    expect(f).not.toHaveBeenCalled()
  })
})

describe('who may see which account', () => {
  const src = readFileSync('lib/whatsapp-template-account.ts', 'utf8')
  it('keeps the shared number’s account to super admins', () => {
    expect(src).toMatch(/shared && !isConfirmedSuperAdmin\(user\)/)
  })
  it('creating needs an admin, on the server', () => {
    const route = readFileSync('app/api/settings/whatsapp-templates/meta/route.ts', 'utf8')
    expect(route).toMatch(/roleDenied\(auth\.role, 'admin'\)/)
    expect(route.indexOf('roleDenied')).toBeLessThan(route.indexOf('createMetaTemplate(account'))
  })
})
