import { describe, it, expect } from 'vitest'
import { cityLocator, tripRoute, daysLabel, type MapDay } from '@/lib/maps/route'
import { dayTickets } from '@/lib/maps/travel'
import { pinsFrom } from '@/lib/maps/trip-pins'
import { mapTiles, TILE_REFERRER_POLICY } from '@/lib/maps/tiles'

// Trip route map (docs/integrations/LOCATIONS.md, stage A).

describe('cityLocator', () => {
  const locate = cityLocator([
    { name: 'Siwa', aliases: ['Siwa Oasis'], lat: 29.2, lng: 25.5 },
    { name: 'Nowhere', aliases: [], lat: null, lng: null },
    { name: 'Luxor', aliases: [], lat: 1, lng: 2 },
  ])
  it('uses the catalogue first, by name or alias, any case', () => {
    expect(locate('siwa oasis')).toEqual({ lat: 29.2, lng: 25.5 })
    expect(locate('Luxor')).toEqual({ lat: 1, lng: 2 })
  })
  it('falls back to the fixed Egypt list', () => {
    expect(locate('Aswan')).toEqual({ lat: 24.0889, lng: 32.8998 })
  })
  it('never guesses a place it does not know', () => {
    expect(locate('Nowhere')).toBeNull()
    expect(locate('')).toBeNull()
  })
})

describe('tripRoute', () => {
  const locate = cityLocator()
  const fly = (name: string) => dayTickets([{ service_type: 'flight', service_name: name }])
  /** "Cairo-Luxor flight", by the names of the stops each leg joins. */
  const read = (days: MapDay[]) => {
    const { stops, legs, missing } = tripRoute(days, locate)
    const name = (at: { lat: number }) => stops.find(s => s.at.lat === at.lat)!.place
    return { stops: stops.map(s => [s.place, s.days]), legs: legs.map(l => `${name(l.from)}-${name(l.to)} ${l.mode}`), missing }
  }

  it('one stop per place with all its days; there and back is one line; missing places are named', () => {
    expect(read([
      { day_number: 2, city: 'Cairo', overnight_city: 'Giza' },
      { day_number: 1, city: 'Cairo', overnight_city: 'Giza' },
      { day_number: 3, city: 'Alexandria', overnight_city: 'Giza' },
      { day_number: 4, city: 'Atlantis', overnight_city: 'Cairo' },
    ])).toEqual({
      stops: [['Cairo', [1, 2, 3, 4]], ['Alexandria', [3]]],
      legs: ['Cairo-Alexandria road'],
      missing: ['Atlantis'],
    })
  })

  it('a flight, a Nile cruise and a flight back are drawn as what they are, and the ship is not a place', () => {
    const ship = 'On board MS Nile'
    expect(read([
      { day_number: 1, city: 'Cairo', overnight_city: 'Cairo' },
      { day_number: 2, city: 'Luxor', overnight_city: ship, tickets: fly('Cairo to Luxor') },
      { day_number: 3, city: 'Edfu', overnight_city: ship, day_type: 'cruise' },
      { day_number: 4, city: 'Kom Ombo', overnight_city: ship, day_type: 'cruise' },
      // Sailed overnight, then a hotel.
      { day_number: 5, city: 'Aswan', overnight_city: 'Aswan' },
      { day_number: 6, city: 'Cairo', overnight_city: 'Giza', tickets: fly('EgyptAir Aswan→Cairo (economy)') },
    ])).toEqual({
      stops: [['Cairo', [1, 2, 6]], ['Luxor', [2]], ['Edfu', [3]], ['Kom Ombo', [4]], ['Aswan', [5, 6]]],
      legs: ['Cairo-Luxor flight', 'Luxor-Edfu cruise', 'Edfu-Kom Ombo cruise', 'Kom Ombo-Aswan cruise', 'Aswan-Cairo flight'],
      missing: [],
    })
  })

  it('a day that drives to the airport city and then flies has both legs', () => {
    expect(read([
      { day_number: 1, city: 'Abu Simbel', overnight_city: 'Abu Simbel' },
      { day_number: 2, city: 'Aswan', overnight_city: 'Cairo', tickets: fly('Aswan to Cairo') },
    ]).legs).toEqual(['Abu Simbel-Aswan road', 'Aswan-Cairo flight'])
  })

  it('a flight or train named without its route is the day’s longest leg', () => {
    expect(read([
      { day_number: 1, city: 'Cairo', overnight_city: 'Cairo' },
      { day_number: 2, city: 'Aswan', overnight_city: 'Aswan', transport_type: 'sleeping_train' },
      { day_number: 3, city: 'Cairo', overnight_city: 'Cairo', intercity: 'flight' },
    ]).legs).toEqual(['Cairo-Aswan train', 'Aswan-Cairo flight'])
  })

  it('a long move nobody booked is not called a road trip, unless the day says road', () => {
    const days = (intercity: string | null) => [{ day_number: 1, city: 'Cairo' }, { day_number: 2, city: 'Luxor', intercity }]
    expect(read(days(null)).legs).toEqual(['Cairo-Luxor unset'])
    expect(read(days('road')).legs).toEqual(['Cairo-Luxor road'])
  })
})

describe('pinsFrom', () => {
  const places = new Map([
    ['accommodation_rates:h', { kind: 'hotel' as const, name: 'Nile Hotel', lat: 25.7, lng: 32.6 }],
    ['entrance_fees:k', { kind: 'site' as const, name: 'Karnak', lat: 25.71, lng: 32.65 }],
    ['entrance_fees:n', { kind: 'site' as const, name: 'Not placed', lat: null, lng: null }],
  ])
  it('one pin per place with its days; optional extras and unplaced sites have none', () => {
    const line = (day_number: number, rate_table: string, rate_id: string, is_optional = false) => ({ day_number, rate_table, rate_id, is_optional })
    expect(pinsFrom([
      line(2, 'accommodation_rates', 'h'), line(1, 'accommodation_rates', 'h'),
      line(1, 'entrance_fees', 'n'), line(2, 'entrance_fees', 'k', true),
    ], places)).toEqual([{ kind: 'hotel', name: 'Nile Hotel', lat: 25.7, lng: 32.6, days: [1, 2] }])
  })
})

describe('quoteMap (the customer’s trip page)', () => {
  it('pins sites but not hotels, carries no cost, and is left out for a one-place trip', async () => {
    const { quoteMap } = await import('@/lib/quotes/quote-page-data')
    const days = [{ id: 'a', day_number: 1, city: 'Cairo', cost: 99 }, { id: 'b', day_number: 2, city: 'Luxor' }]
    const lines = [{ itinerary_day_id: 'b', service_type: 'flight', service_name: 'Cairo to Luxor', total_cost: 99 }]
    const pin = { name: 'x', lat: 1, lng: 1, days: [1] }
    const map = quoteMap(days, lines, [{ name: 'Siwa', lat: 1, lng: 1 }], [{ ...pin, kind: 'hotel' }, { ...pin, kind: 'site' }])!
    expect(map.pins.map(p => p.kind)).toEqual(['site'])
    expect(map.cities).toEqual([])
    expect(JSON.stringify(map)).not.toContain('99')
    expect(quoteMap(days.slice(0, 1), [], [], [])).toBeNull()
  })
})

describe('daysLabel', () => {
  it('reads naturally', () => {
    expect(daysLabel([3])).toBe('Day 3')
    expect(daysLabel([2, 3, 4])).toBe('Days 2–4')
    expect(daysLabel([1, 5])).toBe('Days 1, 5')
  })
})

describe('mapTiles', () => {
  it('tiles tell the tile service the site, never the full link', () => {
    // Stadia refuses a tile with no referrer; a full one would carry the client's token.
    expect(TILE_REFERRER_POLICY).toBe('origin')
  })

  it('production shows no map until a tile service is set', () => {
    expect(mapTiles({ nodeEnv: 'production' })).toBeNull()
    expect(mapTiles({ nodeEnv: 'production', url: 'http://insecure/{z}/{x}/{y}.png' })).toBeNull()
  })
  it('uses the set service, and OpenStreetMap only in development', () => {
    expect(mapTiles({ nodeEnv: 'production', url: 'https://t.example/{z}/{x}/{y}.png', attribution: 'X' }))
      .toEqual({ url: 'https://t.example/{z}/{x}/{y}.png', attribution: 'X' })
    expect(mapTiles({ nodeEnv: 'development' })?.url).toContain('tile.openstreetmap.org')
  })
})
