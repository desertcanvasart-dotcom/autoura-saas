import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, createMockClient } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { repriceGridDays } from '@/lib/pricing/grid-reprice'
import { onePerRoute, repickVehicles, vehicleForPax } from '@/app/pricing-grid/lib/option-filters'
import { airportTransfer } from '@/lib/day-blocks/grid-apply'
import { optionItems } from '@/app/pricing-grid/lib/option-item'
import { calculateGrandTotals, calculatePaxRange, buildTransportTierIndex } from '@/app/pricing-grid/lib/calculator'
import { gridSheetCosts, keyedPricingTable } from '@/app/pricing-grid/lib/b2b-rate-sheet'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import { calculatorPricingTable, rateSheetFromPaxTable } from '@/lib/quotes/calculator-pricing-table'
import type { AllRates, GridConfig, GridDay, RateOption } from '@/app/pricing-grid/types'

// A group no vehicle on the route seats is not priced until staff choose the
// vehicle and how many (owner, 2026-12-29). It used to pay for ONE of the
// largest. Every name and figure here is made up.

const car = (id: string, vehicle: string, min: number, max: number, price: number, over: Record<string, unknown> = {}) => ({
  id, service_type: 'day_tour', city: 'Cairo', origin_city: 'Cairo', destination_city: 'Cairo', route_name: 'Test Route', vehicle_type: vehicle,
  capacity_min: min, capacity_max: max, base_rate_eur: price, base_rate_non_eur: price, is_active: true, created_at: `2027-01-0${id.slice(-1)}`, ...over,
})
const CARS = [car('c1', 'hiace', 3, 8, 100), car('c2', 'coaster', 9, 12, 150)]

async function gridRates(cars: unknown[] = CARS): Promise<AllRates> {
  setMockTables({ transportation_rates: cars } as never)
  return await loadGridRates(createMockClient(), 'test-tenant', { tier: 'standard', startDate: null }) as unknown as AllRates
}
const lists = (r: AllRates) => r as unknown as Record<string, RateOption[]>
const day = (o: RateOption): GridDay[] => [{ id: 'd1', dayNumber: 1, title: '', city: 'Cairo', description: '', isExpanded: false, slots: [{ slotId: 'route', selectedItems: optionItems('route', o), customAmount: 0 }] }]
const item = (days: GridDay[]) => days[0].slots[0].selectedItems[0]
const config = (over: Partial<GridConfig> = {}) => ({ pax: 14, passport: 'eu', withGuide: true, marginPercent: 0, currency: 'EUR', ...over }) as GridConfig
const twoHiaces = (r: AllRates) => {
  const h = r.route.find(o => o.name.startsWith('Hiace'))!
  return { ...h, id: `${h.id}-x2`, name: `2 × ${h.name}`, rateEur: 200, rateNonEur: 200 }
}

beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

describe('the Quote Builder', () => {
  it('14 people on a route that stops at 12: no price, not one coaster', async () => {
    const r = await gridRates()
    expect(vehicleForPax(r.route, 14)).toMatchObject({ rateEur: 0, rateNonEur: 0 })
    expect(vehicleForPax(r.route, 12).rateEur).toBe(150)
  })

  it('a route with one vehicle is checked too', async () => {
    const r = await gridRates([CARS[0]])
    expect(onePerRoute(r.route, 14)[0].rateEur).toBe(0)
    expect(onePerRoute(r.route, 8)[0].rateEur).toBe(100)
  })

  it('growing the group past every vehicle takes the price off; shrinking it puts one back', async () => {
    const r = await gridRates()
    const big = repickVehicles(day(vehicleForPax(r.route, 10)), r.route, 14)
    expect(item(big).rateEur).toBe(0)
    expect(item(repickVehicles(big, r.route, 10)).rateEur).toBe(150)
    // Said for the group as it is now, whatever it was before.
    expect(item(repickVehicles(big, r.route, 15)).name).toContain('15')
  })

  it('2 Hiaces cost twice one Hiace, and stay so in the save', async () => {
    const r = await gridRates()
    const days = repickVehicles(day(twoHiaces(r)), r.route, 14)
    expect(item(days)).toMatchObject({ rateEur: 200, name: expect.stringMatching(/^2 × Hiace/) })
    // The browser's figure is not trusted: the rate's is, times two.
    const forged = day({ ...twoHiaces(r), rateEur: 1, rateNonEur: 1 })
    expect(item(repriceGridDays(forged, lists(r)).days).rateEur).toBe(200)
  })

  it('no vehicle stays at no price through the save, and is not kept at an old one', async () => {
    const r = await gridRates()
    const none = repickVehicles(day(r.route[0]), r.route, 14)
    none[0].slots[0].selectedItems[0].rateEur = 999
    const saved = repriceGridDays(none, lists(r))
    expect(item(saved.days).rateEur).toBe(0)
    expect(saved.kept).toEqual([])
  })

  it('the chosen vehicles go when they no longer seat the group, or one vehicle does', async () => {
    const r = await gridRates()
    expect(item(repickVehicles(day(twoHiaces(r)), r.route, 17)).rateEur).toBe(0)
    expect(item(repickVehicles(day(twoHiaces(r)), r.route, 12)).rateEur).toBe(150)
  })

  it('a saved trip opens again with the same vehicles', async () => {
    const r = await gridRates()
    const two = twoHiaces(r)
    const slots = mapServicesToSlots([{ service_type: 'transportation', service_name: two.name, description: `[pricing-grid:route] ${two.name} |rate_id:${two.id}`, quantity: 1, unit_cost: 200, total_cost: 200 } as never], 14)
    const route = slots.find(s => s.slotId === 'route')!.selectedItems[0]
    expect(route).toMatchObject({ rateId: two.id, rateEur: 200 })
  })

  it('an airport transfer no vehicle fits is left unpriced, and loses to one that fits', async () => {
    const small = car('a1', 'hiace', 1, 8, 20, { service_type: 'airport_transfer', route_name: 'Airport Hotel A' })
    const large = car('a2', 'bus', 9, 45, 90, { service_type: 'airport_transfer', route_name: 'Airport Hotel B' })
    expect(airportTransfer(await gridRates([small]), 14, 'Cairo')!.rateEur).toBe(0)
    expect(airportTransfer(await gridRates([small, large]), 14, 'Cairo')!.rateEur).toBe(90)
  })

  it('a jeep is still priced by its number of people', async () => {
    const r = await gridRates([{ ...car('j1', '4x4', 1, 4, 10), people_prices: [10, 20, 30, 40] }])
    const d = day(r.route.find(o => o.id.endsWith('-p2'))!)
    expect(item(repickVehicles(d, r.route, 6)).rateEur).toBe(60) // 4 in one, 2 in another
  })
})

describe('the B2B price sheet', () => {
  it('sizes with no vehicle are on request; the trip’s own size uses the vehicles chosen', async () => {
    const r = await gridRates()
    const days = day(twoHiaces(r))
    const index = buildTransportTierIndex(r.route)
    const table = keyedPricingTable(gridSheetCosts(days, config(), index), 0, { pax: 14, sellingPrice: 200, pricePerPerson: 14.29 }) as Record<string, { pp: number; total: number; on_request?: true }>
    expect(table['10']).toEqual({ pp: 15, total: 150 })
    expect(table['14']).toEqual({ pp: 14.29, total: 200 })
    expect(table['15']).toMatchObject({ total: 200 }) // 2 hiaces take 16
    expect(table['20']).toEqual({ pp: 0, total: 0, on_request: true })
  })

  it('the tour calculator’s sheet keeps the size, on request', () => {
    const row = (numPax: number, price: number, onRequest?: true) => ({ numPax, withoutLeader: { sellingPrice: price * numPax, pricePerPerson: price, ...(onRequest ? { onRequest } : {}) } })
    const table = calculatorPricingTable({ pax: 2, sellingPrice: 100, pricePerPerson: 50 }, rateSheetFromPaxTable([row(2, 50), row(9, 9, true)], false))!
    expect(table['9']).toEqual({ pp: 0, total: 0, on_request: true })
    expect(table['2']).toEqual({ pp: 50, total: 100 })
  })
})

describe('the tour calculator', () => {
  const tables = () => ({
    ...fullRateTables(), tour_templates: [cairoTemplateRow],
    transportation_rates: ['Sedan', 'Minivan', 'Van', 'Minibus', 'Bus'].map((v, i) => ({ id: `t${i}`, service_type: 'day_tour', city: 'Cairo', duration: 'half_day', area: '', vehicle_type: v, base_rate_eur: 50 + i * 50, base_rate_non_eur: 50 + i * 50, capacity_max: v === 'Bus' ? 30 : null, is_active: true })),
  })
  const price = (requestedPax: number, extra = {}) => {
    setMockTables(tables() as never)
    return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, marginPercent: 0, requestedPax, ...extra } as never)
  }

  it('a group larger than its vehicle is a gap that says so', async () => {
    const r = await price(35)
    expect(r.complete).toBe(false)
    expect(r.holes.some(h => /no vehicle seats 35 people/i.test(h.message))).toBe(true)
  })

  it('a small group is still priced, with the sizes too big on request', async () => {
    const r = await price(4)
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
    const at = (n: number) => r.paxPricing.find(p => p.numPax === n)!
    expect(at(30).withoutLeader).not.toHaveProperty('onRequest')
    expect(at(30).withLeader).toMatchObject({ onRequest: true }) // 31 with the leader
    expect(at(31).withoutLeader).toMatchObject({ onRequest: true })
  })

  it('a card that takes one fewer than the vehicle list says gives the next size up', async () => {
    const t = tables()
    t.transportation_rates = t.transportation_rates.map(c => ({ ...c, capacity_max: ({ Sedan: 2, Minivan: 6, Van: 14 } as Record<string, number>)[c.vehicle_type] ?? c.capacity_max }))
    setMockTables(t as never)
    const r = await calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, marginPercent: 0, requestedPax: 7 } as never)
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
    expect(r.services.find(s => s.serviceType === 'transportation' && s.quantityMode === 'fixed')).toMatchObject({ lineTotal: 150 }) // the van, not "no vehicle"
  })

  it('a tour with no transport price at all is a gap, not a sheet full of "on request"', async () => {
    setMockTables({ ...tables(), transportation_rates: [] } as never)
    const r = await calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, marginPercent: 0, requestedPax: 4 } as never)
    expect(r.complete).toBe(false)
    expect(r.paxPricing.some(p => p.withoutLeader.onRequest)).toBe(false)
  })
})

describe('the guide is never counted in a vehicle', () => {
  const routes: RateOption[] = [
    { id: 'r1__small', name: 'Small', rateEur: 100, rateNonEur: 100, capacity_min: 1, capacity_max: 3 },
    { id: 'r1__large', name: 'Large', rateEur: 200, rateNonEur: 200, capacity_min: 4, capacity_max: 7 },
  ]
  it('on the B2B sheet; a tour leader still is', () => {
    const days = day(routes[0])
    const costs = gridSheetCosts(days, config({ pax: 3, guideMode: 'throughout' }), buildTransportTierIndex(routes))
    expect(costs.find(c => c.pax === 3)!.totalCost).toBe(100)
    const at3 = calculatePaxRange(days, config({ pax: 3 }), buildTransportTierIndex(routes)).paxPricing.find(p => p.numPax === 3)!
    expect(at3.withLeader.totalCost).toBe(200)
    expect(calculateGrandTotals(days, config({ pax: 3 })).totalCost).toBeCloseTo(100, 1)
  })
})
