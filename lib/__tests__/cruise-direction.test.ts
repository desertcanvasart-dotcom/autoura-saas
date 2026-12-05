import { describe, it, expect } from 'vitest'
import { cruiseDirectionMismatches, directionLine, sailingHeading } from '@/lib/pricing/cruise-direction'

const ships = new Map([
  ['crown', { name: 'CROWN III', from: 'Luxor', to: 'Aswan' }],
  ['north', { name: 'ADONIS', from: 'Aswan', to: 'Luxor' }],
  ['lake', { name: 'Prince Abbas', from: 'Aswan', to: 'Abu Simbel' }],
  ['loop', { name: 'Loop Ship', from: 'Luxor', to: 'Luxor' }],
  ['dahabiya', { name: 'Unplaced', from: 'Cairo', to: 'Luxor' }],
])
const day = (dayNumber: number, description: string, rateId = 'crown', title = 'Cruise day') =>
  ({ dayNumber, title, description, slots: [{ slotId: 'cruise', selectedItems: [{ rateId }] }] })

describe('sailingHeading', () => {
  it('reads the river south to north', () => {
    expect(sailingHeading('Luxor', 'Aswan')).toBe('south')
    expect(sailingHeading('Aswan', 'Luxor')).toBe('north')
    expect(sailingHeading('Aswan', 'Abu Simbel')).toBe('south')
    expect(sailingHeading('Luxor', 'Luxor')).toBeNull()
    expect(sailingHeading('Cairo', 'Luxor')).toBeNull()
  })
})

describe('cruiseDirectionMismatches', () => {
  it('finds ITN-S-2026-7981’s two slips on a Luxor → Aswan ship, one line each', () => {
    const found = cruiseDirectionMismatches([
      day(3, 'Visit the Valley of the Kings. Return to CROWN III and continue the round-trip cruise.'),
      day(5, 'Visit Kom Ombo Temple with the Egyptologist, then return to CROWN III and continue sailing north toward Luxor.'),
    ], ships)
    expect(found.map(m => [m.dayNumber, m.kind])).toEqual([[3, 'round_trip'], [5, 'heading']])
    expect(directionLine(found[1])).toBe('Day 5 says “continue sailing north”, but CROWN III sails Luxor → Aswan (south).')
    expect(directionLine(found[0])).toBe('Day 3 calls it a round trip, but CROWN III sails Luxor → Aswan (south).')
  })

  it('says nothing when the text sails the ship’s way, or says no way at all', () => {
    expect(cruiseDirectionMismatches([
      day(4, 'Sail south to Edfu and visit the Temple of Horus.'),
      day(5, 'Visit Kom Ombo Temple, then return aboard and continue sailing south to Aswan.'),
      day(6, 'Visit Kom Ombo Temple and the Temple of Horus at Edfu, then return aboard and continue the Nile cruise.'),
      day(7, 'Sail north toward Luxor.', 'north'),
    ], ships)).toEqual([])
  })

  it('catches upstream / downstream and sailing back to the port the ship left', () => {
    const found = cruiseDirectionMismatches([
      day(2, 'A relaxing afternoon sailing downstream.'),
      day(3, 'Cruise back to Luxor overnight.'),
      day(4, 'Continue sailing upstream to Edfu.', 'north'),
    ], ships)
    expect(found.map(m => [m.dayNumber, m.kind, m.said])).toEqual([
      [2, 'heading', 'sailing downstream'],
      [3, 'back', 'Cruise back to Luxor overnight'],
      [4, 'heading', 'Continue sailing upstream'],
    ])
  })

  it('leaves a day alone with no cruise picked, a one-port loop, or ports off the river', () => {
    expect(cruiseDirectionMismatches([
      { dayNumber: 1, description: 'Fly north to Cairo.', slots: [] },
      day(2, 'A round-trip cruise from Luxor.', 'loop'),
      day(3, 'Sail north.', 'dahabiya'),
      day(4, 'Sail north.', 'unknown-id'),
    ], ships)).toEqual([])
  })

  it('reads the title too, and a Lake Nasser sailing', () => {
    const found = cruiseDirectionMismatches([day(2, 'Visit Kalabsha.', 'lake', 'Sailing north on Lake Nasser')], ships)
    expect(found.map(m => [m.dayNumber, m.heading])).toEqual([[2, 'south']])
  })
})
