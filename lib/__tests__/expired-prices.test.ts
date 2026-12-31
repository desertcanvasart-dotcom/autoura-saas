import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, createMockClient } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { expiredNotes } from '@/app/pricing-grid/lib/expired-notes'
import { confirmedKeys, expiredLines, snapshotExpired, validityNote } from '@/lib/pricing/expired-prices'
import { expiredGate } from '@/lib/pricing/expired-check'
import { answersQuery, postAsking } from '@/lib/quotes/post-asking'
import type { AllRates, GridDay } from '@/app/pricing-grid/types'

// Guide, meal, ticket and activity prices outside their dates are used, said,
// and confirmed once before sending (owner, 2026-12-29). Made-up data.

const TICKET = '11111111-1111-4111-8111-111111111111', BOAT = '22222222-2222-4222-8222-222222222222'

beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

describe('against the date of the day', () => {
  const v = { from: '2027-01-01', to: '2027-04-30' }
  it.each([
    ['2027-04-30', null], ['2027-05-01', 'expired on 30 April 2027'], ['2026-12-31', 'starts on 1 January 2027'], [null, null],
  ])('%s: %s', (date, note) => expect(validityNote(v, date)).toBe(note))
  it('a price with no dates always holds', () => expect(validityNote({ from: null, to: null }, '2030-01-01')).toBeNull())
  it('one rate used on several days is asked about once, at its first', () => {
    const line = (day: number) => ({ table: 'meal_rates', id: 'm', name: 'Lunch', day, date: '2027-05-02' })
    expect(expiredLines([line(3), line(2)], new Map([['meal_rates:m', v]]))).toMatchObject([{ name: 'Lunch', day: 2 }])
  })
})

it('the Quote Builder says it on the day the price ran out, not before', async () => {
  setMockTables({ entrance_fees: [{ id: TICKET, attraction_name: 'Test Temple', city: 'Luxor', eur_rate: 10, non_eur_rate: 10, is_active: true, rate_valid_to: '2027-04-30' }] } as never)
  const rates = await loadGridRates(createMockClient(), 'test-tenant', { tier: 'standard', startDate: '2027-04-30' }) as unknown as AllRates
  const day = (n: number): GridDay => ({ id: `d${n}`, dayNumber: n, title: '', city: 'Luxor', description: '', isExpanded: false, slots: [{ slotId: 'entrance_fees', customAmount: 0, selectedItems: [{ rateId: TICKET, name: 'Test Temple', rateEur: 10, rateNonEur: 10 }] }] })
  expect(expiredNotes([day(1), day(2)], rates as never, '2027-04-30')).toEqual([{ dayNumber: 2, name: 'Test Temple', note: 'expired on 30 April 2027' }])
})

describe('the tour calculator', () => {
  const run = async (to: string | null, travelDate?: string) => {
    const base = fullRateTables() as Record<string, Array<Record<string, unknown>>>
    setMockTables({ ...base, entrance_fees: base.entrance_fees.map(f => ({ ...f, rate_valid_to: to })), tour_templates: [cairoTemplateRow] } as never)
    return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, travelDate, requestedPax: 2 } as never)
  }
  it('uses the price, and says it on the line and in the notes', async () => {
    const good = await run('2027-12-31', '2027-06-10')
    const old = await run('2027-04-30', '2027-06-10')
    expect(old.paxPricing).toEqual(good.paxPricing)
    expect(good.services.some(s => s.expired)).toBe(false)
    expect(old.services.filter(s => s.expired).map(s => s.expired!.note)).toContain('expired on 30 April 2027')
    expect(old.warnings.some(w => /expired on 30 April 2027/.test(w))).toBe(true)
  })
  it('a tour with no date has no day to check', async () => {
    expect((await run('2020-01-01')).services.some(s => s.expired)).toBe(false)
  })
})

/** A small stand-in for the database: filters by eq/in, keeps inserts. */
function fakeDb(tables: Record<string, Array<Record<string, unknown>>>, broken: string[] = []) {
  const db = {
    from(table: string) {
      const filters: Array<(r: Record<string, unknown>) => boolean> = []
      const rows = () => (tables[table] ?? []).filter(r => filters.every(f => f(r)))
      const error = broken.includes(table) ? { message: 'not there' } : null
      const q = {
        select: () => q,
        eq: (c: string, v: unknown) => { filters.push(r => r[c] === v); return q },
        in: (c: string, v: unknown[]) => { filters.push(r => v.includes(r[c])); return q },
        maybeSingle: async () => ({ data: error ? null : rows()[0] ?? null, error }),
        insert: async (row: Record<string, unknown>) => { if (!error) (tables[table] ??= []).push(row); return { error } },
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: error ? null : rows(), error }).then(ok),
      }
      return q
    },
  }
  return db as never
}

describe('before it goes out', () => {
  const trip = () => ({
    itineraries: [{ id: 'i1', tenant_id: 'T', start_date: '2027-05-01' }],
    itinerary_days: [
      { itinerary_id: 'i1', day_number: 1, date: null, services: [{ service_name: 'Test Temple', description: '', rate_table: 'entrance_fees', rate_id: TICKET }] },
      { itinerary_id: 'i1', day_number: 2, date: '2027-05-02', services: [{ service_name: 'Test Boat', description: `[pricing-grid:boat_rides] Test Boat |rate_id:${BOAT}`, rate_table: null, rate_id: null }] },
    ],
    entrance_fees: [{ id: TICKET, tenant_id: 'T', rate_valid_from: null, rate_valid_to: '2027-04-30' }],
    activity_rates: [{ id: BOAT, tenant_id: 'T', rate_valid_from: '2027-06-01', rate_valid_to: null }],
    expired_price_confirmations: [] as Array<Record<string, unknown>>,
  })
  const ask = (db: never, confirmed: string[] = [], record?: boolean) => expiredGate(db, 'T', { itinerary_id: 'i1' }, { userId: 'u1', confirmed, record })
  const keys = (a: Awaited<ReturnType<typeof ask>>) => (a!.json.expired as Array<{ key: string }>).map(e => e.key)

  it('names every price, asks once, and keeps who confirmed what', async () => {
    const t = trip(), db = fakeDb(t)
    const first = await ask(db)
    expect(first).toMatchObject({ status: 422, json: { expired: [{ name: 'Test Temple', note: 'expired on 30 April 2027' }, { name: 'Test Boat', note: 'starts on 1 June 2027' }] } })
    expect(await ask(db, keys(first))).toBeNull()
    expect(t.expired_price_confirmations).toMatchObject([{ tenant_id: 'T', itinerary_id: 'i1', confirmed_by: 'u1', prices: [{ name: 'Test Temple' }, { name: 'Test Boat' }] }])
    expect(await ask(db)).toBeNull()
    expect(t.expired_price_confirmations).toHaveLength(1)
  })

  it('a price added after that is asked about by itself', async () => {
    const t = trip(), db = fakeDb(t)
    await ask(db, keys(await ask(db)))
    t.itinerary_days[1].services.push({ service_name: 'Test Museum', description: '', rate_table: 'entrance_fees', rate_id: 'other' })
    t.entrance_fees.push({ id: 'other', tenant_id: 'T', rate_valid_from: null, rate_valid_to: '2026-12-31' })
    expect((await ask(db))!.json.expired).toMatchObject([{ name: 'Test Museum' }])
  })

  it('new dates on a confirmed price ask again', async () => {
    const t = trip(), db = fakeDb(t)
    await ask(db, keys(await ask(db)))
    t.entrance_fees[0].rate_valid_to = '2027-03-31'
    expect((await ask(db))!.json.expired).toMatchObject([{ name: 'Test Temple', note: 'expired on 31 March 2027' }])
  })

  it('prices in date never ask', async () => {
    const t = trip()
    t.entrance_fees[0].rate_valid_to = '2027-12-31'; t.activity_rates[0].rate_valid_from = '2027-01-01'
    expect(await ask(fakeDb(t))).toBeNull()
  })

  it('an approval checks without keeping anything', async () => {
    const t = trip(), db = fakeDb(t)
    expect(await ask(db, keys(await ask(db)), false)).toBeNull()
    expect(t.expired_price_confirmations).toEqual([])
  })

  it('without the new table it asks every time, and a confirmed send still goes', async () => {
    const db = fakeDb(trip(), ['expired_price_confirmations'])
    const list = keys(await ask(db))
    expect(await ask(db, list)).toBeNull()
    expect((await ask(db))!.status).toBe(422)
  })

  it('prices whose dates cannot be read stop the send', async () => {
    expect((await ask(fakeDb(trip(), ['entrance_fees'])))!.status).toBe(500)
  })

  it('a partner’s calculator quote is checked by its own lines', async () => {
    const t = trip(), db = fakeDb(t)
    const services_snapshot = [{ service_name: 'Lunch', day_number: 2, expired: { key: 'k1', note: 'expired on 1 May 2027' } }, { service_name: 'Hotel', day_number: 2 }]
    expect(snapshotExpired(services_snapshot)).toEqual([{ key: 'k1', note: 'expired on 1 May 2027', name: 'Lunch', day: 2 }])
    const rec = { b2b_quote_id: 'q1', services_snapshot }
    expect((await expiredGate(db, 'T', rec, { userId: 'u1', confirmed: [] }))!.status).toBe(422)
    expect(await expiredGate(db, 'T', rec, { userId: 'u1', confirmed: ['k1'] })).toBeNull()
    expect(t.expired_price_confirmations).toMatchObject([{ b2b_quote_id: 'q1' }])
  })
})

describe('the screen asks, and sends exactly what was shown', () => {
  const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
  it('unpriced services, then out-of-date prices, then it goes', async () => {
    const sent: unknown[] = []
    const res = await postAsking(async a => {
      sent.push({ ...a })
      if (!a.allow_incomplete) return answer(422, { error: 'gap', gaps: [1] })
      return a.confirm_expired ? answer(200, { success: true }) : answer(422, { error: 'old', expired: [{ key: 'k1' }] })
    }, { gaps: async () => true, expired: async () => true })
    expect(res!.status).toBe(200)
    expect(sent).toEqual([{}, { allow_incomplete: true }, { allow_incomplete: true, confirm_expired: ['k1'] }])
  })
  it('a no sends nothing more', async () => {
    let n = 0
    expect(await postAsking(async () => { n++; return answer(422, { expired: [{ key: 'k1' }] }) }, { gaps: async () => true, expired: async () => false })).toBeNull()
    expect(n).toBe(1)
  })
  it('the same prices refused twice stop, not loop', async () => {
    let n = 0
    const res = await postAsking(async () => { n++; return answer(422, { expired: [{ key: 'k1' }] }) }, { gaps: async () => true, expired: async () => true })
    expect([res!.status, n]).toEqual([422, 2])
  })
  it('the PDF address carries the answers both ways', () => {
    const q = answersQuery({ allow_incomplete: true, confirm_expired: ['a:b:c:', 'd'] })
    expect(confirmedKeys(new URLSearchParams(q).get('confirm_expired'))).toEqual(['a:b:c:', 'd'])
  })
})

it('every way out asks', async () => {
  const { readFileSync } = await import('fs')
  for (const f of ['lib/quotes/send-quote.ts', 'app/api/send-email/route.ts', 'app/api/whatsapp/send-quote/route.ts', 'app/api/itineraries/[id]/share/route.ts',
    'app/api/quotes/[type]/[id]/page-link/route.ts', 'app/api/quotes/[type]/[id]/pdf/route.ts', 'app/api/quotes/b2c/[id]/generate-pdf/route.ts', 'app/api/quotes/b2b/[id]/generate-pdf/route.ts']) {
    expect(readFileSync(f, 'utf8'), f).toMatch(/await expiredGate\(/)
  }
})
