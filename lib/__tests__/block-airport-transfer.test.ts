import { describe, it, expect } from 'vitest'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay } from '@/app/pricing-grid/types'

// A departure block's airport transfer (Travel2Egypt's Luxor cards, 2026-12-07):
// the starred route, else the cheapest, in the city's default pickup area.
const day: GridDay = {
  id: 'd1', dayNumber: 1, title: 'Day 1', city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 })),
}
const card = (id: string, route_name: string, rate: number, extra: Record<string, unknown> = {}) => [
  { id: `${id}__sedan`, name: `Sedan (1-2 pax) — ${route_name}`, rateEur: rate, rateNonEur: rate, capacity_min: 1, capacity_max: 2 },
  { id: `${id}__hiace`, name: `Hiace (3-7 pax) — ${route_name}`, rateEur: rate + 10, rateNonEur: rate + 10, capacity_min: 3, capacity_max: 7 },
].map(o => ({ ...o, route_name, service_type: 'airport_transfer', city: 'Luxor', origin_city: 'Luxor', destination_city: 'Luxor', default_area: true, ...extra }))
const modira = card('mod', 'Airport ↔ El-Modira', 33)
const hotel = card('hot', 'Airport ↔ Hotel', 17)
const block = {
  code: 'DEP', name: 'Departure', shorthand: [], day_type: 'departure', city: 'Luxor', to_city: null, night: 'none', night_place: null,
  attractions: [], photo_stops: [], guide: 'none', meals: {}, transport: null, assistance: ['airport departure'], optional_extras: [], description: null, notes: null, source: null,
} as unknown as GridBlock
const pick = (route: unknown[], pax = 2) => {
  const rates = { route, guide: [], meals: [], accommodation: [], airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [], cruise: [], flights: [], entrance_fees: [] } as unknown as AllRates
  const r = applyBlockToGridDay(day, block, rates, pax)
  return r.day.slots.find(s => s.slotId === 'route')!.selectedItems.map(i => i.rateId).concat(r.toPick)
}

describe("a block's airport transfer", () => {
  it('the cheapest, whichever is read first; the vehicle fits the party', () => {
    expect(pick([...modira, ...hotel])).toEqual(['hot__sedan'])
    expect(pick([...hotel, ...modira], 5)).toEqual(['hot__hiace'])
  })
  it('a starred route wins over a cheaper one', () =>
    expect(pick([...hotel, ...card('mod', 'Airport ↔ El-Modira', 33, { starred: true })])).toEqual(['mod__sedan']))
  it("another pickup area's card only when the default area has none", () => {
    const south = card('south', 'Airport ↔ Hotel (South City)', 10, { default_area: false })
    expect(pick([...south, ...hotel])).toEqual(['hot__sedan'])
    expect(pick(south)).toEqual(['south__sedan'])
  })
  it('never a layover tour while there is a plain transfer', () =>
    expect(pick([...card('lay', 'AIRPORT-FULL-DAY-AIRPORT', 5), ...hotel])).toEqual(['hot__sedan']))
  it('the same price: the hotel, not the harbour', () =>
    expect(pick([...card('har', 'Airport ↔ High Dam Harbour', 17), ...hotel])).toEqual(['hot__sedan']))
  it('a cheaper route too small for the party does not win', () =>
    expect(pick([card('small', 'Airport ↔ Hotel small', 5)[0], ...hotel], 5)).toEqual(['hot__hiace']))
  it('none in the city: listed for the operator', () => expect(pick([])).toEqual(['Airport transfer in Luxor']))
})
