// ============================================
// Does a day SAY whether it includes sightseeing?
// ============================================
// Everything a sightseeing day costs hangs off one fact. The engine asks for
// entrance fees, a guide, a vehicle and tips only when a day has attractions
// (or says a guide is required). A day that says NOTHING about sightseeing is
// therefore priced as a free day — silently, because "no sightseeing" and
// "nobody said" looked the same.
//
// Checked on production, 2026-09-21: 28 of Sawa Tours' 48 days and 3 of
// Travel2Egypt's 40 said nothing. That is how a one-day tour called
// "Unfinished Obelisk, High Dam & Philae" reached the calculator priced at its
// lunch.
//
// The operator's rule for meals — "a blank is not 'none'; it is an itinerary
// that has not said" — applied to sightseeing. A day states it by:
//
//   - naming attractions (worded, or picked from the fee sheet), or
//   - carrying a `services` block — how the days sheet, the AI builder and the
//     template creator write a day; on production these are the arrival,
//     departure and travel days, written on purpose with their airport
//     transfers — or
//   - saying `sightseeing: 'guide_only'`: a car & guide day — guided, with no
//     fixed route, so no entrance fees are sold (operator, 2026-11-16), or
//   - saying `sightseeing: 'none'`: the day editor's "No guided sightseeing on
//     this day", for the days it writes, which carry no services block.
//
// A word in the TITLE is not a statement — and, since 2026-09-21, it is not
// anything else either: the engine no longer earns a day a guide, or entrance
// fees, from its title.
//
// Pure and import-free: the engine, the days sheet and the day editor — a
// client component — all read this one rule.

import { msg } from '@/lib/i18n/core'

export type SightseeingStatement = 'attractions' | 'guided' | 'none' | 'unstated'

export interface DayLike {
  attractions?: unknown
  attraction_ids?: unknown
  services?: unknown
  sightseeing?: unknown
}

const nonEmptyList = (v: unknown): boolean =>
  Array.isArray(v) && v.some(x => typeof x === 'string' && x.trim() !== '')

export function sightseeingStatement(day: DayLike | null | undefined): SightseeingStatement {
  if (!day) return 'unstated'
  if (nonEmptyList(day.attractions) || nonEmptyList(day.attraction_ids)) return 'attractions'
  // Car & guide: guided, entrance fees not included (no fixed route).
  if (day.sightseeing === 'guide_only') return 'guided'
  const services = day.services && typeof day.services === 'object' ? (day.services as { guide_required?: unknown }) : null
  if (services?.guide_required === true) return 'guided'
  if (day.sightseeing === 'none') return 'none'
  // A services block that asks for no guide IS a statement: somebody wrote it.
  if (services) return 'none'
  return 'unstated'
}

export const sightseeingIsStated = (day: DayLike | null | undefined): boolean =>
  sightseeingStatement(day) !== 'unstated'

/** One wording for the engine's gap, the editor's list and the days sheet. */
export const SIGHTSEEING_NOT_STATED = msg(
  'does not say whether it includes sightseeing, so it would be priced as a free day — without its entrance fees, guide, vehicle or tips',
)

export const SIGHTSEEING_HOW_TO_STATE = msg(
  'pick the attractions it visits, or tick "No guided sightseeing on this day"',
)

// ---- day tours ----
// The operator's rule (2026-09-21): "Overnight at a certain city is used only
// in packages, but day tours do not require overnight or stays to be priced.
// However, days which include guiding, entrance fees, transportation, meals
// and tipping should be calculated correctly, not ignored."
//
// So on a day tour a day never has to SAY it has sightseeing — it is one: the
// guide, the vehicle and the tips are asked for regardless, there is never a
// night, and the only thing a day can still be missing is the NAMES of what it
// visits, for the entrance fees.

/** Tour types that are one day by definition. */
export const SINGLE_DAY_TOUR_TYPES: readonly string[] = ['day_tour', 'half_day', 'stopover']

/** A day tour by its type — or by being one day long, which cannot have an
 *  overnight either. */
export function isDayTourProgramme(tourType: string | null | undefined, dayCount: number): boolean {
  return SINGLE_DAY_TOUR_TYPES.includes(tourType ?? '') || dayCount === 1
}

/** On a day tour, the one thing a day can still fail to say. */
export function dayTourNamesNoAttractions(day: DayLike | null | undefined): boolean {
  // "none" has no sightseeing; "guide_only" sells no entrance fees on purpose.
  if (!day || day.sightseeing === 'none' || day.sightseeing === 'guide_only') return false
  return sightseeingStatement({ attractions: day.attractions, attraction_ids: day.attraction_ids }) !== 'attractions'
}

// "…the guide, the vehicle and the tips are [priced]" is what this used to
// say — directly above a row reading "Tips — no rate". They are ASKED FOR;
// whether each has a rate is that row's business, not this message's.
export const DAY_TOUR_NO_ATTRACTIONS = msg(
  'names no attractions, so its entrance fees cannot be priced. The guide, the vehicle and the tips do not depend on them and are worked out separately',
)
