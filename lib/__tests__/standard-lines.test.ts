import { describe, it, expect } from 'vitest'
import { CATCH_ALL, NO_STANDARD_ITEMS, readStandardLines, standardItems, withStandard } from '@/lib/customer-page/standard-lines'
import { storedLookSchema } from '@/lib/customer-page/look'
import { loadStandardItems } from '@/lib/customer-page/load-standard-lines'
import { DEFAULT_NOT_INCLUDED } from '@/lib/trip-page/story'
import { pdfSources, pdfText } from '@/lib/customer-language/pdf-text'
import { pageSources, quotePageText } from '@/lib/customer-language/page-text'
import { generateItineraryPDF } from '@/lib/pdf-generator'
import type { QuotePageData } from '@/lib/quotes/quote-page-data'

// Settings → Customer pages → Included and not included.
const page = {
  alwaysIncluded: [
    { heading: 'Parking', vehicleOnly: true },
    { heading: 'Bottled water', text: 'One bottle per person each day.' },
  ],
  neverIncluded: [{ heading: 'Drinks at restaurants', text: 'Unless clearly stated as included.' }],
}
const lines = readStandardLines(page)

const data = (services: Array<{ type: string; name: string }>) => {
  const rows = services.map(s => ({ dayNumber: 1, kind: null, ...s }))
  return {
    customerLanguage: 'en', link: { tenant_id: 't' },
    quote: { tripName: 'Trip', totalDays: 1, numTravelers: 2, firstName: null, tier: null, party: null, priceRows: null, sale: null, clientNotes: null, included: [] },
    days: [], services: rows, writing: null, inclusions: [], exclusions: [], ownHotels: [], guideNote: null, nightsNote: null, leftOut: [],
    standard: standardItems(lines, rows.map(s => s.type)), language: null, sitePhotos: {}, versions: { options: [] },
  } as unknown as QuotePageData
}

describe('the lists a company writes', () => {
  it('are saved with the customer pages, and a broken line is skipped when read', () => {
    expect(storedLookSchema.strict().safeParse(page).success).toBe(true)
    expect(readStandardLines({ alwaysIncluded: [{ heading: '' }, { heading: 'Parking' }], neverIncluded: 'x' }))
      .toEqual({ included: [{ heading: 'Parking' }], notIncluded: [] })
    expect(readStandardLines(null)).toEqual({ included: [], notIncluded: [] })
  })
  it('say parking only on a trip with a vehicle', () => {
    expect(standardItems(lines, ['transportation']).included.map(i => i.heading)).toEqual(['Parking', 'Bottled water'])
    expect(standardItems(lines, ['accommodation']).included.map(i => i.heading)).toEqual(['Bottled water'])
  })
  it('replace an item of the same name, and the catch-all stays last', () => {
    expect(withStandard([{ heading: 'Bottled Water', text: 'On the touring days.' }], standardItems(lines, []).included))
      .toEqual([{ heading: 'Bottled water', text: 'One bottle per person each day.' }])
    expect(withStandard(DEFAULT_NOT_INCLUDED, standardItems(lines, []).notIncluded).map(i => i.heading)).toEqual([
      'International flights', 'Travel insurance', 'Personal expenses and tips', 'Drinks at restaurants', CATCH_ALL,
    ])
  })
})

describe('where they show', () => {
  it('on the quote page, after what the trip itself includes, and among the sentences to approve', () => {
    const text = quotePageText(data([{ type: 'transportation', name: 'Van' }]), { booked: false, noPrice: false })
    expect(text.included.map(i => i.heading)).toEqual(['Transport', 'Parking', 'Bottled water'])
    // Tips stay as they were.
    expect(text.notIncluded).toContainEqual(DEFAULT_NOT_INCLUDED[2])
    expect(pageSources(text)).toEqual(expect.arrayContaining(['Parking', 'One bottle per person each day.', 'Unless clearly stated as included.']))
  })
  it('in the quote PDF text, and not at all for a company that wrote none', () => {
    const quote = { num_travelers: 2, tier: 'standard', price_per_person: 1, currency: 'EUR', cost_breakdown: {}, client_notes: null, itineraries: null }
    expect(pdfSources(pdfText(quote, null, standardItems(lines, [])))).toEqual(expect.arrayContaining(['International flights', 'Drinks at restaurants', 'Unless clearly stated as included.']))
    expect(pdfText(quote, null).standard).toEqual(NO_STANDARD_ITEMS)
  })
  it('in the itinerary PDF', () => {
    const itinerary = { id: 'i', itinerary_code: 'ITN-1', client_name: 'Sarah', trip_name: 'Trip', start_date: '2027-03-01', end_date: '2027-03-01', total_days: 1, num_adults: 2, num_children: 0, currency: 'EUR', total_cost: 0, status: 'draft' }
    const days = [{ day_number: 1, date: '2027-03-01', title: 'Day', description: '', services: [{ service_type: 'transportation', service_name: 'Van', total_cost: 1, quantity: 1 }] }]
    const text = (customerPage?: unknown) => {
      const doc = generateItineraryPDF(itinerary as never, days as never, { showPricingBreakdown: false, customerPage }) as unknown as { internal: { pages: string[][] } }
      return doc.internal.pages.flat().join('\n')
    }
    expect(text(page)).toContain('Bottled water: One bottle per person each day.')
    expect(text(page)).toContain('Drinks at restaurants: Unless clearly stated as included.')
    expect(text()).not.toContain('Parking')
  })
})

describe('the lines of a quote being printed', () => {
  const db = (customer_page: unknown) => ({
    from: () => { const q: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'in']) q[m] = () => q; q.maybeSingle = async () => ({ data: { customer_page } }); return q },
  }) as never
  it('come from the company, and a failed read prints none', async () => {
    expect((await loadStandardItems(db(page), 't', {})).included.map(i => i.heading)).toEqual(['Bottled water'])
    expect(await loadStandardItems(db(null), 't', {})).toEqual(NO_STANDARD_ITEMS)
    expect(await loadStandardItems({ from: () => { throw new Error('down') } } as never, 't', {})).toEqual(NO_STANDARD_ITEMS)
  })
})
