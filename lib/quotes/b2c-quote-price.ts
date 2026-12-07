// ============================================================================
// A B2C quote's price — worked out on the server, never taken from the body
// ============================================================================
// The routes stored the selling price and price per person the browser sent,
// and recomputed them unrounded when they did (¥33,333.33 a head). The base
// cost and margin are the operator's inputs; everything derived from them is
// computed here, in the currency's own units (whole yen). The edit page's
// preview uses the same function, so it shows what is saved.

import { roundToCurrency } from '@/lib/currency-totals'
import { MARGIN_MAX, MARGIN_MIN } from '@/lib/pricing-guards'

export interface B2cQuotePrice {
  selling_price: number
  price_per_person: number
  /** The demand-calendar premium inside selling_price (0 on an ordinary date). */
  season_premium: number
}

/**
 * The seasonal premium on a selling price (Settings → Seasonal Premiums):
 * a percentage of the price AFTER margin, in the currency's units — the same
 * rule as the B2B Calculator (lib/pricing/season-uplift.ts).
 */
export function withSeasonPremium(
  sellingBeforeSeason: number,
  seasonPercent: unknown,
  travelers: unknown,
  currency: string | null | undefined,
): B2cQuotePrice {
  const cur = currency || 'EUR'
  const pct = Math.max(0, Number(seasonPercent) || 0)
  const base = roundToCurrency(Math.max(0, sellingBeforeSeason), cur)
  const premium = pct > 0 ? roundToCurrency((base * pct) / 100, cur) : 0
  const selling = roundToCurrency(base + premium, cur)
  const pax = Math.max(1, Math.floor(Number(travelers) || 1))
  return { selling_price: selling, price_per_person: roundToCurrency(selling / pax, cur), season_premium: premium }
}

/** One child's price on a quote (b2c_quotes.child_prices). */
export interface QuoteChildPrice {
  age: number | null
  price: number
}

/**
 * The same, with children: each person's price takes the premium and is
 * rounded, and the total is their sum, so the prices the customer sees add up.
 */
export function withChildPrices(
  adultPrice: number,
  children: QuoteChildPrice[],
  seasonPercent: unknown,
  travelers: number,
  currency: string | null | undefined,
): B2cQuotePrice & { child_prices: QuoteChildPrice[] } {
  const cur = currency || 'EUR'
  const factor = 1 + Math.max(0, Number(seasonPercent) || 0) / 100
  const adults = Math.max(0, travelers - children.length)
  const total = (f: number) => roundToCurrency(
    roundToCurrency(adultPrice * f, cur) * adults + children.reduce((sum, c) => sum + roundToCurrency(c.price * f, cur), 0), cur)
  const selling = total(factor)
  return {
    selling_price: selling,
    price_per_person: roundToCurrency(adultPrice * factor, cur),
    season_premium: roundToCurrency(selling - total(1), cur),
    child_prices: children.map(c => ({ age: c.age, price: roundToCurrency(c.price * factor, cur) })),
  }
}

export function priceB2cQuote(input: {
  totalCost: unknown
  marginPercent: unknown
  travelers: unknown
  currency: string | null | undefined
  /** The departure's seasonal premium, % of the price after margin. */
  seasonPercent?: unknown
}): B2cQuotePrice {
  const currency = input.currency || 'EUR'
  const cost = Math.max(0, Number(input.totalCost) || 0)
  const margin = Number(input.marginPercent) || 0
  return withSeasonPremium(cost * (1 + margin / 100), input.seasonPercent, input.travelers, currency)
}

/**
 * A family quote whose cost or markup was edited: every traveller's price
 * moves by the same proportion, then the total is their sum. The quote keeps
 * no cost per child, so the Quote Builder is where a child's share changes.
 * Null when the saved price cannot be scaled.
 */
export function repriceFamilyQuote(
  saved: { selling_price: unknown; price_per_person: unknown; children: QuoteChildPrice[] },
  input: Parameters<typeof priceB2cQuote>[0],
): ReturnType<typeof withChildPrices> | null {
  const before = Number(saved.selling_price)
  const adult = Number(saved.price_per_person)
  if (!(before > 0) || !(adult > 0)) return null
  const season = Math.max(0, Number(input.seasonPercent) || 0)
  // Back to the price before the season's premium, which is then added once.
  const factor = priceB2cQuote(input).selling_price / before / (1 + season / 100)
  return withChildPrices(adult * factor, saved.children.map(c => ({ age: c.age, price: c.price * factor })), season, Number(input.travelers), input.currency)
}

export interface B2cPriceInputs {
  total_cost?: unknown
  margin_percent?: unknown
  num_travelers?: unknown
  currency?: string | null
}

/**
 * Whether an edit changes what the price is worked out from. The editor sends
 * all four with every save, and the stored markup is rounded to two decimals:
 * repricing from it for a change of notes could move the price by cents.
 */
export function b2cPriceInputsChanged(current: B2cPriceInputs, next: B2cPriceInputs): boolean {
  const moved = (a: unknown, b: unknown) => b !== undefined && Number(a ?? NaN) !== Number(b ?? NaN)
  return moved(current.total_cost, next.total_cost)
    || moved(current.margin_percent, next.margin_percent)
    || moved(current.num_travelers, next.num_travelers)
    || (next.currency !== undefined && (next.currency || 'EUR') !== (current.currency || 'EUR'))
}

/** Why a base cost / margin pair cannot be priced, or null. */
export function b2cPriceInputError(totalCost: unknown, marginPercent: unknown): string | null {
  const cost = Number(totalCost)
  if (!Number.isFinite(cost) || cost <= 0) return 'The base cost must be a positive amount'
  const margin = Number(marginPercent)
  if (!Number.isFinite(margin) || margin < MARGIN_MIN || margin > MARGIN_MAX) {
    return `The margin must be between ${MARGIN_MIN}% and ${MARGIN_MAX}%`
  }
  return null
}
