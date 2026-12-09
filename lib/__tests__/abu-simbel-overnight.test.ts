import { describe, it, expect } from 'vitest'
import { airportBeforeRoad } from '@/lib/rates/road-from-airport'
import { hotelGapNotes } from '@/lib/pricing/hotel-gaps'

describe('landing and driving on (ITN-S-2026-1757)', () => {
  const apt = { id: 'apt', service_type: 'airport_transfer', route_name: 'Airport ↔ Hotel', city: 'Aswan', origin_city: 'Aswan' }
  const ovn = { id: 'ovn', service_type: 'intercity_overnight', route_name: 'Hotel → Abu Simbel → Hotel (Next Day Return)', city: 'Aswan', origin_city: 'Aswan', destination_city: 'Aswan' }
  const trip = { id: 'trip', service_type: 'intercity_day_trip', route_name: 'Hotel → Abu Simbel → Hotel (Same Day)', city: 'Aswan', origin_city: 'Aswan' }
  it('drops the airport transfer in the city the day leaves by road', () => {
    expect(airportBeforeRoad([apt, ovn])).toEqual(['apt'])
  })
  it('keeps it when the party comes back to sleep there, or leaves from another city', () => {
    expect(airportBeforeRoad([apt, trip])).toEqual([])
    expect(airportBeforeRoad([{ ...apt, city: 'Luxor', origin_city: 'Luxor' }, ovn])).toEqual([])
  })
})

describe('Cruise Only and a night ashore', () => {
  const base = { named: [], ownHotels: false, sellsHotels: false, packageName: 'Cruise Only', catalog: [] }
  it('says the night before boarding is not on the ship', () => {
    const days = [
      { dayNumber: 1, hasBed: false, city: 'Abu Simbel' },
      { dayNumber: 2, hasBed: true, hasCruise: true, city: 'Aswan' },
      { dayNumber: 3, hasBed: false, city: 'Kom Ombo' },
      { dayNumber: 4, hasBed: false, city: 'Edfu' },
      { dayNumber: 5, hasBed: false, city: 'Luxor' },
    ]
    expect(hotelGapNotes({ ...base, sellsCruise: true, days })).toEqual([
      'Cruise Only prices no hotels, but night 1 (Abu Simbel) is not on the ship. Choose Cruise + Land to price the hotel there.',
    ])
  })
  it('says nothing for a trip all on board, or a package with no cruise', () => {
    const days = [{ dayNumber: 1, hasBed: true, hasCruise: true, city: 'Luxor' }, { dayNumber: 2, hasBed: false, city: 'Edfu' }, { dayNumber: 3, hasBed: false, city: 'Aswan' }]
    expect(hotelGapNotes({ ...base, sellsCruise: true, days })).toEqual([])
    expect(hotelGapNotes({ ...base, packageName: 'Tours only', days: [{ dayNumber: 1, hasBed: false }, { dayNumber: 2, hasBed: false }] })).toEqual([])
  })
})
