import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { cleanDay, type PlanDay } from '@/lib/trip-plans/core'

const approved = vi.hoisted(() => ({ skip: '' }))
vi.mock('@/lib/customer-language/translations', () => ({
  translationItems: async (_d: unknown, _t: string, _l: string, sources: string[]) =>
    sources.map(source => ({ source, text: `ES ${source}`, problem: null, status: source === approved.skip ? 'draft' : 'approved' })),
  allApproved: (items: Array<{ status: string }>) => items.every(i => i.status === 'approved'),
  translatorFrom: (items: Array<{ source: string; text: string }>) => {
    const m = new Map(items.map(i => [i.source, i.text]))
    return (s: string) => m.get(s) ?? s
  },
}))

import { planSnapshotIn, sourcesOfPlan } from '@/lib/trip-plans/language'
import { planEmailHtml, planEmailSubject, planWhatsAppText, readSendRequest, readSnapshot, snapshotFacts, snapshotOptions } from '@/lib/trip-plans/send'
import { planAnswerError, planAnswerWords, planDate, planWords, PLAN_ANSWER_ERRORS_ES } from '@/lib/customer-language/trip-plan-words'

const day = (p: Partial<PlanDay>): PlanDay => ({ ...cleanDay({}), ...p })
const plan = {
  name: 'Classic trip', start_date: '2027-03-14', adults: 2, child_ages: [9], client_name: 'Ana Demo', option_label: '',
  days: [day({ title: 'Arrival', city: 'Cairo', description: 'Meet your guide.', sights: ['The museum'] }), day({ title: 'Old city', city: 'Cairo' })],
}
const db = {} as never
const make = async (p: Parameters<typeof planSnapshotIn>[2], asWritten = false, level: string | null = '4-star') => {
  const r = await planSnapshotIn(db, 't', p, level, 'es', asWritten)
  if ('error' in r) throw new Error(r.error)
  return r.snapshot
}

describe('a trip plan in Spanish', () => {
  it('asks for each sentence the customer reads, once', () => {
    const s = sourcesOfPlan(plan, '4-star')
    expect([...s].sort()).toEqual(['4-star', 'Arrival', 'Cairo', 'Classic trip', 'Meet your guide.', 'Old city', 'The museum'])
  })
  it('does not go until every sentence is approved', async () => {
    approved.skip = 'Old city'
    const r = await planSnapshotIn(db, 't', plan, '4-star', 'es', false)
    approved.skip = ''
    expect(r).toMatchObject({ error: expect.stringContaining('1 sentence is not approved yet') })
  })
  it('is kept as sent, in Spanish, and reads back the same', async () => {
    const s = await make(plan)
    expect(s).toMatchObject({ language: 'es', name: 'ES Classic trip', hotelLevel: 'ES 4-star', party: '2 adultos y 1 niño', firstName: 'Ana' })
    expect(s.days[0]).toMatchObject({ title: 'ES Arrival', city: 'ES Cairo', description: 'ES Meet your guide.', sights: ['ES The museum'] })
    expect(readSnapshot(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
  it('translates each option', async () => {
    const s = await make({ ...plan, option_label: 'By train', options: [{ label: 'By plane', days: [day({ title: 'Flight', city: 'Aswan' })] }] })
    expect(snapshotOptions(s).map(o => o.label)).toEqual(['ES By train', 'ES By plane'])
    expect(snapshotOptions(s)[1].days[0].title).toBe('ES Flight')
  })
  it('keeps the paragraphs of a day', async () => {
    const s = await make({ ...plan, days: [day({ title: 'Arrival', city: 'Cairo', description: 'First.\n\nSecond.' })] })
    expect(s.days[0].description).toBe('ES First.\n\nES Second.')
  })
  it('a plan staff wrote in Spanish goes as written', async () => {
    approved.skip = 'Arrival'
    const s = await make(plan, true)
    approved.skip = ''
    expect(s).toMatchObject({ language: 'es', name: 'Classic trip' })
    expect(s.days[0].title).toBe('Arrival')
  })
  it('names and facts the app makes are Spanish', async () => {
    const s = await make({ ...plan, name: '' }, false, 'No hotels')
    expect(s.name).toBe('ES Cairo, 2 días')
    expect(snapshotFacts(s)).toEqual([
      { label: 'Duración', value: '2 días' },
      { label: 'Fechas', value: 'del dom 14 mar 2027 al lun 15 mar 2027' },
      { label: 'Lugares', value: 'ES Cairo' },
      { label: 'Viajeros', value: '2 adultos y 1 niño' },
      { label: 'Hoteles', value: 'Sin hoteles' },
    ])
  })
  it('the messages carry no English of ours', async () => {
    const snapshot = await make(plan)
    const o = { snapshot, company: 'Demo', pageUrl: 'https://x.example/p/t', pdf: true }
    const text = `${planWhatsAppText(o)}\n${planEmailSubject(snapshot, 'Demo')}\n${planEmailHtml(o)}`
    expect(text).toContain('Hola, Ana:')
    expect(text).not.toMatch(/\b(your|plan for|price yet|Dear|Hello|regards|attached|days)\b/)
  })
  it('a request says Spanish, or nothing for English', () => {
    const b = { channel: 'link', parts: 'page' }
    expect(readSendRequest({ ...b, language: 'es' }).req).toMatchObject({ language: 'es', asWritten: false })
    expect(readSendRequest({ ...b, language: 'en', asWritten: true }).req).not.toHaveProperty('language')
  })
})

describe('the Spanish wording', () => {
  it('leaves nothing in English', () => {
    const [en, es] = [planWords('en'), planWords('es')] as unknown as Array<Record<string, unknown>>
    for (const [k, v] of Object.entries(en)) if (typeof v === 'string' && k !== 'comma') expect(es[k], k).not.toBe(v)
    const [ae, as] = [planAnswerWords('en'), planAnswerWords('es')] as Array<Record<string, string>>
    for (const k of Object.keys(ae)) expect(as[k], k).not.toBe(ae[k])
    expect(planDate('2027-03-14', planWords('en'))).toBe('Sun 14 Mar 2027')
  })
  it('knows every error the answer route says to the customer', () => {
    const route = readFileSync('app/api/p/[token]/answer/route.ts', 'utf8')
    const said = [...route.matchAll(/say\('([^']+)'\)/g)].map(m => m[1])
    expect(said.sort()).toEqual(Object.keys(PLAN_ANSWER_ERRORS_ES).sort())
    expect(planAnswerError(said[0], 'es')).not.toBe(said[0])
  })
  it('stays on the server: browser code takes only its types', () => {
    for (const f of ['app/p/[token]/PlanAnswer.tsx', 'app/q/[token]/QuoteActions.tsx', 'app/q/[token]/QuoteChat.tsx']) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/import (?!type).*customer-language\/(trip-plan|page)-words/)
    }
    expect(readFileSync('lib/trip-plans/core.ts', 'utf8')).not.toContain('trip-plan-words')
  })
})
