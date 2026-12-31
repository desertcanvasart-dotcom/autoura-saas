import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, createMockClient } from './_mock-supabase'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { tipLinesForTour, type DayOccasions } from '@/lib/pricing/tipping'
import { shipsWithNoSinglePrice } from '@/lib/pricing/single-price'
import { vehicleChanges, type TransportLine } from '@/lib/bookings/added-travellers-transport'
import { tipsForDays } from '@/app/pricing-grid/lib/day-tips'
import type { AllRates, GridDay, RateOption } from '@/app/pricing-grid/types'

// Every name and figure here is made up.

beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

const car = (id: string, vehicle: string, min: number, max: number, price: number) => ({
  id, service_type: 'day_tour', city: 'Cairo', origin_city: 'Cairo', destination_city: 'Cairo', route_name: 'Test Route', vehicle_type: vehicle,
  capacity_min: min, capacity_max: max, base_rate_eur: price, base_rate_non_eur: price, is_active: true, created_at: `2027-01-0${id.slice(-1)}`,
})
const DRIVER = { id: 'tip-d', role_type: 'driver', context: 'day_tour', rate_unit: 'per_day', rate_eur: 10, is_active: true }
const GUIDE = { id: 'tip-g', role_type: 'guide', context: 'day_tour', rate_unit: 'per_day', rate_eur: 7, is_active: true }
async function gridRates(): Promise<AllRates> {
  setMockTables({ transportation_rates: [car('c1', 'hiace', 3, 8, 100), car('c2', 'coaster', 9, 12, 150)], tipping_rates: [DRIVER, GUIDE] } as never)
  return await loadGridRates(createMockClient(), 'test-tenant', { tier: 'standard', startDate: null }) as unknown as AllRates
}

describe('a driver to tip for every vehicle', () => {
  const day = (vehicles?: number): DayOccasions => ({ day: 1, sightseeing: 'full', restaurantMeals: 0, transfers: 0, airportServices: 0, hotelServices: 0, night: null, vehicles })
  const of = (vehicles?: number) => Object.fromEntries(tipLinesForTour([DRIVER, GUIDE], [day(vehicles)]).lines.map(l => [l.role, l.quantity]))

  it('two vans, two drivers, one guide; one van as before', () => {
    expect(of(2)).toEqual({ driver: 2, guide: 1 })
    expect(of(1)).toEqual({ driver: 1, guide: 1 })
    expect(of()).toEqual({ driver: 1, guide: 1 })
  })

  it('the Quote Builder counts the vehicles staff chose', async () => {
    const r = await gridRates()
    const van = r.route.find(o => o.name.startsWith('Hiace'))!
    const tips = (rateId: string) => tipsForDays([{
      id: 'd1', dayNumber: 1, title: '', city: 'Cairo', description: '', isExpanded: false,
      slots: [{ slotId: 'route', selectedItems: [{ rateId, name: '', rateEur: 0, rateNonEur: 0 }], customAmount: 0 },
        { slotId: 'guide', selectedItems: [{ rateId: 'g', name: 'G', rateEur: 1, rateNonEur: 1 }], customAmount: 0 }],
    }] as GridDay[], r).get('d1')!.filter(t => t.tipRole === 'driver').length
    expect(tips(van.id)).toBe(1)
    expect(tips(`${van.id}-x2`)).toBe(2)
  })
})

describe('one guest alone on a ship with no single price', () => {
  const trip = (items: Array<Partial<RateOption> & { rateId: string }>, customAmount = 0) =>
    [3, 4].map(dayNumber => ({ dayNumber, slots: [{ slotId: 'cruise', customAmount, selectedItems: items }] }))
  const bed = { rateId: 's1', name: 'MS Test (4N, Standard)', rateEur: 90, rateNonEur: 90 }

  it('is said once, with its days; a supplement, two guests or a typed price say nothing', () => {
    expect(shipsWithNoSinglePrice(trip([bed]), 1)).toEqual([expect.stringMatching(/^MS Test has no single supplement for days 3, 4/)])
    expect(shipsWithNoSinglePrice(trip([bed, { rateId: 's1_supp', name: 'Single Supplement', rateEur: 40, rateNonEur: 40 }]), 1)).toEqual([])
    expect(shipsWithNoSinglePrice(trip([bed]), 2)).toEqual([])
    expect(shipsWithNoSinglePrice(trip([bed], 300), 1)).toEqual([])
  })
})

describe('travellers added to a booking', () => {
  const line = (o: RateOption, id = 'l1'): TransportLine => ({ id, dayNumber: 2, name: o.name, description: `[pricing-grid:route] ${o.name} |rate_id:${o.id}`, cost: 95 })

  it('a vehicle that still seats everyone keeps its agreed cost; one over is changed', async () => {
    const r = await gridRates()
    const van = r.route.find(o => o.name.startsWith('Hiace'))!, bus = r.route.find(o => o.name.startsWith('Coaster'))!
    expect(vehicleChanges([line(van)], r.route, 8)).toEqual([])
    expect(vehicleChanges([line(van)], r.route, 9)).toEqual([
      { lineId: 'l1', dayNumber: 2, from: van.name, oldCost: 95, to: { rateId: bus.id, name: bus.name, cost: 150 } },
    ])
    // Two vans seat 16.
    expect(vehicleChanges([line({ ...van, id: `${van.id}-x2` })], r.route, 16)).toEqual([])
  })

  it('too many for any one vehicle, or a route no longer in Rates: staff arrange it, no price is made up', async () => {
    const r = await gridRates()
    const van = r.route.find(o => o.name.startsWith('Hiace'))!
    expect(vehicleChanges([line(van)], r.route, 13)[0].to).toBeNull()
    expect(vehicleChanges([line({ ...van, id: 'gone__hiace' })], r.route, 4)[0].to).toBeNull()
  })

  it('other lines are never looked at', () => {
    expect(vehicleChanges([{ id: 'x', dayNumber: 1, name: 'Hotel', description: '[pricing-grid:accommodation] Hotel', cost: 5 }], [], 9)).toEqual([])
  })
})
