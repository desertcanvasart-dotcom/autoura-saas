// ============================================
// A sale on chosen tours, inside a customer's quote
// ============================================
// docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md. The owner's rules:
//   * customer quotes only; nothing a partner is priced from reads this;
//   * never on a peak-season departure (Settings → Seasonal Premiums);
//   * never below cost;
//   * two sales never add up: the customer gets the better one;
//   * the sale price ends with the sale. A sale runs in whole days, so the
//     quote's own valid_until does it (capped at the sale's last day).
// The quote keeps the regular price beside the sale, so taking the sale off
// gives back exactly the price there was. Pure: lib/promotions/server.ts reads
// the sales.

import { msg } from '@/lib/i18n/core'
import { roundToCurrency } from '@/lib/currency-totals'
import { withChildPrices, withSeasonPremium, type QuoteChildPrice } from '@/lib/quotes/b2c-quote-price'

export interface Promotion {
  id: string
  name: string
  kind: 'percent' | 'fixed'
  /** A percentage, or an amount off each adult's price in `currency`. */
  value: number
  currency: string | null
  /** Both included, YYYY-MM-DD. */
  starts_on: string
  ends_on: string
  /** The departures it is for; open where not set. */
  travel_from: string | null
  travel_to: string | null
  started_at: string | null
  stopped_at: string | null
  /** Null for a sale; a coupon's code, upper case. */
  code: string | null
  /** A coupon for every tour. */
  all_tours: boolean
  /** A coupon's limit of confirmed bookings; null = none. */
  max_uses: number | null
}

export type PromotionState = 'draft' | 'scheduled' | 'live' | 'ended' | 'stopped'

export function promotionState(p: Pick<Promotion, 'starts_on' | 'ends_on' | 'started_at' | 'stopped_at'>, today: string): PromotionState {
  if (p.stopped_at) return 'stopped'
  if (!p.started_at) return 'draft'
  if (today > p.ends_on) return 'ended'
  return today < p.starts_on ? 'scheduled' : 'live'
}

/** Whether a departure is one the sale is for. With no date, only a sale for every departure. */
export function coversDeparture(p: Pick<Promotion, 'travel_from' | 'travel_to'>, departure: string | null | undefined): boolean {
  if (!p.travel_from && !p.travel_to) return true
  const day = departure?.slice(0, 10)
  return !!day && (!p.travel_from || day >= p.travel_from) && (!p.travel_to || day <= p.travel_to)
}

export interface QuotePrice {
  selling_price: number
  price_per_person: number
  child_prices: QuoteChildPrice[] | null
}

/** b2c_quotes.sale */
export interface QuoteSale {
  promotion_id: string
  name: string
  kind: 'percent' | 'fixed'
  value: number
  ends_on: string
  /** The coupon's code, when it was a coupon. */
  code: string | null
  /** What came off the total. */
  discount: number
  regular: QuotePrice & { valid_until: string | null }
}

const num = (v: unknown): number | null => {
  const x = v === null || v === undefined || v === '' ? NaN : Number(v)
  return Number.isFinite(x) ? x : null
}

/** The sale on a quote; null when it has none (or it cannot be read). */
export function readQuoteSale(raw: unknown): QuoteSale | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const s = raw as Record<string, unknown>
  const r = (s.regular ?? {}) as Record<string, unknown>
  const [discount, selling, pp] = [num(s.discount), num(r.selling_price), num(r.price_per_person)]
  if (typeof s.name !== 'string' || typeof s.ends_on !== 'string' || !discount || discount < 0 || selling === null || pp === null) return null
  return {
    promotion_id: String(s.promotion_id ?? ''), name: s.name, kind: s.kind === 'fixed' ? 'fixed' : 'percent',
    value: num(s.value) ?? 0, ends_on: s.ends_on, code: typeof s.code === 'string' && s.code ? s.code : null, discount,
    regular: {
      selling_price: selling, price_per_person: pp,
      child_prices: Array.isArray(r.child_prices) ? r.child_prices as QuoteChildPrice[] : null,
      valid_until: typeof r.valid_until === 'string' ? r.valid_until : null,
    },
  }
}

export type SaleQuoteRow = { selling_price?: unknown; price_per_person?: unknown; child_prices?: unknown; valid_until?: unknown; sale?: unknown }

/** The quote as it would be without its sale: the row itself when it has none. */
export function withoutSale<Q extends SaleQuoteRow>(quote: Q): Q {
  const sale = readQuoteSale(quote.sale)
  if (!sale) return quote
  const { valid_until, ...price } = sale.regular
  // A date staff set earlier than the sale's end is theirs, and stays.
  const capped = !quote.valid_until || String(quote.valid_until).slice(0, 10) === sale.ends_on
  return { ...quote, ...price, valid_until: capped ? valid_until : quote.valid_until, sale: null }
}

/** The sale price no longer holds: the sale is over and nobody accepted in time. */
export function quoteSaleEnded(quote: { sale?: unknown; status?: unknown }, today: string): boolean {
  const sale = readQuoteSale(quote.sale)
  return !!sale && quote.status !== 'accepted' && today > sale.ends_on
}
export const SALE_ENDED_ERROR = msg('The sale on this quote has ended, so its price no longer holds. Open the quote and update its price first.')

export interface SaleInput extends QuotePrice {
  num_travelers: number
  currency: string
  /** What the trip costs the company: the sale never goes below it. */
  total_cost: number
  season_percent: number
}

type Off = { price: QuotePrice; discount: number } | { refused: string }

/** The quote's price with one sale off it. Everyone's price moves by the same proportion. */
export function priceWithSale(q: SaleInput, p: Pick<Promotion, 'name' | 'kind' | 'value' | 'currency'>): Off {
  if (q.season_percent > 0) return { refused: `“${p.name}” is not applied: this departure is in a peak season.` }
  if (p.kind === 'fixed' && p.currency !== q.currency) {
    return { refused: `“${p.name}” is not applied: it is in ${p.currency} and this quote is in ${q.currency}.` }
  }
  const children = q.child_prices ?? []
  // Without children the price each pays is the total shared out, unrounded.
  const adult = children.length ? q.price_per_person : q.selling_price / Math.max(1, q.num_travelers)
  const factor = p.kind === 'percent' ? 1 - p.value / 100 : adult > 0 ? 1 - p.value / adult : 0
  const below: Off = { refused: `“${p.name}” is not applied: the price would be below what the trip costs.` }
  if (!(factor > 0)) return below
  const { selling_price, price_per_person, child_prices } = children.length
    ? withChildPrices(adult * factor, children.map(c => ({ age: c.age, price: c.price * factor })), 0, q.num_travelers, q.currency)
    : { ...withSeasonPremium(q.selling_price * factor, 0, q.num_travelers, q.currency), child_prices: null }
  if (selling_price < q.total_cost) return below
  const discount = roundToCurrency(q.selling_price - selling_price, q.currency)
  if (!(discount > 0)) return { refused: `“${p.name}” is not applied: it takes nothing off this price.` }
  return { price: { selling_price, price_per_person, child_prices }, discount }
}

export interface SaleFields extends QuotePrice {
  valid_until: string | null
  sale: QuoteSale | null
}

/** What to save on the quote: the better sale for the customer, or the regular price and why. */
export function saleFields(q: SaleInput & { valid_until: string | null }, sales: readonly Promotion[]): { fields: SaleFields; refused: string | null } {
  const regular = { selling_price: q.selling_price, price_per_person: q.price_per_person, child_prices: q.child_prices, valid_until: q.valid_until }
  let best: { p: Promotion; price: QuotePrice; discount: number } | null = null
  let refused: string | null = null
  for (const p of sales) {
    const off = priceWithSale(q, p)
    if ('refused' in off) refused ??= off.refused
    // The same amount off: the one that lasts longer.
    else if (!best || off.discount > best.discount || (off.discount === best.discount && p.ends_on > best.p.ends_on)) best = { p, ...off }
  }
  if (!best) return { fields: { ...regular, sale: null }, refused }
  const { p, price, discount } = best
  const until = q.valid_until?.slice(0, 10)
  return {
    fields: {
      ...price,
      valid_until: until && until < p.ends_on ? until : p.ends_on,
      sale: { promotion_id: p.id, name: p.name, kind: p.kind, value: p.value, ends_on: p.ends_on, code: p.code ?? null, discount, regular },
    },
    refused: null,
  }
}

/** The most a percentage can be at a markup on cost, before the price is below cost. 30% markup → 23.07. */
export const breakEvenPercent = (markupPercent: number) => Math.floor((markupPercent / (100 + markupPercent)) * 10000) / 100

/** The markup left after a percentage off. 30% markup, 10% off → 17. */
export const markupLeft = (markupPercent: number, percentOff: number) =>
  Math.round(((100 + markupPercent) * (1 - percentOff / 100) - 100) * 10) / 10

// ---- Settings → Sales and discounts ----------------------------------------

export type PromotionInput = Pick<Promotion, 'name' | 'kind' | 'value' | 'currency' | 'starts_on' | 'ends_on' | 'travel_from' | 'travel_to' | 'code' | 'all_tours' | 'max_uses'>

/** A code as typed, the way it is kept: upper case, no spaces. Null when it is not one. */
export function normalizeCode(raw: unknown): string | null {
  const code = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '')
  return /^[A-Z0-9][A-Z0-9-]{2,29}$/.test(code) ? code : null
}

const isDay = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const t = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === s
}

/** A sale as typed, checked; the first thing wrong with it, in words. */
export function readPromotionInput(body: Record<string, unknown>): { input: PromotionInput } | { error: string } {
  const name = String(body.name ?? '').trim().slice(0, 80)
  if (!name) return { error: msg('Give the sale a name. Customers see it.') }
  const kind = body.kind === 'fixed' ? 'fixed' : 'percent'
  const value = Math.round((num(body.value) ?? 0) * 100) / 100
  if (!(value > 0) || value > 9_999_999) return { error: msg('Enter how much to take off.') }
  if (kind === 'percent' && value >= 100) return { error: msg('The percentage must be less than 100.') }
  const currency = kind === 'fixed' ? String(body.currency ?? '').toUpperCase() : null
  if (currency !== null && !/^[A-Z]{3}$/.test(currency)) return { error: msg('Choose the currency of the amount.') }
  const { starts_on, ends_on } = body
  if (!isDay(starts_on) || !isDay(ends_on)) return { error: msg('Choose the first and last day of the sale.') }
  if (ends_on < starts_on) return { error: msg('The sale ends before it starts.') }
  const travel_from = body.travel_from || null, travel_to = body.travel_to || null
  if ((travel_from !== null && !isDay(travel_from)) || (travel_to !== null && !isDay(travel_to))) return { error: msg('Check the travel dates.') }
  if (travel_from && travel_to && travel_to < travel_from) return { error: msg('The last travel date is before the first.') }
  const coupon = body.coupon === true
  const code = coupon ? normalizeCode(body.code) : null
  if (coupon && !code) return { error: msg('The code must be 3 to 30 letters, numbers or dashes, like WINTER10.') }
  const limit = coupon && body.max_uses !== null && body.max_uses !== undefined && body.max_uses !== '' ? num(body.max_uses) : null
  if (limit !== null && !(Number.isInteger(limit) && limit > 0 && limit <= 100_000)) return { error: msg('The number of uses must be a whole number, or empty for no limit.') }
  return { input: { name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, code, all_tours: coupon && body.all_tours === true, max_uses: limit } }
}

// ---- What the customer is told ----------------------------------------------

export interface CustomerSale {
  name: string
  regularTotal: number
  discount: number
  endsOn: string
}

/** The sale as the customer may see it; null when the quote has none. */
export function customerSale(quote: { sale?: unknown }): CustomerSale | null {
  const sale = readQuoteSale(quote.sale)
  return sale && { name: sale.code ? `${sale.name} (code ${sale.code})` : sale.name, regularTotal: sale.regular.selling_price, discount: sale.discount, endsOn: sale.ends_on }
}

const longDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** The same in one line, for a message or the PDF. */
export function saleLine(quote: { sale?: unknown; currency?: unknown }, money: (amount: number, currency: string) => string): string | null {
  const sale = customerSale(quote)
  const currency = String(quote.currency ?? 'EUR')
  return sale && `${sale.name}: ${money(sale.discount, currency)} off the regular price of ${money(sale.regularTotal, currency)}. Book by ${longDay(sale.endsOn)} for this price.`
}

// ---- Coupons ---------------------------------------------------------------

export interface CouponCheck {
  today: string
  /** The trip's tour; null when it has none. */
  tourId: string | null
  departure: string | null
  /** The coupon's tours (empty for "all tours"). */
  tours: readonly string[]
  /** Confirmed bookings with it, other than this trip's. */
  uses: number
  /** Of those, the same customer's. */
  usesByClient: number
}

/** Why a coupon does not apply to this trip, in words; null when it does. Price rules (peak, below cost) come later, in priceWithSale. */
export function couponProblem(p: Promotion, c: CouponCheck): string | null {
  const code = p.code ?? ''
  const state = promotionState(p, c.today)
  if (state === 'draft' || state === 'scheduled') return `Code ${code} has not started yet.`
  if (state !== 'live') return `Code ${code} has ended.`
  if (!p.all_tours && (!c.tourId || !c.tours.includes(c.tourId))) {
    return c.tourId ? `Code ${code} is not for this tour.` : `Code ${code} is for chosen tours: say which tour this trip is.`
  }
  if (!coversDeparture(p, c.departure)) return `Code ${code} is not for this travel date.`
  if (c.usesByClient > 0) return `This customer has already used code ${code}.`
  if (p.max_uses !== null && c.uses >= p.max_uses) return `Code ${code} has been used up.`
  return null
}

export const utcToday = () => new Date().toISOString().slice(0, 10)
