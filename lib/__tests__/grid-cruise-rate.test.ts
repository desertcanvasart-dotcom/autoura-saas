import { describe, it, expect } from 'vitest'
import { gridCruiseRate } from '@/lib/rates/grid-cruise-rate'

// PRINCESS SARA 4N Luxor→Aswan as saved live (USD figures; currency is
// converted before this runs). The base columns mirror the FIRST period.
const princessSara = {
  ship_name: 'Princess Sara', duration_nights: [4],
  ppd_eur: 113, ppd_non_eur: 96, single_supplement_eur: 100, single_supplement_non_eur: 88,
  seasons: [
    { name: 'Summer 2026', from: '2026-05-01', to: '2026-09-30', rates: { ppd_eur: 113, ppd_non_eur: 96, single_supplement_eur: 100, single_supplement_non_eur: 88, triple_reduction_eur: 5, triple_reduction_non_eur: 5, guide_rate_eur: 0 } },
    { name: 'Winter 2026/27', from: '2026-10-01', to: '2026-12-20', rates: { ppd_eur: 135, ppd_non_eur: 115, single_supplement_eur: 120, single_supplement_non_eur: 105, triple_reduction_eur: 5, triple_reduction_non_eur: 5, guide_rate_eur: 0 } },
    { name: 'New Year', from: '2026-12-27', to: '2027-01-03', rates: { ppd_eur: 171, ppd_non_eur: 146, single_supplement_eur: 152, single_supplement_non_eur: 130, triple_reduction_eur: 5, triple_reduction_non_eur: 5, guide_rate_eur: 40 } },
    { name: 'Winter 2026/27', from: '2027-01-04', to: '2027-04-30', rates: { ppd_eur: 135, ppd_non_eur: 115, single_supplement_eur: 120, single_supplement_non_eur: 105, triple_reduction_eur: 5, triple_reduction_non_eur: 5, guide_rate_eur: 0 } },
  ],
}

describe('gridCruiseRate', () => {
  it('takes the period covering the trip start date, not the first (was $113 for a January sailing)', () => {
    expect(gridCruiseRate(princessSara, '2027-01-15')).toMatchObject({ ppdEur: 135, ppdNonEur: 115, singleSuppEur: 120, singleSuppNonEur: 105, periodName: 'Winter 2026/27', gapDate: null })
    expect(gridCruiseRate(princessSara, '2026-12-30')).toMatchObject({ ppdEur: 171, guideRateEur: 40, periodName: 'New Year' })
  })

  it('with no start date, the first period', () => {
    expect(gridCruiseRate(princessSara)).toMatchObject({ ppdEur: 113, ppdNonEur: 96, periodName: 'Summer 2026', guideRateEur: null })
  })

  it('a start date between the periods is a gap, never another period’s price', () => {
    expect(gridCruiseRate(princessSara, '2026-12-23')).toMatchObject({ ppdEur: 0, ppdNonEur: 0, gapDate: '2026-12-23' })
  })

  it('a row with no stored periods keeps its base columns (per person per night)', () => {
    expect(gridCruiseRate({ ppd_eur: 90, ppd_non_eur: 0, single_supplement_eur: 50 }, '2027-01-15'))
      .toMatchObject({ ppdEur: 90, ppdNonEur: 90, singleSuppEur: 50, singleSuppNonEur: 50, periodName: null, gapDate: null })
    // Legacy whole-trip price ÷ the stated nights.
    expect(gridCruiseRate({ rate_double_eur: 400, duration_nights: 4 }).ppdEur).toBe(100)
  })
})
