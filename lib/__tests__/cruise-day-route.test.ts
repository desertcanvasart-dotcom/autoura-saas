import { describe, it, expect } from 'vitest'
import { pickCruiseDayRoute, namesSight, type CityRoute } from '@/lib/pricing/cruise-day-route'

// Travel2Egypt's Luxor and Aswan routes (12-06): one route per visit, all
// "Transfer Within City", East Bank / City the default area.
const r = (city: string, name: string, extra: Partial<CityRoute> = {}): CityRoute =>
  ({ name, service_type: 'transfer_within_city', origin_city: city, destination_city: city, defaultArea: true, ...extra })
const LUXOR = [
  r('Luxor', 'Airport ↔ Hotel'),
  r('Luxor', 'Hotel → Aswan', { destination_city: 'Aswan' }),
  r('Luxor', 'Hotel → City Dinner Evening → Hotel'),
  r('Luxor', 'Hotel → City Full Day (8 hrs)'),
  r('Luxor', 'Hotel → Dendra → Hotel'),
  r('Luxor', 'Hotel → Karnak + Luxor Temples → Hotel'),
  r('Luxor', 'Hotel → Karnak + Luxor Temples → Hotel (South City)', { defaultArea: false }),
  r('Luxor', 'Hotel → Karnak Temple → Hotel'),
  r('Luxor', 'Hotel → Luxor Temple → Hotel'),
  r('Luxor', 'Hotel → Museum → Hotel'),
  r('Luxor', 'Hotel → Museum + Sound & Light → Hotel'),
  r('Luxor', 'Hotel → Sound & Light → Hotel'),
  r('Luxor', 'Hotel → West Bank → Hotel (Full Day)'),
  r('Luxor', 'Hotel → West Bank → Hotel'),
  r('Luxor', 'Hotel → West Bank Dinner Evening → Hotel'),
  r('Luxor', 'Station ↔ Hotel'),
]
const ASWAN = [
  r('Aswan', 'Airport → Dam / Philae / Obelisk → Hotel'),
  r('Aswan', 'Hotel → Abu Simbel → Hotel (Same Day)'),
  r('Aswan', 'Hotel → Full Day in Town (8 hrs)'),
  r('Aswan', 'Hotel → High Dam / Philae / Kalabsha → Hotel'),
  r('Aswan', 'Hotel → High Dam / Philae Temple → Hotel'),
  r('Aswan', 'Hotel → Kalabsha Temple → Hotel'),
  r('Aswan', 'Hotel → Nubian Museum → Hotel'),
  r('Aswan', 'Hotel → Obelisk / High Dam / Philae → Hotel'),
  r('Aswan', 'Hotel → Obelisk / High Dam → Hotel'),
  r('Aswan', 'Hotel → Philae Temple → Hotel'),
  r('Aswan', 'Hotel → Town Tour → Hotel'),
]
const pick = (routes: CityRoute[], city: string, sights: string[]) => pickCruiseDayRoute(routes, city, sights)

describe('a day aboard in Luxor', () => {
  it('Karnak and Luxor Temple → the route naming both', () => {
    expect(pick(LUXOR, 'Luxor', ['Karnak Temple', 'Luxor Temple'])).toEqual({
      name: 'Hotel → Karnak + Luxor Temples → Hotel', how: 'sights', covered: ['Karnak Temple', 'Luxor Temple'], uncovered: [],
    })
  })
  it('Karnak alone → Karnak only, not the longer route', () => {
    expect(pick(LUXOR, 'Luxor', ['Karnak Temple'])?.name).toBe('Hotel → Karnak Temple → Hotel')
  })
  it('Luxor Temple alone → the Luxor Temple route (the city name alone does not match)', () => {
    expect(pick(LUXOR, 'Luxor', ['Luxor Temple'])?.name).toBe('Hotel → Luxor Temple → Hotel')
  })
  it('West Bank sights → the West Bank route, the plain one', () => {
    expect(pick(LUXOR, 'Luxor', ['Valley Of Kings', 'Hatshepsut Temple', 'Colossi of Memnon'])).toMatchObject({
      name: 'Hotel → West Bank → Hotel', covered: ['Valley Of Kings', 'Hatshepsut Temple', 'Colossi of Memnon'],
    })
  })
  it('Luxor Museum → the museum route, not the one with Sound & Light', () => {
    expect(pick(LUXOR, 'Luxor', ['Luxor Museum'])?.name).toBe('Hotel → Museum → Hotel')
  })
  it('no route names the sights → the city full day', () => {
    expect(pick(LUXOR, 'Luxor', ['El-Tod Temple'])).toEqual({ name: 'Hotel → City Full Day (8 hrs)', how: 'full_day', covered: [], uncovered: ['El-Tod Temple'] })
  })
  it('never a South City, airport, station or evening route', () => {
    const only = LUXOR.filter(x => /South City|Airport|Station|Evening/.test(x.name))
    expect(pick(only, 'Luxor', ['Karnak Temple', 'Luxor Temple'])).toBeNull()
  })
})

describe('a day aboard in Aswan', () => {
  it('High Dam, Philae and the Unfinished Obelisk → the route naming all three', () => {
    expect(pick(ASWAN, 'Aswan', ['Aswan High Dam', 'Philae Temple', 'Unfinished Obelisk'])).toMatchObject({
      name: 'Hotel → Obelisk / High Dam / Philae → Hotel', uncovered: [],
    })
  })
  it('High Dam and Philae → the two-stop route', () => {
    expect(pick(ASWAN, 'Aswan', ['Aswan High Dam', 'Philae Temple'])?.name).toBe('Hotel → High Dam / Philae Temple → Hotel')
  })
  it('a sight by boat is listed, the car still priced', () => {
    expect(pick(ASWAN, 'Aswan', ['Philae Temple', 'Botanical Garden (Kitchener\'s Island)'])).toMatchObject({
      name: 'Hotel → Philae Temple → Hotel', uncovered: ['Botanical Garden (Kitchener\'s Island)'],
    })
  })
  it('Nubia Museum finds the Nubian Museum route', () => {
    expect(pick(ASWAN, 'Aswan', ['Nubia Museum'])?.name).toBe('Hotel → Nubian Museum → Hotel')
  })
  it('a guided day with no sights listed → the full day in town', () => {
    expect(pick(ASWAN, 'Aswan', [])?.name).toBe('Hotel → Full Day in Town (8 hrs)')
  })
})

describe('other agencies and edges', () => {
  it("an agency's Day Tour route still answers when nothing names the sights", () => {
    const routes = [r('Luxor', 'Luxor Day Tour', { service_type: 'day_tour' }), r('Luxor', 'Airport ↔ Hotel', { service_type: 'airport_transfer' })]
    expect(pick(routes, 'Luxor', ['Karnak Temple'])).toMatchObject({ name: 'Luxor Day Tour', how: 'full_day' })
  })
  it('a route listing its sights is read by that list', () => {
    const routes = [r('Luxor', 'East Bank tour', { covers_sights: ['Karnak Temple', 'Luxor Temple'] })]
    expect(pick(routes, 'Luxor', ['Karnak Temple', 'Luxor Temple'])?.covered).toEqual(['Karnak Temple', 'Luxor Temple'])
  })
  it('another city, or none: nothing', () => {
    expect(pick(LUXOR, 'Aswan', ['Philae Temple'])).toBeNull()
    expect(pick(LUXOR, '', ['Karnak Temple'])).toBeNull()
  })
  it('namesSight', () => {
    expect(namesSight('Hotel → West Bank → Hotel', 'Tomb of Tutankhamun', 'Luxor')).toBe(true)
    expect(namesSight('Hotel → Karnak Temple → Hotel', 'Luxor Temple', 'Luxor')).toBe(false)
  })
})
