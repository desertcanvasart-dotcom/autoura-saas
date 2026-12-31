// ============================================
// Who travels, and what each pays, in words
// ============================================
// docs/plans/CHILD-PRICES.md, stage A part 2. The quote page, PDF, email,
// WhatsApp, the staff screens and the booking all say the same thing:
// "2 adults, 1 child (7)", the adult price, each child's price, the total.
//
// With children, price_per_person is the ADULT's price: never multiply it by
// num_travelers, and never divide a total by them. Every function here returns
// null without children, and the caller keeps its own wording.

import { msg } from '@/lib/i18n/core'
import type { ChildAge } from '@/lib/pricing/child-price'
import type { QuoteChildPrice } from '@/lib/quotes/b2c-quote-price'

export interface FamilyQuote {
  num_travelers?: unknown
  price_per_person?: unknown
  child_prices?: unknown
}

/** Where a family quote's travellers are changed. */
export const FAMILY_TRAVELLERS_ERROR = msg('This quote has child prices. To change who travels, open the trip in the Quote Builder.')

const amount = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const x = Number(v)
  return Number.isFinite(x) && x >= 0 ? x : null
}
const ageOf = (v: unknown): ChildAge => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null)

/**
 * The children's prices saved on a quote; none unless every one can be read
 * and at least one traveller is an adult. A quote whose list is broken then
 * fails the sending check instead of showing half a family.
 */
export function quoteChildren(quote: FamilyQuote): QuoteChildPrice[] {
  const raw = quote.child_prices
  if (!Array.isArray(raw) || raw.length === 0 || raw.length >= (Number(quote.num_travelers) || 0)) return []
  const out: QuoteChildPrice[] = []
  for (const c of raw) {
    const price = c && typeof c === 'object' ? amount((c as QuoteChildPrice).price) : null
    if (price === null) return []
    out.push({ age: ageOf((c as QuoteChildPrice).age), price })
  }
  return out
}

const ageWords = (age: number) => (age < 1 ? msg('under 1') : String(age))

/** "Child (7)", "Child (under 1)", "Child". */
export const childLabel = (age: ChildAge, word = msg('Child')) => (age === null ? word : `${word} (${ageWords(age)})`)

/** "2 adults", "2 adults, 1 child (7)", "2 adults, 2 children (4, 7)". Ages only when all are known. */
export function partyText(adults: number, ages: ChildAge[]): string {
  const grown = `${adults} adult${adults === 1 ? '' : 's'}`
  if (ages.length === 0) return grown
  const known = ages.filter((a): a is number => a !== null)
  const list = known.length === ages.length ? ` (${known.map(ageWords).join(', ')})` : ''
  return `${grown}, ${ages.length} ${ages.length === 1 ? 'child' : 'children'}${list}`
}

/** The quote's travellers, or null when it has no children. */
export function quotePartyText(quote: FamilyQuote): string | null {
  const children = quoteChildren(quote)
  return children.length ? partyText(Number(quote.num_travelers) - children.length, children.map(c => c.age)) : null
}

export interface TripParty {
  num_adults?: unknown
  num_children?: unknown
  child_ages?: unknown
}

/** A trip's travellers, or null when it has no children. */
export function tripPartyText(trip: TripParty | null | undefined): string | null {
  const children = Math.floor(Number(trip?.num_children) || 0)
  const adults = Math.floor(Number(trip?.num_adults) || 0)
  if (!trip || children <= 0 || adults <= 0) return null
  const ages = Array.isArray(trip.child_ages) ? trip.child_ages : []
  return partyText(adults, Array.from({ length: children }, (_, i) => ageOf(ages[i])))
}

/**
 * A booking's travellers, from its trip. Null when the trip has no children or
 * its numbers are not the booking's (a traveller was added since): the number
 * booked is then the only one that is right.
 */
export function bookingPartyText(travellers: unknown, trip: TripParty | null | undefined): string | null {
  const counted = (Number(trip?.num_adults) || 0) + (Number(trip?.num_children) || 0)
  return counted === Number(travellers) ? tripPartyText(trip) : null
}

/** Whether the trip was priced with child prices, so total ÷ travellers is nobody's price. */
export function pricedWithChildren(trip: TripParty | null | undefined): boolean {
  return Array.isArray(trip?.child_ages) && trip.child_ages.length > 0
}

export interface PriceRow {
  /** "Each adult", "Adult", "Child (7)", "Each child (7)". */
  label: string
  count: number
  price: number
}

/** What each traveller pays, children of one age and price together; null without children. */
export function quotePriceRows(quote: FamilyQuote): PriceRow[] | null {
  const children = quoteChildren(quote)
  const adult = amount(quote.price_per_person)
  if (children.length === 0 || adult === null) return null
  const adults = Number(quote.num_travelers) - children.length
  const rows: PriceRow[] = [{ label: adults === 1 ? msg('Adult') : msg('Each adult'), count: adults, price: adult }]
  const groups = new Map<string, QuoteChildPrice & { count: number }>()
  for (const c of children) {
    const key = `${c.age}|${c.price}`
    const same = groups.get(key)
    if (same) same.count++
    else groups.set(key, { ...c, count: 1 })
  }
  for (const g of groups.values()) {
    rows.push({ label: childLabel(g.age, g.count === 1 ? msg('Child') : msg('Each child')), count: g.count, price: g.price })
  }
  return rows
}

/** A row's price in words: a child who pays nothing is "Free", never a zero amount. */
export function rowPrice(row: PriceRow, money: (amount: number) => string): string {
  return row.price === 0 ? msg('Free') : money(row.price)
}
