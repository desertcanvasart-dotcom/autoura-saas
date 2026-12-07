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
import { calculateDayBasedPricing, clearVocabularyMemo, previewDayTransport } from '@/lib/auto-pricing-service'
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
  it('two of them on one day, however they are joined; not one of them with Luxor', () => {
    for (const city of ['Edfu / Kom Ombo', 'Edfu & Kom Ombo', 'Edfu and Kom Ombo', 'Esna, Edfu', 'Edfu - Kom Ombo']) expect(docksideCruiseStop({ city, accommodation_type: 'cruise' }), city).toBe(true)
    expect(docksideCruiseStop({ city: 'Edfu / Luxor', accommodation_type: 'cruise' })).toBe(false)
    expect(docksideCruiseStop({ city: '', accommodation_type: 'cruise' })).toBe(false)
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
  const price = async (days: unknown[] = CRUISE, rates: unknown[] = DAY_TOUR) => {
    const t = fullRateTables(); t.tour_templates = [{ ...cairoTemplateRow, itinerary: days, duration_days: 6, tour_type: 'multi_day' }]
    t.transportation_rates = rates; setMockTables(t)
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

  // Travel2Egypt keeps no "day tour" in Luxor or Aswan: one Transfer Within
  // City route per visit (2026-12-06). A day aboard takes the route naming
  // its sights; a day ashore is not changed by this.
  const ROUTES = (['Sedan', 'Van'] as const).flatMap(v => [
    ['Luxor', 'Hotel → Karnak Temple → Hotel', 30], ['Luxor', 'Hotel → Luxor Temple → Hotel', 25],
    ['Luxor', 'Hotel → Karnak + Luxor Temples → Hotel', 45], ['Luxor', 'Airport ↔ Hotel', 20],
    ['Aswan', 'Hotel → Philae Temple → Hotel', 35], ['Aswan', 'Hotel → Full Day in Town (8 hrs)', 80],
  ].map(([city, route_name, rate], i) => ({
    id: `r${i}-${v}`, service_code: `R${i}`, service_type: 'transfer_within_city', vehicle_type: v, city, destination_city: city,
    route_name, base_rate_eur: (rate as number) + (v === 'Van' ? 10 : 0), base_rate_non_eur: 0, is_active: true,
    capacity_min: v === 'Sedan' ? 1 : 3, capacity_max: v === 'Sedan' ? 2 : 7,
  })))

  it("an agency with one route per visit: each day aboard takes the route naming its sights", async () => {
    const r = await price(CRUISE, ROUTES)
    const lines = transport(r)
    expect(lines).toContain('d2 Hotel → Luxor Temple → Hotel = 25')
    expect(lines).toContain('d4 Hotel → Philae Temple → Hotel = 35')
    expect(lines.some(l => /^d3 /.test(l))).toBe(false)
    // Day 1 is ashore: no day tour rate, a gap as before. Days 2 and 4 only
    // for the group sizes these routes have no vehicle for.
    const holes = r.holes.filter(h => h.kind === 'transport')
    expect([...new Set(holes.filter(h => h.dayNumber !== 1).map(h => h.vehicleType))]).toEqual(['Minibus', 'Bus'])
    expect(holes.some(h => h.dayNumber === 1 && h.vehicleType === 'Sedan')).toBe(true)
  })

  it("no route names the day's sights: the city's full day, with a note", async () => {
    const days = CRUISE.map(d => d.day === 4 ? { ...d, attractions: ['Nubia Museum'] } : d)
    const r = await price(days, ROUTES)
    expect(transport(r)).toContain('d4 Hotel → Full Day in Town (8 hrs) = 80')
    expect(r.warnings.some(w => /Day 4: no Aswan route names Nubia Museum/.test(w))).toBe(true)
  })

  // The day the party leaves the ship (2026-12-07): Travel2Egypt's 7-day
  // package flies Luxor → Cairo that evening, so the day is filed under Cairo
  // and lists its Luxor transport itself.
  const LEAVING = { day: 5, title: 'Leave the ship, fly to Cairo', city: 'Cairo', meals: N, accommodation_type: 'hotel', attractions: ['Karnak Temple'], services: S(true),
    transport_type: 'flight', leg_from: 'Luxor', leg_to: 'Cairo',
    transport_lines: [{ city: 'Luxor', service_type: 'day_tour' }, { city: 'Luxor', service_type: 'transfer_within_city' }] }
  const leaving = (over = {}) => CRUISE.map(d => d.day === 5 ? { ...LEAVING, ...over } : d)
  const priced = (r: Awaited<ReturnType<typeof price>>) => transport(r).filter(l => !/no rate = 0$/.test(l))
  const ROAD_OUT = ['Sedan', 'Van'].map(v => ({ id: `out-${v}`, service_code: 'OUT', service_type: 'transfer_within_city', vehicle_type: v, city: 'Luxor', destination_city: 'Aswan',
    route_name: 'Hotel → Aswan', base_rate_eur: 103, base_rate_non_eur: 0, is_active: true, is_preferred: true, capacity_min: v === 'Sedan' ? 1 : 3, capacity_max: v === 'Sedan' ? 2 : 7 }))

  it("leaving the ship: the sightseeing line takes the route naming the sights; the local transfer stays in the city", async () => {
    const r = await price(leaving(), [...ROUTES, ...ROAD_OUT])
    expect(priced(r).filter(l => /^d5 /.test(l))).toEqual(['d5 Hotel → Karnak Temple → Hotel = 30', 'd5 Airport ↔ Hotel = 20'])
    expect(r.holes.filter(h => h.kind === 'transport' && h.dayNumber === 5 && h.vehicleType === 'Sedan')).toEqual([])
  })

  it('leaving the ship and staying in the port: the automatic car too', async () => {
    const days = CRUISE.map(d => d.day === 5 ? { ...d, attractions: ['Philae Temple'], services: S(true) } : d)
    expect(priced(await price(days, ROUTES))).toContain('d5 Hotel → Philae Temple → Hotel = 35')
  })

  it('not a day ashore with no night aboard before it, and not another city', async () => {
    const ashore = await price(leaving().map(d => d.day === 4 ? { ...d, accommodation_type: 'hotel' } : d), ROUTES)
    expect(priced(ashore).some(l => /^d5 Hotel → Karnak/.test(l))).toBe(false)
    const cairo = ROUTES.map(x => ({ ...x, city: 'Cairo', destination_city: 'Cairo' }))
    const r = await price(leaving({ transport_lines: [{ city: 'Cairo', service_type: 'day_tour' }] }), cairo)
    expect(priced(r).some(l => /^d5 /.test(l))).toBe(false)
  })

  it('a missing dinner transfer aboard is a gap, never a temple visit', async () => {
    const days = CRUISE.map(d => d.day === 4 ? { ...d, transport_lines: [{ city: 'Aswan', service_type: 'outside_dinner' }] } : d)
    expect(priced(await price(days, ROUTES)).some(l => /^d4 /.test(l))).toBe(false)
  })

  it("the day editor's preview shows the cars pricing charges", async () => {
    const days = leaving()
    const r = await price(days, [...ROUTES, ...ROAD_OUT])
    const preview = await previewDayTransport({ tenantId: 'test-tenant' } as never, days, { tourType: 'multi_day', pax: 2 })
    const shown = preview.flatMap(d => d.lines.filter(l => l.cost != null).map(l => `d${d.day} ${l.rateName} = ${l.cost}`))
    expect(shown).toEqual(priced(r))
  })
})
