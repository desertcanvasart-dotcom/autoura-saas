// A land-only public price: flights out, everything on the ground in
// (Travel2Egypt, 2026-12-01 — migration 502).
//
// "Flights are never in a website price", but a tour that flies keeps its
// flight in the programme: operations book it, and its airport assistance at
// both ends is a real cost. The engine's flightsNotIncluded option leaves only
// the travellers' fare out; the public rate asks for it when the company's
// setting says so. Quotes keep pricing what is sold.
import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { publicRateEngineOptions, publicRateExcludesFlights } from '@/lib/publish/public-rate'
import { publicRateForDate } from '@/lib/copilot-rates'
import { withSightseeingLength } from '@/lib/pricing/transport-lines'
import type { calculateAutoPricing } from '@/lib/auto-pricing-service'

const NONE = { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: false }

describe('the engine, land-only', () => {
  beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
  beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })

  // Day 1 in Cairo; day 2 flies Cairo → Luxor with assistance at both ends.
  const tables = (withFare = true) => {
    const t = fullRateTables()
    const days = [
      { day: 1, title: 'Cairo', city: 'Cairo', meals: { breakfast: 'none', lunch: 'none', dinner: 'none' }, accommodation_type: 'none', services: NONE },
      { day: 2, title: 'Fly to Luxor', city: 'Luxor', meals: { breakfast: 'none', lunch: 'none', dinner: 'none' }, accommodation_type: 'none', services: NONE,
        transport_type: 'flight', leg_assist: { from: true, to: true } },
    ]
    t.tour_templates = [{ ...cairoTemplateRow, itinerary: days, duration_days: 2, tour_type: 'multi_day' }]
    t.flight_rates = withFare
      ? [{ id: 'fl-1', airline: 'EgyptAir', flight_number: 'MS 61', cabin_class: 'economy', route_from: 'Cairo', route_to: 'Luxor', base_rate_eur: 90, tax_eur: 10, base_rate_non_eur: 90, tax_non_eur: 10, is_active: true }]
      : []
    t.airport_staff_rates = [
      { id: 'a2', airport_code: 'LXR', direction: 'arrival', service_type: 'meet_greet', rate_eur: 20, is_active: true },
      { id: 'a3', airport_code: 'CAI', direction: 'departure', service_type: 'meet_greet', rate_eur: 25, is_active: true },
    ]
    return t
  }
  const price = (flightsNotIncluded?: boolean) => calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, language: 'English', marginPercent: 0, ...(flightsNotIncluded === undefined ? {} : { flightsNotIncluded }) } as never)
  const airport = (r: Awaited<ReturnType<typeof price>>) => r.services.filter(s => s.serviceType === 'airport_service').map(s => `${s.serviceName} = ${s.unitCost}`).sort()
  const perPerson = (r: Awaited<ReturnType<typeof price>>, pax: number) => r.paxPricing.find(p => p.numPax === pax)!.withoutLeader.pricePerPerson

  it('by default nothing changes: the fare is in the price', async () => {
    setMockTables(tables())
    const r = await price()
    const flight = r.services.find(s => s.serviceType === 'flight')!
    expect(flight.lineTotal).toBe(100)
    expect(flight.excluded).toBeUndefined()
  })

  it('leaves exactly the fare out — 100 per person at every group size', async () => {
    setMockTables(tables())
    const withFlight = await price(false)
    const landOnly = await price(true)
    for (const pax of [1, 2, 3, 8]) expect(perPerson(withFlight, pax) - perPerson(landOnly, pax)).toBeCloseTo(100, 2)
  })

  it('keeps departure and arrival assistance in the price', async () => {
    setMockTables(tables())
    const expected = [
      'Airport Arrival Assistance (LXR) — Cairo → Luxor = 20',
      'Airport Departure Assistance (CAI) — Cairo → Luxor = 25',
    ]
    expect(airport(await price(false))).toEqual(expected)
    expect(airport(await price(true))).toEqual(expected)
  })

  it('still lists the flight on its day, at 0 and marked not included', async () => {
    setMockTables(tables())
    const flight = (await price(true)).services.find(s => s.serviceType === 'flight')!
    expect(flight).toMatchObject({ dayNumber: 2, lineTotal: 0, unitCost: 0, excluded: true })
    expect(flight.serviceName).toBe('Flight Cairo → Luxor — not included in this price')
  })

  it('a missing fare is no gap in a price that does not contain it', async () => {
    setMockTables(tables(false))
    const gaps = (r: Awaited<ReturnType<typeof price>>) => r.holes.filter(h => /flight/i.test(h.message)).length
    expect(gaps(await price(false))).toBeGreaterThan(0)
    expect(gaps(await price(true))).toBe(0)
  })
})

// ── the company's setting, read once for every public rate ───────────────────
function fakeDb(tables: Record<string, Array<Record<string, unknown>>>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])]
      const q = {
        select: () => q,
        eq: (col: string, val: unknown) => { rows = rows.filter(r => r[col] === val); return q },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      }
      return q
    },
  }
}
const T = 'tenant-1'

describe('the public rate asks for land-only when the company says so', () => {
  it('off unless set — no company changes by itself', async () => {
    expect(await publicRateExcludesFlights(fakeDb({ tenants: [{ id: T, default_margin_percent: 30 }] }), T)).toBe(false)
    expect(await publicRateExcludesFlights(fakeDb({ tenants: [{ id: T, public_rate_excludes_flights: true }] }), T)).toBe(true)
  })

  it('one set of options: house margin, the guide by language, land-only', async () => {
    const db = fakeDb({ tenants: [{ id: T, default_margin_percent: 30, public_rate_excludes_flights: true }] })
    expect(await publicRateEngineOptions(db, T, 'es')).toEqual({ marginPercent: 30, markupByType: null, language: 'Spanish', flightsNotIncluded: true })
  })

  it('the copilot’s date-specific line is the same kind of price', async () => {
    const asked: Array<Record<string, unknown>> = []
    const price = (async (p: Record<string, unknown>) => {
      asked.push(p)
      return { success: true, complete: true, currency: 'EUR', pricePerPerson: 100 }
    }) as unknown as typeof calculateAutoPricing
    const db = fakeDb({ tenants: [{ id: T, default_margin_percent: 30, public_rate_excludes_flights: true }] })
    await publicRateForDate(db, { tenantId: T, templateId: 'tpl', tier: 'standard', travelDate: '2027-03-13', pax: 2, price })
    expect(asked).toHaveLength(2)
    for (const p of asked) expect(p).toMatchObject({ marginPercent: 30, flightsNotIncluded: true })
  })
})

// ── the day editor: a car line set by hand follows the day's length ──────────
describe('a sightseeing car line follows the sightseeing length', () => {
  const day6 = [{ service_type: 'day_tour', city: 'Luxor' }, { service_type: 'transfer_within_city', city: 'Luxor' }]

  it('the 8-hour line becomes the 12-hour route; the transfer is kept', () => {
    expect(withSightseeingLength(day6, 'long_day_tour')).toEqual([
      { service_type: 'long_day_tour', city: 'Luxor' },
      { service_type: 'transfer_within_city', city: 'Luxor' },
    ])
  })

  it('no length chosen is the default full day', () => {
    expect(withSightseeingLength([{ service_type: 'half_day' }], '')).toEqual([{ service_type: 'day_tour' }])
  })

  it('road moves and airport transfers are not sightseeing', () => {
    const other = [{ service_type: 'intercity_transfer', from: 'Luxor', to: 'Aswan' }, { service_type: 'airport_transfer', city: 'Luxor' }]
    expect(withSightseeingLength(other, 'half_day')).toEqual(other)
  })
})
