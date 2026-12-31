// A jeep: its price by the people in it, and only on the days that ask for it
// (owner, 2026-12-29; migration 566, lib/pricing/people-prices).
import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { setMockTablesStamped as setMockTables } from './_mock-supabase'
import { TEMPLATE_ID, cairoTemplateRow, fullRateTables } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})

import { calculateDayBasedPricing, previewDayTransport, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { carCost, cleanPeoplePrices, formatPeoplePricesCell, isOnRequestVehicle, onRequestIn, parsePeoplePrices, parsePeoplePricesCell } from '@/lib/pricing/people-prices'
import { groupVehicleRowsToTiers } from '@/lib/pricing/grid-rates'
import { currencySource } from '@/lib/pricing/rate-pin'
import { createRateNormalizer } from '@/lib/rates/rate-currency'
import { sanitizeTransportLines, transportLinesFromCell, transportLinesToCell, withSightseeingLength } from '@/lib/pricing/transport-lines'
import { vehicleForPax as bandForPax } from '@/lib/vocabulary'
import { onePerRoute, routeLabel, vehicleForPax, vehicleLabel } from '@/app/pricing-grid/lib/option-filters'
import { askedJeeps } from '@/lib/day-blocks/grid-apply'
import { blockDraftFromGridDay } from '@/lib/day-blocks/from-grid-day'
import { chargeOf } from '@/lib/agents/rate-lines'

const PRICES = [60, 70, 80, 100]

describe('the rule', () => {
  const jeep = { base_rate_eur: 100, capacity_max: 4, people_prices: PRICES, on_request: true }
  it('the whole car’s price for the people in it', () => {
    expect([1, 2, 3, 4].map(n => carCost(jeep, n))).toEqual(PRICES.map(cost => ({ cost, cars: 1 })))
  })
  it('a bigger group fills one car before the next', () => {
    expect(carCost(jeep, 5)).toEqual({ cost: 160, cars: 2 })
    expect(carCost(jeep, 8)).toEqual({ cost: 200, cars: 2 })
    expect(carCost(jeep, 11)).toEqual({ cost: 280, cars: 3 })
  })
  it('a jeep with one price costs it per car; an ordinary car never multiplies', () => {
    expect(carCost({ base_rate_eur: 100, capacity_max: 4, on_request: true }, 5)).toEqual({ cost: 200, cars: 2 })
    expect(carCost({ base_rate_eur: 100, capacity_max: 4 }, 5)).toEqual({ cost: 100, cars: 1 })
  })
  it('a list with a blank or a zero is no list', () => {
    expect(parsePeoplePrices([60, 0, 80])).toBeNull()
    expect(parsePeoplePrices([60, '', 80])).toBeNull()
    expect(parsePeoplePrices([])).toBeNull()
  })
  it('the form’s boxes: every one filled; one price for all is one price', () => {
    expect(cleanPeoplePrices(['60', '70', '80', '100'])).toEqual({ ok: true, prices: PRICES, full: 100 })
    expect(cleanPeoplePrices(['90', '90'])).toEqual({ ok: true, prices: null, full: 90 })
    expect(cleanPeoplePrices(['60', '', '80'], '4x4')).toEqual({ ok: false, error: '4x4: enter the price for 2 people' })
  })
  it('the sheet cell round-trips', () => {
    expect(formatPeoplePricesCell(PRICES)).toBe('60; 70; 80; 100')
    expect(parsePeoplePricesCell('60; 70; 80; 100')).toEqual({ prices: PRICES })
    expect(parsePeoplePricesCell('60; x')).toHaveProperty('error')
  })
  it('converted with the row’s other amounts, or dropped with them', () => {
    const fx = [{ base_currency: 'EUR', target_currency: 'EGP', rate: 50, is_active: true }] as never
    const row = { base_rate_eur: 5000, people_prices: [3000, 5000], rate_currency: 'EGP' }
    const [ok] = createRateNormalizer(fx, 'EUR').normalize('transportation_rates', [row])
    expect(ok).toMatchObject({ base_rate_eur: 100, people_prices: [60, 100] })
    const [none] = createRateNormalizer([], 'EUR').normalize('transportation_rates', [row])
    expect(none).toMatchObject({ base_rate_eur: null, people_prices: null })
  })
})

describe('only when a day asks for it', () => {
  it('a 4x4 unless its entry says otherwise; any vehicle may be marked', () => {
    expect(isOnRequestVehicle({ key: '4x4', meta: { min_pax: 1, max_pax: 4 } })).toBe(true)
    expect(isOnRequestVehicle({ key: '4x4', meta: { on_request: false } })).toBe(false)
    expect(isOnRequestVehicle({ key: 'land_cruiser', meta: { on_request: true } })).toBe(true)
    expect(isOnRequestVehicle({ key: 'sedan', meta: {} })).toBe(false)
    expect(onRequestIn([{ key: 'sedan' }], '4X4')).toBe(true)
  })
  it('3 or 4 people get the Hiace, not the 4x4 between it and the sedan', () => {
    const bands = [
      { key: 'sedan', min_pax: 1, max_pax: 2 }, { key: '4x4', min_pax: 1, max_pax: 4, on_request: true }, { key: 'hiace', min_pax: 3, max_pax: 8 },
    ]
    expect([1, 3, 4].map(n => bandForPax(bands, n))).toEqual(['sedan', 'hiace', 'hiace'])
    expect(bandForPax([bands[1]], 2)).toBeNull()
  })
})

describe('a day’s own transport line can name the vehicle', () => {
  it('kept by the sanitizer, the sheet and a change of length', () => {
    const lines = [{ service_type: 'day_tour', city: 'Siwa', vehicle_type: '4x4' }, { service_type: 'intercity_dropoff', from: 'Cairo', to: 'Siwa' }]
    expect(sanitizeTransportLines(lines)).toEqual(lines)
    const cell = transportLinesToCell(lines)
    expect(cell).toBe('day_tour[4x4]@Siwa; intercity_dropoff:Cairo>Siwa')
    expect(transportLinesFromCell(cell)).toEqual(lines)
    expect(withSightseeingLength(lines, 'half_day')[0].service_type).toBe('day_tour')
  })
})

describe('the tour calculator', () => {
  beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
  beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })
  const row = (vehicle_type: string, price: number, over = {}) => ({ id: `dt-${vehicle_type}`, service_code: 'DT', service_type: 'day_tour', vehicle_type, city: 'Cairo', base_rate_eur: price, base_rate_non_eur: price, is_active: true, ...over })
  const RATES = [...['Sedan', 'Minivan', 'Van', 'Minibus', 'Bus'].map(v => row(v, 40)), row('4x4', 100, { capacity_min: 1, capacity_max: 4, people_prices: PRICES })]
  const N = { breakfast: 'none', lunch: 'none', dinner: 'none' }
  const ITIN = (over: Record<string, unknown>) => [
    { day: 1, title: 'Arrive', city: 'Cairo', meals: N, accommodation_type: 'hotel', services: { airport_arrival: false, guide_required: false } },
    { day: 2, title: 'Desert', city: 'Cairo', meals: N, accommodation_type: 'hotel', attractions: ['Giza Plateau'], ...over },
    { day: 3, title: 'Home', city: 'Cairo', meals: N, services: { airport_departure: false, guide_required: false } },
  ]
  const price = async (over: Record<string, unknown>, requestedPax = 2) => {
    const t = fullRateTables(); t.tour_templates = [{ ...cairoTemplateRow, itinerary: ITIN(over) }]; t.transportation_rates = RATES; setMockTables(t)
    const r = await calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, language: 'English', marginPercent: 0, requestedPax } as never)
    return { r, car: r.services.filter(s => s.serviceType === 'transportation' && s.dayNumber === 2).map(s => s.unitCost) }
  }
  const JEEP = { service_type: 'day_tour', vehicle_type: '4x4' }

  it('every jeep has a driver to tip: in the total at each size, and on the line', async () => {
    const tip = { id: 'tip-d', role_type: 'driver', context: 'day_tour', rate_unit: 'per_day', rate_eur: 10, is_active: true }
    const run = async (tips: unknown[], requestedPax: number) => {
      const t = fullRateTables(); t.tour_templates = [{ ...cairoTemplateRow, itinerary: ITIN({ transport_lines: [JEEP] }) }]; t.transportation_rates = RATES; t.tipping_rates = tips as never; setMockTables(t)
      return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, language: 'English', marginPercent: 0, requestedPax } as never)
    }
    for (const [pax, drivers] of [[4, 1], [5, 2], [8, 2], [9, 3]]) {
      const [tipped, plain] = [await run([tip], pax), await run([], pax)]
      const at = (r: typeof tipped, size: number) => r.paxPricing.find(p => p.numPax === size)!.withoutLeader.totalCost
      expect(at(tipped, pax) - at(plain, pax)).toBeCloseTo(10 * drivers)
      // The rate sheet's other sizes count their own cars.
      expect(at(tipped, 12) - at(plain, 12)).toBeCloseTo(30)
      expect(tipped.services.find(s => s.serviceType === 'tips')).toMatchObject({ quantity: drivers, lineTotal: 10 * drivers })
    }
  })

  it('not asked for: the ordinary car, at every size', async () => {
    expect((await price({}, 4)).car).toEqual([40])
  })
  it('asked for: the price for that many people, and more cars past four', async () => {
    expect((await price({ transport_lines: [JEEP] }, 1)).car).toEqual([60])
    expect((await price({ transport_lines: [JEEP] }, 3)).car).toEqual([80])
    expect((await price({ transport_lines: [JEEP] }, 5)).car).toEqual([160])
  })
  it('beside the car', async () => {
    expect((await price({ transport_lines: [{ service_type: 'day_tour' }, JEEP] }, 2)).car.sort()).toEqual([40, 70])
  })
  it('the price table by group size moves with it', async () => {
    const jeep = (await price({ transport_lines: [JEEP] })).r, car = (await price({ transport_lines: [{ service_type: 'day_tour' }] })).r
    // The jeep's price less the ordinary car's 40, at each size of the table.
    expect(jeep.paxPricing.length).toBeGreaterThan(1)
    jeep.paxPricing.forEach((p, i) => {
      const more = carCost({ base_rate_eur: 100, people_prices: PRICES }, p.numPax).cost - 40
      expect(p.withoutLeader.totalCost - car.paxPricing[i].withoutLeader.totalCost).toBeCloseTo(more, 1)
    })
  })
  it('the preview says the same', async () => {
    setMockTables({ transportation_rates: RATES })
    const p = await previewDayTransport({ tenantId: 'test-tenant' }, ITIN({ transport_lines: [{ service_type: 'day_tour' }, JEEP] }), { pax: 5 })
    expect(p[1].lines.map(l => l.cost)).toEqual([40, 160])
  })
})

describe('the Quote Builder', () => {
  const base = { service_type: 'day_tour', city: 'Siwa', route_name: 'Siwa Day Tour' }
  const opts = groupVehicleRowsToTiers([
    { ...base, id: 'jeep', created_at: '2026-01-01', vehicle_type: '4x4', base_rate_eur: 100, capacity_min: 1, capacity_max: 4, people_prices: PRICES, on_request: true },
    { ...base, id: 'sedan', created_at: '2026-01-02', vehicle_type: 'sedan', base_rate_eur: 50, capacity_min: 1, capacity_max: 2 },
    { ...base, id: 'van', created_at: '2026-01-03', vehicle_type: 'van', base_rate_eur: 75, capacity_min: 3, capacity_max: 8 },
  ])
  it('two entries for the route: its cars, and the jeep', () => {
    const at = (n: number) => onePerRoute(opts, n).map(o => [o.name, o.rateEur])
    expect(at(2)).toEqual([['4x4 (2 pax) — Siwa Day Tour', 70], ['Sedan (1-2 pax) — Siwa Day Tour', 50]])
    expect(at(5)).toEqual([['2 × 4x4 (5 pax) — Siwa Day Tour', 160], ['Van (3-8 pax) — Siwa Day Tour', 75]])
  })
  it('the group size moves the jeep to its own price, and its names read as the others’', () => {
    const family = opts.filter(o => o.id.startsWith('jeep__'))
    expect(vehicleForPax(family, 3)).toMatchObject({ rateEur: 80, rateNonEur: 80, on_request: true })
    expect(routeLabel(family[1].name)).toBe('Siwa Day Tour')
    expect(vehicleLabel(family[1].name)).toBe('4x4 (2 pax)')
  })
  it('its saved line reads the jeep card’s own currency', () => {
    const id = '11111111-2222-4333-8444-555555555555'
    const own = groupVehicleRowsToTiers([{ ...base, id, vehicle_type: '4x4', base_rate_eur: 100, capacity_max: 4, on_request: true }])
    expect(currencySource('route', `${id}__4x4-p3`, own)).toEqual({ table: 'transportation_rates', id })
  })
  it('a day kept as a block asks for the jeep again', () => {
    const jeep = vehicleForPax(opts.filter(o => o.on_request), 5)
    const day = { id: 'd', dayNumber: 1, title: 'Siwa', description: '', city: 'Siwa', dayType: 'tour', slots: [{ slotId: 'route', selectedItems: [{ rateId: jeep.id, name: jeep.name, rateEur: 1, rateNonEur: 1 }], customAmount: 0 }] }
    const { transport } = blockDraftFromGridDay(day as never)
    expect(transport).toBe('4x4 Siwa Day Tour')
    expect(askedJeeps({ route: opts }, 3, transport, 'Siwa')).toMatchObject({ only: true, cars: [{ rateEur: 80 }] })
    expect(askedJeeps({ route: opts }, 3, 'Siwa Day Tour; 4x4 Siwa Day Tour', 'Siwa')).toMatchObject({ only: false, cars: [{ rateEur: 80 }] })
    expect(askedJeeps({ route: opts }, 3, 'Siwa Day Tour', 'Siwa').cars).toEqual([])
  })
})

it('an agent’s rate line charges what the engine did', () => {
  expect(chargeOf('transportation_rates', { base_rate_eur: 100, capacity_max: 4, people_prices: PRICES }, { pax: 5, basis: 'eu' })).toMatchObject({ figure: 160 })
})

it('migration 566: a list or nothing, and safe to run twice', async () => {
  const db = new PGlite()
  await db.exec('create table public.transportation_rates (id int)')
  const sql = readFileSync('supabase/migrations/566_jeep_prices_by_people.sql', 'utf8')
  await db.exec(sql); await db.exec(sql)
  await db.exec(`insert into transportation_rates values (1, null), (2, '[60, 70]')`)
  await expect(db.exec(`insert into transportation_rates values (3, '{"a":1}')`)).rejects.toThrow()
  await expect(db.exec(`insert into transportation_rates values (4, '[]')`)).rejects.toThrow()
  await db.close()
})
