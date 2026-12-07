// GET /api/v1/rates/tours/<id>/lines: a tour's lines at the stored rates,
// before any margin. The engine runs for real against an in-memory database.
import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTables, type MockTables } from './_mock-supabase'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
vi.mock('@/lib/supabase-server', async () => {
  const mock = await import('./_mock-supabase')
  return { adminDb: () => mock.createMockClient(), createAdminClient: () => mock.createMockClient() }
})

import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { clearFixedCostsCache } from '@/lib/fixed-costs'
import { clearFxCache } from '@/lib/rates/rate-currency'
import { clearRunCurrencyCache } from '@/lib/rates/run-currency'
import { tourRateLines, parseLinesRequest, convertCents, toCents, centsText, fxFor, chargeOf, engine, COLUMNS, type FxRow } from '@/lib/agents/rate-lines'

const T = '00000000-0000-4000-8000-00000000000a'
const OTHER = '00000000-0000-4000-8000-00000000000b'
const TOUR = '00000000-0000-4000-8000-000000000001'
const SUP = '00000000-0000-4000-8000-0000000000f1'
const AT = '2026-12-07T06:00:00.000Z'

const fx = (target: string, rate: number, more: object = {}) =>
  ({ tenant_id: null, base_currency: 'EUR', target_currency: target, rate, is_active: true, source: 'api', api_fetched_at: AT, last_updated_at: AT, ...more })

/** Made-up rates. A guided day in Cairo with two sites, lunch, water and a driver's tip. */
function tables(): MockTables {
  const own = (rows: object[]) => rows.map(r => ({ tenant_id: T, is_active: true, updated_at: '2026-11-20T10:02:00+00:00', ...r }))
  return {
    tenants: [{ id: T, company_name: 'Made-up Tours', rates_currency: 'USD' }],
    tour_templates: [{
      id: TOUR, tenant_id: T, template_name: 'Giza day', template_code: 'G', duration_days: 1, tour_type: 'day_tour',
      itinerary: [{
        day: 1, title: 'Giza', city: 'Cairo', accommodation_type: 'none',
        meals: { breakfast: 'none', lunch: 'external', dinner: 'none' }, attractions: ['Giza Plateau', 'Free Square'],
        services: { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: true },
      }],
    }],
    entrance_fees: own([
      { id: 'fee-giza', attraction_name: 'Giza Plateau', eur_rate: 700, non_eur_rate: 900, rate_currency: 'EGP', service_code: 'ENT-1', official_url: 'https://example.org/giza', rate_valid_from: '2026-01-01', rate_valid_to: '2026-12-31' },
      { id: 'fee-free', attraction_name: 'Free Square', eur_rate: 0, non_eur_rate: 0, rate_currency: 'EGP' },
    ]),
    guide_rates: own([{ id: 'guide-1', guide_language: 'english', guide_type: 'egyptologist', tour_duration: 'full_day', guide_mode: 'spot', city: 'Cairo', full_day_rate: 60.5 }]),
    meal_rates: own([{ id: 'meal-1', meal_type: 'lunch', tier: 'standard', restaurant_name: 'R', base_rate_eur: 12.4, supplier_id: SUP }]),
    tipping_rates: own([{ id: 'tip-1', role_type: 'driver', context: 'day_tour', rate_unit: 'per_day', rate_eur: 5 }]),
    // Only the two smallest vehicles: 8 travellers or more have no rate.
    transportation_rates: own([['Sedan', 1, 2, 40], ['Minivan', 3, 7, 66.98]].map(([v, min, max, rate]) => ({
      id: `car-${String(v).toLowerCase()}`, service_type: 'day_tour', city: 'Cairo', duration: 'half_day', vehicle_type: v,
      capacity_min: min, capacity_max: max, base_rate_eur: rate, route_name: 'Giza day car', supplier_id: SUP,
    }))),
    fixed_daily_costs: own([{ id: 'water-1', cost_type: 'Water Bottle', cost_per_person_per_day: 1.5 }]),
    activity_rates: [], airport_staff_rates: [], hotel_staff_rates: [], guides: [],
    suppliers: [{ id: SUP, tenant_id: T, company_name: 'Made-up Supplier' }],
    exchange_rates: [fx('USD', 1.1), fx('EGP', 55), fx('GBP', 0.88)],
  }
}

const tx = (t: MockTables) => ({
  query: async (sql: string, [a, b]: string[]) => ({
    rows: sql.includes('tour_templates') ? t.tour_templates.filter(r => r.id === a && r.tenant_id === b).map(r => ({ ...r, updated_at: AT })) : t.tenants.filter(r => r.id === a),
  }),
}) as never
const ctx = (over: object = {}) => ({ tokenId: 'k', tenantId: T, agentId: 'a', agentName: 'A', scopes: ['rates:read', 'rates:cost:read'], ...over }) as never
const q = (over: Record<string, string> = {}) =>
  new URLSearchParams({ tier: 'standard', pax: '2', from: '2026-12-10', to: '2027-02-28', basis: 'other', currency: 'USD', ...over })

type Out = { complete: boolean; holes: Array<{ message: string }>; lines: Array<Record<string, never> & { kind: string; amount: string; line_key: string }> }
async function call(t = tables(), over: Record<string, string> = {}) {
  setMockTables(t)
  const out = await tourRateLines(tx(t), ctx(), TOUR, q(over))
  expect(out.status).toBe(200)
  return (out.body as { data: Out & Record<string, unknown> }).data
}
const line = (d: Out, kind: string) => d.lines.find(l => l.kind === kind) as unknown as Record<string, unknown>

beforeAll(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
})
beforeEach(() => { clearVocabularyMemo(); clearFixedCostsCache(); clearFxCache(); clearRunCurrencyCache(); vi.restoreAllMocks() })

describe('the lines', () => {
  it('are every service of the group, each at its stored rate, with no margin', async () => {
    const d = await call()
    expect(d.holes).toEqual([])
    expect(d).toMatchObject({ contract_version: 1, complete: true, margin_applied: false, season_premium_applied: false, company: { id: T, name: 'Made-up Tours' }, tour: { id: TOUR, name: 'Giza day', updated_at: AT }, request: { pax: 2, basis: 'other', currency: 'USD' } })
    expect(Object.fromEntries(d.lines.map(l => [l.line_key, l.amount]))).toEqual({
      'd1-entrance-fee-giza': '36.00', // 900 EGP → 18.00 USD × 2
      'd1-entrance-fee-free': '0.00',
      'd1-guide-guide-1': '60.50',
      'd1-transport-car-sedan': '40.00',
      'd1-meal-meal-1': '24.80', // the engine charges 12; the rate is 12.40
      'd1-tipping-tip-1': '5.00',
      'd1-water-water-1': '3.00',
    })
  })

  it('name the row, its supplier, validity, official page and the one conversion made', async () => {
    const d = await call()
    expect(line(d, 'entrance')).toMatchObject({
      rate_table: 'entrance_fees', rate_id: 'fee-giza', service_code: 'ENT-1', rate_updated_at: '2026-11-20T10:02:00.000Z', supplier: null,
      quantity_rule: 'per_person', quantity: 2, original: { currency: 'EGP', unit_rate: '900.00' }, unit_rate: '18.00',
      fx: { from: 'EGP', to: 'USD', rate: '0.020000000000', source: 'ExchangeRate-API', rate_date: '2026-12-07', set_by: null },
      valid_from: '2026-01-01', valid_to: '2026-12-31', official_url: 'https://example.org/giza',
    })
    expect(line(d, 'transport')).toMatchObject({ quantity_rule: 'per_vehicle', quantity: 1, fx: null, vehicle: { type: 'Sedan', capacity_min: 1, capacity_max: 2 }, supplier: { id: SUP, name: 'Made-up Supplier' } })
  })

  it('follow the group, the passport and the currency asked for', async () => {
    const d = await call(tables(), { pax: '4', basis: 'eu', currency: 'GBP' })
    expect(line(d, 'transport')).toMatchObject({ rate_id: 'car-minivan', original: { currency: 'USD', unit_rate: '66.98' }, unit_rate: '53.58' })
    expect(line(d, 'entrance')).toMatchObject({ quantity: 4, original: { unit_rate: '700.00' }, unit_rate: '11.20', amount: '44.80' })
  })

  it('are complete although a larger group would have no vehicle rate', async () => {
    const t = tables()
    setMockTables(t)
    const r = await calculateDayBasedPricing({ templateId: TOUR, tenantId: T, tier: 'standard', isEurPassport: false, requestedPax: 2 })
    expect(r.complete).toBe(false)
    expect((await call(t)).complete).toBe(true)
    const eight = await call(t, { pax: '8' })
    expect(eight.complete).toBe(false)
    expect(eight.lines.some(l => l.kind === 'transport')).toBe(false)
  })
})

describe('nothing is guessed', () => {
  it('a missing rate is a hole', async () => {
    const t = tables(); t.meal_rates = []
    const d = await call(t)
    expect(d.complete).toBe(false)
    expect(d.holes.map(h => h.message).join()).toMatch(/lunch rate/)
  })
  // Migration 211 seeds a shared "Water Bottle" at 2.00: a default, nobody's rate.
  it.each([
    ['built-in', []],
    ['shared', [{ id: 'water-shared', tenant_id: null, is_active: true, cost_type: 'Water Bottle', cost_per_person_per_day: 2 }]],
  ])('the %s default for water is a hole, not a rate', async (_name, rows) => {
    const t = tables(); t.fixed_daily_costs = rows
    const d = await call(t)
    expect(d.complete).toBe(false)
    expect(d.holes.map(h => h.message).join()).toMatch(/Rates → Fixed costs/)
    expect(line(d, 'water')).toBeUndefined()
  })
  it("a guide's own daily rate is a hole, not a rate card", async () => {
    const t = tables(); t.guide_rates = []
    t.guides = [{ id: 'g', tenant_id: T, name: 'G', daily_rate: 70, languages: ['English'], tier: 'standard', is_active: true }]
    const d = await call(t)
    expect(d.complete).toBe(false)
    expect(d.holes.map(h => h.message).join()).toMatch(/Rates → Guides/)
  })
  it('a hotel night is a hole: this call does not itemise it', async () => {
    const t = tables()
    t.tour_templates[0].tour_type = 'classic'
    t.tour_templates[0].itinerary.push({ ...t.tour_templates[0].itinerary[0], day: 2 })
    t.tour_templates[0].itinerary[0].accommodation_type = 'hotel'
    t.accommodation_rates = [{ id: 'h', tenant_id: T, property_name: 'H', city: 'Cairo', tier: 'standard', ppd_eur: 50, is_active: true }]
    const d = await call(t)
    expect(d.complete).toBe(false)
    expect(d.holes.map(h => h.message).join()).toMatch(/does not itemise/)
  })
  it('a rate that moved after the engine read it is a hole', async () => {
    const t = tables()
    vi.spyOn(engine, 'price').mockImplementation(async (p, o) => {
      const r = await calculateDayBasedPricing(p, o)
      t.guide_rates[0].full_day_rate = 90
      return r
    })
    const d = await call(t)
    expect(d.complete).toBe(false)
    expect(d.holes.map(h => h.message).join()).toMatch(/changed in the last few minutes/)
  })
  it('a figure the engine ran in another currency is refused', async () => {
    const t = tables()
    setMockTables(t)
    vi.spyOn(engine, 'price').mockImplementation(async (p, o) => ({ ...(await calculateDayBasedPricing(p, o)), currency: 'EUR' }))
    await expect(tourRateLines(tx(t), ctx(), TOUR, q())).rejects.toThrow(/ran in EUR, not USD/)
  })
})

describe('who may ask, and for what', () => {
  const status = async (c: never, id = TOUR, over = {}) => { const t = tables(); setMockTables(t); return tourRateLines(tx(t), c, id, q(over)) }
  it('needs rates:cost:read as well', async () => {
    expect(await status(ctx({ scopes: ['rates:read'] }))).toMatchObject({ status: 403, body: { error: { code: 'missing_scope' } } })
  })
  it("never opens another company's tour, and never prices it", async () => {
    const spy = vi.spyOn(engine, 'price')
    expect(await status(ctx({ tenantId: OTHER }))).toMatchObject({ status: 404 })
    expect(await status(ctx(), 'x')).toMatchObject({ status: 400 })
    expect(await status(ctx(), TOUR, { tier: 'imperial' })).toMatchObject({ status: 404, body: { error: { code: 'unknown_tier' } } })
    expect(spy).not.toHaveBeenCalled()
  })
  it.each([[{ pax: '0' }], [{ pax: '2.5' }], [{ pax: '101' }], [{ from: '2027-02-30' }], [{ to: '2026-12-01' }], [{ basis: 'us' }], [{ currency: 'XXX' }], [{ margin: '10' }], [{ tier: '' }]])('refuses %o', over => {
    expect(parseLinesRequest(q(over as Record<string, string>)).ok).toBe(false)
  })
})

describe('the arithmetic', () => {
  it('rounds half up, exactly', () => {
    expect(centsText(convertCents(BigInt(100), '0.005000000000'))).toBe('0.01')
    expect(centsText(convertCents(BigInt(100), '0.004999999999'))).toBe('0.00')
    expect(toCents(66.98)).toBe(BigInt(6698))
    expect(toCents(1.005)).toBeNull()
  })
  it('dates a cross rate by its older leg, and names the company for its own rate', () => {
    const rates = [fx('USD', 1.1, { tenant_id: T, source: 'manual', set_at: '2026-12-01T00:00:00Z' }), fx('EGP', 55)] as unknown as FxRow[]
    expect(fxFor('EGP', 'USD', rates, 'Made-up Tours')).toMatchObject({ rate_date: '2026-12-01', set_by: 'Made-up Tours', source: 'ExchangeRate-API and Made-up Tours' })
    expect(fxFor('EGP', 'GBP', rates, 'C')).toBeNull()
    expect(fxFor('EUR', 'EGP', [fx('EGP', 55, { api_fetched_at: null })] as unknown as FxRow[], 'C')).toBeNull()
  })
  it('counts activities, assistance and tips by the rate’s own basis', () => {
    const of = (table: Parameters<typeof chargeOf>[0], row: object) => chargeOf(table, row as never, { pax: 5, basis: 'eu' })
    expect(of('activity_rates', { pricing_type: 'per_unit', base_rate_eur: 20, max_capacity: 2 })).toEqual({ figure: 20, rule: 'per_unit', quantity: 3 })
    expect(of('activity_rates', { pricing_type: 'flat', base_rate_eur: 20 })).toEqual({ figure: 20, rule: 'per_group', quantity: 1 })
    expect(of('activity_rates', { pricing_type: 'tiered', tiers: [{ min_pax: 1, max_pax: 4, rate_eur: 9 }, { min_pax: 5, max_pax: 9, rate_eur: 7 }] })).toEqual({ figure: 7, rule: 'per_person', quantity: 5 })
    expect(of('hotel_staff_rates', { pricing_type: 'per_unit', rate_eur: 8, max_capacity: 2 })).toEqual({ figure: 8, rule: 'per_unit', quantity: 3 })
    expect(of('airport_staff_rates', { rate_eur: 8 })).toEqual({ figure: 8, rule: 'per_group', quantity: 1 })
    expect(of('tipping_rates', { rate_unit: 'per_person', rate_eur: 3 })).toEqual({ figure: 3, rule: 'per_person', quantity: 5 })
    expect(of('meal_rates', { base_rate_eur: null })).toBeNull()
  })
})

describe('the engine', () => {
  it('answers exactly as before unless sources are asked for, and the same figures when they are', async () => {
    const t = tables()
    setMockTables(t)
    const params = { templateId: TOUR, tenantId: T, tier: 'standard', isEurPassport: true, requestedPax: 3 }
    const plain = await calculateDayBasedPricing(params)
    expect('lineSources' in plain || 'groupHoles' in plain).toBe(false)
    const { lineSources, groupHoles, ...traced } = await calculateDayBasedPricing(params, { traceSources: true })
    expect(traced).toEqual(plain)
    expect(lineSources!.size).toBe(6)
    expect(groupHoles).toEqual([])
  })
})

describe('the columns read', () => {
  it('all exist on their tables (the mock returns whole rows, so it cannot tell)', async () => {
    const { readFileSync } = await import('fs')
    const { join } = await import('path')
    const types = readFileSync(join(__dirname, '../../types/database.types.ts'), 'utf8')
    for (const [table, columns] of Object.entries(COLUMNS)) {
      const row = types.split(`\n      ${table}: {\n        Row: {`)[1].split('}')[0]
      for (const c of `id, rate_currency, created_at, updated_at, ${columns}`.split(', ')) expect(row, `${table}.${c}`).toContain(` ${c}: `)
    }
  })
})
