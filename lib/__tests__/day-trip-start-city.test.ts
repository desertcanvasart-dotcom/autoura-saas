import { describe, it, expect } from 'vitest'
import { applyBlockToGridDay, transportStart, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay } from '@/app/pricing-grid/types'

// Abu Simbel by road from Aswan: the block visits Abu Simbel, the agency's
// guide, lunch and car are all Aswan's (T2E, 12-06).
const day = (over: Partial<GridDay> = {}): GridDay => ({
  id: 'd1', dayNumber: 1, title: 'Day 1', city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 })),
  ...over,
})

const car = (id: string, route: string, service_type: string, origin: string, destination: string | null = origin) => [
  { id: `${id}__sedan`, name: `Sedan (1-2 pax) — ${route}`, rateEur: 60, rateNonEur: 60, service_type, city: origin, origin_city: origin, destination_city: destination, capacity_min: 1, capacity_max: 2 },
  { id: `${id}__van`, name: `Hiace (3-7 pax) — ${route}`, rateEur: 90, rateNonEur: 90, service_type, city: origin, origin_city: origin, destination_city: destination, capacity_min: 3, capacity_max: 7 },
]

const rates = {
  route: [
    ...car('abs-next', 'Hotel → Abu Simbel → Hotel (Next Day Return)', 'transfer_within_city', 'Aswan'),
    ...car('abs-same', 'Hotel → Abu Simbel → Hotel (Same Day)', 'transfer_within_city', 'Aswan'),
    ...car('asw-apt', 'Airport ↔ Hotel', 'airport_transfer', 'Aswan'),
    ...car('cai-tour', 'Cairo day tour', 'day_tour', 'Cairo'),
  ],
  guide: [
    { id: 'g-asw', name: 'English (Egyptologist)', rateEur: 50, rateNonEur: 50, city: 'Aswan' },
    { id: 'g-cai', name: 'English (Egyptologist)', rateEur: 50, rateNonEur: 50, city: 'Cairo' },
  ],
  meals: [{ id: 'm-asw', name: 'Lunch - Duka', rateEur: 15, rateNonEur: 15, city: 'Aswan', category: 'Lunch' }],
  accommodation: [{ id: 'h-asw', name: 'Old Cataract (standard | BB)', rateEur: 200, rateNonEur: 200, city: 'Aswan' }],
  airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [], cruise: [], flights: [],
  entrance_fees: [{ id: 'f-abs', name: 'Abu Simbel Temple', rateEur: 14, rateNonEur: 14, city: 'Abu Simbel' }],
} as unknown as AllRates

const absRoad: GridBlock = {
  code: 'ASW-ABS-ROAD', name: 'Abu Simbel day trip by road', shorthand: [], day_type: 'tour', city: 'Abu Simbel', to_city: null,
  night: 'same', night_place: null, attractions: ['Abu Simbel Temples'], photo_stops: [], guide: 'egyptologist',
  meals: { breakfast: { included: false, venue: null }, lunch: { included: true, venue: 'restaurant' }, dinner: { included: false, venue: null } },
  transport: 'road Aswan-Abu Simbel-Aswan, 12h', assistance: [], optional_extras: [], description: null, notes: null, source: null,
  attraction_checks: [{ name: 'Abu Simbel Temples', ok: true, fees: ['Abu Simbel Temple'] }],
} as GridBlock

const ids = (d: GridDay, slotId: string) => d.slots.find(s => s.slotId === slotId)!.selectedItems.map(i => i.rateId)

describe('a day trip out of town takes its guide, lunch and car from where it starts', () => {
  it("from the tour's own day city (Quote this tour: Aswan)", () => {
    const { day: d, toPick } = applyBlockToGridDay(day({ city: 'Aswan' }), absRoad, rates, 2)
    expect(d.city).toBe('Abu Simbel')
    expect(ids(d, 'entrance_fees')).toEqual(['f-abs'])
    expect(ids(d, 'guide')).toEqual(['g-asw'])
    expect(ids(d, 'meals')).toEqual(['m-asw'])
    // The same-day return, not the next-day one; the sedan fits two.
    expect(ids(d, 'route')).toEqual(['abs-same__sedan'])
    expect(toPick).toEqual([])
  })

  it("from the block's own transport line when the day has no city (Day from block)", () => {
    const { day: d, toPick } = applyBlockToGridDay(day(), absRoad, rates, 4)
    expect(ids(d, 'guide')).toEqual(['g-asw'])
    expect(ids(d, 'route')).toEqual(['abs-same__van'])
    expect(toPick).toEqual([])
  })

  it("from the hotel's city tonight first", () => {
    const withHotel = day({ city: 'Cairo' })
    withHotel.slots = withHotel.slots.map(s => s.slotId === 'accommodation' ? { ...s, selectedItems: [{ rateId: 'h-asw', name: 'Old Cataract', rateEur: 200, rateNonEur: 200 }] } : s)
    const { day: d } = applyBlockToGridDay(withHotel, absRoad, rates, 2)
    expect(ids(d, 'guide')).toEqual(['g-asw'])
    expect(ids(d, 'route')).toEqual(['abs-same__sedan'])
  })

  it("the visited place's own rates still come first", () => {
    const own = { ...rates, guide: [...rates.guide, { id: 'g-abs', name: 'English (Egyptologist)', rateEur: 40, rateNonEur: 40, city: 'Abu Simbel' }] } as unknown as AllRates
    expect(ids(applyBlockToGridDay(day({ city: 'Aswan' }), absRoad, own, 2).day, 'guide')).toEqual(['g-abs'])
  })

  it('no starting city with rates: still listed for the operator', () => {
    const { toPick } = applyBlockToGridDay(day({ city: 'Siwa' }), { ...absRoad, transport: null }, rates, 2)
    expect(toPick).toEqual(['Guide in Abu Simbel', 'Lunch in Abu Simbel', 'Day tour transport in Abu Simbel'])
  })
})

describe('transportStart', () => {
  it.each([
    ['road Aswan-Abu Simbel-Aswan, 12h', 'Aswan'],
    ['by road Cairo → Alexandria → Cairo', 'Cairo'],
    ['Luxor to Dendera and back', 'Luxor'],
    ['flight', null],
    [null, null],
  ])('%s → %s', (text, want) => expect(transportStart(text)).toBe(want))
})
