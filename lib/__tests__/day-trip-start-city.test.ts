import { describe, it, expect, vi } from 'vitest'
import { applyBlockToGridDay, dayOutFrom, transportStart, type GridBlock } from '@/lib/day-blocks/grid-apply'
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

// A Luxor day from Hurghada, sold on its own: with no hotel on the day it
// took the Luxor city car, at a third of the price (2026-12-16).
describe('the starting city the block states decides the car', () => {
  const luxor = { ...absRoad, code: 'HRG-LXR', city: 'Luxor', attractions: [], photo_stops: ['Colossi of Memnon'], attraction_checks: [], transport: 'road Hurghada-Luxor-Hurghada, 15h' } as GridBlock
  const r = {
    ...rates,
    route: [
      ...car('lxr-city', 'Hotel → City Full Day', 'day_tour', 'Luxor'),
      ...car('cai-lxr', 'Cairo to Luxor over day', 'intercity_day_trip', 'Cairo', 'Luxor'),
      ...car('hrg-lxr', 'Hurghada to Luxor over day', 'intercity_day_trip', 'Hurghada', 'Luxor'),
      ...car('gou-lxr', 'El Gouna to Luxor over day', 'intercity_day_trip', 'El Gouna', 'Luxor'),
    ],
    accommodation: ['Hurghada', 'El Gouna', 'Makadi Bay', 'Luxor', 'Cairo'].map(city => ({ id: city, name: `Hotel ${city}`, rateEur: 1, rateNonEur: 1, city })),
  } as unknown as AllRates
  const sleeping = (hotel: string | null, city = '') => {
    const d = day({ city })
    d.slots = d.slots.map(s => s.slotId === 'accommodation' && hotel ? { ...s, selectedItems: [{ rateId: hotel, name: hotel, rateEur: 1, rateNonEur: 1 }] } : s)
    return ids(applyBlockToGridDay(d, luxor, r, 2).day, 'route')
  }

  it('with no hotel on the day, whatever city the day said before', () => {
    expect(sleeping(null)).toEqual(['hrg-lxr__sedan'])
    expect(sleeping(null, 'Cairo')).toEqual(['hrg-lxr__sedan'])
  })
  it('a hotel elsewhere comes first, when a car goes from there', () => {
    expect(sleeping('Hurghada')).toEqual(['hrg-lxr__sedan'])
    expect(sleeping('El Gouna')).toEqual(['gou-lxr__sedan'])
    expect(sleeping('Cairo')).toEqual(['cai-lxr__sedan'])
  })
  it('a hotel in the place visited does not turn it into a city tour', () => {
    expect(sleeping('Luxor')).toEqual(['hrg-lxr__sedan'])
  })
  it('no car from there: asked for, never the city car', () => {
    const none = { ...r, route: r.route.filter(o => !o.id.startsWith('hrg')) } as AllRates
    const { day: d, toPick } = applyBlockToGridDay(day(), luxor, none, 2)
    expect(ids(d, 'route')).toEqual([])
    expect(toPick).toContain('Day trip Hurghada → Luxor and back (Intercity Day Trip)')
  })
  it('a day in its own city is no day trip', () => {
    expect(dayOutFrom(luxor)).toBe('Hurghada')
    expect(dayOutFrom({ ...luxor, transport: 'day tour Luxor, 8h' })).toBeNull()
    expect(dayOutFrom({ ...luxor, night: 'move' })).toBeNull()
  })
})

describe('GET /api/day-blocks', () => {
  it('sends each block with the city it goes out from: the tour form reads it', async () => {
    const tables: Record<string, unknown[]> = { day_blocks: [
      { code: 'HRG-LXR', day_type: 'tour', night: 'same', city: 'Luxor', transport: 'road Hurghada-Luxor-Hurghada, 15h', attractions: [] },
      { code: 'LXR', day_type: 'tour', night: 'same', city: 'Luxor', transport: 'day tour Luxor, 8h', attractions: [] },
    ] }
    vi.doMock('@/lib/supabase-server', () => ({
      requireAuth: async () => ({ error: null, tenant_id: 't', role: 'admin', supabase: { from: (t: string) => {
        const res = Promise.resolve({ data: tables[t] ?? [], error: null })
        const q = { select: () => q, eq: () => q, order: () => q, then: res.then.bind(res) }
        return q
      } } }),
    }))
    const { GET } = await import('@/app/api/day-blocks/route')
    const json = await (await GET()).json()
    expect(json.data.blocks.map((b: { day_out_from: string | null }) => b.day_out_from)).toEqual(['Hurghada', null])
  })
})

describe('transportStart', () => {
  it.each([
    ['road Aswan-Abu Simbel-Aswan, 12h', 'Aswan'],
    ['by road Cairo → Alexandria → Cairo', 'Cairo'],
    ['Luxor to Dendera and back', 'Luxor'],
    ['day trip Cairo-Alexandria-Cairo, 12h', 'Cairo'],
    ['regular vehicle Cairo-Fayoum-Cairo + 4x4', 'Cairo'],
    ['half day Cairo, HOTEL-HALF-DAY', null],
    ['flight', null],
    [null, null],
  ])('%s → %s', (text, want) => expect(transportStart(text)).toBe(want))
})
