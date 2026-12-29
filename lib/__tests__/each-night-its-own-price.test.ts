import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, createMockClient } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { repriceGridDays, repriceWarnings } from '@/lib/pricing/grid-reprice'
import { calculateGrandTotals, calculatePaxRange, buildTransportTierIndex } from '@/app/pricing-grid/lib/calculator'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from '@/app/pricing-grid/lib/throughout-guide'
import { hydrateDayRates } from '@/app/pricing-grid/lib/hydrate-rates'
import { optionItems } from '@/app/pricing-grid/lib/option-item'
import type { AllRates, GridConfig, GridDay, RateOption } from '@/app/pricing-grid/types'

// Each hotel and ship night costs what the period covering THAT night says,
// not the one covering the trip's first day. Every name here is made up.

const period = (name: string, from: string, to: string, ppd: number, supp: number, guide = 0) => ({
  name, from, to,
  rates: { ppd_eur: ppd, single_supplement_eur: supp, triple_reduction_eur: 0, ppd_non_eur: ppd + 5, single_supplement_non_eur: supp, triple_reduction_non_eur: 0, guide_rate_eur: guide },
})
const hotel = (over: Record<string, unknown> = {}) => ({
  id: 'h1', property_name: 'Hotel Test', city: 'Cairo', tier: 'standard', board_basis: 'BB', is_active: true,
  seasons: [period('Winter', '2027-01-01', '2027-04-30', 100, 40, 20), period('Summer', '2027-05-01', '2027-08-31', 70, 25, 15)], ...over,
})
const ship = (over: Record<string, unknown> = {}) => ({
  id: 's1', ship_name: 'MS Test', tier: 'standard', cabin_type: 'standard', embark_city: 'Luxor', disembark_city: 'Aswan', duration_nights: [3], is_active: true,
  seasons: [period('Winter', '2027-01-01', '2027-04-30', 120, 60, 30), period('Summer', '2027-05-01', '2027-08-31', 90, 50, 25)], ...over,
})
const START = '2027-04-29' // Days 1 and 2 are in Winter, day 3 on in Summer.

async function ratesFor(startDate: string | null, tables: Record<string, unknown[]> = {}): Promise<AllRates> {
  setMockTables({ accommodation_rates: [hotel()], nile_cruises: [ship()], ...tables } as never)
  return await loadGridRates(createMockClient(), 'test-tenant', { tier: 'standard', startDate }) as unknown as AllRates
}
const slot = (slotId: string, items: GridDay['slots'][number]['selectedItems'] = []) => ({ slotId, selectedItems: items, customAmount: 0 })
const nights = (slotId: 'accommodation' | 'cruise', opt: RateOption, n: number): GridDay[] => Array.from({ length: n }, (_, i) => ({
  id: `d${i + 1}`, dayNumber: i + 1, title: '', city: 'Cairo', description: '', isExpanded: false, slots: [slot(slotId, optionItems(slotId, opt))],
}))
const config = (over: Partial<GridConfig> = {}) => ({ pax: 2, passport: 'eu', withGuide: true, marginPercent: 0, currency: 'EUR', startDate: START, ...over }) as GridConfig
const bed = (days: GridDay[]) => days.map(d => d.slots[0].selectedItems[0].rateEur)
const supplement = (days: GridDay[]) => days.map(d => d.slots[0].selectedItems[1]?.rateEur ?? null)
const lists = (r: AllRates) => r as unknown as Record<string, RateOption[]>

beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

describe('the Quote Builder', () => {
  it('a hotel stay across two periods: each night, its supplement and the guide’s bed at its own', async () => {
    const rates = await ratesFor(START)
    const days = repriceGridDays(nights('accommodation', rates.accommodation[0], 4), lists(rates), START).days
    expect(bed(days)).toEqual([100, 100, 70, 70])
    expect(supplement(days)).toEqual([40, 40, 25, 25])
    const guide = computeThroughoutGuideExtras(days, config({ guideMode: 'throughout' }), buildGuideRateIndex(rates, { days, startDate: START }))
    expect(guide.extras.filter(e => e.kind === 'bed').map(e => e.amountEur)).toEqual([20, 20, 15, 15])
  })

  it('a ship across two periods', async () => {
    const rates = await ratesFor(START)
    expect(bed(repriceGridDays(nights('cruise', rates.cruise[0], 3), lists(rates), START).days)).toEqual([120, 120, 90])
  })

  it('the short period inside a long one wins on its own nights only', async () => {
    const rates = await ratesFor('2027-02-01', { accommodation_rates: [hotel({ seasons: [period('Winter', '2027-01-01', '2027-04-30', 100, 40), period('Feast', '2027-02-02', '2027-02-03', 150, 60)] })] })
    expect(bed(repriceGridDays(nights('accommodation', rates.accommodation[0], 4), lists(rates), '2027-02-01').days)).toEqual([100, 150, 150, 100])
  })

  it.each(['standard', 'deluxe'])('a night no period covers has no price, at any level (%s), and the save says so', async tier => {
    const rates = await ratesFor('2027-08-30', { accommodation_rates: [hotel({ tier })] })
    const opt = [...rates.accommodation, ...(rates.accommodation_other_tiers ?? [])][0]
    const r = repriceGridDays(nights('accommodation', opt, 3), lists(rates), '2027-08-30')
    expect(bed(r.days)).toEqual([70, 70, 0])
    expect(r.unpriced).toMatchObject([{ dayNumber: 3, date: '2027-09-01' }])
    expect(repriceWarnings(r.repriced, r.kept, 'eu', r.unpriced)[0]).toMatch(/2027-09-01.*cannot be sent/)
  })

  it('a ship priced for one departure covers that whole sailing, and no other', async () => {
    const one = { nile_cruises: [ship({ seasons: [period('Quoted departure', '2027-01-26', '2027-01-26', 200, 80)] })] }
    const rates = await ratesFor('2027-01-25', one)
    const r = repriceGridDays(nights('cruise', rates.cruise[0], 5), lists(rates), '2027-01-25')
    expect(bed(r.days)).toEqual([0, 200, 200, 200, 0])
  })

  it('a trip with no date keeps the first period on every night', async () => {
    const rates = await ratesFor(null)
    expect(bed(repriceGridDays(nights('accommodation', rates.accommodation[0], 3), lists(rates), null).days)).toEqual([100, 100, 100])
  })

  it('the screen shows the prices the save stores', async () => {
    const rates = await ratesFor(START)
    const picked = nights('accommodation', rates.accommodation[0], 4)
    const shown = hydrateDayRates(picked, rates, 'all', START).days
    expect(shown.map(d => d.slots)).toEqual(repriceGridDays(picked, lists(rates), START).days.map(d => d.slots))
  })

  it('says where a stay has two prices, and which night has none', async () => {
    const { stayNotes } = await import('@/app/pricing-grid/lib/stay-periods')
    const rates = await ratesFor(START)
    const crossing = stayNotes(nights('accommodation', rates.accommodation[0], 4), rates, START, 'eu').crossing
    expect(crossing).toMatchObject([{ parts: [{ days: [1, 2], price: 100, period: 'Winter' }, { days: [3, 4], price: 70, period: 'Summer' }] }])
    expect(stayNotes(nights('accommodation', rates.accommodation[0], 2), rates, '2027-08-31', 'eu')).toMatchObject({ crossing: [], gaps: [{ days: [2], dates: ['2027-09-01'] }] })
  })

  it('a day taken out moves the later nights to their new date', async () => {
    const { priceNights } = await import('@/app/pricing-grid/lib/hydrate-rates')
    const rates = await ratesFor(START)
    const four = hydrateDayRates(nights('accommodation', rates.accommodation[0], 4), rates, 'all', START).days
    const left = four.slice(1).map((d, i) => ({ ...d, dayNumber: i + 1 }))
    expect(bed(left)).toEqual([100, 70, 70])
    expect(bed(priceNights(left, rates, START, 1))).toEqual([100, 100, 70])
  })
})

describe('one guest on a ship', () => {
  it('pays the ship’s single supplement; two in a cabin do not', async () => {
    const rates = await ratesFor(START)
    const days = repriceGridDays(nights('cruise', rates.cruise[0], 3), lists(rates), START).days
    expect(calculateGrandTotals(days, config({ pax: 1 })).totalCost).toBe(120 + 120 + 90 + 60 + 60 + 50)
    expect(calculateGrandTotals(days, config({ pax: 2 })).totalCost).toBe(2 * (120 + 120 + 90))
  })

  it('the partner price list shows it apart', async () => {
    const rates = await ratesFor(START)
    const days = repriceGridDays(nights('cruise', rates.cruise[0], 3), lists(rates), START).days
    const sheet = calculatePaxRange(days, config(), buildTransportTierIndex([]))
    expect(sheet.singleSupplement).toBe(170)
    // Not inside the price for two sharing.
    expect(calculateGrandTotals(days, config({ pax: 2 })).totalCost).toBe(660)
  })

  it('a saved trip without it takes it back when it is opened', async () => {
    const rates = await ratesFor(START)
    const saved = nights('cruise', rates.cruise[0], 1).map(d => ({ ...d, slots: [{ ...d.slots[0], selectedItems: d.slots[0].selectedItems.slice(0, 1) }] }))
    expect(supplement(hydrateDayRates(saved, rates, 'missing', START).days)).toEqual([60])
  })
})

describe('the tour calculator', () => {
  const N = { breakfast: 'none', lunch: 'none', dinner: 'none' }
  const S = { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: false }
  const at = (day: number, city: string, accommodation_type: string) => ({ day, title: city, city, meals: N, accommodation_type, services: S })
  const TOUR = [at(1, 'Cairo', 'hotel'), at(2, 'Cairo', 'hotel'), at(3, 'Cairo', 'hotel'), at(4, 'Luxor', 'cruise'), at(5, 'Edfu', 'cruise'), at(6, 'Aswan', 'cruise')]
  async function price(travelDate: string | undefined, tables: Record<string, unknown[]> = {}) {
    const t = fullRateTables() as Record<string, unknown[]>
    t.tour_templates = [{ ...cairoTemplateRow, itinerary: TOUR, duration_days: 6, tour_type: 'multi_day' }]
    Object.assign(t, { accommodation_rates: [hotel()], nile_cruises: [ship()] }, tables)
    setMockTables(t as never)
    return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, marginPercent: 0, travelDate } as never)
  }
  const stayLines = (r: Awaited<ReturnType<typeof price>>) => r.services.filter(s => /^Hotel - |^Nile Cruise/.test(s.serviceName)).map(s => [s.dayNumber, s.quantity, s.unitCost])
  const stayHoles = (r: Awaited<ReturnType<typeof price>>) => r.holes.filter(h => h.kind === 'hotel' || h.kind === 'cruise').map(h => h.message)

  it('hotel nights and ship nights each at their own date', async () => {
    const hotelCross = await price('2027-04-30')
    expect(stayLines(hotelCross)).toEqual([[1, 1, 100], [2, 1, 70], [3, 1, 70], [4, 3, 90]])
    expect(hotelCross.singleSupplement).toBe(40 + 25 + 25 + 150)
    const shipCross = await price('2027-04-26')
    expect(stayLines(shipCross)).toEqual([[1, 1, 100], [2, 1, 100], [3, 1, 100], [4, 2, 120], [6, 1, 90]])
    expect(shipCross.singleSupplement).toBe(120 + 170)
  })

  it('a night no period covers is a gap naming its date, never the first night’s price', async () => {
    const r = await price('2027-08-31')
    expect(stayLines(r)).toEqual([[1, 1, 70]])
    for (const date of ['2027-09-01', '2027-09-02', '2027-09-03']) expect(stayHoles(r).join(' ')).toContain(`none covers ${date}`)
  })

  it('a first day outside the periods does not lose the nights inside them', async () => {
    const r = await price('2027-04-29', { nile_cruises: [ship({ seasons: [period('Summer', '2027-05-01', '2027-08-31', 90, 50)] })] })
    expect(stayLines(r)).toContainEqual([4, 3, 90])
    expect(stayHoles(r)).toEqual([])
  })

  it('with no travel date it reads the rates as before', async () => {
    const base = { ppd_eur: 88, single_supplement_eur: 11, triple_reduction_eur: 0 }
    const r = await price(undefined, { accommodation_rates: [hotel(base)], nile_cruises: [ship(base)] })
    expect(stayLines(r)).toEqual([[1, 1, 88], [2, 1, 88], [3, 1, 88], [4, 3, 88]])
  })
})
