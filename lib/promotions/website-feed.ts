// ============================================
// Sales for the company's own website (stage 2)
// ============================================
// docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md §5. The website's server reads the
// sales on now through the data feed (/api/publish/feed/v1/sales) and puts
// them on its own public prices. What it gets has already passed the rules
// that need Autoura's records:
//   * never below cost: a percentage is left out when it is more than the
//     company's lowest markup allows; a fixed amount comes with the lowest
//     per-person price it may be taken off (minPrice);
//   * a fair "was" price: a tour that was in another sale in the 30 days
//     before this one started is left out of it (its regular price was not
//     the price for those 30 days);
//   * fixed amounts only in the currency the site prices in is the site's to
//     check (the sale carries its currency).
// The site checks its own price history (the other half of the 30-day rule),
// peak dates and the travel window. Pure: the route reads the rows.

import { breakEvenPercent, promotionState, type Promotion } from './sale'

/** Days before a sale in which the tour must not have been in another one. */
export const FAIR_PRICE_DAYS = 30

export interface FeedSaleTour { code: string; name: string }

export interface FeedSale {
  id: string
  name: string
  kind: 'percent' | 'fixed'
  value: number
  currency: string | null
  /** Both included, in the company's own days. */
  startsOn: string
  endsOn: string
  /** The moments those days begin and end (ISO, UTC): the site shows the sale in between. */
  startsAt: string
  endsAt: string
  travelFrom: string | null
  travelTo: string | null
  /** Fixed amounts: the lowest per-person price it may come off without going below cost. */
  minPrice: number | null
  tours: FeedSaleTour[]
}

export interface FeedSales {
  asOf: string
  timeZone: string
  rule: { stacksWithPeakSeason: false; overlap: 'better_for_customer'; appliesTo: 'per_person'; children: 'same_proportion' }
  sales: FeedSale[]
  /** What was left out, and why: for the people who run the site. */
  withheld: Array<{ sale: string; tour: string | null; reason: string }>
}

export type SaleRow = Promotion & { tours: Array<{ id: string; code: string | null; name: string }> }

const shift = (day: string, days: number) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const dayIn = (ms: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms))

/** The first moment of a day in a time zone (safe across clock changes). */
export function startOfDay(day: string, timeZone: string): string {
  // In whole minutes: the last minute still on the day before, and the first on this day.
  let lo = Date.parse(`${day}T00:00:00Z`) / 60_000 - 15 * 60
  let hi = lo + 30 * 60
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (dayIn(mid * 60_000, timeZone) >= day) hi = mid
    else lo = mid
  }
  return new Date(hi * 60_000).toISOString()
}

/** The last day a sale ran: its end, or the day it was stopped. Null when it never ran. */
function lastDayRun(p: Promotion, timeZone: string): string | null {
  if (!p.started_at) return null
  const stopped = p.stopped_at ? dayIn(Date.parse(p.stopped_at), timeZone) : null
  // The day it was stopped counts: it was on sale that day.
  const last = stopped && stopped < p.ends_on ? stopped : p.ends_on
  return last >= p.starts_on ? last : null
}

/**
 * The sales on today, as the website may show them.
 * `markups`: the company's general markup and every markup by type it has.
 */
export function websiteSales(rows: readonly SaleRow[], o: { today: string; timeZone: string; markups: number[] }): FeedSales {
  const lowest = Math.min(...o.markups.filter(m => Number.isFinite(m) && m >= 0))
  const share = Number.isFinite(lowest) ? lowest / (100 + lowest) : 0
  const withheld: FeedSales['withheld'] = []
  const sales: FeedSale[] = []
  for (const p of rows) {
    if (promotionState(p, o.today) !== 'live') continue
    if (p.kind === 'percent' && !(p.value <= breakEvenPercent(lowest))) {
      withheld.push({ sale: p.name, tour: null, reason: `${p.value}% off would be below cost at the lowest markup (${lowest}%).` })
      continue
    }
    if (p.kind === 'fixed' && !(share > 0)) {
      withheld.push({ sale: p.name, tour: null, reason: 'An amount off would be below cost: a markup is 0%.' })
      continue
    }
    const tours: FeedSaleTour[] = []
    for (const t of p.tours) {
      if (!t.code) { withheld.push({ sale: p.name, tour: t.name, reason: 'The tour has no code, so the website cannot find it.' }); continue }
      const from = shift(p.starts_on, -FAIR_PRICE_DAYS)
      const earlier = rows.find(other => {
        if (other.id === p.id || other.starts_on >= p.starts_on || !other.tours.some(x => x.id === t.id)) return false
        const last = lastDayRun(other, o.timeZone)
        return !!last && last >= from
      })
      if (earlier) {
        withheld.push({ sale: p.name, tour: t.code, reason: `It was in “${earlier.name}” in the ${FAIR_PRICE_DAYS} days before this sale, so its regular price is not a fair “was” price yet.` })
        continue
      }
      tours.push({ code: t.code, name: t.name })
    }
    if (!tours.length) continue
    sales.push({
      id: p.id, name: p.name, kind: p.kind, value: p.value, currency: p.kind === 'fixed' ? p.currency : null,
      startsOn: p.starts_on, endsOn: p.ends_on,
      startsAt: startOfDay(p.starts_on, o.timeZone), endsAt: startOfDay(shift(p.ends_on, 1), o.timeZone),
      travelFrom: p.travel_from, travelTo: p.travel_to,
      // price − value ≥ cost = price × (1 − share)  ⇔  price ≥ value / share
      minPrice: p.kind === 'fixed' ? Math.ceil((p.value / share) * 100) / 100 : null,
      tours,
    })
  }
  return {
    asOf: o.today, timeZone: o.timeZone,
    rule: { stacksWithPeakSeason: false, overlap: 'better_for_customer', appliesTo: 'per_person', children: 'same_proportion' },
    sales, withheld,
  }
}

// ---- A coupon code typed on the website (stage 4) ----------------------------

export type CouponRow = Promotion & { tourCodes: string[]; uses: number }

export type FeedCoupon =
  | {
      valid: true
      code: string
      name: string
      kind: 'percent' | 'fixed'
      value: number
      currency: string | null
      endsOn: string
      travelFrom: string | null
      travelTo: string | null
      /** Fixed amounts: the lowest per-person price it may come off. */
      minPrice: number | null
    }
  /** Why not, without saying anything about other codes. */
  | { valid: false; reason: 'unknown' | 'not_on' | 'tour' | 'date' | 'used_up' }

/**
 * Whether a code works for one of these tours (their codes) and, when given, a
 * departure. A coupon that would go below cost at the lowest markup is
 * "unknown" to the site, as one that does not exist: staff see why in Autoura.
 */
export function websiteCoupon(p: CouponRow | null, o: { today: string; markups: number[]; tourCodes: string[]; date: string | null }): FeedCoupon {
  if (!p) return { valid: false, reason: 'unknown' }
  const lowest = Math.min(...o.markups.filter(m => Number.isFinite(m) && m >= 0))
  const share = Number.isFinite(lowest) ? lowest / (100 + lowest) : 0
  if (p.kind === 'percent' ? !(p.value <= breakEvenPercent(lowest)) : !(share > 0)) return { valid: false, reason: 'unknown' }
  if (promotionState(p, o.today) !== 'live') return { valid: false, reason: 'not_on' }
  if (!p.all_tours && !o.tourCodes.some(c => p.tourCodes.includes(c))) return { valid: false, reason: 'tour' }
  if (o.date && ((p.travel_from && o.date < p.travel_from) || (p.travel_to && o.date > p.travel_to))) return { valid: false, reason: 'date' }
  if (p.max_uses !== null && p.uses >= p.max_uses) return { valid: false, reason: 'used_up' }
  return {
    valid: true, code: p.code!, name: p.name, kind: p.kind, value: p.value, currency: p.kind === 'fixed' ? p.currency : null,
    endsOn: p.ends_on, travelFrom: p.travel_from, travelTo: p.travel_to,
    minPrice: p.kind === 'fixed' ? Math.ceil((p.value / share) * 100) / 100 : null,
  }
}

// ---- Read from the database --------------------------------------------------

type Db = { from: (table: string) => any } // eslint-disable-line @typescript-eslint/no-explicit-any

/** Every started sale a live one could be judged against, with its tours. */
export async function loadWebsiteSales(db: Db, tenantId: string, today: string, timeZone: string, generalMarkup: number, byType: Record<string, number> | null): Promise<FeedSales> {
  const { data, error } = await db.from('tour_promotions')
    .select('id, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, started_at, stopped_at, tour_promotion_tours ( tour_templates ( id, template_code, template_name ) )')
    .eq('tenant_id', tenantId)
    // A coupon is never shown as a "was" price: only its code changes a price.
    .is('code', null)
    .not('started_at', 'is', null)
  if (error) throw new Error(`reading the sales: ${error.message}`)
  const rows: SaleRow[] = ((data ?? []) as Array<Record<string, unknown>>).map(r => ({
    ...(r as unknown as Promotion),
    value: Number(r.value),
    tours: ((r.tour_promotion_tours ?? []) as Array<{ tour_templates: { id: string; template_code: string | null; template_name: string } | null }>)
      .map(x => x.tour_templates).filter((t): t is NonNullable<typeof t> => !!t)
      .map(t => ({ id: t.id, code: t.template_code, name: t.template_name })),
  }))
  return websiteSales(rows, { today, timeZone, markups: [generalMarkup, ...Object.values(byType ?? {})] })
}

/** The started coupon with this code, its tours' codes and its confirmed uses; null when there is none. */
export async function loadCoupon(db: Db, tenantId: string, code: string): Promise<CouponRow | null> {
  const { data, error } = await db.from('tour_promotions')
    .select('id, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, started_at, stopped_at, code, all_tours, max_uses, tour_promotion_tours ( tour_templates ( template_code ) )')
    .eq('tenant_id', tenantId).eq('code', code).not('started_at', 'is', null).maybeSingle()
  if (error) throw new Error(`reading the coupon: ${error.message}`)
  if (!data) return null
  const { count, error: usesError } = await db.from('tour_promotion_uses').select('booking_id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId).eq('promotion_id', data.id)
  if (usesError) throw new Error(`reading the coupon's uses: ${usesError.message}`)
  return {
    ...(data as Promotion), value: Number(data.value), all_tours: data.all_tours === true,
    max_uses: data.max_uses === null ? null : Number(data.max_uses), uses: count ?? 0,
    tourCodes: ((data.tour_promotion_tours ?? []) as Array<{ tour_templates: { template_code: string | null } | null }>)
      .map(t => t.tour_templates?.template_code).filter((c): c is string => !!c),
  }
}
