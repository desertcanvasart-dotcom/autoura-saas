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

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { MarkupType } from '@/lib/pricing/markup'

/** The per person services a company can set a child's share for. */
export const CHILD_TYPES = ['stay', 'meals', 'tickets', 'activities', 'flights', 'other'] as const
export type ChildType = (typeof CHILD_TYPES)[number]

export const CHILD_TYPE_LABELS: Record<ChildType, string> = {
  stay: msg('Hotels and cruises'),
  meals: msg('Meals'),
  tickets: msg('Entrance tickets'),
  activities: msg('Activities and boat rides'),
  flights: msg('Flights'),
  other: msg('Everything else per person'),
}

/** Percent of the adult price. A type left out pays 100%; tickets left out = the discount saved on each ticket. */
export type ChildShares = Partial<Record<ChildType, number>>

/** Children from the group before (or birth) up to, not including, `under`. */
export interface ChildGroup {
  under: number
  shares: ChildShares
}

/**
 * The age groups, youngest first. From the last one's `under`, a child pays as
 * an adult. Rules saved before there could be more than two groups
 * ({ youngUnder, adultFrom, young, child }) are read by cleanChildRules.
 */
export interface ChildRules {
  groups: ChildGroup[]
}

export const DEFAULT_CHILD_RULES: ChildRules = {
  groups: [
    { under: 6, shares: { stay: 0, meals: 0, tickets: 0 } },
    { under: 12, shares: { stay: 50, meals: 50 } },
  ],
}

/** More columns than this is a typing slip, not a price list. */
export const CHILD_GROUPS_MAX = 6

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

/** The two-group shape as age groups. A small child's ticket left out was the full price, not the ticket's discount. */
function fromTwoGroups(r: Record<string, unknown>): unknown {
  const { youngUnder, adultFrom, young, child } = r
  const y = numberOrNull(youngUnder), a = numberOrNull(adultFrom)
  if (y === null || a === null || y < 0 || a < y || !cleanShares(young) || !cleanShares(child)) return null
  return [
    ...(y > 0 ? [{ under: y, shares: { tickets: 100, ...(young as object) } }] : []),
    ...(a > y ? [{ under: a, shares: child }] : []),
  ]
}

/** Rules from a request or the database; null when they cannot be used. */
export function cleanChildRules(raw: unknown): ChildRules | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const list = 'groups' in raw ? raw.groups : fromTwoGroups(raw as Record<string, unknown>)
  if (!Array.isArray(list) || list.length > CHILD_GROUPS_MAX) return null
  const groups: ChildGroup[] = []
  for (const g of list as Array<Record<string, unknown> | null>) {
    const under = numberOrNull(g?.under)
    const shares = cleanShares(g?.shares)
    if (under === null || !shares || !Number.isInteger(under)) return null
    if (under <= (groups.at(-1)?.under ?? 0) || under > CHILD_AGE_MAX + 1) return null
    groups.push({ under, shares })
  }
  return { groups }
}

/** What is wrong with rules typed in Settings, or null. Null rules = the defaults. */
export function childRulesError(raw: unknown): string | null {
  if (raw === null) return null
  const rules = cleanChildRules(raw)
  if (!rules) return `Check the age groups: up to ${CHILD_GROUPS_MAX}, in whole years up to ${CHILD_AGE_MAX + 1}, each older than the one before`
  const r = raw as { groups?: ChildGroup[]; young?: ChildShares; child?: ChildShares }
  for (const shares of r.groups ? r.groups.map(g => g.shares) : [r.young, r.child]) {
    for (const [type, share] of Object.entries(shares ?? {})) {
      if (!(CHILD_TYPES as readonly string[]).includes(type)) return msg('Unknown type of service in the child prices')
      if (typeof share !== 'number' || !(share >= 0 && share <= 100)) {
        return `${CHILD_TYPE_LABELS[type as ChildType]}: a child pays between 0 and 100% of the adult price`
      }
    }
  }
  return null
}

/** The same rules with one share set, or left out (null). */
export function withChildShare(rules: ChildRules, group: number, type: ChildType, share: number | null): ChildRules {
  return {
    groups: rules.groups.map((g, i) => {
      if (i !== group) return g
      const shares = { ...g.shares }
      if (share === null) delete shares[type]
      else shares[type] = share
      return { ...g, shares }
    }),
  }
}

/** The same rules with one more group: the widest is split in two, both at its prices, so no price changes yet. */
export function withGroupAdded(rules: ChildRules): ChildRules {
  const { groups } = rules
  if (groups.length >= CHILD_GROUPS_MAX) return rules
  const from = (i: number) => groups[i - 1]?.under ?? 0
  let widest = 0
  groups.forEach((g, i) => { if (g.under - from(i) > groups[widest].under - from(widest)) widest = i })
  const wide = groups[widest]
  if (!wide || wide.under - from(widest) < 2) return rules
  const split = { under: from(widest) + Math.floor((wide.under - from(widest)) / 2), shares: { ...wide.shares } }
  return { groups: [...groups.slice(0, widest), split, ...groups.slice(widest)] }
}

/** The same rules without one group: its ages join the group after it, or, for the oldest, the one before. */
export function withGroupRemoved(rules: ChildRules, group: number): ChildRules {
  const { groups } = rules
  if (groups.length < 2) return rules
  const left = groups.filter((_, i) => i !== group)
  if (group === groups.length - 1) left[left.length - 1] = { ...left[left.length - 1], under: groups[group].under }
  return { groups: left }
}

/** "Under 2", "2 to 5", "11". */
export function childGroupName(rules: ChildRules, group: number, { t }: Words = ENGLISH): string {
  const from = rules.groups[group - 1]?.under ?? 0
  const last = rules.groups[group].under - 1
  return from === 0 ? t('Under {age}', { age: last + 1 }) : from === last ? `${last}` : t('{from} to {to}', { from, to: last }, 'age')
}

/** Whether two sets of rules price every child the same. Null = the defaults. */
export function sameChildRules(a: ChildRules | null | undefined, b: ChildRules | null | undefined): boolean {
  const key = (raw: ChildRules | null | undefined) => {
    const rules = cleanChildRules(raw) ?? DEFAULT_CHILD_RULES
    return JSON.stringify(Array.from({ length: CHILD_AGE_MAX + 1 }, (_, age) => {
      const shares = rules.groups.find(g => age < g.under)?.shares
      return CHILD_TYPES.map(t => shares ? shares[t] ?? (t === 'tickets' ? 'own' : 100) : 'adult')
    }))
  }
  return key(a) === key(b)
}

/** From this age a child pays as an adult. */
export const adultFrom = (rules: ChildRules): number => rules.groups.at(-1)?.under ?? 0

const paysAsAdult = (age: ChildAge, rules: ChildRules) => age === null || age >= adultFrom(rules)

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
  const set = rules.groups.find(g => (age as number) < g.under)?.shares[type as ChildType]
  if (set !== undefined) return set
  // No discount saved, or 0: the full price. Never assumed to be half.
  if (type === 'tickets') return 100 - Math.min(100, Math.max(0, Number(opts.ticketDiscount) || 0))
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
