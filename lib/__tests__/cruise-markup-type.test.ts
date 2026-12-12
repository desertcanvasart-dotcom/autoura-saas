// Owner, 2026-12-12: "make hotels and cruises two separate items, as many
// people would charge cruises more than they charge hotels." Cruises were part
// of 'stay'; a hotel percentage set before the split still prices cruises.
import { describe, it, expect } from 'vitest'
import {
  MARKUP_TYPES, MARKUP_TYPE_LABELS, markupFor, markupAdjustment, inheritedMarkup,
  markupTypeOfSlot, markupTypeOfService, markupTypeOfLine, cleanMarkupByType, markupByTypeError,
} from '@/lib/pricing/markup'

describe('Nile cruises are their own type', () => {
  it('is listed after hotels, with its own label', () => {
    expect(MARKUP_TYPES.slice(0, 2)).toEqual(['stay', 'cruise'])
    expect(MARKUP_TYPE_LABELS.stay).toBe('Hotels')
    expect(MARKUP_TYPE_LABELS.cruise).toBe('Nile cruises')
  })

  it('the Quote Builder cruise row, cruise lines and saved cruise lines are cruises; hotels stay hotels', () => {
    expect(markupTypeOfSlot('cruise')).toBe('cruise')
    expect(markupTypeOfSlot('accommodation')).toBe('stay')
    expect(markupTypeOfService('cruise')).toBe('cruise')
    expect(markupTypeOfService('hotel')).toBe('stay')
    expect(markupTypeOfLine({ service_type: 'accommodation', description: '[pricing-grid:cruise] MS Nile' })).toBe('cruise')
  })

  it('a cruise percentage of its own is used', () => {
    expect(markupFor('cruise', 25, { stay: 15, cruise: 35 })).toBe(35)
    expect(markupFor('stay', 25, { stay: 15, cruise: 35 })).toBe(15)
  })

  it('with none, cruises sell at the hotels\' percentage, as before the split', () => {
    expect(markupFor('cruise', 25, { stay: 15 })).toBe(15)
    expect(inheritedMarkup('cruise', 25, { stay: 15 })).toBe(15)
  })

  it('with neither, cruises sell at the general markup', () => {
    expect(markupFor('cruise', 25, { guide: 40 })).toBe(25)
    expect(markupFor('cruise', 25, null)).toBe(25)
    expect(inheritedMarkup('guide', 25, { stay: 15 })).toBe(25)
  })

  it('a quote saved before the split prices exactly as it did', () => {
    // Before: hotels 1000 + cruise 2000 cost, all 'stay' at 15% against 25% general.
    const before = ((1000 + 2000) * (15 - 25)) / 100
    expect(markupAdjustment({ stay: 1000, cruise: 2000 }, 25, { stay: 15 })).toBeCloseTo(before, 10)
  })

  it('a cruise percentage moves only the cruise cost', () => {
    expect(markupAdjustment({ stay: 1000, cruise: 2000 }, 25, { stay: 15, cruise: 35 }))
      .toBeCloseTo((1000 * -10 + 2000 * 10) / 100, 10)
  })

  it('Settings accepts and keeps a cruise percentage', () => {
    expect(markupByTypeError({ stay: 15, cruise: 35 })).toBeNull()
    expect(cleanMarkupByType({ cruise: '35' })).toEqual({ cruise: 35 })
  })
})
