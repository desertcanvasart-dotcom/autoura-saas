// ============================================
// From a read sheet to the rates it would change
// ============================================
// The person links each printed ship and cabin to their own, and ticks the
// cruises the prices are for. Every cabin × cruise is then one rate: a saved
// one to add dates to, or a new one. Pure, so the screen only draws it.

import { ratePeriodCapError, seasonsForRow, type RateSeason } from '@/lib/rates/rate-seasons'
import { cruiseLengthsToStore } from '@/lib/rates/cruise-ppd'
import { comparePeriod, mergePeriods, periodKey, savedFigure, type AcceptedPeriod, type PeriodComparison } from './merge-periods'
import { lineCovers, matchShip, offersForRate, type CruiseSheet, type OfferAnswers, type PeriodOffer, type SheetLine } from './cruise-sheet'

export interface SavedCruise {
  id: string
  ship_name: string
  cabin_type: string | null
  embark_city: string | null
  disembark_city: string | null
  duration_nights: unknown
  sailing_days?: string[] | null
  rate_currency?: string | null
  updated_at: string
  supplier_id: string | null
  is_active: boolean | null
  tier: string | null
  ship_category: string | null
  seasons?: unknown
}

export interface Sailing {
  key: string
  nights: number[]
  embark: string
  disembark: string
  days: string[]
  /** Already in this ship's rates. */
  saved: boolean
}

export interface ShipLink {
  /** The ship in the company's rates, or the name to add it under. */
  name: string
  isNew: boolean
  /** Ticked Sailing.key */
  sailings: string[]
  /** Cruises the person added by hand. */
  added: Sailing[]
  /** For rates that do not exist yet. */
  tier: string
  category?: string
}

const low = (v: unknown) => String(v ?? '').trim().toLowerCase()
export const sailingKey = (nights: number[], embark: string, disembark: string) => `${nights.join('-')}|${low(embark)}|${low(disembark)}`
export const cabinKey = (ship: string, cabin: string) => `${ship}|${cabin}`
const nightsOf = (r: Pick<SavedCruise, 'duration_nights'>) => cruiseLengthsToStore(r.duration_nights) ?? []
const savedSailingKey = (r: SavedCruise) => sailingKey(nightsOf(r), r.embark_city ?? '', r.disembark_city ?? '')
export const ratesOfShip = (rates: SavedCruise[], link: Pick<ShipLink, 'name' | 'isNew'>) =>
  link.isNew || !link.name ? [] : rates.filter(r => r.is_active !== false && r.ship_name === link.name)

/** The cruises a ship sails: those in its rates, then any more on the sheet. */
export function sailingsFor(sheet: Pick<CruiseSheet, 'sailings'>, sheetShip: string, shipRates: SavedCruise[], added: Sailing[]): Sailing[] {
  const out = new Map<string, Sailing>()
  for (const r of shipRates) {
    const key = savedSailingKey(r)
    if (!out.has(key)) out.set(key, { key, nights: nightsOf(r), embark: r.embark_city ?? '', disembark: r.disembark_city ?? '', days: r.sailing_days ?? [], saved: true })
  }
  const printed = sheet.sailings.filter(s => !s.ship || low(s.ship) === low(sheetShip)).map(s => ({
    key: sailingKey([s.nights], s.embark, s.disembark), nights: [s.nights], embark: s.embark, disembark: s.disembark, days: s.days, saved: false,
  })).filter(s => s.embark && s.disembark)
  for (const s of [...printed, ...added]) {
    const known = [...out.values()].some(o => o.key === s.key || (o.saved && o.nights.includes(s.nights[0]) && low(o.embark) === low(s.embark) && low(o.disembark) === low(s.disembark)))
    if (!known) out.set(s.key, s)
  }
  return [...out.values()].sort((a, b) => (a.nights[0] ?? 0) - (b.nights[0] ?? 0) || a.embark.localeCompare(b.embark))
}

/** How a printed ship starts out: linked when one saved ship fits, with the
 *  saved cruises the sheet names ticked. A cruise the sheet does not name, or
 *  one not in the rates yet, is never ticked for the person. */
export function startingLink(sheet: CruiseSheet, sheetShip: string, rates: SavedCruise[], ship?: string): ShipLink {
  const ships = [...new Set(rates.filter(r => r.is_active !== false).map(r => r.ship_name))]
  const name = ship ?? matchShip(sheetShip, ships)
  const own = ratesOfShip(rates, { name, isNew: false })
  const lines = sheet.lines.filter(l => l.ship === sheetShip)
  const printed = sheet.sailings.filter(s => !s.ship || low(s.ship) === low(sheetShip))
  const sailings = sailingsFor({ sailings: [] }, sheetShip, own, []).filter(s => {
    const named = printed.length === 0 || printed.some(p => s.nights.includes(p.nights) && (!p.embark || low(p.embark) === low(s.embark)) && (!p.disembark || low(p.disembark) === low(s.disembark)))
    const priced = lines.some(l => l.nights.length > 0 && lineCovers(l, s.nights))
    return named && (priced || (printed.length > 0 && lines.some(l => l.nights.length === 0)))
  }).map(s => s.key)
  return { name, isNew: false, sailings, added: [], tier: own[0]?.tier ?? '', category: own[0]?.ship_category ?? '' }
}

export const NO_EU_PRICE = 'These dates have no EU price yet, and a rate needs one. Save the EU prices first.'

export interface PlannedPeriod {
  key: string
  offer: PeriodOffer
  compared: PeriodComparison
}

export interface PlannedRate {
  key: string
  /** The saved rate, or null for a new one. */
  rate: SavedCruise | null
  link: ShipLink
  cabin: string
  sailing: Sailing
  periods: PlannedPeriod[]
  saved: RateSeason[]
  offered: Set<string>
  /** Nothing on this rate can be saved, and why. */
  blocked: string | null
}

export function planRates(args: {
  sheet: CruiseSheet
  links: Record<string, ShipLink>
  /** cabinKey → the company's cabin type key. */
  cabins: Record<string, string>
  rates: SavedCruise[]
  answers: OfferAnswers
  /** What a rate with no currency of its own is in. */
  companyCurrency: string
}): PlannedRate[] {
  const out: PlannedRate[] = []
  for (const [sheetShip, link] of Object.entries(args.links)) {
    if (!link.name) continue
    const own = ratesOfShip(args.rates, link)
    const sailings = sailingsFor(args.sheet, sheetShip, own, link.added).filter(s => link.sailings.includes(s.key))
    const byCabin = new Map<string, SheetLine[]>()
    for (const l of args.sheet.lines) {
      const cabin = l.ship === sheetShip ? args.cabins[cabinKey(l.ship, l.cabin)] : ''
      if (cabin) byCabin.set(cabin, [...(byCabin.get(cabin) ?? []), l])
    }
    for (const [cabin, lines] of byCabin) {
      for (const sailing of sailings) {
        const offers = offersForRate(args.sheet, lines, sailing.nights, args.answers)
        if (!offers.length) continue
        const offered = new Set(offers.map(periodKey))
        const existing = own.filter(r => r.cabin_type === cabin && savedSailingKey(r) === sailing.key)
        for (const rate of existing.length ? existing : [null]) {
          const key = rate?.id ?? `new|${sheetShip}|${cabin}|${sailing.key}`
          const saved = rate ? seasonsForRow(rate, 'cruise') : []
          const currency = rate ? rate.rate_currency || args.companyCurrency : args.answers.currency
          out.push({
            key, rate, link, cabin, sailing, saved, offered,
            periods: offers.map(o => {
              const compared = comparePeriod(saved, o, offered)
              // Without its EU price a period prices no EU traveller at all.
              const noEu = 'ppd_non_eur' in o.rates && !('ppd_eur' in o.rates) && !(Number(compared.exact?.rates.ppd_eur) > 0)
              return { key: `${key}|${periodKey(o)}`, offer: noEu ? { ...o, problems: [...o.problems, NO_EU_PRICE] } : o, compared }
            }),
            blocked: rate && args.answers.currency && currency !== args.answers.currency
              ? `This rate is in ${currency} and the sheet is in ${args.answers.currency}. One rate holds one currency.`
              : !rate && !link.tier ? 'Choose a tier for the new rates of this ship.' : null,
          })
        }
      }
    }
  }
  return out
}

/** Ticked or not. A price that would change what is saved for only part of
 *  its dates waits for the person; dates already past start unticked. */
export function isAccepted(p: PlannedPeriod, choices: Record<string, boolean>, today: string): boolean {
  if (p.offer.problems.length || p.compared.status === 'same') return false
  if (p.key in choices) return choices[p.key]
  return p.compared.status !== 'overlap' && p.offer.to >= today
}

export const needsChoice = (p: PlannedPeriod, choices: Record<string, boolean>) =>
  p.compared.status === 'overlap' && !p.offer.problems.length && !(p.key in choices)

export function acceptedPeriods(r: PlannedRate, choices: Record<string, boolean>, today: string): AcceptedPeriod[] {
  if (r.blocked) return []
  return r.periods.filter(p => isAccepted(p, choices, today)).map(({ offer }) => ({ from: offer.from, to: offer.to, name: offer.name, rates: offer.rates }))
}

/** Over the number of periods a rate holds, said before saving. */
export function tooManyPeriods(r: PlannedRate, choices: Record<string, boolean>, today: string): string | null {
  const accepted = acceptedPeriods(r, choices, today)
  return accepted.length ? ratePeriodCapError(mergePeriods(r.saved, accepted, r.offered), 'cruise') : null
}

export interface Figure {
  label: string
  now: number
  /** What is saved for the same dates; null when nothing is, or it is equal. */
  before: number | null
}

/** A price's figures for the screen. EU and non-EU are one when they agree. */
export function figuresOf({ offer, compared }: PlannedPeriod): Figure[] {
  const saved = compared.exact?.rates
  const figure = (label: string, field: string): Figure[] => {
    if (!(field in offer.rates)) return []
    const now = offer.rates[field], before = saved ? savedFigure(saved, field) : null
    return [{ label, now, before: before !== null && Math.abs(before - now) > 0.004 ? before : null }]
  }
  const pair = (label: string, field: string): Figure[] => {
    const eu = figure(label, `${field}_eur`)[0], non = figure(label, `${field}_non_eur`)[0]
    if (eu && non && eu.now === non.now && eu.before === non.before) return [eu]
    return [...(eu ? [{ ...eu, label: `${label}, EU` }] : []), ...(non ? [{ ...non, label: `${label}, non-EU` }] : [])]
  }
  return [...pair('Per person', 'ppd'), ...pair('Single extra', 'single_supplement'), ...pair('Triple saving', 'triple_reduction'), ...figure('Guide', 'guide_rate_eur')]
}

/** What one save call sends. */
export function saveBody(r: PlannedRate, accepted: AcceptedPeriod[], currency: string, supplierId: string) {
  const common = { currency, periods: accepted }
  if (r.rate) return { ...common, rate_id: r.rate.id, updated_at: r.rate.updated_at, offered: [...r.offered] }
  return {
    ...common,
    new_rate: {
      supplier_id: supplierId, ship_name: r.link.name, cabin_type: r.cabin, tier: r.link.tier, ship_category: r.link.category || r.link.tier,
      nights: r.sailing.nights, embark_city: r.sailing.embark, disembark_city: r.sailing.disembark, sailing_days: r.sailing.days,
    },
  }
}
