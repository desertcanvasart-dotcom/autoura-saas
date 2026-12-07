import { describe, it, expect } from 'vitest'
import { fillCruiseDayCars, cruiseDayCar, isAboard } from '@/app/pricing-grid/lib/cruise-day-car'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay, type SelectedItem } from '@/app/pricing-grid/types'

// A day aboard in Luxor or Aswan gets the city route naming its sights,
// in the Pricing Grid (Travel2Egypt's routes, 2026-12-06).
const car = (id: string, city: string, route_name: string, rate: number, extra: Record<string, unknown> = {}) => [
  { id: `${id}__sedan`, name: `Sedan (1-2 pax) — ${route_name}`, rateEur: rate, rateNonEur: rate, service_type: 'transfer_within_city', city, origin_city: city, destination_city: city, capacity_min: 1, capacity_max: 2, route_name, default_area: true, ...extra },
  { id: `${id}__hiace`, name: `Hiace (3-7 pax) — ${route_name}`, rateEur: rate + 10, rateNonEur: rate + 10, service_type: 'transfer_within_city', city, origin_city: city, destination_city: city, capacity_min: 3, capacity_max: 7, route_name, default_area: true, ...extra },
]
const rates = {
  route: [
    ...car('kl', 'Luxor', 'Hotel → Karnak + Luxor Temples → Hotel', 45),
    ...car('kl-s', 'Luxor', 'Hotel → Karnak + Luxor Temples → Hotel (South City)', 50, { default_area: false }),
    ...car('k', 'Luxor', 'Hotel → Karnak Temple → Hotel', 30),
    ...car('wb', 'Luxor', 'Hotel → West Bank → Hotel', 40),
    ...car('ph', 'Aswan', 'Hotel → Philae Temple → Hotel', 35),
  ],
  entrance_fees: [
    { id: 'f-k', name: 'Karnak Temple', rateEur: 20, rateNonEur: 20, city: 'Luxor' },
    { id: 'f-l', name: 'Luxor Temple', rateEur: 15, rateNonEur: 15, city: 'Luxor' },
    { id: 'f-v', name: 'Valley Of Kings', rateEur: 25, rateNonEur: 25, city: 'Luxor' },
    { id: 'f-ko', name: 'Kom Ombo Temple', rateEur: 10, rateNonEur: 10, city: 'Kom Ombo' },
  ],
  guide: [{ id: 'g', name: 'English (Egyptologist)', rateEur: 40, rateNonEur: 40, city: 'Luxor' }],
  cruise: [{ id: 'c1', name: 'M/S Example', rateEur: 100, rateNonEur: 100 }],
  meals: [], accommodation: [], airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [], flights: [],
} as unknown as AllRates

const picked = (id: string): SelectedItem => ({ rateId: id, name: id, rateEur: 0, rateNonEur: 0 })
const day = (n: number, city: string, slots: Record<string, string[]>, over: Partial<GridDay> = {}): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city, description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: (slots[def.slotId] ?? []).map(picked), customAmount: 0 })),
  ...over,
})
const route = (d: GridDay) => d.slots.find(s => s.slotId === 'route')!.selectedItems.map(i => i.rateId)

describe('after the AI parse: days aboard get their car', () => {
  const days = [
    day(1, 'Luxor', { cruise: ['c1'], entrance_fees: ['f-k', 'f-l'] }),
    day(2, 'Luxor', { cruise: ['c1'], entrance_fees: ['f-v'] }),
    day(3, 'Kom Ombo', { cruise: ['c1'], entrance_fees: ['f-ko'] }),
    day(4, 'Luxor', { entrance_fees: ['f-k'] }),
    day(5, 'Luxor', { cruise: ['c1'], entrance_fees: ['f-k'], route: ['k__sedan'] }),
  ]
  const { days: out, notes } = fillCruiseDayCars(days, rates, 2)

  it('Karnak + Luxor Temple aboard → that route, sedan for two, default area', () => expect(route(out[0])).toEqual(['kl__sedan']))
  it('the Valley of the Kings → the West Bank route', () => expect(route(out[1])).toEqual(['wb__sedan']))
  it('Kom Ombo aboard: no car — the ship docks at the temple', () => expect(route(out[2])).toEqual([]))
  it('the day after the last night aboard, in port: its car too', () => expect(route(out[3])).toEqual(['k__sedan']))
  it("the operator's own pick stays", () => expect(route(out[4])).toEqual(['k__sedan']))
  it('each car is named for the operator', () => expect(notes).toEqual([
    'Day 1: car aboard in Luxor: Hotel → Karnak + Luxor Temples → Hotel',
    'Day 2: car aboard in Luxor: Hotel → West Bank → Hotel',
    'Day 4: car on leaving the ship in Luxor: Hotel → Karnak Temple → Hotel',
  ]))
  it('a bigger group takes the bigger vehicle', () => expect(route(fillCruiseDayCars([days[0]], rates, 5).days[0])).toEqual(['kl__hiace']))
})

describe('a cruise-day block', () => {
  const block: GridBlock = {
    code: 'LXR-CRUISE-EAST', name: 'Luxor East Bank aboard', shorthand: [], day_type: 'cruise', city: 'Luxor', to_city: null,
    night: 'same', night_place: null, attractions: ['Karnak Temple', 'Luxor Temple'], photo_stops: [], guide: 'egyptologist',
    meals: { breakfast: { included: true, venue: 'ship' }, lunch: { included: true, venue: 'ship' }, dinner: { included: true, venue: 'ship' } },
    transport: null, assistance: [], optional_extras: [], description: null, notes: null, source: null,
    attraction_checks: [{ name: 'Karnak Temple', ok: true, fees: ['Karnak Temple'] }, { name: 'Luxor Temple', ok: true, fees: ['Luxor Temple'] }],
  } as GridBlock
  it('takes the city route naming its sights', () => {
    const { day: d, toPick } = applyBlockToGridDay(day(2, '', {}), block, rates, 2)
    expect(route(d)).toEqual(['kl__sedan'])
    expect(toPick).not.toContain('Car aboard in Luxor')
  })
  it('at Kom Ombo: no car and nothing to pick', () => {
    const { day: d, toPick } = applyBlockToGridDay(day(3, '', {}), { ...block, city: 'Kom Ombo', attractions: ['Kom Ombo Temple'], attraction_checks: [] }, rates, 2)
    expect(route(d)).toEqual([])
    expect(toPick.some(t => /Car aboard/.test(t))).toBe(false)
  })
  it('no route at all in the city: listed for the operator', () => {
    const { toPick } = applyBlockToGridDay(day(2, '', {}), block, { ...rates, route: [] } as unknown as AllRates, 2)
    expect(toPick).toContain('Car aboard in Luxor')
  })
})

describe('the day the party leaves the ship', () => {
  const airport = { id: 'ap__sedan', name: 'Sedan — Airport ↔ Hotel', rateEur: 20, rateNonEur: 20, service_type: 'airport_transfer', city: 'Luxor', origin_city: 'Luxor', destination_city: 'Luxor', capacity_min: 1, capacity_max: 2, route_name: 'Airport ↔ Hotel', default_area: true }
  const withAirport = { ...rates, route: [...rates.route, airport] } as unknown as AllRates
  const aboard = day(1, 'Kom Ombo', { cruise: ['c1'] })
  const block = {
    code: 'CRZ-DISEMBARK-LXR-WB', name: 'Disembark Luxor, West Bank & airport', shorthand: [], day_type: 'departure', city: 'Luxor', to_city: null,
    night: 'none', night_place: null, attractions: ['Valley Of Kings'], photo_stops: [], guide: 'egyptologist', meals: {},
    transport: 'shore excursion + transfer to Luxor airport', assistance: ['leaving assist', 'airport departure'], optional_extras: [], description: null, notes: null, source: null,
  } as unknown as GridBlock

  it('block: the West Bank car and the airport transfer', () => {
    expect(route(applyBlockToGridDay(day(2, '', {}), block, withAirport, 2).day)).toEqual(['wb__sedan', 'ap__sedan'])
  })
  it('block: no sights, the airport transfer alone; a departure not from a ship is unchanged', () => {
    expect(route(applyBlockToGridDay(day(2, '', {}), { ...block, attractions: [] }, withAirport, 2).day)).toEqual(['ap__sedan'])
    expect(route(applyBlockToGridDay(day(2, '', {}), { ...block, assistance: ['airport departure'] }, withAirport, 2).day)).toEqual(['ap__sedan'])
  })
  it('block: no route in the city, listed for the operator', () => {
    expect(applyBlockToGridDay(day(2, '', {}), block, { ...rates, route: [airport] } as unknown as AllRates, 2).toPick).toContain('Sightseeing car in Luxor')
  })
  it('parse: the car beside the airport transfer', () => {
    const { days: out, notes } = fillCruiseDayCars([aboard, day(2, 'Luxor', { entrance_fees: ['f-v'], route: ['ap__sedan'] })], withAirport, 2)
    expect(route(out[1])).toEqual(['wb__sedan', 'ap__sedan'])
    expect(notes).toEqual(['Day 2: car on leaving the ship in Luxor: Hotel → West Bank → Hotel'])
  })
  it("parse: the day's own car, a day with no sights, and the day after stay as they are", () => {
    const keep = (d: GridDay, before = aboard) => route(fillCruiseDayCars([before, d], withAirport, 2).days[1])
    expect(keep(day(2, 'Luxor', { entrance_fees: ['f-v'], route: ['k__sedan'] }))).toEqual(['k__sedan'])
    expect(keep(day(2, 'Luxor', { guide: ['g'] }))).toEqual([])
    expect(keep(day(3, 'Luxor', { entrance_fees: ['f-v'] }), day(2, 'Luxor', {}))).toEqual([])
  })
})

describe('edges', () => {
  it('aboard = a cruise picked, or a cruise day type', () => {
    expect(isAboard(day(1, 'Luxor', { cruise: ['c1'] }))).toBe(true)
    expect(isAboard(day(1, 'Luxor', {}, { dayType: 'cruise' }))).toBe(true)
    expect(isAboard(day(1, 'Luxor', {}))).toBe(false)
  })
  it('Edfu and Esna: none', () => {
    expect(cruiseDayCar('Edfu / Kom Ombo', [], rates, 2)).toBeNull()
    expect(cruiseDayCar('Edfu', ['Edfu Temple'], rates, 2)).toBeNull()
    expect(cruiseDayCar('Esna', [], rates, 2)).toBeNull()
  })
})
