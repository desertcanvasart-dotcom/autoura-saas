import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables, type MockTables } from './_mock-supabase'
import { TEMPLATE_ID, cairoTemplateRow, fullRateTables } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
vi.mock('@/lib/supabase-server', async () => {
  const mock = await import('./_mock-supabase')
  return { createAdminClient: () => mock.createMockClient() }
})

import { calculateAutoPricing, getTemplateStartingPrice } from '@/lib/auto-pricing-service'
import { priceVariation } from '@/lib/b2b/price-variation'
import { composeQuoteTotals, optionalContribution } from '@/lib/b2b/optional-pricing'
import { repriceItineraryServices } from '@/lib/b2b/quote-from-itinerary-pricing'
import { priceAcrossPax } from '@/lib/pricing/pax-range'
import { MARKUP_TYPES, markupAdjustment, markupTypeOfLine, markupTypeOfService, type MarkupByType } from '@/lib/pricing/markup'
import { resolveMarkup } from '@/lib/pricing/resolve-margin'
import { partnerSingleSupplement } from '@/lib/quotes/partner-rate-sheet'
import { publicRateEngineOptions } from '@/lib/publish/public-rate'
import { engineBody } from '@/lib/agents/quotes'
import { buildTransportTierIndex, calculatePaxRange } from '@/app/pricing-grid/lib/calculator'
import { gridSheetCosts, keyedPricingTable } from '@/app/pricing-grid/lib/b2b-rate-sheet'
import { SLOT_DEFINITIONS, type GridConfig, type GridDay, type RateOption } from '@/app/pricing-grid/types'

// docs/plans/PARTNER-PRICING.md, stage A part 2: tours, partner quotes, website
// prices and AI agents' quotes follow the markup by type of service.

beforeAll(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
})
beforeEach(() => setMockTables({}))

const everyType = (percent: number): MarkupByType => Object.fromEntries(MARKUP_TYPES.map(t => [t, percent]))
const byType = { stay: 15, tickets: 0 }

describe('which markup counts', () => {
  const company = { tenantDefault: 30, tenantByType: { stay: 15 } }
  it('the company\'s types, with the company\'s general markup', () => {
    expect(resolveMarkup(company)).toEqual({ marginPercent: 30, source: 'tenant', byType: { stay: 15 } })
    expect(resolveMarkup({ tenantByType: { stay: 15 } })).toMatchObject({ marginPercent: 25, byType: { stay: 15 } })
  })
  it('a margin agreed with the partner, or typed on the quote, is for everything', () => {
    expect(resolveMarkup({ ...company, partnerDefault: 20 })).toMatchObject({ marginPercent: 20, byType: null })
    expect(resolveMarkup({ ...company, explicit: 0 })).toMatchObject({ marginPercent: 0, byType: null })
  })
  it('types typed on the quote always count', () => {
    expect(resolveMarkup({ ...company, explicit: 28, partnerDefault: 20, explicitByType: { guide: 40 } }))
      .toMatchObject({ marginPercent: 28, byType: { guide: 40 } })
  })
})

describe('the type of a line', () => {
  it('by its service, and by its Quote Builder row first', () => {
    expect(['hotel', 'cruise', 'transportation', 'entrance', 'activity', 'package', 'flight', 'tips', 'water', null].map(markupTypeOfService))
      .toEqual(['stay', 'cruise', 'transport', 'tickets', 'activities', 'activities', 'flights', 'other', 'other', 'other'])
    expect(markupTypeOfLine({ service_type: 'other', description: '[pricing-grid:boat_rides] Felucca' })).toBe('activities')
    expect(markupTypeOfLine({ service_type: 'accommodation', description: '[pricing-grid:throughout_guide] bed' })).toBe('guide')
    expect(markupTypeOfLine({ service_type: 'meal', description: 'Lunch' })).toBe('meals')
  })
})

describe('group sizes', () => {
  it('each size by its own costs, never one size\'s overall markup', () => {
    // Beds 300 each at 15%; a car of 200 at 30%.
    const rows = priceAcrossPax({
      groupFixed: 0, perPerson: 300, marginPercent: 30, transportAt: () => 200, tourLeaderCost: 0, paxFrom: 2, paxTo: 4,
      markupAdjustmentAt: ({ pax, transport }) => markupAdjustment({ stay: 300 * pax, transport }, 30, { stay: 15 }),
    })
    expect(rows.map(r => r.withoutLeader.sellingPrice)).toEqual([950, 1295, 1640])
  })
})

describe('the tour engine', () => {
  const price = (over: object = {}) => {
    setMockTables({ ...fullRateTables(), tour_templates: [JSON.parse(JSON.stringify(cairoTemplateRow))] })
    return calculateAutoPricing({
      templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', numPax: 4, isEurPassport: true, marginPercent: 25, ...over,
    })
  }
  it('every cost has a type: all types at 40% is the price at a general 40%', async () => {
    for (const guideMode of ['spot', 'throughout'] as const) {
      const typed = await price({ guideMode, markupByType: everyType(40) })
      const flat = await price({ guideMode, marginPercent: 40 })
      expect(flat.totalCost).toBeGreaterThan(0)
      expect(typed.paxPricingTable).toEqual(flat.paxPricingTable)
    }
  })
  it('one type moves only its own cost, and the cost stays', async () => {
    const flat = await price()
    const typed = await price({ markupByType: { stay: 0 } })
    const beds = flat.services.filter(s => s.serviceType === 'accommodation').reduce((sum, s) => sum + s.lineTotal, 0) * 4
    expect(beds).toBeGreaterThan(0)
    expect(typed.totalCost).toBe(flat.totalCost)
    expect(flat.sellingPrice - typed.sellingPrice).toBeCloseTo(beds * 0.25, 2)
  })
  it('with no types, the price is the one markup\'s', async () => {
    expect(await price({ markupByType: null })).toEqual(await price())
  })
})

describe('a tour card\'s "starting from"', () => {
  const card = (company: object) => {
    setMockTables({
      ...fullRateTables(), tour_templates: [JSON.parse(JSON.stringify(cairoTemplateRow))],
      tenants: [{ id: 'test-tenant', tenant_id: 'test-tenant', ...company }],
    })
    return getTemplateStartingPrice(TEMPLATE_ID, 'test-tenant')
  }
  it('is at the company\'s markup; 25% where it has set none, and 0% is a markup', async () => {
    const unset = await card({ default_margin_percent: null, markup_by_type: null })
    const atCost = await card({ default_margin_percent: 0, markup_by_type: null })
    const at30 = await card({ default_margin_percent: 30, markup_by_type: null })
    expect(atCost!.minPrice).toBeGreaterThan(0)
    expect(unset!.minPrice).toBeCloseTo(atCost!.minPrice * 1.25, 1)
    expect(at30!.minPrice).toBeCloseTo(atCost!.minPrice * 1.3, 1)
  })
  it('and at its types\' own', async () => {
    const all40 = await card({ default_margin_percent: 30, markup_by_type: everyType(40) })
    expect(all40).toEqual(await card({ default_margin_percent: 40, markup_by_type: null }))
  })
})

// The plan's example as a programme listing its own services.
describe('the partner tour calculator', () => {
  const row = (id: string, service_category: string, cost: number, over: object = {}) => ({
    id, variation_id: 'v1', service_name: id, service_category, rate_type: null, quantity_mode: 'fixed', quantity_value: 1,
    cost_per_unit: cost, is_optional: false, sequence_order: 1, day_number: 1, ...over,
  })
  const tables = (over: MockTables = {}): MockTables => ({
    tour_variations: [{ id: 'v1', variation_name: 'Private', tier: 'standard', tour_templates: { id: 't1', template_name: 'Cairo', duration_days: 1 } }],
    tour_variation_services: [
      row('Hotel', 'accommodation', 600), row('Car', 'transportation', 200), row('Guide', 'guide', 100), row('Giza', 'entrance', 100),
      row('Dinner', 'accommodation', 100, { is_optional: true }), row('Balloon', 'activity', 100, { is_optional: true, optional_price_override: 150 }),
    ],
    tenants: [{ id: 'test-tenant', tenant_id: 'test-tenant', default_margin_percent: 30, markup_by_type: byType }],
    b2b_partners: [{ id: 'agreed', default_margin_percent: 20 }, { id: 'none', default_margin_percent: null }],
    ...over,
  })
  const calc = async (body: object = {}, over?: MockTables) => {
    setMockTables(tables(over))
    const r = await priceVariation('test-tenant', { variation_id: 'v1', num_pax: 2, travel_date: '2027-03-10', ...body })
    expect(r.body.error).toBeUndefined()
    return r.body.data!
  }

  it('sells the example at 1,180, an overall 18%', async () => {
    expect(await calc()).toMatchObject({
      total_cost: 1000, margin_amount: 180, selling_price: 1180, margin_percent: 18, markup_rules: { general: 30, byType },
    })
    expect(await calc({ partner_id: 'none' })).toMatchObject({ selling_price: 1180 })
  })
  it('a partner\'s own margin, or one typed, is for everything', async () => {
    for (const body of [{ partner_id: 'agreed' }, { margin_percent: 20 }]) {
      const p = await calc(body)
      expect(p).toMatchObject({ margin_percent: 20, selling_price: 1200 })
      expect(p.markup_rules).toBeUndefined()
    }
  })
  it('an option sells at its own type\'s markup; a set price is untouched', async () => {
    const p = await calc({ selected_optional_ids: ['Dinner', 'Balloon'] })
    expect(p.optional_services.map(o => o.selling_price)).toEqual([115, 150])
    expect(p).toMatchObject({ total_cost: 1200, selling_price: 1180 + 115 + 150 })
  })
  it('a company with no types prices as before', async () => {
    const p = await calc({}, { tenants: [{ id: 'test-tenant', default_margin_percent: 30, markup_by_type: null }] })
    expect(p).toMatchObject({ margin_percent: 30, margin_amount: 300, selling_price: 1300 })
    expect('markup_rules' in p).toBe(false)
  })
  it('composeQuoteTotals leaves a price set by hand alone', () => {
    const pinned = optionalContribution({ lineTotal: 100, override: 150, quantity: 1, markupPercent: 0 })
    expect(composeQuoteTotals({ subtotalCost: 0, optionals: [pinned], marginPercent: 30 }).baseSellingPrice).toBe(150)
  })
})

describe('a partner quote from the Quote Builder', () => {
  const item = (rate: number, rateId = 'r') => ({ rateId, name: 'x', rateEur: rate, rateNonEur: rate })
  const day = {
    dayNumber: 1,
    slots: SLOT_DEFINITIONS.map(d => ({
      slotId: d.slotId, customAmount: 0,
      selectedItems: d.slotId === 'accommodation' ? [item(300), item(80, 'r_supp')]
        : d.slotId === 'route' ? [item(200, 'car__van')]
        : d.slotId === 'guide' ? [item(100)] : d.slotId === 'entrance_fees' ? [item(50)] : [],
    })),
  } as unknown as GridDay
  const config = { pax: 2, passport: 'eu', withGuide: true, marginPercent: 30 } as unknown as GridConfig
  const tiers = buildTransportTierIndex([
    { id: 'car__van', capacity_min: 1, capacity_max: 8, rateEur: 200, rateNonEur: 200 },
    { id: 'car__bus', capacity_min: 9, capacity_max: 40, rateEur: 500, rateNonEur: 500 },
  ] as unknown as RateOption[])

  it('the price list works out each size by type', () => {
    const costs = gridSheetCosts([day], config, tiers, undefined, { general: 30, byType })
    const table = keyedPricingTable(costs, 30, { pax: 2, sellingPrice: 1180, pricePerPerson: 590 })
    expect(keyedPricingTable(costs, 30, { pax: 4, sellingPrice: 0, pricePerPerson: 0 })['2'].total).toBe(1180)
    // 10 people: beds 3,000 at 15%, bus 500 and guide 100 at 30%, tickets 500 at 0%.
    expect(table['10']).toEqual({ total: 4730, pp: 473 })
  })
  it('and the same sizes with a tour leader in a single room', () => {
    const sheet = (over: object) => calculatePaxRange([day], { ...config, ...over } as GridConfig, tiers).paxPricing
    const typed = sheet({ marginPercent: 25, markupByType: everyType(40) })
    sheet({ marginPercent: 40 }).forEach((row, i) => {
      expect(typed[i].withLeader.sellingPrice).toBeCloseTo(row.withLeader.sellingPrice, 1)
      expect(typed[i].withoutLeader.sellingPrice).toBeCloseTo(row.withoutLeader.sellingPrice, 1)
    })
  })
  it('the saved lines give the same price for its own size', async () => {
    const line = (slot: string, service_type: string, total_cost: number) =>
      ({ service_type, description: `[pricing-grid:${slot}] x`, service_name: 'x', quantity: 1, unit_cost: total_cost, total_cost, rate_table: 'nile_cruises' })
    const r = await repriceItineraryServices(
      [{ day_number: 1, city: 'Cairo', itinerary_services: [
        line('accommodation', 'accommodation', 600), line('route', 'transportation', 200), line('guide', 'guide', 100), line('entrance_fees', 'entrance', 100),
      ] }],
      { tier: 'standard', numPax: 2, isEurPassport: true, currencySymbol: '$', tourLeaderIncluded: false },
      { cruise: async () => null } as never,
    )
    expect(r.costByType).toEqual({ stay: 600, transport: 200, guide: 100, tickets: 100 })
    expect(r.subtotalCost * 1.3 + markupAdjustment(r.costByType, 30, byType)).toBe(1180)
  })
  it('the single supplement sells at the hotels\' markup', () => {
    const quote = { single_supplement: 100, margin_percent: 18, currency: 'EUR' }
    expect(partnerSingleSupplement({ ...quote, markup_rules: { general: 30, byType } })).toBe(115)
    expect(partnerSingleSupplement({ ...quote, markup_rules: { general: 30, byType: { guide: 10 } } })).toBe(130)
    expect(partnerSingleSupplement({ ...quote, markup_rules: null })).toBe(118)
  })
})

describe('website prices and AI agents', () => {
  it('the website asks the engine for the company\'s types', async () => {
    setMockTables({ tenants: [{ id: 'test-tenant', default_margin_percent: 30, markup_by_type: { stay: '15', nonsense: 5 } }] })
    const { createMockClient } = await import('./_mock-supabase')
    expect(await publicRateEngineOptions(createMockClient(), 'test-tenant')).toMatchObject({ marginPercent: 30, markupByType: { stay: 15 } })
  })
  it('an agent\'s quote too; with none, the request is as before', () => {
    const request = { variationId: 'v1', numPax: 2 } as never
    expect(engineBody(request, 30, byType)).toMatchObject({ margin_percent: 30, markup_by_type: byType })
    expect('markup_by_type' in engineBody(request, 30, null)).toBe(false)
  })
})
