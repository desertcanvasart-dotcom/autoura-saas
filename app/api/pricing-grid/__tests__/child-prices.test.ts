import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GridConfig, GridDay, SelectedItem, SlotValue } from '@/app/pricing-grid/types'
import { calculateDay, calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import { itineraryClientTotal } from '@/lib/itinerary-client-total'
import { computeFxReprice } from '@/lib/itinerary-fx'
import { withChildPrices } from '@/lib/quotes/b2c-quote-price'
import {
  childParty, childShare, cleanChildAges, cleanChildRules, DEFAULT_CHILD_RULES, fullRoomChildren, roomNeedsCheck, savedTravellers,
} from '@/lib/pricing/child-price'

// docs/plans/CHILD-PRICES.md

type Row = Record<string, unknown>
const db = vi.hoisted(() => ({
  inserted: {} as Record<string, Record<string, unknown>[]>,
  services: [] as Record<string, unknown>[],
  companyRules: null as unknown,
  rates: {} as Record<string, unknown[]>,
  season: 0,
}))
vi.mock('@/lib/pricing/grid-rates', () => ({ loadGridRates: async () => db.rates }))
vi.mock('@/lib/quotes/quote-season', () => ({ quoteSeasonFor: async () => ({ season_name: null, season_percent: db.season }) }))
vi.mock('@/lib/supabase-server', () => {
  const table = (name: string) => {
    let payload: Row | null = null
    const q: Record<string, unknown> = {}
    for (const k of ['update', 'delete', 'select', 'eq', 'in', 'is', 'ilike', 'limit', 'order', 'or']) q[k] = () => q
    q.insert = (p: Row) => { payload = p; return q }
    q.maybeSingle = async () => ({ data: name === 'tenants' ? { child_rules: db.companyRules } : null, error: null })
    q.single = async () => {
      const row = { id: `${name}-1`, ...payload }
      ;(db.inserted[name] ??= []).push(row)
      return { data: row, error: null }
    }
    q.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(res)
    return q
  }
  const rpc = async (_fn: string, args: Row) => {
    db.services = (args.p_days as Array<{ services: Row[] }>).flatMap(d => d.services)
    return { data: [{ days_inserted: 1, services_inserted: db.services.length }], error: null }
  }
  return {
    requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', user: { id: 'u1' }, role: 'member', supabase: { from: table, rpc } }),
    createAdminClient: () => ({ rpc: async () => ({ data: 'Q-1', error: null }), from: table }),
  }
})
vi.mock('@/lib/api-role-gate', async original => ({ ...(await original<object>()), gateRole: async () => null }))
const { POST } = await import('@/app/api/pricing-grid/save/route')

const item = (id: string, rate: number, extra: Partial<SelectedItem> = {}): SelectedItem => ({ rateId: id, name: id, rateEur: rate, rateNonEur: rate, ...extra })
const slot = (slotId: string, ...selectedItems: SelectedItem[]): SlotValue => ({ slotId, selectedItems, customAmount: 0 })
const dayOf = (...slots: SlotValue[]): GridDay => ({ id: 'd', dayNumber: 1, title: '', city: 'Cairo', description: '', isExpanded: false, slots })
/** The plan's example: hotel 150, tickets 40 (half for children), meals 30, car and guide 360. */
const example = (ticket: Partial<SelectedItem> = { childDiscountPercent: 50 }) => [dayOf(
  slot('route', item('car', 240)), slot('guide', item('guide', 120)),
  slot('accommodation', item('hotel', 150), item('hotel_supp', 60)),
  slot('entrance_fees', item('ticket', 40, ticket)), slot('meals', item('lunch', 30)),
)]
const config = (extra: Partial<GridConfig> = {}) => ({
  clientType: 'b2c', pax: 3, passport: 'eu', withGuide: true, marginPercent: 30, currency: 'EUR', startDate: '2027-01-10',
  clientName: '', clientEmail: '', clientPhone: '', tourName: 'T', ...extra,
}) as unknown as GridConfig
const rules = DEFAULT_CHILD_RULES

beforeEach(() => {
  db.inserted = {}; db.services = []; db.companyRules = null; db.rates = {}; db.season = 0
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
const save = async (c: GridConfig, days: GridDay[]) =>
  (await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ config: c, days }) }) as never)).json()

describe("the plan's example", () => {
  it('is 442 per adult, 299 for the child and 1,183 in all', () => {
    const t = calculateGrandTotals(example(), config({ childAges: [7] }))
    expect(t).toMatchObject({ costPerPerson: 340, totalCost: 910, sellingPricePerPerson: 442, sellingPriceTotal: 1183, marginAmount: 273 })
    expect(t.children).toEqual([{ age: 7, cost: 230, price: 299 }])
    expect(calculateDay(example()[0], config({ childAges: [7] }))).toMatchObject({ dailyPerPerson: 340, dailyTotal: 910 })
  })
  it('is 1,326 with three adults, and for a partner, whose prices stay the adult ones', () => {
    expect(calculateGrandTotals(example(), config()).sellingPriceTotal).toBe(1326)
    expect(calculateGrandTotals(example(), config({ childAges: [] }))).toEqual(calculateGrandTotals(example(), config()))
    expect(calculateGrandTotals(example(), config({ childAges: [7], clientType: 'b2b' })).sellingPriceTotal).toBe(1326)
  })
  it('is saved the same: travellers, rules, lines and quote', async () => {
    const res = await save(config({ childAges: [7] }), example())
    expect(res).toMatchObject({ success: true, sellingTotal: 1183 })
    expect(db.inserted.itineraries[0]).toMatchObject({ num_adults: 2, num_children: 1, child_ages: [7], child_rules: rules, selling_price: 1183, margin_percent: 30 })
    const lines = db.services as Array<{ service_name: string; total_cost: number; quantity: number; child_costs?: unknown }>
    expect(lines.map(l => [l.service_name, l.quantity, l.total_cost, l.child_costs])).toEqual([
      ['car', 1, 240, undefined], ['guide', 1, 120, undefined],
      ['hotel', 3, 375, [{ age: 7, cost: 75 }]], ['ticket', 3, 100, [{ age: 7, cost: 20 }]], ['lunch', 3, 75, [{ age: 7, cost: 15 }]],
    ])
    expect(itineraryClientTotal(lines, 30)).toBe(1183)
    expect(db.inserted.b2c_quotes[0]).toMatchObject({ num_travelers: 3, selling_price: 1183, price_per_person: 442, child_prices: [{ age: 7, price: 299 }], total_cost: 910 })
  })
  it('without children the save writes no child figures', async () => {
    await save(config(), example())
    expect(db.inserted.itineraries[0]).toMatchObject({ num_adults: 3, num_children: 0, child_ages: null, child_rules: null })
    expect(db.services.some(s => 'child_costs' in s)).toBe(false)
    expect(db.inserted.b2c_quotes[0]).toMatchObject({ selling_price: 1326, price_per_person: 442, child_prices: null })
  })
})

describe('what a child pays', () => {
  it('by age: under 6, 6 to 11, 12 and over, not known', () => {
    const shares = (age: number | null) => (['stay', 'meals', 'tickets', 'activities', 'flights', 'other', 'transport'] as const).map(t => childShare(t, age, rules, { ticketDiscount: 40 }))
    expect(shares(5)).toEqual([0, 0, 0, 100, 100, 100, 100])
    expect(shares(6)).toEqual([50, 50, 60, 100, 100, 100, 100])
    expect(shares(11)).toEqual(shares(6))
    expect(new Set(shares(12))).toEqual(new Set([100]))
    expect(shares(null)).toEqual(shares(12))
  })
  it('a ticket with no discount saved, or 0, is full price', () => {
    for (const ticketDiscount of [undefined, null, 0]) expect(childShare('tickets', 7, rules, { ticketDiscount })).toBe(100)
  })
  it('the ticket discount is read from the rates at the save', async () => {
    db.rates = { entrance_fees: [{ id: 'ticket', name: 'ticket', rateEur: 40, rateNonEur: 40, child_discount_percent: 25 }] }
    await save(config({ childAges: [7] }), example({}))
    expect(db.services.find(s => s.service_name === 'ticket')).toMatchObject({ total_cost: 110, child_costs: [{ age: 7, cost: 30 }] })
  })
  it('one adult: the oldest child pays for the second bed', () => {
    expect([...fullRoomChildren([3, 9], 3, rules)]).toEqual([1])
    expect([...fullRoomChildren([4], 2, rules)]).toEqual([0])
    expect(fullRoomChildren([7], 3, rules).size).toBe(0)
    const t = calculateGrandTotals([dayOf(slot('accommodation', item('hotel', 100), item('supp', 50)), slot('meals', item('m', 10)))], config({ pax: 2, childAges: [4], marginPercent: 0 }))
    expect(t).toMatchObject({ totalCost: 210, children: [{ age: 4, cost: 100, price: 100 }] })
  })
  it('asks for a look at the room with more than one child per room', () => {
    expect(roomNeedsCheck([7], 3, rules)).toBe(false)
    expect(roomNeedsCheck([7, 3], 4, rules)).toBe(true)
    expect(roomNeedsCheck([7, 13], 4, rules)).toBe(false)
    expect(roomNeedsCheck([7, 3], 6, rules)).toBe(false)
    expect(roomNeedsCheck([4], 2, rules)).toBe(false)
  })
  it('markups by type apply to a child too', () => {
    // stay 75 at 15%, tickets 20 at 0%, meals 15 and shared 120 at 30%.
    const t = calculateGrandTotals(example(), config({ childAges: [7], markupByType: { stay: 15, tickets: 0 } }))
    expect(t.children?.[0].price).toBe(281.75)
    expect(t.sellingPricePerPerson).toBe(407.5)
    expect(t.sellingPriceTotal).toBe(1096.75)
  })
  it('a typed amount wins, 0 included, and comes back when the trip is reopened', async () => {
    const days = [dayOf(slot('flights', item('CAI-LXR', 100, { childAmounts: [70, null] })), { slotId: 'other_pp', selectedItems: [], customAmount: 20, childAmounts: [null, 0] })]
    const c = config({ pax: 4, childAges: [7, 3], marginPercent: 0 })
    expect(calculateGrandTotals(days, c)).toMatchObject({ totalCost: 430, children: [{ cost: 90 }, { cost: 100 }] })
    await save(c, days)
    expect(db.services.reduce((s, l) => s + Number(l.total_cost), 0)).toBe(430)
    const slots = mapServicesToSlots(db.services.map((s, i) => ({ id: `s${i}`, rate_eur: null, rate_non_eur: null, ...s })) as never, 4)
    expect(slots.find(s => s.slotId === 'flights')?.selectedItems[0].childAmounts).toEqual([70, null])
    expect(slots.find(s => s.slotId === 'other_pp')).toMatchObject({ customAmount: 20, childAmounts: [null, 0] })
    expect(calculateGrandTotals([dayOf(...slots)], c).totalCost).toBe(430)
  })
})

describe('the save', () => {
  it("uses the trip's own rules, else the company's, else the built-in ones", async () => {
    const half = { groups: [rules.groups[0], { under: 12, shares: { stay: 25, meals: 50 } }] }
    db.companyRules = half
    await save(config({ childAges: [7] }), example())
    expect(db.inserted.itineraries[0]).toMatchObject({ child_rules: half })
    expect(db.services.find(s => s.service_name === 'hotel')).toMatchObject({ total_cost: 337.5 })
    db.inserted = {}
    await save(config({ childAges: [7], childRules: rules }), example())
    expect(db.inserted.itineraries[0]).toMatchObject({ child_rules: rules })
  })
  it('says when a child has no age, and when the room needs a look', async () => {
    const said = async (childAges: Array<number | null>, pax: number) => ((await save(config({ childAges, pax }), example())).warnings as string[]).join(' ')
    expect(await said([null], 3)).toContain('One child has no age')
    expect(await said([7, 3], 4)).toContain('more than one child per room')
    expect(await said([7], 3)).not.toMatch(/child/)
  })
  it("keeps a partner's children as travellers, at adult prices", async () => {
    await save(config({ childAges: [7], clientType: 'b2b' }), example())
    expect(db.inserted.itineraries[0]).toMatchObject({ num_adults: 2, num_children: 1, child_ages: [7], child_rules: null, selling_price: 1326 })
  })
  it('a seasonal premium is on every price, and they still add up', async () => {
    db.season = 10
    await save(config({ childAges: [7] }), example())
    expect(db.inserted.b2c_quotes[0]).toMatchObject({ price_per_person: 486.2, child_prices: [{ age: 7, price: 328.9 }], selling_price: 1301.3, season_premium: 118.3 })
    const yen = withChildPrices(33333.4, [{ age: 7, price: 20000.6 }], 7, 3, 'JPY')
    expect(yen.selling_price).toBe(yen.price_per_person * 2 + yen.child_prices[0].price)
    expect(Number.isInteger(yen.selling_price)).toBe(true)
  })
})

describe('reopening a trip', () => {
  it('counts its children, with or without ages', () => {
    expect(savedTravellers({ num_adults: 2, num_children: 1 })).toEqual({ pax: 3, childAges: [null] })
    expect(savedTravellers({ num_adults: 2, num_children: 2, child_ages: [7] })).toEqual({ pax: 4, childAges: [7, null] })
    expect(savedTravellers({ num_adults: 4, num_children: 0, child_ages: null })).toEqual({ pax: 4, childAges: [] })
    expect(savedTravellers({})).toEqual({ pax: 2, childAges: [] })
  })
  it('a child without an age pays as an adult', () => {
    expect(calculateGrandTotals(example(), config({ childAges: [null] })).sellingPriceTotal).toBe(1326)
  })
})

describe('what is accepted', () => {
  it('ages 0 to 17, and always one adult', () => {
    expect(cleanChildAges([0, '7', 18, -1, '', 'x', 7.9], 9)).toEqual([0, 7, null, null, null, null, 7])
    expect(cleanChildAges([7, 8], 2)).toEqual([7])
    expect(cleanChildAges('7', 3)).toEqual([])
    expect(childParty({ pax: 1, childAges: [7] })).toBeNull()
  })
  it('rules that make sense only', () => {
    expect(cleanChildRules(rules)).toEqual(rules)
    const group = (under: unknown, shares: unknown = {}) => ({ under, shares })
    expect(cleanChildRules({ groups: [group(12, { stay: 120, meals: 50, guide: 10 })] })).toEqual({ groups: [group(12, { meals: 50 })] })
    for (const bad of [
      null, [], {}, { groups: {} }, { groups: [null] }, { groups: [group(0)] }, { groups: [group(6), group(6)] }, { groups: [group(6), group(2)] },
      { groups: [group(19)] }, { groups: [group(2.5)] }, { groups: [group(12, null)] }, { groups: [1, 2, 3, 4, 5, 6, 7].map(n => group(n)) },
    ]) expect(cleanChildRules(bad), JSON.stringify(bad)).toBeNull()
  })
  it('three age groups each pay their own share', () => {
    const three = { groups: [{ under: 2, shares: { stay: 0, tickets: 0 } }, { under: 6, shares: { stay: 20 } }, { under: 12, shares: { stay: 40 } }] }
    expect([0, 1, 2, 5, 6, 11, 12, null].map(age => childShare('stay', age, three))).toEqual([0, 0, 20, 20, 40, 40, 100, 100])
    // Tickets left empty: the ticket's own discount, in every group.
    expect([1, 3, 8].map(age => childShare('tickets', age, three, { ticketDiscount: 50 }))).toEqual([0, 50, 50])
  })
  it('rules saved with two fixed groups price every age as before', () => {
    const old = (youngUnder: number, adultFrom: number, young: object, child: object) => cleanChildRules({ youngUnder, adultFrom, young, child })!
    expect(old(6, 12, { stay: 0, meals: 0, tickets: 0 }, { stay: 50, meals: 50 })).toEqual(rules)
    // A small child's empty ticket box was the full price.
    expect([3, 8].map(age => childShare('tickets', age, old(6, 12, {}, {}), { ticketDiscount: 50 }))).toEqual([100, 50])
    expect(old(0, 12, {}, { stay: 50 }).groups.map(g => g.under)).toEqual([12])
    expect(old(2, 2, { stay: 0 }, { stay: 50 }).groups.map(g => g.under)).toEqual([2])
    expect(cleanChildRules({ youngUnder: 13, adultFrom: 12, young: {}, child: {} })).toBeNull()
  })
})

it('a new exchange rate restates the children with the line', () => {
  const rates = [{ base_currency: 'EUR', target_currency: 'USD', rate: 2, is_active: true }]
  const line = { id: 'l', supplier_currency: 'USD', supplier_cost_original: 120, quantity: 3, unit_cost: 100, total_cost: 250 }
  expect(computeFxReprice([{ ...line, child_costs: [{ age: 7, cost: 50 }] }], rates).patches[0]).toMatchObject({ unit_cost: 60, total_cost: 150, child_costs: [{ age: 7, cost: 30 }] })
  expect(computeFxReprice([line], rates).patches[0]).toMatchObject({ unit_cost: 60, total_cost: 180 })
})
