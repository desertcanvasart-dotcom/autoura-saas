import { describe, it, expect } from 'vitest'
import type { AllRates, GridDay, RateOption } from '@/app/pricing-grid/types'
import { SLOT_DEFINITIONS } from '@/app/pricing-grid/types'
import { airportRoute } from '@/lib/rates/airport-route'
import { airportGaps, airportLegs, fitTripAirport, joinDayAndAirport } from '@/app/pricing-grid/lib/airport-legs'
import { optionItems } from '@/app/pricing-grid/lib/option-item'
import { applyPackageToDays } from '@/app/pricing-grid/lib/package-apply'
import { airportChoice, packageSold, packageTypeOf } from '@/lib/package-types'
import { packageRules } from '@/lib/ai/package-prompt-rules'
import { airportAsked, toReading } from '@/lib/ai/request-reading'
import { checkRequest, cleanRequestItems, openItems, savedChecklist, type RequestItem } from '@/lib/requests/checklist'

// A day tour by car that ends at the airport lost its transfer without a word
// (ITN-S-2026-8417, 2026-12-08). Names and words here are made up.

const car = (id: string, name: string, type: string, price: number, city = 'Cairo'): RateOption[] =>
  ([['sedan', 1, 2, 1], ['van', 3, 8, 1.5]] as const).map(([v, min, max, x]) => ({
    id: `${id}__${v}`, name: `${v} (${min}-${max} pax) — ${name} · ${type.replace(/_/g, ' ')}`, route_name: name, service_type: type,
    rateEur: price * x, rateNonEur: price * x, city, origin_city: city, capacity_min: min, capacity_max: max, default_area: true,
  } as RateOption))

const route = [
  ...car('tour', 'HOTEL- DAY TOUR', 'day_tour', 2300),
  ...car('trf', 'AIRPORT - HOTEL', 'airport_transfer', 1300),
  ...car('trfnew', 'AIRPORT- HOTEL (NEW CAIRO)', 'airport_transfer', 1600),
  ...car('full', 'AIRPORT-FULL DAY', 'airport_transfer', 3500),
  ...car('fullnew', 'AIRPORT-FULL DAY (NEW CAIRO)', 'airport_full_day', 4000),
  ...car('both', 'AIRPORT-FULL-DAY-AIRPORT', 'airport_full_day_airport', 5500),
  ...car('ltour', 'Luxor day', 'day_tour', 50, 'Luxor'),
  ...car('ltrf', 'Airport ↔ Hotel', 'airport_transfer', 20, 'Luxor'),
]
const rates = { route } as unknown as AllRates

const day = (n: number, city: string, routes: string[], more: Record<string, string[]> = {}, text = ''): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city, description: text, isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({
    slotId: def.slotId, customAmount: 0,
    selectedItems: def.slotId === 'route'
      ? routes.flatMap(id => optionItems('route', route.find(o => o.id === id)!))
      : (more[def.slotId] ?? []).map(name => ({ rateId: name, name, rateEur: 1, rateNonEur: 1 })),
  })),
})
const cars = (d: GridDay) => d.slots.find(s => s.slotId === 'route')!.selectedItems.map(i => i.rateId)
const end = { pickup: false, dropoff: true }

describe('airport routes', () => {
  it('tells a transfer, a full day with one airport and a layover tour apart', () => {
    const kind = (route_name: string, service_type = 'airport_transfer') => airportRoute({ route_name, service_type })
    expect(kind('AIRPORT - HOTEL')).toEqual({ kind: 'transfer', legs: 1 })
    expect(kind('Airport - South Hotels - Airport')).toEqual({ kind: 'transfer', legs: 2 })
    expect(kind('AIRPORT-FULL DAY')).toEqual({ kind: 'full_day', legs: 1 })
    expect(kind('Any name', 'airport_full_day')).toEqual({ kind: 'full_day', legs: 1 })
    expect(kind('CAIRO-AIRPORT-FULL-DAY-AIRPORT')).toEqual({ kind: 'full_day_both', legs: 2 })
    expect(kind('HOTEL- DAY TOUR', 'day_tour')).toBeNull()
  })
})

describe('the airport on the trip’s days', () => {
  it('a day tour ending at the airport takes the full-day card, not a tour and a transfer', () => {
    for (const start of [['tour__sedan'], ['tour__sedan', 'trf__sedan']]) {
      const { days, notes } = fitTripAirport([day(1, 'Cairo', start)], end, rates, 2)
      expect(cars(days[0])).toEqual(['full__sedan'])
      expect(days[0]).toMatchObject({ airportArrival: false, airportDeparture: true })
      expect(notes.join()).toContain('AIRPORT-FULL DAY')
    }
  })
  it('the area’s card only when the request names the area; the vehicle for the party', () => {
    expect(cars(fitTripAirport([day(1, 'Cairo', ['tour__sedan'])], end, rates, 2, { text: 'Hotel in New Cairo' }).days[0])).toEqual(['fullnew__sedan'])
    expect(cars(fitTripAirport([day(1, 'Cairo', ['tour__van'])], end, rates, 5).days[0])).toEqual(['full__van'])
  })
  it('both ends take the card for both; taking them away brings the day tour back', () => {
    const both = fitTripAirport([day(1, 'Cairo', ['tour__sedan'])], { pickup: true, dropoff: true }, rates, 2).days
    expect(cars(both[0])).toEqual(['both__sedan'])
    const one = fitTripAirport(both, end, rates, 2).days
    expect(cars(one[0])).toEqual(['full__sedan'])
    expect(cars(fitTripAirport(one, { pickup: false, dropoff: false }, rates, 2).days[0])).toEqual(['tour__sedan'])
  })
  it('no card in the city: the day tour and a transfer; no transfer either: said, not dropped', () => {
    expect(cars(fitTripAirport([day(1, 'Luxor', ['ltour__sedan'])], end, rates, 2).days[0])).toEqual(['ltour__sedan', 'ltrf__sedan'])
    const none = fitTripAirport([day(1, 'Siwa', [])], end, rates, 2)
    expect(none.notes.join()).toMatch(/no airport transfer is saved in Siwa/)
    expect(airportGaps(none.days, end, rates)).toEqual(['the airport drop-off'])
  })
  it('only the first and the last day; an intact trip is not touched', () => {
    const trip = [day(1, 'Cairo', ['trf__sedan']), day(2, 'Cairo', ['tour__sedan']), day(3, 'Cairo', ['trf__sedan'])]
    const { days, notes } = fitTripAirport(trip, { pickup: true, dropoff: true }, rates, 2)
    expect(days.map(cars)).toEqual(trip.map(cars))
    expect(notes).toEqual([])
    expect(airportGaps([trip[1], trip[2]], { pickup: true, dropoff: true }, rates)).toEqual(['the airport pick-up on day 2'])
  })
  it('a flight day keeps its transfers apart', () => {
    const fly = day(1, 'Cairo', ['trf__sedan', 'tour__sedan'], { flights: ['CAI-LXR'] })
    expect(cars(joinDayAndAirport([fly], rates, 2).days[0])).toEqual(['trf__sedan', 'tour__sedan'])
    expect(cars(applyPackageToDays([fly], packageSold('tours-only', { pickup: false, dropoff: false })).days[0])).toHaveLength(2)
  })
})

describe('packages', () => {
  it('Full Package is Land Package with the airport at both ends', () => {
    expect(packageTypeOf('full-package')).toBe('land-package')
    expect(airportChoice({ packageType: 'full-package' })).toEqual({ pickup: true, dropoff: true })
    expect(airportChoice({ packageType: 'day-trips' })).toEqual({ pickup: false, dropoff: false })
    expect(airportChoice({ packageType: 'day-trips', airportDropoff: true })).toEqual(end)
  })
  it('the AI is told of a drop-off on a package without hotels', () => {
    const rules = packageRules(packageSold('tours-only', end), end)
    expect(rules).toContain('AIRPORT DROP-OFF ONLY')
    expect(rules).not.toContain('NO airport transfers')
  })
})

describe('the request, read and checked', () => {
  const text = 'A private car with driver. 07:00 pick-up at our hotel, then Saqqara and the Citadel, then directly to Cairo Airport. Driver only, no guide. Two large suitcases. What is the total price?'
  const raw = {
    startsAt: 'elsewhere', endsAt: 'airport', endCity: 'Cairo',
    items: [
      { kind: 'pickup', label: 'Pick-up at the hotel, 07:00', quote: '07:00 pick-up at our hotel', day: 1, names: [] },
      { kind: 'stop', label: 'Saqqara', quote: 'then Saqqara', day: 1, names: ['Saqqara', 'Sakkara'] },
      { kind: 'stop', label: 'The Citadel', quote: 'and the Citadel', day: 1, names: ['Citadel'] },
      { kind: 'airport_dropoff', label: 'Drop-off at Cairo Airport', quote: 'then directly to Cairo Airport', day: 1, names: [], done: true },
      { kind: 'no_guide', label: 'No guide', quote: 'no guide please, thank you', day: null, names: [] },
      { kind: 'vehicle', label: 'Two large suitcases', quote: 'Two large suitcases', day: 1, names: [] },
      { kind: 'question', label: 'Total price', quote: 'What is the total price?', day: null, names: [] },
      { kind: 'nonsense', label: 'Something else' }, { kind: 'stop' },
    ],
  }
  const reading = toReading(raw, text)!
  const check = (items: RequestItem[], d: GridDay, withGuide = false) =>
    Object.fromEntries(checkRequest(items, { days: [d], withGuide, airportLegs: x => airportLegs(x, rates) }).map(i => [i.label, i.status]))

  it('a stop whose ticket the company sells, left out of the price, is for a person to check', () => {
    const d = { ...day(1, 'Cairo', ['tour__sedan']), description: 'Saqqara, then the Citadel' }
    const got = Object.fromEntries(checkRequest(reading.items, { days: [d], withGuide: false, airportLegs: () => 0, tickets: ['Cairo Citadel'] }).map(i => [i.label, i.status]))
    expect(got).toMatchObject({ 'The Citadel': 'check', Saqqara: 'included' })
  })
  it('keeps the customer’s own words only, and never an item marked by the AI as done', () => {
    expect(airportAsked(reading)).toEqual({ pickup: false, dropoff: true })
    expect(reading.items).toHaveLength(8)
    expect(reading.items.find(i => i.kind === 'no_guide')!.quote).toBeNull()
    expect(reading.items.some(i => i.done)).toBe(false)
    expect(reading.items[7].kind).toBe('other')
    expect(toReading({ days: [] }, text)).toBeNull()
  })
  it('an airport drop-off that is not priced is open, and a stop missing from the programme too', () => {
    const before = check(reading.items, day(1, 'Cairo', ['tour__sedan'], {}, 'Private car at disposal.'))
    expect(before).toMatchObject({ 'Drop-off at Cairo Airport': 'open', Saqqara: 'open', 'The Citadel': 'open', 'Pick-up at the hotel, 07:00': 'included', 'No guide': 'noted', 'Two large suitcases': 'check', 'Total price': 'reply' })
    const after = check(reading.items, day(1, 'Cairo', ['full__sedan'], { entrance_fees: ['Citadel of Saladin'] }, 'Sakkara, then the airport.'))
    expect(after).toMatchObject({ 'Drop-off at Cairo Airport': 'priced', Saqqara: 'included', 'The Citadel': 'priced' })
  })
  it('a guide in the price when none is wanted is open; switched off, it is not', () => {
    const d = day(1, 'Cairo', ['tour__sedan'], { guide: ['English guide'] })
    expect(check(reading.items, d, true)['No guide']).toBe('open')
    expect(check(reading.items, d, false)['No guide']).toBe('noted')
  })
  it('an activity named only in the text is not priced', () => {
    const items = cleanRequestItems([{ kind: 'activity', label: 'Balloon ride', names: ['balloon'] }])
    expect(check(items, day(1, 'Luxor', [], {}, 'A balloon ride at dawn'))['Balloon ride']).toBe('open')
    expect(check(items, day(1, 'Luxor', [], { experiences: ['Hot air balloon'] }))['Balloon ride']).toBe('priced')
  })
  it('what is saved comes back, and what staff dealt with is not open', () => {
    const checked = checkRequest(reading.items, { days: [day(1, 'Cairo', ['tour__sedan'])], withGuide: false, airportLegs: () => 0 })
    const saved = savedChecklist(JSON.parse(JSON.stringify(checked)))
    expect(openItems(saved).map(i => i.label)).toEqual(['Saqqara', 'The Citadel', 'Drop-off at Cairo Airport'])
    expect(openItems(saved.map(i => ({ ...i, done: true })))).toEqual([])
    expect(savedChecklist('x')).toEqual([])
  })
})
