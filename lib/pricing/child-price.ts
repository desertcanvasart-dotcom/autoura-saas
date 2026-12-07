// ============================================
// Child prices — the one calculation
// ============================================
// docs/plans/CHILD-PRICES.md, stage A. A child pays a share of the adult price
// for each per person service, by age. Shared costs (car, guide) are split
// equally between everyone, so an adult's price is the same as it always was
// and a child's is that price less what the child does not pay.
//
// The rules used are kept on the trip (itineraries.child_rules), so changing
// Settings later never changes an old quote.
//
// Pure: the Quote Builder, its save and the tests share it.

import type { MarkupType } from '@/lib/pricing/markup'

/** The per person services a company can set a child's share for. */
export const CHILD_TYPES = ['stay', 'meals', 'tickets', 'activities', 'flights', 'other'] as const
export type ChildType = (typeof CHILD_TYPES)[number]

export const CHILD_TYPE_LABELS: Record<ChildType, string> = {
  stay: 'Hotels and cruises',
  meals: 'Meals',
  tickets: 'Entrance tickets',
  activities: 'Activities and boat rides',
  flights: 'Flights',
  other: 'Everything else per person',
}

/** Percent of the adult price. A type left out pays 100%. */
export type ChildShares = Partial<Record<ChildType, number>>

export interface ChildRules {
  /** Ages below this use `young`. */
  youngUnder: number
  /** From this age a child pays as an adult. */
  adultFrom: number
  young: ChildShares
  /** Tickets left out here = the discount saved on each ticket. */
  child: ChildShares
}

export const DEFAULT_CHILD_RULES: ChildRules = {
  youngUnder: 6,
  adultFrom: 12,
  young: { stay: 0, meals: 0, tickets: 0 },
  child: { stay: 50, meals: 50 },
}

/** Age on the trip's first day; null = not known, which pays as an adult. */
export type ChildAge = number | null

export const CHILD_AGE_MAX = 17

const round2 = (n: number) => Math.round(n * 100) / 100

const numberOrNull = (v: unknown): number | null => {
  if (typeof v !== 'number' && (typeof v !== 'string' || v.trim() === '')) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Ages from a request or the database. At least one traveller is an adult. */
export function cleanChildAges(raw: unknown, pax: number): ChildAge[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, Math.max(0, pax - 1)).map(v => {
    const n = numberOrNull(v)
    return n !== null && n >= 0 && n <= CHILD_AGE_MAX ? Math.floor(n) : null
  })
}

/** A saved trip's travellers. Children saved without ages are still travellers. */
export function savedTravellers(trip: { num_adults?: unknown; num_children?: unknown; child_ages?: unknown }): { pax: number; childAges: ChildAge[] } {
  const children = Math.max(0, Math.floor(Number(trip.num_children) || 0))
  const pax = (Math.floor(Number(trip.num_adults) || 0) || (children > 0 ? 1 : 2)) + children
  const ages = Array.isArray(trip.child_ages) ? trip.child_ages : []
  return { pax, childAges: cleanChildAges(Array.from({ length: children }, (_, i) => ages[i] ?? null), pax) }
}

function cleanShares(raw: unknown): ChildShares | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: ChildShares = {}
  for (const type of CHILD_TYPES) {
    const n = numberOrNull((raw as Record<string, unknown>)[type])
    if (n !== null && n >= 0 && n <= 100) out[type] = round2(n)
  }
  return out
}

/** Rules from a request or the database; null when they cannot be used. */
export function cleanChildRules(raw: unknown): ChildRules | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const youngUnder = numberOrNull(r.youngUnder)
  const adultFrom = numberOrNull(r.adultFrom)
  const young = cleanShares(r.young)
  const child = cleanShares(r.child)
  if (youngUnder === null || adultFrom === null || !young || !child) return null
  if (!Number.isInteger(youngUnder) || !Number.isInteger(adultFrom)) return null
  if (youngUnder < 0 || adultFrom < youngUnder || adultFrom > CHILD_AGE_MAX + 1) return null
  return { youngUnder, adultFrom, young, child }
}

/** What is wrong with rules typed in Settings, or null. Null rules = the defaults. */
export function childRulesError(raw: unknown): string | null {
  if (raw === null) return null
  const rules = cleanChildRules(raw)
  if (!rules) return `Check the ages: whole years up to ${CHILD_AGE_MAX + 1}, and the adult price starts after the small children`
  for (const group of ['young', 'child'] as const) {
    for (const [type, share] of Object.entries((raw as ChildRules)[group])) {
      if (!(CHILD_TYPES as readonly string[]).includes(type)) return 'Unknown type of service in the child prices'
      if (typeof share !== 'number' || !(share >= 0 && share <= 100)) {
        return `${CHILD_TYPE_LABELS[type as ChildType]}: a child pays between 0 and 100% of the adult price`
      }
    }
  }
  return null
}

/** The same rules with one share set, or left out (null). */
export function withChildShare(rules: ChildRules, group: 'young' | 'child', type: ChildType, share: number | null): ChildRules {
  const shares = { ...rules[group] }
  if (share === null) delete shares[type]
  else shares[type] = share
  return { ...rules, [group]: shares }
}

/** Whether two sets of rules price every child the same. Null = the defaults. */
export function sameChildRules(a: ChildRules | null | undefined, b: ChildRules | null | undefined): boolean {
  const key = (r: ChildRules) => JSON.stringify([
    r.youngUnder, r.adultFrom,
    ...CHILD_TYPES.flatMap(t => [r.young[t] ?? 100, r.child[t] ?? (t === 'tickets' ? 'own' : 100)]),
  ])
  return key(a ?? DEFAULT_CHILD_RULES) === key(b ?? DEFAULT_CHILD_RULES)
}

const paysAsAdult = (age: ChildAge, rules: ChildRules) => age === null || age >= rules.adultFrom

/**
 * The children who pay the adult price for the room. A room is sold for two:
 * with one adult, the oldest child pays for the second bed.
 */
export function fullRoomChildren(ages: ChildAge[], pax: number, rules: ChildRules): Set<number> {
  const full = new Set<number>()
  ages.forEach((age, i) => { if (paysAsAdult(age, rules)) full.add(i) })
  const adults = pax - ages.length
  const rest = ages
    .map((age, i) => ({ age: age ?? 0, i }))
    .filter(c => !full.has(c.i))
    .sort((a, b) => b.age - a.age || a.i - b.i)
  for (const c of rest) {
    if (adults + full.size >= 2) break
    full.add(c.i)
  }
  return full
}

/** More than one reduced child per room of two: many suppliers allow only one. */
export function roomNeedsCheck(ages: ChildAge[], pax: number, rules: ChildRules): boolean {
  const full = fullRoomChildren(ages, pax, rules)
  const reduced = ages.length - full.size
  return reduced > Math.floor((pax - reduced) / 2)
}

/** What a child pays of the adult price, in percent. */
export function childShare(
  type: MarkupType,
  age: ChildAge,
  rules: ChildRules,
  opts: { ticketDiscount?: number | null; fullRoom?: boolean } = {},
): number {
  if (paysAsAdult(age, rules)) return 100
  if (type === 'stay' && opts.fullRoom) return 100
  if (!(CHILD_TYPES as readonly string[]).includes(type)) return 100
  const young = (age as number) < rules.youngUnder
  const set = (young ? rules.young : rules.child)[type as ChildType]
  if (set !== undefined) return set
  if (type === 'tickets' && !young) {
    // No discount saved, or 0: the full price. Never assumed to be half.
    return 100 - Math.min(100, Math.max(0, Number(opts.ticketDiscount) || 0))
  }
  return 100
}

/** One child's cost on one saved line (itinerary_services.child_costs). */
export interface ChildCost {
  age: ChildAge
  cost: number
  /** Typed by staff, so a reopened trip keeps it. */
  typed?: true
}

export interface ChildParty {
  ages: ChildAge[]
  rules: ChildRules
  fullRoom: Set<number>
}

/**
 * The children priced as children, or null. Partner quotes keep adult prices
 * for everyone (stage C of the plan, not built).
 */
export function childParty(config: { pax: number; clientType?: string; childAges?: unknown; childRules?: unknown }): ChildParty | null {
  if (config.clientType === 'b2b') return null
  const ages = cleanChildAges(config.childAges, config.pax)
  if (ages.length === 0) return null
  const rules = cleanChildRules(config.childRules) ?? DEFAULT_CHILD_RULES
  return { ages, rules, fullRoom: fullRoomChildren(ages, config.pax, rules) }
}

/** What each child costs for one per person service; a typed amount wins, 0 included. */
export function childCosts(
  party: ChildParty,
  type: MarkupType,
  adultCost: number,
  opts: { ticketDiscount?: number | null; typed?: Array<number | null> | null } = {},
): ChildCost[] {
  return party.ages.map((age, i) => {
    const typed = numberOrNull(opts.typed?.[i])
    if (typed !== null && typed >= 0) return { age, cost: round2(typed), typed: true }
    const share = childShare(type, age, party.rules, { ticketDiscount: opts.ticketDiscount, fullRoom: party.fullRoom.has(i) })
    return { age, cost: share === 100 ? adultCost : round2((adultCost * share) / 100) }
  })
}

/** The line's cost for everyone: adults at the adult cost, each child at their own. */
export function partyLineTotal(adultCost: number, pax: number, children: ChildCost[]): number {
  return round2(adultCost * (pax - children.length) + children.reduce((sum, c) => sum + c.cost, 0))
}

/** The amounts staff typed, back from a saved line; undefined when none. */
export function typedChildAmounts(raw: unknown): Array<number | null> | undefined {
  if (!Array.isArray(raw)) return undefined
  const typed = raw.map(c => (c && typeof c === 'object' && (c as ChildCost).typed === true ? numberOrNull((c as ChildCost).cost) : null))
  return typed.some(v => v !== null) ? typed : undefined
}
