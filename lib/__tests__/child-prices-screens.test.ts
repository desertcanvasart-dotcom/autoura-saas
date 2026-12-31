import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NextRequest } from 'next/server'
import type { GridConfig, GridDay, SelectedItem, SlotValue } from '@/app/pricing-grid/types'
import { calculateGrandTotals, childLines } from '@/app/pricing-grid/lib/calculator'
import { childName, childNotes, gridPartyText, gridPriceRows, keepChildAmounts, pastedChildrenNote, removeChild, setTravellers, withChildAmount } from '@/app/pricing-grid/lib/children'
import { applyLateDefaults, freshConfig, readCompanyDefaults, withCompanyChildRules } from '@/app/pricing-grid/lib/starting-config'
import { childGroupName, childParty, childRulesError, DEFAULT_CHILD_RULES, sameChildRules, withChildShare, withGroupAdded, withGroupRemoved } from '@/lib/pricing/child-price'
import { enquiryNote, type ExternalEnquiry } from '@/lib/publish/external-enquiry'
import { childAgesFromNote, quoteStart, readChildAges } from '@/lib/publish/quote-from-enquiry'

// docs/plans/CHILD-PRICES.md, stage A part 3: Settings, the Quote Builder's
// boxes and website requests.

const db = vi.hoisted(() => ({ role: 'admin', update: null as Record<string, unknown> | null }))
vi.mock('@/lib/supabase-server', () => {
  const q: Record<string, unknown> = {}
  q.select = () => q
  q.eq = () => q
  q.update = (patch: Record<string, unknown>) => { db.update = patch; return q }
  q.single = async () => ({ data: db.update, error: null })
  return { requireAuth: async () => ({ error: null, supabase: { from: () => q }, tenant_id: 't1', role: db.role, user: { id: 'u1' } }) }
})
const { PATCH } = await import('@/app/api/settings/pricing/route')
const patch = async (child_rules: unknown) => (await PATCH({ json: async () => ({ child_rules }) } as unknown as NextRequest)).status
beforeEach(() => { db.role = 'admin'; db.update = null })

const own = { groups: [{ under: 4, shares: { stay: 0 } }, { under: 13, shares: { stay: 60, tickets: 25 } }] }
const older = (shares: unknown, under: unknown = 13) => ({ groups: [own.groups[0], { under, shares }] })

describe('the table in Settings', () => {
  it('saves the rules, and null goes back to the usual ones', async () => {
    expect(await patch(own)).toBe(200)
    expect(db.update).toEqual({ child_rules: own })
    expect(await patch(null)).toBe(200)
    expect(db.update).toEqual({ child_rules: null })
  })
  it('refuses what it cannot price with', async () => {
    for (const bad of [
      'x', [], {}, older({}, 3), older({}, 19), older({}, 4.5),
      older({ stay: 101 }), older({ stay: -1 }), older({ stay: '50' }), older({ hotel: 0 }), older(null),
    ]) {
      expect(childRulesError(bad), JSON.stringify(bad)).not.toBeNull()
      expect(await patch(bad)).toBe(400)
    }
    expect(db.update).toBeNull()
  })
  it('is for admins', async () => {
    db.role = 'manager'
    expect(await patch(own)).toBe(403)
  })
  it('knows when nothing changed', () => {
    expect(sameChildRules(null, DEFAULT_CHILD_RULES)).toBe(true)
    // An empty box is 100%, but an empty ticket box is each ticket's own discount.
    expect(sameChildRules(null, withChildShare(DEFAULT_CHILD_RULES, 1, 'flights', 100))).toBe(true)
    expect(sameChildRules(null, withChildShare(DEFAULT_CHILD_RULES, 1, 'tickets', 100))).toBe(false)
    expect(withChildShare(DEFAULT_CHILD_RULES, 0, 'meals', null).groups[0].shares).toEqual({ stay: 0, tickets: 0 })
  })
  it('adding a group changes no price until its box is changed; removing one gives its ages to the next', () => {
    const added = withGroupAdded(DEFAULT_CHILD_RULES)
    expect(added.groups.map((_, i) => childGroupName(added, i))).toEqual(['Under 3', '3 to 5', '6 to 11'])
    expect(sameChildRules(added, null)).toBe(true)
    expect(withGroupRemoved(added, 0).groups.map(g => g.under)).toEqual([6, 12])
    // The oldest goes to the one before, so the adult price still starts at 12.
    expect(withGroupRemoved(added, 2).groups.map(g => g.under)).toEqual([3, 12])
    const one = { groups: [{ under: 1, shares: {} }] }
    expect(withGroupRemoved(one, 0)).toBe(one)
    expect(withGroupAdded(one)).toBe(one)
  })
})

describe('what a quote starts with', () => {
  const builtIn = { pax: 2, tier: 'standard', clientType: 'b2c', currency: 'EUR', marginPercent: 25, itineraryId: null } as unknown as GridConfig
  const company = readCompanyDefaults({ child_rules: own })
  const none = readCompanyDefaults({ child_rules: null })

  it('is the company\'s rules, with no children from the last quote', () => {
    expect(freshConfig(builtIn, company)).toMatchObject({ pax: 2, childRules: own })
    expect(freshConfig(builtIn, company).childAges).toBeUndefined()
    expect(freshConfig(builtIn, none).childRules).toBeNull()
  })
  it('a trip priced with children keeps its own; one without any takes the company\'s, as the save does', () => {
    const saved = { ...builtIn, itineraryId: 'i1', childRules: DEFAULT_CHILD_RULES }
    expect(withCompanyChildRules(applyLateDefaults(saved, builtIn, company), company)).toBe(saved)
    expect(withCompanyChildRules({ ...builtIn, itineraryId: 'i1', childRules: null }, company).childRules).toEqual(own)
    expect(withCompanyChildRules(builtIn, none)).toBe(builtIn)
  })
})

const item = (id: string, rate: number, extra: Partial<SelectedItem> = {}): SelectedItem => ({ rateId: id, name: id, rateEur: rate, rateNonEur: rate, ...extra })
const slot = (slotId: string, ...selectedItems: SelectedItem[]): SlotValue => ({ slotId, selectedItems, customAmount: 0 })
const dayOf = (...slots: SlotValue[]): GridDay => ({ id: 'd', dayNumber: 1, title: '', city: 'Cairo', description: '', isExpanded: false, slots })
const config = (extra: Partial<GridConfig> = {}) => ({ clientType: 'b2c', pax: 3, passport: 'eu', withGuide: true, marginPercent: 30, currency: 'EUR', ...extra }) as unknown as GridConfig
const example = (hotel: Partial<SelectedItem> = {}) => [dayOf(
  slot('route', item('car', 240)), slot('guide', item('guide', 120)), slot('accommodation', item('hotel', 150, hotel), item('supp', 60)),
  slot('entrance_fees', item('ticket', 40, { childDiscountPercent: 50 })), slot('meals', item('lunch', 30)),
)]

describe('the boxes', () => {
  it('children are part of the travellers', () => {
    expect(setTravellers({ pax: 2 }, { children: 1 })).toEqual({ pax: 3, childAges: [null] })
    expect(setTravellers({ pax: 3, childAges: [7] }, { adults: 4 })).toEqual({ pax: 5, childAges: [7] })
    expect(setTravellers({ pax: 4, childAges: [7, 9] }, { children: 1 })).toEqual({ pax: 3, childAges: [7] })
    expect(setTravellers({ pax: 2 }, { adults: 0 })).toEqual({ pax: 1, childAges: [] })
    expect(removeChild({ pax: 4, childAges: [7, 9] }, 0)).toEqual({ pax: 3, childAges: [9] })
  })
  it('show the plan\'s family: 442, 299 and 1,183', () => {
    const c = config({ childAges: [7] })
    const totals = calculateGrandTotals(example(), c)
    expect(gridPriceRows(totals, c)).toEqual([{ label: 'Each adult', count: 2, price: 442 }, { label: 'Child (7)', count: 1, price: 299 }])
    expect(totals.sellingPriceTotal).toBe(1183)
    expect(gridPartyText(c)).toBe('2 adults, 1 child (7)')
  })
  it('say what they always said without children', () => {
    const c = config()
    expect(gridPriceRows(calculateGrandTotals(example(), c), c)).toBeNull()
    expect([gridPartyText(c), childNotes(c, example())]).toEqual(['3 pax', []])
  })
  it('list only what is paid per person, and not the single supplement', () => {
    const c = config({ childAges: [7] }), party = childParty(c)!
    const lines = example()[0].slots.flatMap(s => childLines(s, c, party))
    expect(lines.map(l => [l.name, l.adult, l.children[0].cost])).toEqual([['hotel', 150, 75], ['ticket', 40, 20], ['lunch', 30, 15]])
  })
})

describe('a price typed for a child', () => {
  it('moves that child\'s price only, and an emptied box goes back', () => {
    const c = config({ childAges: [7] })
    const typed = calculateGrandTotals(example({ childAmounts: withChildAmount(undefined, 0, 0) }), c)
    expect([typed.sellingPricePerPerson, typed.children?.[0].price]).toEqual([442, 201.5])
    expect(withChildAmount([0], 0, null)).toBeUndefined()
    expect(withChildAmount(undefined, 1, 5)).toEqual([null, 5])
    const line = childLines(example({ childAmounts: [10] })[0].slots[2], c, childParty(c)!)[0]
    expect([line.children[0].cost, line.byRules[0].cost]).toEqual([10, 75])
  })
  it('stays with its child when another is removed', () => {
    const days = [dayOf(slot('meals', item('lunch', 30, { childAmounts: [5, 8] })), { slotId: 'other_pp', selectedItems: [], customAmount: 20, childAmounts: [3] })]
    const [meals, other] = keepChildAmounts(days, [1])[0].slots
    expect(meals.selectedItems[0].childAmounts).toEqual([8])
    expect(other).not.toHaveProperty('childAmounts')
    expect(keepChildAmounts(days, [])[0].slots[0].selectedItems[0]).not.toHaveProperty('childAmounts')
  })
})

describe('what staff are told', () => {
  it('a missing age, the rooms, and partner quotes', () => {
    expect(childNotes(config({ childAges: [null] }), example())).toEqual([expect.stringContaining('The child has no age')])
    expect(childNotes(config({ childAges: [7] }), example())).toEqual([])
    const two = config({ pax: 4, childAges: [7, 9] })
    expect(childNotes(two, example())).toEqual([expect.stringContaining('Check the rooms')])
    // A day trip has no room to check.
    expect(childNotes(two, [dayOf(slot('meals', item('lunch', 30)))])).toEqual([])
    expect(childNotes(config({ clientType: 'b2b', childAges: [7] }), example())).toEqual(['Partner quotes use the adult price for children.'])
  })
  it('pasted text that names children, or replaced the ones entered', () => {
    expect(pastedChildrenNote('2 adults and 2 kids to Luxor', false)).not.toBeNull()
    expect(pastedChildrenNote('Travellers: 3', true)).not.toBeNull()
    for (const text of ['2 adultos y 1 niño', 'con dos hijas', 'y un bebé']) expect(pastedChildrenNote(text, false)).not.toBeNull()
    expect(pastedChildrenNote('Two people to Luxor', false)).toBeNull()
    expect(pastedChildrenNote('Dos personas a Lúxor', false)).toBeNull()
  })
  it('each child by name', () => {
    expect([childName([7], 0), childName([null], 0), childName([7, 0], 1)]).toEqual(['Child (7)', 'Child', 'Child 2 (under 1)'])
  })
})

describe('a website request', () => {
  it('reads the ages the visitor wrote', () => {
    const read = (t: string | null, n: number) => readChildAges(t, n)
    expect(read('7', 1)).toEqual([7])
    expect(read('7 and 1', 2)).toEqual([7, 1])
    expect(read('7,1', 2)).toEqual([7, 1])
    expect(read('8 months, 4 years', 2)).toEqual([0, 4])
    expect(read('1.5', 1)).toEqual([1])
    expect(read('18 months', 1)).toEqual([1])
    expect(read('7', 2)).toEqual([7, null])
    expect(read('5-7', 1)).toEqual([null])
    expect(read('25', 1)).toEqual([null])
    expect(read(null, 1)).toEqual([null])
    expect(read('7', 0)).toEqual([])
  })
  it('opens the Quote Builder with them, from the note the request left', () => {
    const note = enquiryNote({ reference: 'R-1234', kind: 'trip', adults: 2, children: 2, childAges: '7 and 1', notes: 'Hello (ages 3)' } as unknown as ExternalEnquiry)
    expect(childAgesFromNote(note, 'R-1234')).toBe('7 and 1')
    expect(childAgesFromNote(note, 'R-9999')).toBeNull()
    const e = { id: 'e', client_id: 'c', external_ref: 'R-1234', dates: null, travellers: 4, adults: 2, children: 2 }
    expect(quoteStart(e, null, null, '7 and 1')).toMatchObject({ pax: 4, childAges: [7, 1] })
    expect(quoteStart(e, null, null)).toMatchObject({ pax: 4, childAges: [null, null] })
    expect(quoteStart({ ...e, children: 0 }, null, null, null)).toMatchObject({ pax: 2, childAges: [] })
  })
})
