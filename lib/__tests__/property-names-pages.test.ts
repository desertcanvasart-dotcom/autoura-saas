import { describe, it, expect } from 'vitest'
import { quotePageText, pageSources } from '@/lib/customer-language/page-text'
import { hideNamesInStory } from '@/lib/trip-page/pdf-story'
import { quoteMap, type QuotePageData } from '@/lib/quotes/quote-page-data'
import { toClientItinerary } from '@/lib/itinerary-share'
import { customerOvernight, hideNamesInClientItinerary, SHOW_NAMES, type PropertyNameRule } from '@/lib/customer-page/property-names'
import type { NightProperty } from '@/lib/pricing/night-text'

// docs/plans/HOTEL-CATEGORIES.md, part B: no hotel or ship name reaches a
// customer page before the deposit. Made-up names (demo data only).

const catalog: NightProperty[] = [
  { id: 'h-1', name: 'Garden Lotus Palace Hotel', kind: 'hotel', tier: 'standard' },
  { id: 's-1', name: 'MS SUN QUEEN', kind: 'ship', tier: 'deluxe' },
]
const HIDE: PropertyNameRule = { hide: true, catalog, pricedIds: new Set(['h-1', 's-1']), tripTier: null }
const LEAK = /lotus|sun queen/i

const dayRows = [
  { id: 'd1', day_number: 1, title: 'Arrival at Garden Lotus Palace', description: 'Meet at the airport and transfer to the Garden Lotus Palace Hotel.', city: 'Cairo', overnight_city: 'Cairo', attractions: [] },
  { id: 'd2', day_number: 2, title: 'Embark MS Sun Queen', description: 'Fly to Luxor and board MS Sun Queen for lunch.', city: 'Luxor', overnight_city: 'On board MS Sun Queen', is_cruise_day: true, attractions: ['Karnak Temple'] },
]

const data = (rule: PropertyNameRule) => ({
  customerLanguage: 'en', link: { tenant_id: 't' },
  quote: { tripName: 'Cairo and the Nile', totalDays: 2, numTravelers: 2, firstName: 'Ana', tier: 'standard', party: null, priceRows: null, sale: null, clientNotes: 'Your room at Garden Lotus Palace has a view.', included: [] },
  days: toClientItinerary({}, dayRows).days, services: [], writing: null, inclusions: [], exclusions: [], standard: { included: [], notIncluded: [] }, ownHotels: [],
  guideNote: null, nightsNote: null, leftOut: [], language: null, sitePhotos: {}, versions: { options: [] },
  nameRule: rule,
}) as unknown as QuotePageData

describe('quote page /q', () => {
  it('prints no hotel or ship name before the deposit', () => {
    const all = pageSources(quotePageText(data(HIDE), { booked: false, noPrice: false })).join('\n')
    expect(all).not.toMatch(LEAK)
    expect(all).toMatch(/your 4-star hotel/i)
    expect(all).toMatch(/your 5-star Nile cruise/i)
  })
  it('prints the names once they are shown', () => {
    const all = pageSources(quotePageText(data(SHOW_NAMES), { booked: true, noPrice: false })).join('\n')
    expect(all).toMatch(/Garden Lotus Palace/)
  })
  it("the map's day titles name no property", () => {
    const cities = [{ name: 'Cairo', aliases: [], lat: 30, lng: 31 }, { name: 'Luxor', aliases: [], lat: 25.7, lng: 32.6 }]
    const map = quoteMap(dayRows, [], cities as never, [], HIDE)
    expect(JSON.stringify(map)).not.toMatch(LEAK)
  })
})

describe('quote PDF story', () => {
  it('writes categories in the opening, titles and paragraphs', () => {
    const story = hideNamesInStory({
      opening: ['Your trip starts at the Garden Lotus Palace Hotel.'],
      days: [{ dayNumber: 1, date: null, title: 'Embark MS Sun Queen', paragraphs: ['Lunch aboard MS Sun Queen.'] }],
    }, HIDE)
    expect(JSON.stringify(story)).not.toMatch(LEAK)
    expect(hideNamesInStory(null, HIDE)).toBeNull()
  })
})

describe('share page', () => {
  it('the trip and its nights name no property', () => {
    const lines = [{ service_type: 'accommodation', service_name: 'Garden Lotus Palace Hotel Cairo (standard | BB)', description: '[pricing-grid:accommodation] x', rate_table: 'accommodation_rates', rate_id: 'h-1' }]
    const it = hideNamesInClientItinerary(toClientItinerary({ trip_name: 'Three nights at Garden Lotus Palace' }, dayRows.map(d => ({
      ...d, overnight_property: d.id === 'd1' ? customerOvernight(lines, HIDE)?.name ?? null : null, hotel_name: 'Garden Lotus Palace',
    }))), HIDE)
    expect(JSON.stringify(it)).not.toMatch(LEAK)
    expect(it.days[0].overnightProperty).toBe('4-star hotel')
  })
})
