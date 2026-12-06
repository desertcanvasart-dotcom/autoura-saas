import { describe, it, expect } from 'vitest'
import { gridDayFlags, gridOvernightCity } from '@/lib/itineraries/grid-day-flags'

const sold = (by: Record<string, string[]>) => (slotId: string) => by[slotId] ?? []

describe('a grid-saved day says what it sold', () => {
  it('a day trip with no hotel is not "Hotel included"; its priced lunch is included (ITN-S-2026-5615)', () => {
    expect(gridDayFlags(sold({ meals: ['Lunch - Duka (Aswan)'], route: ['Hotel → Abu Simbel → Hotel (Same Day)'] })))
      .toEqual({ hotel_included: false, lunch_included: true, dinner_included: false })
  })
  it('a hotel or a cruise night is a hotel included', () => {
    expect(gridDayFlags(sold({ accommodation: ['Steigenberger'] })).hotel_included).toBe(true)
    expect(gridDayFlags(sold({ cruise: ['MS Mayfair'] })).hotel_included).toBe(true)
  })
  it('dinner from a dinner line; nothing from a breakfast or an unnamed meal', () => {
    expect(gridDayFlags(sold({ meals: ['Dinner - Sofra (Luxor)'] }))).toMatchObject({ lunch_included: false, dinner_included: true })
    expect(gridDayFlags(sold({ meals: ['Breakfast box', 'Meal'] }))).toMatchObject({ lunch_included: false, dinner_included: false })
  })
})

describe('a Day Trips quote has no night', () => {
  it('names no overnight city', () => {
    expect(gridOvernightCity('day-trips', 'Abu Simbel')).toBeNull()
  })
  it('any other package keeps the resolved night', () => {
    expect(gridOvernightCity('full-package', 'Aswan')).toBe('Aswan')
    expect(gridOvernightCity(undefined, null)).toBeNull()
  })
})
