// Transport on a cruise's days (2026-12-05). The cruise transport packages
// were removed: Luxor and Aswan days aboard price from the city's own day-tour
// rates (with its pickup areas), and at Edfu, Kom Ombo and Esna the ship docks
// at the temple, so those days need no vehicle (Edfu's carriage is an activity).
import { vi, describe, it, expect, beforeAll, beforeEach } from 'vitest'
import { setMockTablesStamped as setMockTables } from './_mock-supabase'
import { fullRateTables, TEMPLATE_ID, cairoTemplateRow } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing, clearVocabularyMemo } from '@/lib/auto-pricing-service'
import { cruiseSailings } from '@/lib/pricing/cruise-package'
import { docksideCruiseStop } from '@/lib/pricing/cruise-stops'

const N = { breakfast: 'none', lunch: 'none', dinner: 'none' }

describe('a sailing', () => {
  it('is a run of nights aboard; its package length is nights + 1; the day after is the disembarkation', () => {
    const days = [{ day: 1, accommodation_type: 'hotel' }, { day: 2, accommodation_type: 'cruise' }, { day: 3, accommodation_type: 'cruise' }, { day: 4, accommodation_type: 'cruise' }, { day: 5, accommodation_type: 'hotel' }]
    expect(cruiseSailings(days)).toEqual([{ nights: 3, durationDays: 4, nightDays: [2, 3, 4], disembarkDay: 5 }])
  })
  it('two sailings are two; a sailing that ends the programme has no disembarkation day', () => {
    const days = [{ day: 1, accommodation_type: 'cruise' }, { day: 2, accommodation_type: 'hotel' }, { day: 3, accommodation_type: 'cruise' }]
    expect(cruiseSailings(days)).toEqual([
      { nights: 1, durationDays: 2, nightDays: [1], disembarkDay: 2 },
      { nights: 1, durationDays: 2, nightDays: [3], disembarkDay: null },
    ])
    expect(cruiseSailings([{ day: 1, accommodation_type: 'hotel' }])).toEqual([])
  })
})

describe('a dockside stop', () => {
  it('Edfu, Kom Ombo and Esna aboard the ship; however the town is spelled', () => {
    for (const city of ['Edfu', 'Kom Ombo', 'Komombo', 'kom-ombo', 'Esna']) expect(docksideCruiseStop({ city, accommodation_type: 'cruise' }), city).toBe(true)
  })
  it('not Luxor or Aswan, and not a day ashore in the same towns', () => {
    expect(docksideCruiseStop({ city: 'Luxor', accommodation_type: 'cruise' })).toBe(false)
    expect(docksideCruiseStop({ city: 'Aswan', accommodation_type: 'cruise' })).toBe(false)
    expect(docksideCruiseStop({ city: 'Edfu', accommodation_type: 'hotel' })).toBe(false)
  })
})

describe('priced', () => {
  beforeAll(() => { vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key') })
  beforeEach(() => { clearVocabularyMemo(); setMockTables({}) })
  // Services stated on every day, so the only transport in play is the
  // sightseeing (the position defaults would add an airport run).
  const S = (guide: boolean) => ({ airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: guide })
  const CRUISE = [
    { day: 1, title: 'Luxor', city: 'Luxor', meals: N, accommodation_type: 'hotel', attractions: ['Karnak Temple'], services: S(true) },
    { day: 2, title: 'Board', city: 'Luxor', meals: N, accommodation_type: 'cruise', attractions: ['Luxor Temple'], services: S(true) },
    { day: 3, title: 'Kom Ombo', city: 'Kom Ombo', meals: N, accommodation_type: 'cruise', attractions: ['Kom Ombo Temple'], services: S(true) },
    { day: 4, title: 'Aswan', city: 'Aswan', meals: N, accommodation_type: 'cruise', attractions: ['Philae Temple'], services: S(true) },
    { day: 5, title: 'Leave the ship', city: 'Aswan', meals: N, accommodation_type: 'hotel', services: S(false) },
    { day: 6, title: 'Home', city: 'Aswan', meals: N, services: S(false) },
  ]
  const DAY_TOUR = ['Sedan', 'Minivan', 'Van', 'Minibus', 'Bus'].flatMap(v => ['Luxor', 'Kom Ombo', 'Aswan'].map(city => ({ id: `dt-${v}-${city}`, service_code: 'DT', service_type: 'day_tour', vehicle_type: v, city, base_rate_eur: 40, base_rate_non_eur: 40, is_active: true })))
  const price = async (days: unknown[] = CRUISE) => {
    const t = fullRateTables(); t.tour_templates = [{ ...cairoTemplateRow, itinerary: days, duration_days: 6, tour_type: 'multi_day' }]
    t.transportation_rates = DAY_TOUR; setMockTables(t)
    return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, language: 'English', marginPercent: 0 } as never)
  }
  const transport = (r: Awaited<ReturnType<typeof price>>) => r.services.filter(s => s.serviceType === 'transportation').map(s => `d${s.dayNumber} ${s.serviceName} = ${s.unitCost}`)

  it('a day tour on the Luxor and Aswan days; none at Kom Ombo, where the ship docks at the temple', async () => {
    const r = await price()
    expect(transport(r)).toEqual(['d1 Sedan - Luxor = 40', 'd2 Sedan - Luxor = 40', 'd4 Sedan - Aswan = 40'])
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
  })

  it('Edfu aboard needs no vehicle either — no horse carriage as transport, and no gap', async () => {
    const days = CRUISE.map(d => d.day === 3 ? { ...d, title: 'Edfu', city: 'Edfu', attractions: ['Edfu Temple'] } : d)
    const r = await price(days)
    expect(transport(r).some(l => /^d3 /.test(l))).toBe(false)
    expect(transport(r).some(l => /Horse Carriage/i.test(l))).toBe(false)
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
  })
})
