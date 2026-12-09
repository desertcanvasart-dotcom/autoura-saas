import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { distinctiveHotelName, hotelsMentioned, namedHotelFor } from '@/lib/pricing/hotel-mentions'
import { SLOT_DEFINITIONS } from '@/app/pricing-grid/types'
import { nightTextMismatches } from '@/lib/pricing/night-text'

// ITN-S-2026-4295 (2026-12-09): "Mövenpick Aswan Resort" was matched by the
// word "Aswan", so a Cairo–Aswan–Luxor request "named" it and every Cairo
// night was put there. And day 5 at Edfu, a cruise day, offered no horse
// carriage: activities were hidden on every cruise day.

const HOTELS = [
  { id: 'mov-asw', name: 'Mövenpick Aswan Resort', city: 'Aswan', tier: 'deluxe' },
  { id: 'cai-std', name: 'Pyramids Park Resort Cairo', city: 'Giza', tier: 'standard' },
  { id: 'mena', name: 'Marriott Mena House', city: 'Giza', tier: 'luxury' },
]
const byId = new Map(HOTELS.map(h => [h.id, h]))
const REQUEST = 'Destinations: Cairo, Aswan, Kom Ombo, Edfu and Luxor. Fly to Aswan & Nile Cruise Embarkation. Overnight: Cairo'

describe('a town is not a hotel name', () => {
  it('a chain and a town are matched together, never the town alone', () => {
    expect(distinctiveHotelName('Mövenpick Aswan Resort')).toBe('movenpick aswan')
    expect(distinctiveHotelName('Pyramids Park Resort Cairo')).toBe('pyramids park')
    expect(hotelsMentioned(REQUEST, HOTELS)).toEqual([])
    expect(hotelsMentioned('two nights at the Movenpick Aswan please', HOTELS).map(h => h.id)).toEqual(['mov-asw'])
  })

  it('a hotel named in one town never takes a night in another', () => {
    const mentioned = hotelsMentioned('two nights at the Movenpick Aswan please', HOTELS)
    expect(namedHotelFor('cai-std', 'Cairo', byId, mentioned, 'standard')).toBeNull()
    expect(namedHotelFor(null, 'Aswan', byId, mentioned, 'standard')?.id).toBe('mov-asw')
  })

  it('Giza still counts as Cairo: Mena House on a day called "Cairo"', () => {
    const mentioned = hotelsMentioned('4-Day Stay at Marriott Mena House', HOTELS)
    expect(namedHotelFor(null, 'Cairo', byId, mentioned, 'standard')?.id).toBe('mena')
  })
})

describe('activities on a cruise day', () => {
  it('the day’s town offers its activities and boat rides, aboard or not', () => {
    const src = readFileSync('app/pricing-grid/components/DayRow.tsx', 'utf8')
    const block = src.slice(src.indexOf("if (['experiences', 'boat_rides'].includes(slotId))"))
    expect(block.slice(0, 200)).not.toMatch(/isCruiseDay/)
    expect(block.slice(0, 200)).toMatch(/if \(!city\) return \[\]/)
  })

  it('the row is called Activities', () => {
    expect(SLOT_DEFINITIONS.find(d => d.slotId === 'experiences')?.label).toBe('Activities')
  })
})

describe('the day-text check: a chain + town hotel is not named by the town alone', () => {
  const catalog = [
    { id: 'm', name: 'Mövenpick Aswan Resort', kind: 'hotel' as const },
    { id: 'b', name: 'Barcelo Cairo Pyramids', kind: 'hotel' as const },
    { id: 's', name: 'MISS EGYPT', kind: 'ship' as const },
  ]
  const day2 = { dayNumber: 2, title: 'Giza', description: '', slots: [{ slotId: 'accommodation', selectedItems: [{ rateId: 'b' }] }] }
  it('"met in Aswan" on the boarding day is not the Mövenpick', () => {
    const day3 = { dayNumber: 3, title: 'Aswan sightseeing & cruise embarkation', description: "You're met in Aswan for the sightseeing. You board the ship for lunch.", slots: [{ slotId: 'cruise', selectedItems: [{ rateId: 's' }] }] }
    expect(nightTextMismatches([day2, day3], catalog)).toEqual([])
  })
  it('"Mövenpick Resort Aswan" written out is still found', () => {
    const day3 = { dayNumber: 3, title: 'Aswan', description: 'Check in at the Mövenpick Resort Aswan.', slots: [{ slotId: 'accommodation', selectedItems: [{ rateId: 'b' }] }] }
    expect(nightTextMismatches([day3], catalog).map(m => m.named)).toEqual(['Mövenpick Aswan Resort'])
  })
})
