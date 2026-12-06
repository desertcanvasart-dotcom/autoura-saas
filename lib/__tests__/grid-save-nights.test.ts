import { describe, it, expect } from 'vitest'
import { nightsWithoutStay, dayList } from '@/app/pricing-grid/lib/grid-completeness'
import type { GridDay } from '@/app/pricing-grid/types'

// The grid's Save asks before saving a package whose nights have no hotel or
// cruise priced (live ITN-S-2026-2884 was saved with none, 2026-12-06).

const priced = (slotId: string) => ({
  slotId,
  selectedItems: [{ rateId: 'r1', name: 'X', rateEur: 50, rateNonEur: 60 }],
  customAmount: 0,
})

const day = (n: number, dayType: GridDay['dayType'], slots: GridDay['slots'] = []): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city: 'Cairo', description: '',
  isExpanded: false, slots, dayType,
} as GridDay)

describe('nightsWithoutStay — the Save warning', () => {
  it('a cruise-and-land package with no hotel or ship: every night is named, the departure day is not', () => {
    const days = [day(1, 'arrival'), day(2, 'tour'), day(3, 'tour'), day(4, 'departure')]
    expect(nightsWithoutStay(days, { packageType: 'cruise-land' })).toEqual([1, 2, 3])
  })

  it('a night with a hotel or a cabin is fine', () => {
    const days = [day(1, 'arrival', [priced('accommodation')]), day(2, 'tour', [priced('cruise')]), day(3, 'departure')]
    expect(nightsWithoutStay(days, { packageType: 'full-package' })).toEqual([])
  })

  it('packages that sell no hotel are never warned', () => {
    const days = [day(1, 'tour'), day(2, 'tour')]
    expect(nightsWithoutStay(days, { packageType: 'day-trips' })).toEqual([])
    expect(nightsWithoutStay(days, { packageType: 'tours-only' })).toEqual([])
  })
})

describe('dayList', () => {
  it('names the days plainly', () => {
    expect(dayList([4])).toBe('Day 4')
    expect(dayList([2, 3, 4, 5, 6, 7, 8])).toBe('Days 2–8')
    expect(dayList([2, 3, 4, 7])).toBe('Days 2–4 and 7')
    expect(dayList([1, 3, 5])).toBe('Days 1, 3 and 5')
  })
})
