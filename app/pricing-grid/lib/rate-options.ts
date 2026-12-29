// ============================================
// The rates a picked line can be priced from
// ============================================
// The grid lists the hotels and ships of the trip's own tier. A night can be
// at another one: a ship found by the search, or a version of a quote with
// Deluxe hotels on the same ship. Such a line is still in the rates, so it is
// priced from them like any other. One with no price at all is left out: its
// line keeps the price it has, and the save says so.

import type { RateOption } from '../types'

export function optionsOfEveryTier(rates: object, slotId: string): RateOption[] {
  const lists = rates as Record<string, RateOption[] | undefined>
  const own = lists[slotId] ?? []
  const others = (lists[`${slotId}_other_tiers`] ?? []).filter(o => o.rateEur > 0 || o.rateNonEur > 0 || !!o.nights?.dated.length)
  return others.length ? [...own, ...others] : own
}
