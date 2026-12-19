// ============================================
// The pricing grid learns the throughout guide (B-item 3)
// ============================================
// PURE grid math from what the slots already hold — nothing is fetched in
// the calculator. The guide's BED comes from the chosen hotel/cruise
// option's first-period guide rate (exposed on the option payload by the
// rates route — the same period the headline PP-Double mirrors); his MEALS
// are one extra portion of each meal ticked "+ guide" (guide-meals.ts: on
// by default when the party is ≤ 3) — a day guide's too; one
// SEAT per flight pick at the option's guide fare else the customer fare;
// the rate sheet sizes vehicles at pax+1. A night whose chosen property
// has no guide rate is an AMBER count above the summary — never a silent
// zero bed.

import type { GridDay, GridConfig, RateOption, SelectedItem } from '../types'
import { optionsOfEveryTier } from './rate-options'
import { DAY_GUIDE_MEAL, guideMealOn, guidePortions } from './guide-meals'

export { GRID_GUIDE_MEALS_MAX_PAX } from './guide-meals'

/** rateId → the option's guide rate. Distinguishes "no entry" (absent from
 *  the map) from an explicit null (option known, no guide rate) and from a
 *  real 0 (a flight the guide rides free). */
export type GuideRateIndex = Map<string, number | null>

export function buildGuideRateIndex(allRates: {
  accommodation?: RateOption[]
  accommodation_other_tiers?: RateOption[]
  cruise?: RateOption[]
  cruise_other_tiers?: RateOption[]
  flights?: RateOption[]
}): GuideRateIndex {
  const index: GuideRateIndex = new Map()
  for (const slotId of ['accommodation', 'cruise', 'flights']) {
    for (const opt of optionsOfEveryTier(allRates, slotId)) {
      index.set(opt.id, typeof opt.guide_rate_eur === 'number' ? opt.guide_rate_eur : null)
    }
  }
  return index
}

export interface ThroughoutExtra {
  dayNumber: number
  kind: 'bed' | 'meal' | 'flight_seat'
  label: string
  /** Group cost (charged once — one guide). */
  amountEur: number
  /** A meal bought for a day guide, not the travelling one (guide-meals.ts). */
  dayGuide?: boolean
}

export interface ThroughoutGuideResult {
  extras: ThroughoutExtra[]
  /** Days whose chosen property has NO guide rate — the amber count. */
  unpricedBedDays: number[]
  totalEur: number
}

const passportRate = (item: SelectedItem, passport: 'eu' | 'non_eu'): number =>
  passport === 'eu' ? item.rateEur : item.rateNonEur

export function computeThroughoutGuideExtras(
  days: GridDay[],
  config: GridConfig,
  index: GuideRateIndex
): ThroughoutGuideResult {
  const result: ThroughoutGuideResult = { extras: [], unpricedBedDays: [], totalEur: 0 }
  const throughout = config.guideMode === 'throughout'

  for (const day of days) {
    if (throughout) {
      // ---- BED: the night's chosen property's guide rate ----
      const stay =
        day.slots.find(s => s.slotId === 'accommodation')?.selectedItems[0] ??
        day.slots.find(s => s.slotId === 'cruise')?.selectedItems[0] ??
        // The customer books their own hotel; the guide still needs the room.
        (day.ownHotel ? { rateId: day.ownHotel.rateId ?? '', name: 'own-hotel night' } : undefined)
      if (stay) {
        const bedRate = index.get(stay.rateId)
        if (typeof bedRate === 'number' && bedRate > 0) {
          result.extras.push({
            dayNumber: day.dayNumber,
            kind: 'bed',
            label: `Throughout Guide — bed (${stay.name})`,
            amountEur: bedRate,
          })
        } else {
          // No concession on file — amber, never a silent zero bed.
          result.unpricedBedDays.push(day.dayNumber)
        }
      }
    }

    // ---- MEALS: the guide's portion of each meal ticked "+ guide" ----
    // Any guide, any group size (restaurants that don't feed the guide,
    // 2026-12-19); untouched, on for a travelling guide and ≤ 3 guests.
    const meals = day.slots.find(s => s.slotId === 'meals')
    const portions = guidePortions(day, config)
    for (const item of meals?.selectedItems ?? []) {
      if (!guideMealOn(item, config)) continue
      result.extras.push({
        dayNumber: day.dayNumber,
        kind: 'meal',
        label: `${throughout ? 'Throughout Guide' : 'Guide'} — meal${portions > 1 ? ` ×${portions}` : ''} (${item.name})`,
        amountEur: passportRate(item, config.passport) * portions,
        ...(throughout ? {} : { dayGuide: true }),
      })
    }
    if (!throughout) continue

    // ---- FLIGHT SEAT: the option's guide fare, else the customer fare ----
    const flights = day.slots.find(s => s.slotId === 'flights')
    for (const item of flights?.selectedItems ?? []) {
      const guideFare = index.get(item.rateId)
      // null/absent = customer fare; a real 0 = rides free.
      const seat = typeof guideFare === 'number' ? guideFare : passportRate(item, config.passport)
      result.extras.push({
        dayNumber: day.dayNumber,
        kind: 'flight_seat',
        label: `Throughout Guide — flight seat (${item.name})`,
        amountEur: seat,
      })
    }
  }

  result.totalEur = Math.round(result.extras.reduce((sum, e) => sum + e.amountEur, 0) * 100) / 100
  return result
}
