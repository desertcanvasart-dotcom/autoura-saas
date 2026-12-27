import { describe, it, expect } from 'vitest'
import {
  PURPOSES, blanksIn, fillTemplate, isContentSid, purposeInfo, readTemplate, templateProblem, templateToSend, templateVariables, tripDates,
  windowClosingSoon, windowState, type StoredTemplate,
} from '../whatsapp-templates'

const SID = 'HX0123456789abcdef0123456789abcdef'

describe("WhatsApp's 24-hour window", () => {
  const now = new Date('2026-11-19T12:00:00Z')

  it('is open within 24 hours of the client’s last message', () => {
    const w = windowState('2026-11-19T01:00:00Z', now)
    expect(w.open).toBe(true)
    expect(w.closesAt).toBe('2026-11-20T01:00:00.000Z')
  })

  it('is closed after 24 hours: the 2685 case, last message 11 Nov, sends on 19 Nov', () => {
    expect(windowState('2026-11-11T10:00:32Z', now).open).toBe(false)
  })

  it('closes at exactly 24 hours', () => {
    expect(windowState('2026-11-18T12:00:00Z', now).open).toBe(false)
    expect(windowState('2026-11-18T12:00:01Z', now).open).toBe(true)
  })

  it('was never open for a client who never wrote', () => {
    expect(windowState(null, now)).toEqual({ open: false, lastInboundAt: null, closesAt: null })
    expect(windowState('not a date', now).open).toBe(false)
  })
})

const template = (o: Partial<StoredTemplate> = {}): StoredTemplate => ({
  purpose: 'follow_up', language: 'en', body: 'Hello {{1}}, this is {{2}}.', fields: ['first_name', 'company'],
  contentSid: SID, meta: null, status: 'approved', category: 'utility', rejectionReason: null, ...o,
})

it('says how long is left only in the last four hours', () => {
  const now = new Date('2026-12-27T12:00:00Z')
  const wrote = (at: string) => windowClosingSoon(windowState(at, now), now)
  expect(wrote('2026-12-27T11:00:00Z')).toBeNull()
  expect(wrote('2026-12-26T14:10:00Z')).toBe('2 h 10 min')
  expect(wrote('2026-12-26T12:20:00Z')).toBe('20 min')
  expect(wrote('2026-12-26T11:00:00Z')).toBeNull()
})

describe('a company’s templates', () => {
  it('reads a row; nothing from one we do not know', () => {
    const row = { purpose: 'follow_up', language: 'es', body: 'Hola', fields: ['first_name', 'nonsense'], content_sid: null, meta_name: 'follow_up_es', meta_language: 'es', status: 'pending' }
    expect(readTemplate(row)).toMatchObject({ language: 'es', fields: ['first_name'], contentSid: null, meta: { name: 'follow_up_es', language: 'es' }, status: 'pending' })
    for (const bad of [null, {}, { ...row, purpose: 'other' }, { ...row, language: 'xx' }, { ...row, body: null }]) expect(readTemplate(bad)).toBeNull()
  })

  it('says why one cannot go yet', () => {
    expect(templateProblem(template(), 'twilio')).toBeNull()
    expect(templateProblem(template(), 'meta')).toMatch(/no Meta name/)
    expect(templateProblem(template({ status: 'pending' }), 'twilio')).toMatch(/Waiting/)
    expect(templateProblem(template({ status: 'rejected' }), 'twilio')).toMatch(/rejected/)
    expect(templateProblem(template({ fields: ['first_name'] }), 'twilio')).toMatch(/each blank/)
    // A quote without its link would say "ready" and show nothing.
    expect(templateProblem(template({ purpose: 'quote_ready' }), 'twilio')).toMatch(/link/)
  })

  it('chooses their language, else English, and never one that is not ready', () => {
    const list = [template(), template({ language: 'es', body: 'Hola {{1}}', fields: ['first_name'] }), template({ language: 'fr', status: 'paused' })]
    const pick = (l: string | null, values = { first_name: 'Maria', company: 'Nile Co' }) => templateToSend(list, 'follow_up', l, 'twilio', values)?.text
    expect(pick('es')).toBe('Hola Maria')
    expect(pick('fr')).toBe('Hello Maria, this is Nile Co.')
    expect(pick(null)).toBe('Hello Maria, this is Nile Co.')
    expect(pick('en', { first_name: 'Maria', company: '' })).toBeUndefined()
    expect(templateToSend(list, 'quote_ready', 'en', 'twilio', { first_name: 'M' })).toBeNull()
  })

  it('every purpose’s own example fits its blanks', () => {
    for (const p of PURPOSES) {
      const info = purposeInfo(p)
      expect(blanksIn(info.example), p).toBeLessThanOrEqual(info.fields.length)
      if (info.needs) expect(info.fields).toContain(info.needs)
    }
  })

  it('writes the trip’s dates once when it is one day', () => {
    expect(tripDates('2027-03-03', '2027-03-10')).toBe('3 March 2027 – 10 March 2027')
    expect(tripDates('2027-03-03', '2027-03-03')).toBe('3 March 2027')
    expect(tripDates(null, null)).toBeNull()
  })

  it('recognises a Twilio template ID', () => {
    expect(isContentSid(SID)).toBe(true)
    expect(isContentSid(' ' + SID + ' ')).toBe(true)
    expect(isContentSid('HX123')).toBe(false)
    expect(isContentSid('MM0123456789abcdef0123456789abcdef')).toBe(false)
  })
})

describe('template variables', () => {
  const t = (body: string, fields: StoredTemplate['fields'] = []) => ({ body, fields })
  it('a template without blanks sends none', () => {
    expect(templateVariables(t('Hello from us.'), {})).toEqual({})
  })
  it('each blank gets what the company chose, on one line', () => {
    const v = templateVariables(t('{{1}}: {{2}}', ['trip_name', 'first_name']), { first_name: 'Maria', trip_name: 'Nile\n  Week' })
    expect(v).toEqual({ '1': 'Nile Week', '2': 'Maria' })
    expect(fillTemplate('{{1}}: {{2}}', v!)).toBe('Nile Week: Maria')
  })
  it('refuses when a blank has no value (WhatsApp rejects an empty one)', () => {
    expect(templateVariables(t('Hello {{1}}', ['first_name']), { first_name: '' })).toBeNull()
    expect(templateVariables(t('Hello {{1}}, {{2}}', ['first_name']), { first_name: 'Maria' })).toBeNull()
  })
})
