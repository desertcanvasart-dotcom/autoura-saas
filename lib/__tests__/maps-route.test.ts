import { describe, it, expect } from 'vitest'
import { cityLocator, routeStops, routeSegments, daysLabel } from '@/lib/maps/route'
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

describe('routeStops', () => {
  const locate = cityLocator()
  it('one stop per place in order, a day trip adds the visited city, missing places are named', () => {
    const { stops, missing } = routeStops([
      { day_number: 2, city: 'Cairo', overnight_city: 'Cairo' },
      { day_number: 1, city: 'Cairo', overnight_city: 'Cairo' },
      { day_number: 3, city: 'Alexandria', overnight_city: 'Cairo' },
      { day_number: 4, city: 'Atlantis', overnight_city: 'Luxor' },
    ], locate)
    expect(stops.map(s => [s.place, s.days])).toEqual([
      ['Cairo', [1, 2]], ['Alexandria', [3]], ['Cairo', [3]], ['Luxor', [4]],
    ])
    expect(missing).toEqual(['Atlantis'])
  })
  it('cruise legs are joined and kept apart from road legs', () => {
    const { stops } = routeStops([
      { day_number: 1, city: 'Cairo' },
      { day_number: 2, city: 'Luxor', is_cruise_day: true },
      { day_number: 3, city: 'Edfu', is_cruise_day: true },
      { day_number: 4, city: 'Aswan', is_cruise_day: true },
    ], locate)
    const segs = routeSegments(stops)
    expect(segs.map(s => [s.cruise, s.points.length])).toEqual([[false, 2], [true, 3]])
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
