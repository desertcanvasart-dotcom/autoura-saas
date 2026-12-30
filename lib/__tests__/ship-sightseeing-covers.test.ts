// Owner, 2026-12-30: a ship marked "sightseeing included" covers the tickets,
// the transport and the guide. Before, the mark was a note and all three were
// charged on top of the ship, in the tour engine and in the Quote Builder.
import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { isSightseeingCar, shipCoversMessage } from '@/lib/pricing/ship-sightseeing'
import { chargedBesideShip, coverNewShips, coverShipDays, coveringShip } from '@/app/pricing-grid/lib/ship-covers'
import { checkRequest } from '@/lib/requests/checklist'
import { SLOT_DEFINITIONS, type AllRates, type GridDay, type SelectedItem } from '@/app/pricing-grid/types'

const N = { breakfast: 'none', lunch: 'none', dinner: 'none' }
const S = { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: false }
const SEES = { ...S, guide_required: true }
const TRIP = [
  { day: 1, title: 'Cairo', city: 'Cairo', attractions: ['Pyramids of Giza'], meals: N, accommodation_type: 'hotel', services: SEES },
  { day: 2, title: 'Aboard', city: 'Cairo', attractions: ['Egyptian Museum'], meals: N, accommodation_type: 'cruise', services: SEES },
  { day: 3, title: 'Landing', city: 'Cairo', attractions: ['Pyramids of Giza'], meals: N, accommodation_type: 'cruise', services: { ...SEES, airport_arrival: true } },
  { day: 4, title: 'Ashore', city: 'Cairo', attractions: ['Salah El-Din Citadel'], meals: N, accommodation_type: 'none', services: SEES },
]

async function price(included: boolean, over: Record<string, unknown> = {}, itinerary: unknown[] = TRIP) {
  const t = fullRateTables()
  t.tour_templates = [{ ...cairoTemplateRow, itinerary, main_attractions: [], duration_days: itinerary.length, tour_type: 'multi_day' }]
  t.nile_cruises = [{
    id: 'ship1', ship_name: 'MS Test', tier: 'standard', embark_city: 'Cairo', disembark_city: 'Cairo', cabin_type: 'standard',
    ppd_eur: 120, single_supplement_eur: 0, triple_reduction_eur: 0, duration_nights: [2], is_active: true, seasons: null, sightseeing_included: included,
  }]
  t.entrance_fees = [...t.entrance_fees, { id: 'e-citadel', tenant_id: 'test-tenant', attraction_name: 'Salah El-Din Citadel', eur_rate: 9, non_eur_rate: 9, is_active: true }]
  t.transportation_rates = [...t.transportation_rates, ...['Sedan', 'Minivan', 'Van', 'Minibus', 'Bus'].map(vehicle_type => ({
    id: `air-${vehicle_type}`, tenant_id: 'test-tenant', service_type: 'airport_transfer', city: 'Cairo', duration: 'one_way', area: '', vehicle_type, base_rate_eur: 15, base_rate_non_eur: 15, is_active: true,
  }))]
  setMockTables(t)
  return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, marginPercent: 0, ...over } as never)
}
type Result = Awaited<ReturnType<typeof price>>
const on = (r: Result, day: number, source: string) => r.services.filter(s => s.dayNumber === day && s.rateSource === source)

describe('the tour engine', () => {
  beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
  beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

  it('a ship that does not include it: tickets, guide and car are charged aboard', async () => {
    const r = await price(false)
    for (const source of ['entrance_fees', 'guides', 'transportation_rates']) expect(on(r, 2, source).length, source).toBeGreaterThan(0)
  })

  it('a ship that includes it: none of the three aboard, and it says so', async () => {
    const r = await price(true)
    for (const source of ['entrance_fees', 'guides', 'transportation_rates']) expect(on(r, 2, source), source).toEqual([])
    expect(r.warnings).toContain('Day 2: MS Test’s price includes the sightseeing, so the tickets, the guide and the sightseeing car are not charged again.')
  })

  it('days before and after the ship are charged as they were', async () => {
    const [with_, without] = [await price(true), await price(false)]
    for (const day of [1, 4]) for (const source of ['entrance_fees', 'guides', 'transportation_rates']) {
      expect(on(with_, day, source).length, `${day} ${source}`).toBe(on(without, day, source).length)
      expect(on(with_, day, source).length).toBeGreaterThan(0)
    }
  })

  it('the airport transfer to the ship is still charged', async () => {
    const lines = on(await price(true), 3, 'transportation_rates')
    expect(lines).toHaveLength(1)
    expect(lines[0].unitCost).toBe(15)
  })

  it('the operator’s own car list keeps its transfers and loses its day tour', async () => {
    const own = TRIP.map(d => (d.day === 2 ? { ...d, transport_lines: [{ service_type: 'airport_transfer' }, { service_type: 'day_tour' }] } : d))
    // The fixture has no card for a listed line, so each line asked for is a gap naming it.
    const asked = (r: Result) => r.holes.filter(h => h.dayNumber === 2 && /rate for Sedan/.test(h.message)).map(h => h.message.match(/No (.*?) rate/)![1]).sort()
    expect(asked(await price(false, {}, own))).toEqual(['airport transfer', 'day tour'])
    expect(asked(await price(true, {}, own))).toEqual(['airport transfer'])
  })
})

const rates = {
  route: [
    { id: 'air__sedan', name: 'Sedan (1-2 pax) — Airport', rateEur: 10, rateNonEur: 10, service_type: 'airport_transfer', city: 'Luxor' },
    { id: 'tour__sedan', name: 'Sedan (1-2 pax) — West Bank', rateEur: 40, rateNonEur: 40, service_type: 'day_tour', city: 'Luxor' },
    { id: 'town__sedan', name: 'Sedan (1-2 pax) — Karnak', rateEur: 20, rateNonEur: 20, service_type: 'transfer_within_city', city: 'Luxor', covers_sights: ['Karnak Temple'] },
    { id: 'sta__sedan', name: 'Sedan (1-2 pax) — Station', rateEur: 8, rateNonEur: 8, service_type: 'transfer_within_city', city: 'Luxor', covers_sights: [] },
  ],
  cruise: [
    { id: 'all-in', name: 'MS Covers (standard)', rateEur: 200, rateNonEur: 200, sightseeing_included: true },
    { id: 'plain', name: 'MS Plain', rateEur: 100, rateNonEur: 100, sightseeing_included: false },
  ],
  cruise_other_tiers: [{ id: 'all-in-lux', name: 'MS Luxury', rateEur: 300, rateNonEur: 300, sightseeing_included: true }],
} as unknown as AllRates

const pick = (id: string): SelectedItem => ({ rateId: id, name: [...rates.route, ...rates.cruise].find(o => o.id === id)?.name ?? id, rateEur: 5, rateNonEur: 5 })
const day = (n: number, slots: Record<string, string[]>): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city: 'Luxor', description: 'Karnak Temple', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: (slots[def.slotId] ?? []).map(pick), customAmount: 0 })),
})
const ids = (d: GridDay, slotId: string) => d.slots.find(s => s.slotId === slotId)!.selectedItems.map(i => i.rateId)
const FULL = { entrance_fees: ['karnak'], guide: ['g'], route: ['air__sedan', 'tour__sedan', 'town__sedan', 'sta__sedan'], meals: ['m'], experiences: ['balloon'] }

describe('the Quote Builder', () => {
  it('takes off tickets, guide and sightseeing cars; keeps transfers, meals and activities', () => {
    const { days: [d], notes } = coverShipDays([day(1, { ...FULL, cruise: ['all-in'] })], rates)
    expect([ids(d, 'entrance_fees'), ids(d, 'guide')]).toEqual([[], []])
    expect(ids(d, 'route')).toEqual(['air__sedan', 'sta__sedan'])
    expect([ids(d, 'meals'), ids(d, 'experiences'), ids(d, 'cruise')]).toEqual([['m'], ['balloon'], ['all-in']])
    expect(notes).toEqual(['Day 1: MS Covers’s price includes the sightseeing, so the tickets, the guide and the sightseeing car are not charged again.'])
  })

  it('a car booked twice over (two of one vehicle) is known too', () => {
    expect(ids(coverShipDays([day(1, { route: ['tour__sedan-x2'], cruise: ['all-in'] })], rates).days[0], 'route')).toEqual([])
  })

  it('typed amounts for tickets and guide go as well', () => {
    const d = day(1, { cruise: ['all-in'] })
    d.slots = d.slots.map(s => (s.slotId === 'guide' || s.slotId === 'entrance_fees' ? { ...s, customAmount: 30 } : s))
    expect(coverShipDays([d], rates).days[0].slots.filter(s => s.customAmount > 0)).toEqual([])
  })

  it('leaves a plain ship and a day with no ship as they are', () => {
    const days = [day(1, { ...FULL, cruise: ['plain'] }), day(2, FULL)]
    expect(coverShipDays(days, rates)).toEqual({ days, notes: [] })
  })

  it('a ship of another tier counts', () => expect(coveringShip(day(1, { cruise: ['all-in-lux'] }), rates)).toBeTruthy())

  it('only a day whose ship just came: an extra added afterwards stays', () => {
    const before = [day(1, { ...FULL, cruise: ['all-in'] }), day(2, { ...FULL, cruise: ['plain'] })]
    const after = [before[0], day(2, { ...FULL, cruise: ['all-in'] })]
    const { days, notes } = coverNewShips(before, after, rates)
    expect(ids(days[0], 'entrance_fees')).toEqual(['karnak'])
    expect(ids(days[1], 'entrance_fees')).toEqual([])
    expect(notes).toHaveLength(1)
  })

  it('our own guide for the whole trip stays charged', () => {
    const d = day(1, { ...FULL, cruise: ['all-in'] })
    expect(ids(coverShipDays([d], rates, { guideThroughout: true }).days[0], 'guide')).toEqual(['g'])
  })

  it('a saved day that still charges them is pointed out', () => {
    expect(chargedBesideShip(day(1, { ...FULL, cruise: ['all-in'] }), rates).slotIds).toEqual(['entrance_fees', 'guide', 'route'])
    expect(chargedBesideShip(day(1, { route: ['air__sedan'], cruise: ['all-in'] }), rates).slotIds).toEqual([])
  })

  it('the customer’s list: a guide and a visit in the ship’s price are not missing', () => {
    const days = [day(1, { cruise: ['all-in'] })]
    const items = [{ kind: 'guide', label: 'Guide', names: [] }, { kind: 'stop', label: 'Karnak', names: ['Karnak Temple'] }] as never
    const trip = { days, withGuide: true, airportLegs: () => 0, tickets: ['Karnak Temple'] }
    expect(checkRequest(items, trip).map(i => i.status)).toEqual(['open', 'check'])
    expect(checkRequest(items, { ...trip, shipCovers: d => !!coveringShip(d, rates) }).map(i => i.status)).toEqual(['included', 'included'])
  })
})

describe('which cars are for visits', () => {
  it.each([['day_tour', true], ['half_day', true], ['intercity_day_trip', true], ['airport_transfer', false], ['intercity_dropoff', false], ['transfer_within_city', false], [undefined, false]] as const)(
    '%s → %s', (type, is) => expect(isSightseeingCar(type)).toBe(is))
  it('one word reads as one', () => expect(shipCoversMessage('MS X', ['the guide'])).toContain('so the guide is not charged'))
})
