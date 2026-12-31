import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, createMockClient } from './_mock-supabase'
import { TEMPLATE_ID, cairoTemplateRow, fullRateTables } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { repriceGridDays } from '@/lib/pricing/grid-reprice'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { repickVehicles } from '@/app/pricing-grid/lib/option-filters'
import { optionItems } from '@/app/pricing-grid/lib/option-item'
import { followTips } from '@/app/pricing-grid/lib/day-tips'
import type { AllRates, GridConfig, GridDay, RateOption } from '@/app/pricing-grid/types'

// The tour calculator and the Quote Builder price the same trip from the same
// rates. Same rules, same cost. Every name and figure here is made up.

const period = (name: string, from: string, to: string, ppd: number, supp: number) => ({
  name, from, to,
  rates: { ppd_eur: ppd, single_supplement_eur: supp, triple_reduction_eur: 0, ppd_non_eur: ppd + 5, single_supplement_non_eur: supp, triple_reduction_non_eur: 0, guide_rate_eur: 0 },
})
const car = (id: string, vehicle: string, min: number, max: number, price: number) => ({
  id, service_type: 'day_tour', city: 'Cairo', origin_city: 'Cairo', destination_city: 'Cairo', route_name: 'Test Route', vehicle_type: vehicle,
  capacity_min: min, capacity_max: max, base_rate_eur: price, base_rate_non_eur: price, is_active: true, created_at: `2027-01-0${id.slice(-1)}`,
})
const TABLES = () => ({
  ...fullRateTables(),
  accommodation_rates: [{ id: 'h1', property_name: 'Hotel Test', city: 'Cairo', tier: 'standard', board_basis: 'BB', is_active: true, seasons: [period('Winter', '2027-01-01', '2027-04-30', 100, 40), period('Summer', '2027-05-01', '2027-08-31', 70, 25)] }],
  nile_cruises: [{ id: 's1', ship_name: 'MS Test', tier: 'standard', cabin_type: 'standard', embark_city: 'Luxor', disembark_city: 'Aswan', duration_nights: [4], is_active: true, seasons: [period('Winter', '2027-01-01', '2027-08-31', 120, 60)] }],
  transportation_rates: [car('c1', 'Sedan', 1, 2, 50), car('c2', 'Minivan', 3, 6, 100), car('c3', 'Van', 7, 12, 150), car('c4', 'Minibus', 13, 20, 200), car('c5', 'Bus', 21, 30, 250)],
  guides: [{ id: 'g1', name: 'Test Guide', daily_rate: 60, languages: ['English'], tier: 'standard', is_active: true }],
  guide_rates: [{ id: 'g1', guide_language: 'English', guide_type: 'Egyptologist', base_rate_eur: 60, base_rate_non_eur: 60, daily_rate_eur: 60, city: 'Cairo', tour_duration: 'full_day', is_active: true }],
  tipping_rates: [{ id: 'tip-d', role_type: 'driver', context: 'day_tour', rate_unit: 'per_day', rate_eur: 10, is_active: true }],
  meal_rates: [], airport_staff_rates: [], hotel_staff_rates: [],
})

const N = { breakfast: 'none', lunch: 'none', dinner: 'none' }
const S = { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: false }
type Stay = 'hotel' | 'cruise' | 'none'

/** The tour calculator's cost for the group, and whether it is complete. */
async function tour(days: Array<{ city: string; stay: Stay; out?: boolean }>, pax: number, travelDate: string, eu = true) {
  setMockTables({ ...TABLES(), tour_templates: [{ ...cairoTemplateRow, duration_days: days.length, itinerary: days.map((d, i) => ({
    day: i + 1, title: `Day ${i + 1}`, city: d.city, meals: N, accommodation_type: d.stay, attractions: d.out ? ['Pyramids of Giza'] : [],
    services: { ...S, guide_required: !!d.out }, ...(d.out ? { transport_lines: [{ service_type: 'day_tour' }] } : {}),
  })) }] } as never)
  const r = await calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: eu, marginPercent: 0, language: 'English', requestedPax: pax, travelDate } as never)
  const at = r.paxPricing.find(p => p.numPax === pax)!.withoutLeader
  return { cost: at.totalCost, onRequest: !!at.onRequest, apart: r.singleSupplement }
}

/** The Quote Builder's, with the same things picked. */
async function grid(days: Array<{ city: string; stay: Stay; out?: boolean }>, pax: number, startDate: string, eu = true) {
  setMockTables(TABLES() as never)
  const r = await loadGridRates(createMockClient(), 'test-tenant', { tier: 'standard', startDate }) as unknown as AllRates
  const pick = (slotId: string, o: RateOption | undefined) => ({ slotId, customAmount: 0, selectedItems: o ? optionItems(slotId, o) : [] })
  const blank = days.map((d, i): GridDay => ({
    id: `d${i + 1}`, dayNumber: i + 1, title: '', city: d.city, description: '', isExpanded: false,
    slots: [
      pick('accommodation', d.stay === 'hotel' ? r.accommodation[0] : undefined), pick('cruise', d.stay === 'cruise' ? r.cruise[0] : undefined),
      pick('route', d.out ? r.route[0] : undefined), pick('guide', d.out ? r.guide[0] : undefined),
      pick('entrance_fees', d.out ? r.entrance_fees.find(e => e.name.includes('Pyramids')) : undefined), pick('tipping', undefined),
      { slotId: 'water', customAmount: 0, selectedItems: d.out ? [{ rateId: 'water-standard', name: 'Water', rateEur: 2, rateNonEur: 2 }] : [] },
    ],
  }))
  const seated = repickVehicles(blank, r.route, pax)
  const tipped = followTips(seated.map(d => ({ ...d, slots: d.slots.map(s => ({ ...s, selectedItems: [] })) })), seated, r, 'English')
  const priced = repriceGridDays(tipped, r as unknown as Record<string, RateOption[]>, startDate).days
  const config = { pax, passport: eu ? 'eu' : 'non_eu', withGuide: true, marginPercent: 0, currency: 'EUR', startDate } as GridConfig
  return { cost: calculateGrandTotals(priced, config).totalCost, onRequest: priced.some(d => d.slots.some(s => s.selectedItems.some(i => i.rateId.endsWith('__no-vehicle')))) }
}

beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

/** The Quote Builder rounds the price per person to the cent, then multiplies. */
const sameButCents = (got: number, want: number, pax: number) => expect(Math.abs(got - want)).toBeLessThanOrEqual(0.005 * pax + 1e-9)

const CRUISE = ['Luxor', 'Luxor', 'Edfu', 'Aswan'].map(city => ({ city, stay: 'cruise' as Stay }))
const HOTEL = [1, 2].map(() => ({ city: 'Cairo', stay: 'hotel' as Stay }))
const OUT = [{ city: 'Cairo', stay: 'none' as Stay, out: true }]

describe('the same trip costs the same in both calculators', () => {
  it.each([
    ['two on the cruise do not', CRUISE, 2, '2027-02-01', true, 2 * 4 * 120],
    ['two guests, Cairo hotel only', HOTEL, 2, '2027-02-01', true, 2 * 2 * 100],
    ['non-EU guests', HOTEL, 2, '2027-02-01', false, 2 * 2 * 105],
    ['a stay across two hotel periods', HOTEL, 2, '2027-04-30', true, 2 * (100 + 70)],
    ['3 guests with a car and guide', OUT, 3, '2027-02-01', true, 100 + 60 + 10 + 3 * 22],
    ['6 guests, exactly the minivan', OUT, 6, '2027-02-01', true, 100 + 60 + 10 + 6 * 22],
    ['7 guests, one over it', OUT, 7, '2027-02-01', true, 150 + 60 + 10 + 7 * 22],
    ['8 guests with a car and guide', OUT, 8, '2027-02-01', true, 150 + 60 + 10 + 8 * 22],
    ['30 guests, exactly the largest vehicle', OUT, 30, '2027-02-01', true, 250 + 60 + 10 + 30 * 22],
  ])('%s', async (_name, days, pax, date, eu, cost) => {
    const [a, b] = [await tour(days, pax, date, eu), await grid(days, pax, date, eu)]
    expect(a.cost).toBe(cost)
    sameButCents(b.cost, cost, pax)
    expect([a.onRequest, b.onRequest]).toEqual([false, false])
  })

  it('31 guests, one over the largest vehicle: neither prices the transport by itself', async () => {
    const [a, b] = [await tour(OUT, 31, '2027-02-01'), await grid(OUT, 31, '2027-02-01')]
    expect([a.onRequest, b.onRequest]).toEqual([true, true])
    expect(a.cost).toBe(60 + 10 + 31 * 22)
    sameButCents(b.cost, 60 + 10 + 31 * 22, 31)
  })

  // A known difference: the tour calculator makes partner price lists, so it
  // shows the supplement on its own line and leaves it out of the total.
  it('one guest on a 4-night cruise: the same supplement, inside the Quote Builder\'s total and beside the tour calculator\'s', async () => {
    const [a, b] = [await tour(CRUISE, 1, '2027-02-01'), await grid(CRUISE, 1, '2027-02-01')]
    expect(a).toMatchObject({ cost: 4 * 120, apart: 4 * 60 })
    expect(b.cost).toBe(4 * (120 + 60))
  })
})
