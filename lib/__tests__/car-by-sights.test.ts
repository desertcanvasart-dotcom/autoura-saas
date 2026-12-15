import { describe, it, expect } from 'vitest'
import { applyBlockToGridDay } from '@/lib/day-blocks/grid-apply'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { carsBySights } from '@/app/pricing-grid/lib/car-by-sights'
import { SLOT_DEFINITIONS } from '@/app/pricing-grid/types'
import type { AllRates, GridDay } from '@/app/pricing-grid/types'

// Full-day cars follow "Sights covered" (Rates → Transportation), 2026-12-15.

const car = (id: string, city: string, route_name: string, covers_sights: string[] = [], over: object = {}) =>
  [['sedan', 1, 2, 40], ['van', 3, 8, 60]].map(([v, min, max, eur]) => ({
    id: `${id}__${v}`, name: `${v} — ${route_name}`, rateEur: eur, rateNonEur: eur, service_type: 'day_tour',
    city, origin_city: city, destination_city: null, capacity_min: min, capacity_max: max, route_name, covers_sights, ...over,
  }))
const oldTown = car('old', 'Cairo', 'Day tour (Old Town)', ['Coptic Museum', 'Khan El Khalili'])
const dahshur = car('dah', 'Giza', 'Day tour (Dahshur)', ['Memphis', 'Saqqara', 'Dahshur'])
const anyCar = car('any', 'Cairo', 'Day tour')
const fee = (name: string) => ({ id: `f-${name}`, name, rateEur: 10, rateNonEur: 10, city: 'Giza' })
const withCars = (...route: object[][]) => ({
  route: route.flat(), guide: [], airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [],
  cruise: [], accommodation: [], flights: [], meals: [], entrance_fees: ['Memphis', 'Saqqara', 'Dahshur'].map(fee),
}) as unknown as AllRates

const day = (city: string, items: Record<string, object[]> = {}) => ({
  id: 'd', dayNumber: 2, title: '', city, description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(s => ({ slotId: s.slotId, selectedItems: items[s.slotId] ?? [], customAmount: 0 })),
}) as unknown as GridDay
const block = (city: string, attractions: string[], over: object = {}) => ({
  code: 'X', name: 'X', shorthand: [], day_type: 'tour', city, to_city: null, night: 'same', night_place: null, attractions, photo_stops: [],
  guide: 'none', meals: { breakfast: { included: false, venue: null }, lunch: { included: false, venue: null }, dinner: { included: false, venue: null } },
  transport: 'day tour, 8h', assistance: [], optional_extras: [], description: null, notes: null, source: null, ...over,
}) as unknown as GridBlock
const routeOf = (d: GridDay) => d.slots.find(s => s.slotId === 'route')!.selectedItems.map(i => i.rateId)
const apply = (b: GridBlock, rates: AllRates, pax = 2) => applyBlockToGridDay(day(b.city!), b, rates, pax)

describe('the car of a full-day block', () => {
  const trio = block('Cairo', ['Dahshur', 'Saqqara', 'Memphis Open-Air Museum'], {
    attraction_checks: [{ name: 'Dahshur', ok: true, fees: ['Dahshur'] }, { name: 'Saqqara', ok: true, fees: ['Saqqara'] }, { name: 'Memphis Open-Air Museum', ok: true, fees: ['Memphis'] }],
  })
  it('is the one covering all its sights, though it is filed under Giza and listed last', () => {
    expect(routeOf(apply(trio, withCars(oldTown, anyCar, dahshur)).day)).toEqual(['dah__sedan'])
    expect(routeOf(apply(trio, withCars(oldTown, anyCar, dahshur), 4).day)).toEqual(['dah__van'])
  })
  it('is a car that lists no sights when none covers them', () => {
    expect(routeOf(apply(trio, withCars(oldTown, anyCar)).day)).toEqual(['any__sedan'])
  })
  it('is left to pick, and says why, when every car lists other sights', () => {
    const { day: d, toPick } = apply(trio, withCars(oldTown))
    expect(routeOf(d)).toEqual([])
    expect(toPick.join()).toContain(`no car's "Sights covered" has Dahshur + Saqqara + Memphis Open-Air Museum`)
  })
  it('never takes a car from a city that is a drive away', () => {
    expect(routeOf(apply(trio, withCars(car('alx', 'Alexandria', 'Day tour', ['Dahshur', 'Saqqara', 'Memphis']))).day)).toEqual([])
  })
  it('goes by the car names when they list nothing: West Bank only for a West Bank day', () => {
    const luxor = withCars(car('wb', 'Luxor', 'Hotel → West Bank → Hotel (Full Day)', [], { rateEur: 10 }), car('town', 'Luxor', 'Hotel → City Full Day (8 hrs)'))
    expect(routeOf(apply(block('Luxor', ['Karnak Temple', 'Valley of the Kings']), luxor).day)).toEqual(['town__sedan'])
    expect(routeOf(apply(block('Luxor', ['Valley of the Kings', 'Hatshepsut Temple']), luxor).day)).toEqual(['wb__sedan'])
  })
})

describe('the car the AI read for a day', () => {
  const read = (carId: string, fees = ['Memphis', 'Saqqara', 'Dahshur']) => day('Cairo', {
    route: [{ rateId: carId, name: 'read' }], entrance_fees: fees.map(f => ({ rateId: `f-${f}`, name: f })),
  })
  it('gives way to the car covering the day', () => {
    expect(routeOf(carsBySights([read('old__sedan')], withCars(oldTown, dahshur), 2)[0])).toEqual(['dah__sedan'])
  })
  it('stays when it covers the day, when no car does, and on a day with no fees', () => {
    for (const [d, rates] of [[read('dah__sedan'), withCars(dahshur)], [read('old__sedan'), withCars(oldTown)], [read('old__sedan', []), withCars(oldTown, dahshur)]] as const) {
      expect(carsBySights([d], rates, 2)[0]).toBe(d)
    }
  })
})
