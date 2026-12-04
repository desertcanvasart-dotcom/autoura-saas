import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { distanceKm, suggestZone, MAX_KM } from '@/lib/maps/zone-suggest'

// Suggest a hotel's zone from where it is (docs/integrations/LOCATIONS.md, stage C).

// Luxor, roughly: the East Bank runs along 32.64; the West Bank hotels sit near 32.60 and west.
const east = [
  { name: 'Winter Palace', lat: 25.6966, lng: 32.6371, zone: 'east_bank' },
  { name: 'Sonesta St. George', lat: 25.6880, lng: 32.6330, zone: 'east_bank' },
  { name: 'Hilton Luxor', lat: 25.7330, lng: 32.6530, zone: 'east_bank' },
]
const west = [
  { name: 'Al Moudira', lat: 25.6990, lng: 32.5480, zone: 'west_bank' },
  { name: 'Djorff Palace', lat: 25.7250, lng: 32.6100, zone: 'west_bank' },
]

describe('distanceKm', () => {
  it('is about right for a known pair', () => {
    // Luxor Temple to Karnak is about 2.7 km.
    const km = distanceKm({ lat: 25.6995, lng: 32.6390 }, { lat: 25.7188, lng: 32.6573 })
    expect(km).toBeGreaterThan(2.5)
    expect(km).toBeLessThan(3)
  })
})

describe('suggestZone', () => {
  it('a hotel among East Bank hotels gets East Bank, clearly', () => {
    const s = suggestZone({ lat: 25.6930, lng: 32.6350 }, [...east, west[0]])!
    expect(s.zone).toBe('east_bank')
    expect(s.agreement).toBe('clear')
    expect(s.basis[0].name).toMatch(/Sonesta|Winter Palace/)
    expect(s.basis).toHaveLength(3)
  })

  it('a West Bank hotel across the river counts, but the nearest East Bank hotels still win', () => {
    // The Nile is narrow: Djorff Palace (West Bank) is nearer than the Hilton.
    const s = suggestZone({ lat: 25.6930, lng: 32.6350 }, [...east, ...west])!
    expect(s.zone).toBe('east_bank')
    expect(s.agreement).toBe('mixed')
    expect(s.basis.map(b => b.zone)).toContain('west_bank')
  })

  it('a West Bank hotel gets West Bank even when more zoned hotels are on the East Bank', () => {
    const s = suggestZone({ lat: 25.7050, lng: 32.5600 }, [...east, ...west])!
    expect(s.zone).toBe('west_bank')
    expect(s.agreement).toBe('mixed')
  })

  it('closer hotels count for more than further ones', () => {
    const s = suggestZone({ lat: 25.7240, lng: 32.6110 }, [
      { name: 'right next door', lat: 25.7245, lng: 32.6112, zone: 'west_bank' },
      ...east.slice(0, 2),
    ])!
    expect(s.zone).toBe('west_bank')
  })

  it('suggests nothing with no zoned hotel nearby', () => {
    expect(suggestZone({ lat: 25.69, lng: 32.63 }, [])).toBeNull()
    // Aswan is ~180 km from Luxor.
    expect(suggestZone({ lat: 24.09, lng: 32.89 }, east)).toBeNull()
    expect(MAX_KM).toBeLessThan(50)
  })
})

describe('the suggestion never saves a zone', () => {
  it('the API only reads, and the form only fills the field', () => {
    const route = fs.readFileSync(path.join(process.cwd(), 'app/api/rates/hotels/zone-suggestion/route.ts'), 'utf8')
    expect(route).not.toMatch(/\.(insert|update|upsert|delete)\(/)
    expect(route).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/)
    const hint = fs.readFileSync(path.join(process.cwd(), 'components/maps/ZoneSuggestionHint.tsx'), 'utf8')
    expect(hint).not.toMatch(/method:\s*'(POST|PUT|PATCH|DELETE)'/)
  })
})
