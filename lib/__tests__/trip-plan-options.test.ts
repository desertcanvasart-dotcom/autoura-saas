import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  cleanDay, cleanOptions, MAX_OPTIONS, optionName, planOptions, planQuoteStart, planText, readPatch, savedCopy, storeOptions, type PlanDay,
} from '@/lib/trip-plans/core'
import { makeSnapshot, planWhatsAppText, readSnapshot, snapshotFacts, snapshotOptions } from '@/lib/trip-plans/send'
import { stageOf, planWasSent, COLUMNS, type CaseFacts, type PlanFacts } from '@/lib/sales/stage'
import { furthestStep } from '@/lib/sales/funnel'
import { toCard } from '@/lib/sales/board'
import { DEFAULT_WORKING_HOURS } from '@/lib/sales/working-hours'

const day = (p: Partial<PlanDay>): PlanDay => ({ ...cleanDay({}), ...p })
const cruise = [day({ title: 'Arrive', city: 'Cairo' }), day({ title: 'Fly to Aswan', city: 'Aswan', overnight: 'Ship' }), day({ title: 'Luxor', city: 'Luxor' })]
const train = [day({ title: 'Arrive', city: 'Cairo' }), day({ title: 'Train south', city: 'Luxor' })]
const plan = {
  id: 'p1', name: 'Egypt', client_id: null, start_date: '2026-12-26', adults: 2, child_ages: [], client_name: 'Rabab Saber',
  option_label: 'Nile cruise', days: cruise, options: [{ label: 'Hotels and train', days: train }],
}

describe('options: up to 3 ways of doing the trip', () => {
  it('the first option is days; the others are stored after it', () => {
    const all = planOptions(plan)
    expect(all.map(o => [o.label, o.days.length])).toEqual([['Nile cruise', 3], ['Hotels and train', 2]])
    expect(storeOptions(all)).toEqual({ option_label: 'Nile cruise', days: all[0].days, options: [all[1]] })
    expect(planOptions({ days: cruise })).toHaveLength(1)
    expect(optionName(all[1], 1)).toBe('Option B: Hotels and train')
    expect(optionName({ label: '' }, 2)).toBe('Option C')
  })
  it('never more than 3, and every day cleaned', () => {
    expect(cleanOptions([{ days: train }, { days: train }, { days: train }])).toHaveLength(MAX_OPTIONS - 1)
    expect(readPatch({ options: [{}, {}, {}] }).error).toMatch(/up to 3 options/)
    expect(readPatch({ options: [{ label: ' Train ', days: [{ title: ' x ' }] }] }).patch.options).toEqual([{ label: 'Train', days: [day({ title: 'x' })] }])
    expect(readPatch({ chosen_option: 3 }).error).toBeTruthy()
    expect(readPatch({ chosen_option: 1 }).patch.chosen_option).toBe(1)
  })
  it('pricing takes only the option asked for, named after it', () => {
    const start = planQuoteStart(plan, 1)
    expect(start.days.map(d => d.title)).toEqual(['Arrive', 'Train south'])
    expect(start.tourTitle).toBe('Egypt (Hotels and train)')
    expect(planQuoteStart(plan).days).toHaveLength(3)
    expect(planQuoteStart({ ...plan, options: [] }).tourTitle).toBe('Egypt')
  })
  it('a saved copy keeps the options; the text lists each', () => {
    expect(savedCopy({ ...plan, hotel_level: null, notes: null }).options).toHaveLength(1)
    const text = planText({ name: 'Egypt', start_date: null, days: cruise, options: planOptions(plan) })
    expect(text).toContain('2 options')
    expect(text).toContain('*OPTION B: HOTELS AND TRAIN* (2 days)')
  })
})

describe('the customer sees every option', () => {
  const snap = makeSnapshot(plan, null)
  it('the snapshot carries them, and reads back; one option stays as before', () => {
    expect(snapshotOptions(snap).map(o => o.label)).toEqual(['Nile cruise', 'Hotels and train'])
    expect(snapshotOptions(readSnapshot(JSON.parse(JSON.stringify(snap)))!)).toHaveLength(2)
    const single = makeSnapshot({ ...plan, options: [] }, null)
    expect(single.options).toBeUndefined()
    expect(snapshotOptions(single)).toHaveLength(1)
  })
  it('facts and messages say there are options, and the lengths', () => {
    const facts = snapshotFacts(snap)
    expect(facts).toContainEqual({ label: 'Options', value: '2' })
    expect(facts).toContainEqual({ label: 'Length', value: '2 or 3 days' })
    expect(facts).toContainEqual({ label: 'Arrival', value: 'Sat 26 Dec 2026' })
    const wa = planWhatsAppText({ snapshot: snap, company: 'T2E', pageUrl: 'https://x/p/t', pdf: false })
    expect(wa).toContain('Here are 2 options')
    expect(wa).toContain('Option B: Hotels and train (2 days)')
    expect(wa).toContain('which one you prefer')
  })
  it('agreeing with options needs a choice; the plan keeps it only if it still has it', () => {
    const route = readFileSync('app/api/p/[token]/answer/route.ts', 'utf8')
    expect(route).toContain('Choose the option that works for you.')
    expect(route).toMatch(/option <= \(Array\.isArray\(plan\.options\)/)
  })
  it('an option with no days is not sent', () => {
    expect(readFileSync('lib/trip-plans/send-server.ts', 'utf8')).toContain('has no days yet: add them, or remove that option.')
  })
})

const TODAY = '2026-12-14'
const facts = (o: Partial<CaseFacts> = {}): CaseFacts => ({
  id: 'c1', client_id: 'p1', client_name: 'Ana', opened_at: '2026-12-07T08:00:00Z', source: 'whatsapp', assigned_to: null,
  first_reply_at: '2026-12-07T09:00:00Z', manual_quote_amount: null, manual_quote_currency: null, manual_quoted_at: null,
  closed_as: null, closed_at: null, lost_reason: null, lost_note: null, conversation_id: null, last_inbound_at: null,
  awaiting_reply_since: null, booking: null, itinerary: null, quotes: [], enquiry: null, brief: null, ...o,
})
const planFacts = (o: Partial<PlanFacts> = {}): PlanFacts => ({ id: 'tp', name: 'Egypt', status: 'sent', chosen_option: null, options: 1, sent_at: '2026-12-08T00:00:00Z', answer: null, ...o })

describe('"Plan sent" on the Sales board', () => {
  it('sits between In conversation and Quoted', () => {
    expect(COLUMNS.slice(1, 4)).toEqual(['in_conversation', 'plan_sent', 'quoted'])
  })
  it('a plan sent moves the card; a draft does not; a quote sent wins', () => {
    expect(stageOf(facts({ plan: planFacts() }), TODAY)).toBe('plan_sent')
    expect(stageOf(facts({ plan: planFacts({ status: 'draft', sent_at: null }) }), TODAY)).toBe('in_conversation')
    expect(stageOf(facts({ plan: planFacts(), manual_quoted_at: '2026-12-09T00:00:00Z', manual_quote_amount: 1, manual_quote_currency: 'EUR' }), TODAY)).toBe('quoted')
    expect(stageOf(facts(), TODAY)).toBe('in_conversation')
    expect(planWasSent(planFacts({ status: 'priced' }))).toBe(true)
  })
  it('the card shows the answer and the plan; the funnel counts it as answered', () => {
    const card = toCard(facts({ plan: planFacts({ status: 'agreed', answer: 'agreed' }) }), { today: TODAY, now: new Date(`${TODAY}T10:00:00Z`), hours: DEFAULT_WORKING_HOURS, timeZone: 'UTC' })
    expect(card).toMatchObject({ stage: 'plan_sent', planMark: 'agreed', planId: 'tp', trip: 'Egypt' })
    expect(furthestStep(facts({ plan: planFacts() }), TODAY)).toBe('answered')
  })
})
