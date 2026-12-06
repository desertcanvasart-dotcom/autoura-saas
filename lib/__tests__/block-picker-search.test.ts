import { describe, it, expect } from 'vitest'
import { blockMatches } from '@/components/day-blocks/BlockPicker'

// The Day from block search took only an exact piece of one field, so
// "ASWAN-ABS-ROAD" found nothing for ASW-ABS-ROAD (operator, 2026-12-06).

const road = { code: 'ASW-ABS-ROAD', name: 'Abu Simbel day trip by road', city: 'Abu Simbel', to_city: null, shorthand: [] as string[] }
const luxor = { code: 'LXR-WEST', name: 'Luxor West Bank', city: 'Luxor', to_city: null, shorthand: ['west bank'] }

describe('the day block search', () => {
  it('finds the block however its code or name is typed', () => {
    for (const q of ['ASWAN-ABS-ROAD', 'ASW-ABS', 'abu simbel', 'Abu Simbel road', 'abs road', 'asw', 'simbel'])
      expect(blockMatches(road, q), q).toBe(true)
  })
  it('does not find a different block', () => {
    for (const q of ['ASWAN-ABS-ROAD', 'abu simbel', 'karnak']) expect(blockMatches(luxor, q), q).toBe(false)
  })
  it('still finds by city and shorthand', () => {
    expect(blockMatches(luxor, 'luxor')).toBe(true)
    expect(blockMatches(luxor, 'west bank')).toBe(true)
  })
})
