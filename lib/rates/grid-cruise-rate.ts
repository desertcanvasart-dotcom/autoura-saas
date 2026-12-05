// ============================================
// A cruise's price in the pricing grid and the AI parser
// ============================================
// The grid priced every cruise from its base columns, which mirror the FIRST
// stored period: a 15 Jan 2027 sailing of PRINCESS SARA was quoted at its
// Summer 2026 rate ($113) instead of Winter 2026/27 ($135), and Christmas and
// New Year weeks at the summer rate too (operator, 2026-12-05).
//
// Now a cruise is priced the way the engine prices it (auto-pricing-service
// getCruiseRates) and the grid prices a hotel (grid-hotel-rate.ts): the
// period covering the trip's start date; with no start date, the first
// period; a row with no stored periods, its base columns as before
// (cruise-ppd.ts, per person per night). A start date between the
// operator's periods is a gap, and a covering period with a blank nightly
// rate is unpriced — never another period's price.

import { parseSeasons, resolveTravelDateRates } from '@/lib/rates/rate-seasons'
import { cruisePpdNightEur, cruisePpdNightNonEur, type CruisePpdRow } from '@/lib/rates/cruise-ppd'

export interface GridCruiseRate {
  /** Per person per night. 0 = unpriced (a gap or a blank period). */
  ppdEur: number
  ppdNonEur: number
  singleSuppEur: number
  singleSuppNonEur: number
  /** The throughout guide's cabin per night; null when no concession is on file. */
  guideRateEur: number | null
  /** Name of the period the price came from, when it came from one. */
  periodName: string | null
  /** The start date falls between the ship's periods: no price for it. */
  gapDate: string | null
}

const positive = (v: unknown): number => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0
}

export function gridCruiseRate(row: Record<string, unknown>, startDate?: string | null): GridCruiseRate {
  const resolved = resolveTravelDateRates(row, 'cruise', startDate)
  if (resolved.kind === 'gap') {
    return {
      ppdEur: 0, ppdNonEur: 0, singleSuppEur: 0, singleSuppNonEur: 0,
      guideRateEur: null, periodName: null, gapDate: resolved.travelDate,
    }
  }
  // The covering period, or (no date) the first stored one. Rows with no
  // stored periods keep their base columns.
  const season = resolved.kind === 'period' ? resolved.season : parseSeasons(row.seasons, 'cruise')?.[0]
  if (season) {
    const r = season.rates
    const ppdEur = positive(r.ppd_eur)
    const singleEur = positive(r.single_supplement_eur)
    return {
      ppdEur,
      ppdNonEur: positive(r.ppd_non_eur) || ppdEur,
      singleSuppEur: singleEur,
      singleSuppNonEur: positive(r.single_supplement_non_eur) || singleEur,
      guideRateEur: positive(r.guide_rate_eur) || null,
      periodName: season.name || null,
      gapDate: null,
    }
  }
  const singleEur = positive(row.single_supplement_eur)
  return {
    ppdEur: cruisePpdNightEur(row as CruisePpdRow),
    ppdNonEur: cruisePpdNightNonEur(row as CruisePpdRow),
    singleSuppEur: singleEur,
    singleSuppNonEur: positive(row.single_supplement_non_eur) || singleEur,
    guideRateEur: null,
    periodName: null,
    gapDate: null,
  }
}
