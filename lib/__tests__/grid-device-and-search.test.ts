import { describe, it, expect } from 'vitest'
import { draftDecision, gridPath } from '@/app/pricing-grid/lib/device-draft'
import { searchMatches, filterOptions } from '@/app/pricing-grid/lib/option-filters'

// Three Pricing Grid problems the operator reported on 2026-12-05.

describe('the grid draft in this browser (same login, different itinerary)', () => {
  const me = 'user-1'
  it('another person\'s draft is cleared', () => {
    expect(draftDecision({ itineraryId: null, ownerId: 'user-2' }, me, undefined)).toBe('clear')
  })
  it('an unsaved new quote is kept', () => {
    expect(draftDecision({ itineraryId: null, ownerId: me }, me, undefined)).toBe('keep')
    expect(draftDecision({ itineraryId: null }, me, undefined)).toBe('keep')
  })
  it('a newer save made on another computer is opened', () => {
    expect(draftDecision({ itineraryId: 'i', serverUpdatedAt: '2026-12-05T08:00:00Z', ownerId: me }, me, { updated_at: '2026-12-05T09:00:00Z' })).toBe('reload')
  })
  it('the latest save, with this browser\'s unsaved edits, is kept', () => {
    expect(draftDecision({ itineraryId: 'i', serverUpdatedAt: '2026-12-05T09:00:00Z', ownerId: me }, me, { updated_at: '2026-12-05T09:00:00Z' })).toBe('keep')
  })
  it('a draft from before this check opens the saved trip', () => {
    expect(draftDecision({ itineraryId: 'i' }, me, { updated_at: '2026-12-05T09:00:00Z' })).toBe('reload')
  })
  it('a deleted trip keeps its pricing as a new one; offline keeps the copy', () => {
    expect(draftDecision({ itineraryId: 'i', ownerId: me }, me, null)).toBe('detach')
    expect(draftDecision({ itineraryId: 'i', ownerId: 'user-2' }, me, null)).toBe('clear')
    expect(draftDecision({ itineraryId: 'i', serverUpdatedAt: 'x', ownerId: me }, me, undefined)).toBe('keep')
  })
  it('a saved trip keeps its id in the address', () => {
    expect(gridPath('abc')).toBe('/pricing-grid?itinerary=abc')
    expect(gridPath(null)).toBe('/pricing-grid')
  })
})

describe('the option search (M/S A SARA could not be found as "Sarah")', () => {
  const ship = 'M/S A SARA (3N, standard) Aswan → Luxor | budget | standard | per person/night'
  it('finds the ship however it is typed', () => {
    for (const q of ['Sarah', 'sara', 'M/S Sara', 'ms sarah', 'SAR', 'a sara']) expect(searchMatches(ship, q), q).toBe(true)
  })
  it('accents and punctuation do not matter', () => {
    expect(searchMatches('MÖVENPICK HAMEES (4N, standard)', 'movenpick')).toBe(true)
  })
  it('still says no to a different ship', () => {
    for (const q of ['Farah', 'Crown', 'Sarah Crown']) expect(searchMatches(ship, q), q).toBe(false)
  })
  it('the first letter is never the slip: "Sarah" does not list FARAH', () => {
    const farah = 'FARAH (4N, standard) Luxor → Aswan | deluxe | standard | per person/night'
    expect(searchMatches(farah, 'Sarah')).toBe(false)
    expect(searchMatches(farah, 'farah')).toBe(true)
    expect(searchMatches(farah, 'Farh')).toBe(true)
  })
  it('plain text search still works', () => {
    expect(searchMatches(ship, 'aswan → luxor')).toBe(true)
    expect(searchMatches(ship, '3n')).toBe(true)
  })
  it('the search looks in every option, including other tiers', () => {
    const own = [{ id: '1', name: 'CROWN III (3N, standard)', rateEur: 1, rateNonEur: 1 }]
    const all = [...own, { id: '2', name: 'M/S A SARA (3N, standard)', rateEur: 1, rateNonEur: 1, tier: 'budget' }]
    expect(filterOptions(own, all, { city: '', facets: {}, search: 'sarah' }).map(o => o.id)).toEqual(['2'])
  })
})
