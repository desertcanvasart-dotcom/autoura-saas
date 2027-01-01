// ============================================
// A supplier's rate sheet: what was read, and what it means
// ============================================
// The AI copies the sheet as printed (read-cruise-sheet.ts). It does no sums.
// This file turns those figures into what a rate stores: per person per
// night in a double, a single supplement and a triple reduction.
//
// Suppliers print the SINGLE as a full price ($585 beside $344 for two), a
// suite per suite, and some sheets price a whole cruise. Each is worked out
// from a basis the person can see and correct, with the sum shown. A basis or
// a price the sheet does not give stays empty and blocks that line: nothing
// is filled in from a guess.
//
// Hotels (hotel-plan.ts) use the same sums: a room is a cabin, and a price for
// the whole stay is a price for the whole cruise.
//
// Pure: the checking screen and the tests run the same code.

import { isRealIsoDate } from '@/lib/rates/calendar-date'
import { formatDateOnly } from '@/lib/date-utils'
import { ENGLISH, msg, type Words } from '@/lib/i18n/core'

export type PriceUnit = 'per_person' | 'per_cabin'
export type PriceTime = 'per_night' | 'per_cruise'
export type Passport = 'all' | 'eu' | 'non_eu'

export interface SheetPrice {
  /** SheetPeriod.id */
  period: string
  /** As printed, digits only ("1290"); '' = not on the sheet. */
  double: string
  single: string
  single_is: 'price' | 'supplement' | 'percent' | 'none'
  triple: string
  triple_is: 'price' | 'reduction' | 'percent'
  /** The words on the sheet these came from. */
  source: string
}

export interface SheetLine {
  ship: string
  cabin: string
  /** The lengths these prices are for; [] = the sheet does not say. */
  nights: number[]
  /** '' = the sheet does not say. */
  passport: Passport | ''
  unit: PriceUnit | ''
  time: PriceTime | ''
  basis_source: string
  prices: SheetPrice[]
}

export interface SheetPeriod {
  id: string
  label: string
  ranges: Array<{ from: string; to: string }>
  /** One guide's bed per night, as printed; '' = not on the sheet. */
  guide: string
  guide_currency: string
  source: string
}

export interface SheetSailing {
  ship: string
  nights: number
  embark: string
  disembark: string
  /** Weekday keys (cruise-sailing.ts); [] = the sheet does not say. */
  days: string[]
}

export interface CruiseSheet {
  supplier: string
  currency: string
  currency_source: string
  passport_source: string
  periods: SheetPeriod[]
  lines: SheetLine[]
  sailings: SheetSailing[]
  /** Rules and extras on the sheet that are shown, never saved as prices. */
  notes: string[]
  /** What could not be read for certain. */
  unclear: string[]
}

/** The rate fields an offer sets. A field it does not set is left as saved. */
export type OfferRates = Record<string, number>

export interface PeriodOffer {
  from: string
  to: string
  name: string
  rates: OfferRates
  /** The sums behind the figures, for the person to check. */
  sums: string[]
  source: string
  /** Why this line cannot be saved yet; [] = ready. */
  problems: string[]
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/** "1290" / "1290.50" → a number; null for '' or anything else. */
export function sheetAmount(v: string): number | null {
  const s = String(v ?? '').trim()
  if (!/^\d{1,7}(\.\d{1,4})?$/.test(s)) return null
  return Number(s)
}

const show = (n: number) => String(round2(n))

/** In English by default: a saved period may be named by it. Screens pass their own locale. */
export const datesLabel = (r: { from: string; to: string }, locale?: string) =>
  r.from === r.to ? formatDateOnly(r.from, locale) : `${formatDateOnly(r.from, locale)} – ${formatDateOnly(r.to, locale)}`

/** A season's printed name, or its dates when it has none. A "name" that is
 *  itself a list of dates would label every range with all of them. */
export function periodName(label: string, range: { from: string; to: string }, locale?: string): string {
  const name = label.trim()
  return (name && !/\d{1,4}[./-]\d{1,2}[./-]\d{1,4}/.test(name) ? name : datesLabel(range, locale)).slice(0, 80)
}

/** Date ranges of the sheet that share days with ranges of ANOTHER season:
 *  often a misprinted year. Worst first. */
export function clashingRanges(periods: SheetPeriod[], locale?: string): Array<{ name: string; dates: string; others: string[] }> {
  const all = periods.flatMap(p => p.ranges.filter(r => r.from && r.to && r.from <= r.to).map(r => ({ ...r, id: p.id, name: periodName(p.label, r, locale) })))
  const named = (r: { name: string; from: string; to: string }) => (r.name === datesLabel(r, locale) ? r.name : `${r.name}, ${datesLabel(r, locale)}`)
  const found = all.map(r => ({ r, with: all.filter(o => o.id !== r.id && o.from <= r.to && r.from <= o.to) })).filter(x => x.with.length)
  // Each clash once, told from the range that clashes most.
  const told = new Set<unknown>()
  return found.sort((a, b) => b.with.length - a.with.length).flatMap(x => {
    const others = x.with.filter(o => !told.has(o))
    told.add(x.r)
    return others.length ? [{ name: x.r.name, dates: datesLabel(x.r, locale), others: others.map(named) }] : []
  })
}

/** The same sums, said for a ship or for a hotel. */
export type Place = 'cruise' | 'hotel'
const WORDS: Record<Place, { unit: string; time: string; noNights: string; noSingle: string; highSingle: string }> = {
  cruise: {
    unit: msg('Say whether the price is per person or per cabin.'),
    time: msg('Say whether the price is per night or for the whole cruise.'),
    noNights: msg('This rate covers several lengths, so a price for the whole cruise cannot be split into nights.'),
    noSingle: msg('The single price is missing. If one person pays for the whole cabin, enter the same price as for two.'),
    highSingle: msg('The single price is higher than the price of the whole cabin for two. If it is the price for three people, move it to Triple and enter what one person pays.'),
  },
  hotel: {
    unit: msg('Say whether the price is per person or per room.'),
    time: msg('Say whether the price is per night or for the whole stay.'),
    noNights: msg('Enter how many nights this price is for.'),
    noSingle: msg('The single price is missing. If one person pays for the whole room, enter the same price as for two.'),
    highSingle: msg('The single price is higher than the price of the whole room for two. If it is the price for three people, move it to Triple and enter what one person pays.'),
  },
}

export interface NightlyPrice {
  ppd: number | null
  single: number | null
  /** null = the sheet gives no triple price. */
  triple: number | null
  sums: string[]
  problems: string[]
}

/** One printed price → per person per night, for a cruise of `nights`. */
export function nightlyPrice(
  price: Pick<SheetPrice, 'double' | 'single' | 'single_is' | 'triple' | 'triple_is'>,
  basis: Pick<SheetLine, 'unit' | 'time'>,
  nights: number | null,
  place: Place = 'cruise',
  { t, tn }: Words = ENGLISH
): NightlyPrice {
  const w = WORDS[place]
  const out: NightlyPrice = { ppd: null, single: null, triple: null, sums: [], problems: [] }
  if (!basis.unit) out.problems.push(t(w.unit))
  if (!basis.time) out.problems.push(t(w.time))
  if (basis.time === 'per_cruise' && !nights) out.problems.push(t(w.noNights))
  if (out.problems.length) return out

  const div = basis.time === 'per_cruise' ? nights! : 1
  const overNights = div > 1 ? ` ÷ ${tn(div, { one: '{count} night', other: '{count} nights' })}` : ''
  const dbl = sheetAmount(price.double)
  if (dbl === null || dbl <= 0) {
    out.problems.push(t('The price for two people sharing is missing.'))
    return out
  }
  const over = (n: number) => (n > 1 ? ` ÷ ${tn(n, { one: '{count} person', other: '{count} people' })}` : '')
  const people = basis.unit === 'per_cabin' ? 2 : 1
  const ppd = dbl / people / div
  out.ppd = round2(ppd)
  if (people > 1 || div > 1) out.sums.push(`${t('Double')}: ${price.double}${over(people)}${overNights} = ${show(ppd)}`)

  // Single: stored as the extra one person pays on top of the double price.
  const sgl = sheetAmount(price.single)
  if (price.single_is === 'none') out.single = 0
  else if (sgl === null) out.problems.push(basis.unit === 'per_cabin'
    ? t(w.noSingle)
    : t('The single price is missing. Enter it, or choose "No extra".'))
  else if (price.single_is === 'percent') {
    out.single = round2((ppd * sgl) / 100)
    out.sums.push(`${t('Single extra')}: ${t('{percent}% of {price}', { percent: price.single, price: show(ppd) })} = ${out.single}`)
  } else if (price.single_is === 'supplement') {
    out.single = round2(sgl / div)
    if (div > 1) out.sums.push(`${t('Single extra')}: ${price.single}${overNights} = ${out.single}`)
  } else {
    const extra = round2(sgl / div - ppd)
    if (extra < 0) out.problems.push(t('The single price is lower than the price per person sharing. Is it an extra, not a full price?'))
    // A price for three read as the price for one (two merged table cells).
    else if (basis.unit === 'per_cabin' && sgl > dbl) out.problems.push(t(w.highSingle))
    else {
      out.single = extra
      out.sums.push(`${t('Single extra')}: ${price.single}${overNights} − ${show(ppd)} = ${extra}`)
    }
  }

  // Triple: stored as what each person saves. Not on the sheet = nothing set.
  const tpl = sheetAmount(price.triple)
  if (String(price.triple ?? '').trim() && tpl === null) out.problems.push(t('The triple price is not a number.'))
  else if (tpl !== null) {
    let off: number
    if (price.triple_is === 'percent') {
      off = round2((ppd * tpl) / 100)
      out.sums.push(`${t('Triple saving')}: ${t('{percent}% of {price}', { percent: price.triple, price: show(ppd) })} = ${off}`)
    } else if (price.triple_is === 'reduction') {
      off = round2(tpl / div)
      if (div > 1) out.sums.push(`${t('Triple saving')}: ${price.triple}${overNights} = ${off}`)
    } else {
      const three = basis.unit === 'per_cabin' ? 3 : 1
      off = round2(ppd - tpl / three / div)
      out.sums.push(`${t('Triple saving')}: ${show(ppd)} − ${three > 1 || div > 1 ? `(${price.triple}${over(three)}${overNights})` : price.triple} = ${off}`)
    }
    if (off < 0) out.problems.push(t('The triple price is higher than the double price, which a rate cannot hold. Correct it, or leave it empty.'))
    else if (off >= ppd) out.problems.push(t('The triple saving is as large as the price itself.'))
    else out.triple = off
  }
  return out
}

/** The answer to "which passports are these prices for?", asked once. */
export type PassportAnswer = Passport | ''

export interface OfferAnswers {
  currency: string
  passport: PassportAnswer
}

const sides = (p: Passport): Array<'eur' | 'non_eur'> => (p === 'all' ? ['eur', 'non_eur'] : p === 'eu' ? ['eur'] : ['non_eur'])

/** Does this line price a cruise of these lengths? A line that names no
 *  length prices whichever cruises the person ticked. */
export const lineCovers = (line: Pick<SheetLine, 'nights'>, nights: number[]) =>
  line.nights.length === 0 || (nights.length > 0 && nights.every(n => line.nights.includes(n)))

/** Every dated price the given lines offer one cruise rate. */
export function offersForRate(sheet: Pick<CruiseSheet, 'periods'>, lines: SheetLine[], rateNights: number[], answers: OfferAnswers, words: Words = ENGLISH): PeriodOffer[] {
  return datedOffers(sheet.periods, lines.filter(l => lineCovers(l, rateNights)), () => (rateNights.length === 1 ? rateNights[0] : null), answers, 'cruise', words)
}

/**
 * The lines' prices by date. EU and non-EU lines for the same dates become one
 * offer. Two different prices for the same dates are a problem to settle,
 * never a silent choice.
 */
export function datedOffers<L extends Pick<SheetLine, 'passport' | 'unit' | 'time' | 'prices'>>(
  periods: SheetPeriod[],
  lines: L[],
  nightsOf: (line: L) => number | null,
  answers: OfferAnswers,
  place: Place,
  words: Words = ENGLISH
): PeriodOffer[] {
  const { t } = words
  const byDates = new Map<string, PeriodOffer>()
  const add = (list: string[], v: string) => { if (v && !list.includes(v)) list.push(v) }

  for (const line of lines) {
    // A passport printed on the line wins; otherwise the one answer.
    const passport = line.passport === 'eu' || line.passport === 'non_eu' ? line.passport : answers.passport
    for (const price of line.prices) {
      const period = periods.find(p => p.id === price.period)
      if (!period) continue
      const n = nightlyPrice(price, line, nightsOf(line), place, words)
      for (const r of period.ranges) {
        const key = `${r.from}|${r.to}`
        const offer = byDates.get(key) ?? { from: r.from, to: r.to, name: periodName(period.label, r), rates: {}, sums: [], source: '', problems: [] }
        byDates.set(key, offer)
        if (!isRealIsoDate(r.from) || !isRealIsoDate(r.to)) add(offer.problems, t('The dates are missing or not real dates.'))
        else if (r.to < r.from) add(offer.problems, t('The end date is before the start date.'))
        if (!passport) add(offer.problems, t('Say which passports these prices are for.'))
        if (!answers.currency) add(offer.problems, t('Choose the currency.'))
        n.problems.forEach(p => add(offer.problems, p))
        n.sums.forEach(s => add(offer.sums, s))
        if (price.source && !offer.source.includes(price.source)) offer.source = [offer.source, price.source].filter(Boolean).join(' / ')
        const set = (field: string, v: number | null) => {
          if (v === null) return
          if (field in offer.rates && offer.rates[field] !== v) add(offer.problems, t('The sheet gives two different prices for these dates.'))
          offer.rates[field] = v
        }
        if (passport) for (const side of sides(passport)) {
          set(`ppd_${side}`, n.ppd)
          set(`single_supplement_${side}`, n.single)
          set(`triple_reduction_${side}`, n.triple)
        }
        // Only in the sheet's currency: a rate holds one, and a guide's bed is
        // often quoted in Egyptian pounds beside dollar cabins.
        const guide = sheetAmount(period.guide)
        if (guide !== null && guide > 0 && (!period.guide_currency || period.guide_currency === answers.currency)) set('guide_rate_eur', round2(guide))
      }
    }
  }
  return [...byDates.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : 1))
}

// ── Which saved ship, which saved cabin ──────────────────────────────────

const words = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/m\s*[/.]\s*[sv]\.?/g, 'ms').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const SHIP_WORDS = ['ms', 'mv', 'nile', 'cruise', 'cruises', 'the']

/** The saved ship with this name, or '' when none or more than one fits. */
export const matchShip = (name: string, saved: string[]) => matchName(name, saved, SHIP_WORDS)

/** The same for any property: `ignored` words do not tell two of them apart. */
export function matchName(name: string, saved: string[], ignored: string[]): string {
  const bare = (s: string) => words(s).split(' ').filter(w => !ignored.includes(w)).sort().join(' ')
  const exact = saved.filter(s => words(s) === words(name))
  if (exact.length === 1) return exact[0]
  const near = bare(name) ? saved.filter(s => bare(s) === bare(name)) : []
  return near.length === 1 ? near[0] : ''
}

/** Ways a printed cabin name may be listed: "Classic Cabin (Water level)" →
 *  itself, without the brackets, without "Cabin". */
export function cabinNameVariants(name: string): string[] {
  const noBrackets = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  const noCabin = noBrackets.replace(/\bcabins?\b/gi, ' ').replace(/\s+/g, ' ').trim()
  return [...new Set([name.trim(), noBrackets, noCabin, noCabin ? `${noCabin} Cabin` : ''].filter(Boolean))]
}
