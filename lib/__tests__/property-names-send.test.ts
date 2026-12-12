import { describe, it, expect } from 'vitest'
import { possiblePropertyNames, unknownPropertyNames, copilotCategoriesLine, pdfNameMask, COPILOT_CATEGORIES_LINE, SHOW_NAMES, type PropertyNameRule } from '@/lib/customer-page/property-names'
import { applyPdfNameMask } from '@/lib/pdf-generator'
import type { NightProperty } from '@/lib/pricing/night-text'

// docs/plans/HOTEL-CATEGORIES.md, part C. Made-up names (demo data only).

const catalog: NightProperty[] = [
  { id: 'h-1', name: 'Garden Lotus Palace Hotel', kind: 'hotel', tier: 'standard' },
  { id: 's-1', name: 'MS SUN QUEEN', kind: 'ship', tier: 'deluxe' },
]
const HIDE: PropertyNameRule = { hide: true, catalog, pricedIds: new Set(), tripTier: null }
const LEAK = /lotus|sun queen/i

describe('names the rates do not know', () => {
  it('finds a typed hotel or ship name, not a plain word', () => {
    expect(possiblePropertyNames('Transfer to the Sunrise Bay Hotel.')).toEqual(['Sunrise Bay Hotel'])
    expect(possiblePropertyNames('Check in at Hotel Cecil Alexandria.')).toEqual(['Hotel Cecil Alexandria'])
    expect(possiblePropertyNames('Board MS Nile Star for lunch.')).toEqual(['MS Nile Star'])
    expect(possiblePropertyNames('Back to the hotel to rest. Your Hotel is close.')).toEqual([])
    expect(possiblePropertyNames(null)).toEqual([])
  })
  it('lists only what is left after the rates\' names are swapped, and nothing when names show', () => {
    const days = [
      { day_number: 2, title: 'Embark MS Sun Queen', description: 'Lunch aboard.' },
      { day_number: 1, title: 'Arrival', description: 'Transfer to Garden Lotus Palace Hotel, then dinner at the Sunrise Bay Hotel.' },
    ]
    expect(unknownPropertyNames(days, HIDE)).toEqual([{ dayNumber: 1, names: ['Sunrise Bay Hotel'] }])
    expect(unknownPropertyNames(days, SHOW_NAMES)).toEqual([])
  })
})

describe('itinerary PDF', () => {
  const itinerary = { trip_name: 'Three nights at Garden Lotus Palace' } as never
  const services = [
    { id: 'sv1', service_type: 'accommodation', service_name: 'Garden Lotus Palace Hotel Cairo (standard | BB)', description: '[pricing-grid:accommodation] x', rate_table: 'accommodation_rates', rate_id: 'h-1', quantity: 1 },
    { id: 'sv2', service_type: 'hotel', supplier_name: 'Garden Lotus Palace Hotel', service_name: 'Garden Lotus Palace Hotel (2 persons)', quantity: 1 },
    { id: 'sv3', service_type: 'entrance', service_name: 'Karnak Temple', quantity: 2 },
  ]
  const day = { id: 'd1', day_number: 1, date: '2027-01-10', city: 'Cairo', overnight_city: 'Cairo', title: 'Garden Lotus Palace', description: 'Check in at the Garden Lotus Palace Hotel.' }
  const days = [{ ...day, services }] as never
  const mask = pdfNameMask('Three nights at Garden Lotus Palace', [day], services as never, HIDE)

  it('nothing it draws from names a property', () => {
    const out = applyPdfNameMask(itinerary, days, mask)
    expect(JSON.stringify(out)).not.toMatch(LEAK)
    expect(JSON.stringify(out)).toMatch(/Karnak Temple/)
    expect(JSON.stringify(out)).toMatch(/4-star hotel/)
  })
  it('a night line added since the mask was read prints as "Hotel"', () => {
    const added = [{ ...day, services: [...services, { id: 'sv9', service_type: 'hotel', supplier_name: 'Garden Lotus Palace Hotel', service_name: 'x (2 persons)', quantity: 1 }] }] as never
    expect(JSON.stringify(applyPdfNameMask(itinerary, added, mask))).not.toMatch(LEAK)
  })
  it('no mask when names are shown, and the PDF is unchanged', () => {
    expect(pdfNameMask('x', [day], services as never, SHOW_NAMES)).toBeNull()
    expect(applyPdfNameMask(itinerary, days, null).days).toBe(days)
  })
})

function db(tables: Record<string, unknown[] | Error>) {
  return {
    from(table: string) {
      const rows = tables[table] ?? []
      const q: Record<string, unknown> = {}
      const result = () => rows instanceof Error ? { data: null, error: rows } : { data: rows, error: null }
      q.select = () => q
      q.eq = () => Object.assign(Promise.resolve(result()), q)
      q.maybeSingle = async () => rows instanceof Error ? { data: null, error: rows } : { data: (rows as unknown[])[0] ?? null, error: null }
      return q
    },
  } as never
}

describe('Copilot drafts', () => {
  it('no line when the company has not switched categories on', async () => {
    expect(await copilotCategoriesLine(db({ tenants: [{ customer_page: {} }] }), 't', 'c')).toBe('')
  })
  it('the line until the customer has paid a deposit', async () => {
    const on = { tenants: [{ customer_page: { hotelNamesAfterDeposit: true } }] }
    expect(await copilotCategoriesLine(db({ ...on, bookings: [] }), 't', 'c')).toBe(COPILOT_CATEGORIES_LINE)
    expect(await copilotCategoriesLine(db({ ...on, bookings: [{ status: 'pending_deposit', total_paid: 0 }] }), 't', 'c')).toBe(COPILOT_CATEGORIES_LINE)
    expect(await copilotCategoriesLine(db({ ...on, bookings: [{ status: 'confirmed', total_paid: 300 }] }), 't', 'c')).toBe('')
    expect(await copilotCategoriesLine(db(on), 't', null)).toBe(COPILOT_CATEGORIES_LINE)
  })
  it('the line when the setting cannot be read', async () => {
    expect(await copilotCategoriesLine(db({ tenants: new Error('down') }), 't', null)).toBe(COPILOT_CATEGORIES_LINE)
  })
})
