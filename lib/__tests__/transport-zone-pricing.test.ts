// Transport priced by the hotel's area, and by the sights a card covers
// (docs/transport-zones/PLAN.md step 4, owner decisions D1–D10, 2026-11-16).
import { vi, describe, it, expect, beforeAll } from 'vitest'
import { chooseCardForSights, chooseNamedCard, pickupZoneFor } from '@/lib/pricing/transport-zone'
import { transportLookupKey } from '@/lib/pricing/transport-suppliers'
import { setMockTablesStamped as setMockTables } from './_mock-supabase'
import { TEMPLATE_ID, cairoTemplateRow, fullRateTables } from './fixtures/sample-templates'

vi.mock('@supabase/supabase-js', async () => {
  const mock = await import('./_mock-supabase')
  return { createClient: () => mock.createMockClient() }
})
import { calculateDayBasedPricing } from '@/lib/auto-pricing-service'

describe('pickupZoneFor — the area of the guests\' hotel', () => {
  const days = [
    { city: 'Cairo', accommodation_type: 'hotel' },                       // 0 arrive Cairo
    { city: 'Cairo', accommodation_type: 'none' },                        // 1 leave Cairo (slept there last night)
    { city: 'Luxor', accommodation_type: 'cruise' },                      // 2 cruise
    { city: 'Luxor', accommodation_type: 'cruise', pickup_zone: 'west_bank' }, // 3 cruise, stated
    { city: 'Aswan', accommodation_type: 'hotel' },                       // 4
  ]
  const hotel = (c: string) => ({ Cairo: 'october', Aswan: null } as Record<string, string | null>)[c]
  it('arriving at a hotel: its area', () => expect(pickupZoneFor(days, 0, 'Cairo', hotel)).toBe('october'))
  it('setting out from last night\'s hotel: its area', () => expect(pickupZoneFor(days, 1, 'Cairo', hotel)).toBe('october'))
  it('no hotel night there (a cruise): the default', () => expect(pickupZoneFor(days, 2, 'Luxor', hotel)).toBeNull())
  it('a day that states its pickup area keeps it (D9)', () => expect(pickupZoneFor(days, 3, 'Luxor', hotel)).toBe('west_bank'))
  it('a hotel with no area: the default', () => expect(pickupZoneFor(days, 4, 'Aswan', hotel)).toBeNull())
  it('another city than the day\'s: only that city\'s adjacent hotel nights count', () => expect(pickupZoneFor(days, 4, 'Luxor', hotel)).toBeNull())
})

describe('chooseCardForSights — the smallest card covering the day (D4, D8)', () => {
  const c = (name: string, price: number, covers: string[], starred = false) => ({ route_name: name, base_rate_eur: price, covers_sights: covers, is_preferred: starred })
  const east = c('EAST BANK', 30, ['Karnak Temple', 'Luxor Temple'])
  const eastExt = c('EAST BANK EXTENDED', 45, ['Karnak Temple', 'Luxor Temple', 'Dendera Temple'])
  const west = c('WEST BANK', 35, ['Valley Of Kings', 'Hatshepsut Temple', 'Colossi of Memnon'])
  const both = c('EAST & WEST BANK', 60, ['Karnak Temple', 'Luxor Temple', 'Valley Of Kings', 'Hatshepsut Temple', 'Colossi of Memnon'])
  const cards = [east, eastExt, west, both]
  const pick = (sights: string[], from = cards) => chooseCardForSights(from, sights)
  it('Karnak alone → East Bank', () => expect(pick(['karnak temple'])).toEqual({ kind: 'card', card: east }))
  it('Karnak + Dendera → East Bank Extended', () => expect(pick(['Karnak Temple', 'Dendera Temple'])).toEqual({ kind: 'card', card: eastExt }))
  it('Karnak + Valley of the Kings → East & West Bank', () => expect(pick(['Karnak Temple', 'Valley Of Kings'])).toEqual({ kind: 'card', card: both }))
  it('nothing covers → a gap naming the cards, unless a card lists no sights', () => {
    expect(pick(['Abu Simbel'])).toEqual({ kind: 'uncovered', cards: ['EAST BANK', 'EAST BANK EXTENDED', 'WEST BANK', 'EAST & WEST BANK'] })
    const plain = c('LUXOR-DAY-TOUR', 50, [])
    expect(pick(['Abu Simbel'], [...cards, plain])).toEqual({ kind: 'card', card: plain })
  })
  it('equally small: the starred one, else the cheapest with the choice recorded', () => {
    const east2 = c('EAST BANK (Co B)', 28, ['Karnak Temple', 'Luxor Temple'])
    expect(pick(['Karnak Temple'], [east, east2])).toEqual({ kind: 'card', card: east2, routeChoice: { chosen: 'EAST BANK (Co B)', others: ['EAST BANK'], amongStarred: false } })
    const eastStar = { ...east, is_preferred: true }
    expect(pick(['Karnak Temple'], [eastStar, east2])).toEqual({ kind: 'card', card: eastStar })
  })
  it('a day with no sights prefers a card that lists none', () => {
    const plain = c('LUXOR-TRANSFER', 20, [])
    expect(pick([], [east, plain])).toEqual({ kind: 'card', card: plain })
  })
})

describe('chooseNamedCard — the card a car & guide day names (2026-12-01)', () => {
  const c = (name: string, price: number, covers: string[], starred = false) => ({ route_name: name, base_rate_eur: price, covers_sights: covers, is_preferred: starred })
  const town = c('Hotel → Town Tour → Hotel', 1650, ['Unfinished Obelisk', 'Nubia Museum', 'Elephantine Island'])
  const full = c('Hotel → Full Day in Town (8 hrs)', 4400, [])
  it('names a card that lists sights: that card, though the day has none', () => {
    expect(chooseNamedCard([town, full], 'Hotel → Town Tour → Hotel')).toBe(town)
    expect(chooseCardForSights([town, full], [])).toEqual({ kind: 'card', card: full })
  })
  it('matches the name loosely (case, spaces)', () => expect(chooseNamedCard([town, full], '  hotel → town tour → hotel ')).toBe(town))
  it('an unknown or empty name: null, so the sights choose', () => {
    expect(chooseNamedCard([town, full], 'Hotel → Nowhere')).toBeNull()
    expect(chooseNamedCard([town, full], '')).toBeNull()
    expect(chooseNamedCard([town, full], undefined)).toBeNull()
  })
  it('several cards of that name: the starred, else the cheapest', () => {
    const town2 = c('Hotel → Town Tour → Hotel', 1500, [])
    expect(chooseNamedCard([town, town2], 'Hotel → Town Tour → Hotel')).toBe(town2)
    const townStar = { ...town, is_preferred: true }
    expect(chooseNamedCard([townStar, town2], 'Hotel → Town Tour → Hotel')).toBe(townStar)
  })
})

describe('the area is part of the lookup key', () => {
  it('a West Bank card and the city card do not compete', () => {
    const a = { service_type: 'airport_transfer', city: 'Luxor', vehicle_type: 'sedan' }
    expect(transportLookupKey({ ...a, zone: 'west_bank' })).not.toBe(transportLookupKey({ ...a, zone: null }))
  })
})

describe('through the engine', () => {
  beforeAll(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-key')
  })
  const zones = [
    { id: 'z1', city: 'Cairo', key: 'cairo', label: 'Cairo', is_default: true, rank: 1 },
    { id: 'z2', city: 'Cairo', key: 'october', label: '6th of October & Sheikh Zayed', is_default: false, rank: 2 },
  ]
  type Row = Record<string, unknown>
  const run = async (o: { hotelZone?: string | null; cards?: (base: Row[]) => Row[]; template?: Row } = {}) => {
    const tables = fullRateTables()
    tables.tour_templates = [o.template ?? JSON.parse(JSON.stringify(cairoTemplateRow))]
    tables.city_zones = zones
    tables.accommodation_rates = (tables.accommodation_rates as Row[]).map(h => ({ ...h, zone: o.hotelZone ?? null }))
    const base = tables.transportation_rates as Row[]
    tables.transportation_rates = o.cards ? o.cards(base) : base
    setMockTables(tables)
    return calculateDayBasedPricing({ templateId: TEMPLATE_ID, tenantId: 'test-tenant', tier: 'standard', isEurPassport: true, language: 'English', marginPercent: 25 })
  }
  const day2 = (r: Awaited<ReturnType<typeof run>>) => r.services.find(s => s.serviceType === 'transportation' && s.dayNumber === 2)

  it('a hotel with no area, or the default area, prices the city card exactly as before', async () => {
    const before = await run()
    const asDefault = await run({ hotelZone: 'cairo', cards: b => b.map(c => ({ ...c, zone: 'cairo' })) })
    expect(day2(asDefault)!.unitCost).toBe(day2(before)!.unitCost)
    expect(asDefault.paxPricing).toEqual(before.paxPricing)
  })
  it('a 6th of October hotel with no 6th of October card: a gap naming the area, never the city price (D3)', async () => {
    const r = await run({ hotelZone: 'october' })
    expect(day2(r)?.unitCost ?? 0).toBe(0)
    expect(r.complete).toBe(false)
    expect(r.holes.some(h => h.kind === 'transport' && /for 6th of October & Sheikh Zayed hotels/.test(h.message))).toBe(true)
  })
  it('a 6th of October hotel with a 6th of October card: that card, in the lines and the money alike', async () => {
    const r = await run({ hotelZone: 'october', cards: b => [...b, ...b.map(c => ({ ...c, id: `${c.id}-oct`, zone: 'october', route_name: 'CAIRO-DAY-TOUR-OCTOBER', base_rate_eur: Number(c.base_rate_eur) + 15, base_rate_non_eur: Number(c.base_rate_non_eur) + 15 }))] })
    expect(day2(r)!.serviceName).toBe('CAIRO-DAY-TOUR-OCTOBER')
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
    const base = await run({ hotelZone: null })
    // +15 per vehicle, once (one transport day) — the money follows the line.
    expect(r.paxPricing[1].withoutLeader.totalCost - base.paxPricing[1].withoutLeader.totalCost).toBeCloseTo(15, 5)
  })
  it('cards listing sights: the smallest covering the day\'s two sights', async () => {
    const r = await run({ cards: b => b.flatMap(c => [
      { ...c, id: `${c.id}-pyr`, route_name: 'PYRAMIDS ONLY', base_rate_eur: 40, covers_sights: ['Pyramids of Giza'] },
      { ...c, id: `${c.id}-both`, route_name: 'PYRAMIDS + MUSEUM', base_rate_eur: 65, covers_sights: ['Pyramids of Giza', 'Egyptian Museum'] },
      { ...c, id: `${c.id}-all`, route_name: 'ALL CAIRO', base_rate_eur: 90, covers_sights: ['Pyramids of Giza', 'Egyptian Museum', 'Citadel'] },
    ]) })
    expect(day2(r)!.serviceName).toBe('PYRAMIDS + MUSEUM')
    expect(day2(r)!.unitCost).toBe(65)
    expect(r.warnings.some(w => /priced the cheapest/.test(w))).toBe(false)
  })
  it('cards listing sights and none covering the day: a gap naming the sights', async () => {
    const r = await run({ cards: b => b.map(c => ({ ...c, route_name: 'PYRAMIDS ONLY', covers_sights: ['Pyramids of Giza'] })) })
    expect(r.complete).toBe(false)
    expect(r.holes.some(h => h.kind === 'transport' && /covers Pyramids of Giza \+ Egyptian Museum/.test(h.message))).toBe(true)
  })

  // A price list imported as named routes lists no sights (Travel2Egypt Luxor and Aswan, 2026-12-06).
  const routes = (b: Row[]) => b.flatMap(c => [
    { ...c, id: `${c.id}-far`, route_name: 'Hotel → Aswan', base_rate_eur: 100, is_preferred: true },
    { ...c, id: `${c.id}-near`, route_name: 'Hotel → Museum → Hotel', base_rate_eur: 20 },
    { ...c, id: `${c.id}-8h`, route_name: 'City Full Day (8 hrs)', duration: '8 hrs', base_rate_eur: 60 },
  ])
  const named = async (transport_card?: string) => {
    const template = JSON.parse(JSON.stringify(cairoTemplateRow))
    if (transport_card) template.itinerary.find((d: Row) => d.day === 2).transport_card = transport_card
    return run({ cards: routes, template })
  }
  it('the card a day names is used when no card lists sights, over the starred one', async () => {
    expect(day2(await named())!.serviceName).toBe('Hotel → Aswan')
    const r = await named('Hotel → Museum → Hotel')
    expect(day2(r)!.serviceName).toBe('Hotel → Museum → Hotel')
    expect(day2(r)!.unitCost).toBe(20)
  })
  it('a named card that carries a length is found too; the money follows the line', async () => {
    const near = await named('Hotel → Museum → Hotel'), full = await named('City Full Day (8 hrs)')
    expect(day2(full)!.unitCost).toBe(60)
    expect(full.paxPricing[1].withoutLeader.totalCost - near.paxPricing[1].withoutLeader.totalCost).toBeCloseTo(40, 5)
  })
  it('a name no card has: the plain choice, as before', async () => {
    expect(day2(await named('Hotel → Nowhere'))!.serviceName).toBe('Hotel → Aswan')
  })

  // "Any area": one price for every area of the city (operator, 2026-12-03).
  const anyArea = (extra: Row = {}) => (b: Row[]) => b.map(c => ({ ...c, zone: 'any', route_name: 'CAIRO ANY AREA', ...extra }))
  it('an Any area card prices a hotel with no area, a default-area hotel and a 6th of October hotel alike', async () => {
    const plain = await run()
    for (const hotelZone of [null, 'cairo', 'october']) {
      const r = await run({ hotelZone, cards: anyArea() })
      expect(day2(r)!.serviceName, String(hotelZone)).toBe('CAIRO ANY AREA')
      expect(day2(r)!.unitCost, String(hotelZone)).toBe(day2(plain)!.unitCost)
      expect(r.holes.filter(h => h.kind === 'transport'), String(hotelZone)).toEqual([])
    }
  })
  it('a card for the hotel\'s own area still wins over an Any area card', async () => {
    const r = await run({ hotelZone: 'october', cards: b => [
      ...anyArea()(b),
      ...b.map(c => ({ ...c, id: `${c.id}-oct`, zone: 'october', route_name: 'CAIRO-DAY-TOUR-OCTOBER', base_rate_eur: Number(c.base_rate_eur) + 15 })),
    ] })
    expect(day2(r)!.serviceName).toBe('CAIRO-DAY-TOUR-OCTOBER')
  })
  it('sights: the area\'s card that covers them wins; when none does, the Any area card that does', async () => {
    const r = await run({ cards: b => [
      ...b.map(c => ({ ...c, id: `${c.id}-pyr`, route_name: 'PYRAMIDS ONLY', covers_sights: ['Pyramids of Giza'] })),
      ...anyArea({ covers_sights: ['Pyramids of Giza', 'Egyptian Museum'] })(b),
    ] })
    expect(day2(r)!.serviceName).toBe('CAIRO ANY AREA')
    expect(r.holes.filter(h => h.kind === 'transport')).toEqual([])
  })
  it('neither covers the day\'s sights: one gap naming every card it looked at', async () => {
    const r = await run({ cards: b => [
      ...b.map(c => ({ ...c, id: `${c.id}-pyr`, route_name: 'PYRAMIDS ONLY', covers_sights: ['Pyramids of Giza'] })),
      ...anyArea({ covers_sights: ['Egyptian Museum'] })(b),
    ] })
    expect(r.complete).toBe(false)
    expect(r.holes.some(h => h.kind === 'transport' && /PYRAMIDS ONLY, CAIRO ANY AREA/.test(h.message))).toBe(true)
  })

  // A card filed under the city next door (Travel2Egypt's "Day tour (Dahshur)" under Giza, 2026-12-15).
  const giza = (b: Row[], over: Row = {}) => b.map(c => ({ ...c, id: `${c.id}-giza`, city: 'Giza', origin_city: null, route_name: 'GIZA CAR', base_rate_eur: 77, covers_sights: ['Pyramids of Giza', 'Egyptian Museum'], ...over }))
  it('a Giza card covering a Cairo day wins over a Cairo card that lists no sights, and fills a gap', async () => {
    for (const cairo of [{}, { route_name: 'OTHER SIGHTS', covers_sights: ['Citadel'] }]) {
      const r = await run({ cards: b => [...b.map(c => ({ ...c, ...cairo })), ...giza(b)] })
      expect(day2(r)!.serviceName).toBe('GIZA CAR')
      expect(day2(r)!.unitCost).toBe(77)
    }
  })
  it('the city\'s own covering card wins, whatever its area column says', async () => {
    const covers = { route_name: 'CAIRO CAR', covers_sights: ['Pyramids of Giza', 'Egyptian Museum'] }
    expect(day2(await run({ cards: b => [...b.map(c => ({ ...c, ...covers })), ...giza(b)] }))!.serviceName).toBe('CAIRO CAR')
    expect(day2(await run({ cards: b => [...anyArea(covers)(b), ...giza(b)] }))!.serviceName).toBe('CAIRO CAR')
  })
  it('not a Giza card missing a sight, a far city\'s card, nor for a hotel outside the usual area', async () => {
    const plain = day2(await run())!.serviceName
    expect(day2(await run({ cards: b => [...b, ...giza(b, { covers_sights: ['Pyramids of Giza'] })] }))!.serviceName).toBe(plain)
    expect(day2(await run({ cards: b => [...b, ...giza(b, { city: 'Alexandria' })] }))!.serviceName).toBe(plain)
    const oct = await run({ hotelZone: 'october', cards: b => [...b.map(c => ({ ...c, zone: 'october', route_name: 'OCTOBER CAR' })), ...giza(b)] })
    expect(day2(oct)!.serviceName).toBe('OCTOBER CAR')
  })
})
