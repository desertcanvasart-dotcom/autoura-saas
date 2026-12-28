import { describe, it, expect } from 'vitest'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { SLOT_DEFINITIONS, type AllRates, type GridDay } from '@/app/pricing-grid/types'

// Cairo → Alexandria by road, the Alexandria sights, the night there: the car
// leaves from Cairo, the guide and lunch are Alexandria's (T2E, 12-28).
const day = (): GridDay => ({
  id: 'd1', dayNumber: 1, title: 'Day 1', city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 })),
})
const rate = (id: string, name: string, city: string, more = {}) => ({ id, name, rateEur: 10, rateNonEur: 10, city, ...more })
const car = (id: string, service_type: string) =>
  rate(id, `Sedan — ${id}`, 'Cairo', { service_type, origin_city: 'Cairo', destination_city: 'Alexandria', capacity_min: 1, capacity_max: 2 })

const rates = {
  route: [car('day-trip', 'intercity_day_trip'), car('overnight', 'intercity_overnight'), car('drop', 'intercity_dropoff')],
  guide: [rate('g-cai', 'English (Egyptologist)', 'Cairo'), rate('g-alx', 'English (Egyptologist)', 'Alexandria')],
  meals: [rate('m-cai', 'Lunch - Andrea', 'Cairo', { category: 'Lunch' }), rate('m-alx', 'Lunch - Fish Market', 'Alexandria', { category: 'Lunch' })],
  accommodation: [], airport_services: [], hotel_services: [], tipping: [], boat_rides: [], experiences: [], water: [], cruise: [], flights: [],
  entrance_fees: [rate('f-qai', 'Qaitbay Citadel', 'Alexandria'), rate('f-giz', 'Giza Plateau', 'Giza')],
} as unknown as AllRates

const block = {
  code: 'CAI-ALX-OVN', name: 'Cairo to Alexandria with overnight', shorthand: [], day_type: 'transfer', city: 'Cairo', to_city: 'Alexandria',
  night: 'move', night_place: null, attractions: ['Qaitbay Citadel'], photo_stops: [], guide: 'egyptologist',
  meals: { breakfast: { included: false, venue: null }, lunch: { included: true, venue: 'restaurant' }, dinner: { included: false, venue: null } },
  transport: 'road Cairo-Alexandria with sightseeing, one way', assistance: [], optional_extras: [], description: null, notes: null, source: null,
} as unknown as GridBlock

const ids = (d: GridDay, slotId: string) => d.slots.find(s => s.slotId === slotId)!.selectedItems.map(i => i.rateId)

describe('a road move whose sights are where it ends', () => {
  it('takes the drop-off car from the start, the guide and lunch from the end', () => {
    const { day: d, toPick } = applyBlockToGridDay(day(), block, rates, 2)
    expect(ids(d, 'route')).toEqual(['drop'])
    expect(ids(d, 'guide')).toEqual(['g-alx'])
    expect(ids(d, 'meals')).toEqual(['m-alx'])
    expect(ids(d, 'accommodation')).toEqual([])
    expect(toPick).toEqual(['Hotel in Alexandria'])
  })

  it('falls back to the starting city when the end has no guide or lunch', () => {
    const none = { ...rates, guide: rates.guide.slice(0, 1), meals: rates.meals.slice(0, 1) }
    const { day: d } = applyBlockToGridDay(day(), block, none, 2)
    expect(ids(d, 'guide')).toEqual(['g-cai'])
    expect(ids(d, 'meals')).toEqual(['m-cai'])
  })

  it('does not take a guide from a third city who only lists the end', () => {
    const lister = rate('g-lxr', 'Japanese (Egyptologist)', 'Luxor', { cities: ['Luxor', 'Alexandria'] })
    const { day: d } = applyBlockToGridDay(day(), block, { ...rates, guide: [lister, rates.guide[0]] } as AllRates, 2)
    expect(ids(d, 'guide')).toEqual(['g-cai'])
  })

  it('stays with the starting city when a sight is elsewhere, or there is none', () => {
    for (const attractions of [['Giza Plateau', 'Qaitbay Citadel'], []]) {
      const { day: d } = applyBlockToGridDay(day(), { ...block, attractions }, rates, 2)
      expect(ids(d, 'guide')).toEqual(['g-cai'])
      expect(ids(d, 'meals')).toEqual(['m-cai'])
    }
  })
})
