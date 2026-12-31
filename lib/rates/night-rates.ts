// ============================================
// A hotel or ship, priced for one night
// ============================================
// A stay can cross two of its price periods: each night costs what the period
// covering THAT night says (owner, 2026-12-29). The grid used to price every
// night from the period covering the trip's first day.
//
// The rates route sends each option at the trip's first day, as before, and
// with `nights`: its price from date to date. ratesForNight() gives the same
// lists priced for one night. A night no period covers has no price: 0, with
// `gap_date` naming it, never another period's figure.

import { seasonsForRow, stayWindows, type RateSeasonEntity } from './rate-seasons'

export interface NightPrice {
  rateEur: number
  rateNonEur: number
  suppEur?: number
  suppNonEur?: number
  guideEur?: number | null
  /** The period's name. */
  name?: string | null
}
export interface DatedNightPrice extends NightPrice { from: string; to: string }

/** An option's prices by date, in order and without overlaps. */
export interface NightPrices {
  dated: DatedNightPrice[]
  /** The price outside the dates; null = none (the rate has periods of its own). */
  otherwise: NightPrice | null
}

const ISO = /^\d{4}-\d{2}-\d{2}$/

export function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** The date of the trip's day `dayNumber`; null for a trip with no date. */
export function nightDate(startDate: string | null | undefined, dayNumber: number): string | null {
  const start = String(startDate ?? '').slice(0, 10)
  return ISO.test(start) && Number.isFinite(dayNumber) ? shiftDate(start, dayNumber - 1) : null
}

/**
 * A rate row's prices from date to date. `priceOn` is the one rule for a date
 * (gridHotelRate / gridCruiseRate); null = no price that night. Undefined for
 * a row with no dated periods: it costs the same every night.
 */
export function nightPrices(row: object, entity: RateSeasonEntity, priceOn: (date: string) => NightPrice | null): NightPrices | undefined {
  const windows = stayWindows(row, entity)
  if (windows.length === 0) return undefined
  const starts = [...new Set(windows.flatMap(w => [w.from, shiftDate(w.to, 1)]))].sort()
  const dated: DatedNightPrice[] = []
  for (let i = 0; i < starts.length - 1; i++) {
    const from = starts[i]
    const to = shiftDate(starts[i + 1], -1)
    const price = priceOn(from)
    if (!price) continue
    const last = dated[dated.length - 1]
    if (last && shiftDate(last.to, 1) === from && JSON.stringify({ ...last, from: 0, to: 0 }) === JSON.stringify({ ...price, from: 0, to: 0 })) last.to = to
    else dated.push({ ...price, from, to })
  }
  // Before the first period and after the last there is one answer: a gap for
  // the row's own periods, the base price for the old fixed-season columns.
  return { dated, otherwise: priceOn(shiftDate(seasonsForRow(row, entity)[0].from, -36500)) }
}

/** What an option needs for this: RateOption has it, and the server's own rows. */
export interface NightlyOption {
  rateEur: number
  rateNonEur: number
  details?: string
  single_supp_eur?: number | null
  single_supp_non_eur?: number | null
  guide_rate_eur?: number | null
  nights?: NightPrices
  gap_date?: string | null
}

/** The price of an option on a date; undefined = the same every night. */
export function priceOn(opt: NightlyOption, date: string | null): NightPrice | null | undefined {
  if (!opt.nights || !date) return undefined
  return opt.nights.dated.find(p => date >= p.from && date <= p.to) ?? opt.nights.otherwise
}

const GAP_NOTE = / \| no rate period covers .*$/

/** "deluxe | BB | Winter" for another night: its own period's name, or the date with none. */
function detailsFor(opt: NightlyOption, price: NightPrice | null, date: string): string {
  let text = String(opt.details ?? '').replace(GAP_NOTE, '')
  const names = [...(opt.nights?.dated ?? []), ...(opt.nights?.otherwise ? [opt.nights.otherwise] : [])].map(p => p.name).filter(Boolean)
  const said = names.find(n => text.endsWith(` | ${n}`))
  if (said) text = text.slice(0, -` | ${said}`.length)
  return `${text}${price ? (price.name ? ` | ${price.name}` : '') : ` | no rate period covers ${date}`}`
}

export function optionForNight<T extends NightlyOption>(opt: T, date: string | null): T {
  const price = priceOn(opt, date)
  if (price === undefined) return opt
  const { nights: _nights, gap_date: _gap, ...rest } = opt
  return {
    ...rest,
    rateEur: price?.rateEur ?? 0,
    rateNonEur: price?.rateNonEur ?? 0,
    ...('single_supp_eur' in opt ? { single_supp_eur: price?.suppEur ?? 0, single_supp_non_eur: price?.suppNonEur ?? 0 } : {}),
    ...('guide_rate_eur' in opt ? { guide_rate_eur: price?.guideEur ?? null } : {}),
    ...(opt.details !== undefined ? { details: detailsFor(opt, price, date!) } : {}),
    ...(price ? {} : { gap_date: date }),
  } as unknown as T
}

/** The lists whose price follows the night. A room supplement (a view, a floor) is in the hotel services. */
const NIGHT_LISTS = ['accommodation', 'accommodation_other_tiers', 'cruise', 'cruise_other_tiers', 'hotel_services'] as const

const cache = new WeakMap<object, Map<string, object>>()

/** The same rate lists, hotels and ships at the price of the trip's day `dayNumber`. */
export function ratesForNight<T extends object>(rates: T, startDate: string | null | undefined, dayNumber: number): T {
  const date = nightDate(startDate, dayNumber)
  if (!date) return rates
  let byDate = cache.get(rates)
  if (!byDate) cache.set(rates, (byDate = new Map()))
  const have = byDate.get(date)
  if (have) return have as T
  const out = { ...rates } as Record<string, unknown>
  for (const key of NIGHT_LISTS) {
    const list = out[key]
    if (!Array.isArray(list)) continue
    const priced = (list as NightlyOption[]).map(o => optionForNight(o, date))
    // A room supplement with no price that night is not offered.
    out[key] = key === 'hotel_services' ? priced.filter(o => !o.gap_date) : priced
  }
  byDate.set(date, out)
  return out as T
}
