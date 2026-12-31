// ============================================
// One guest alone on a ship with no single price
// ============================================
// A guest alone in a cabin pays the ship's single supplement. A ship with none
// on file charged them half a cabin, and nothing said so. The price is not
// made up: both calculators say which ship to check.

import { ENGLISH, type Words } from '@/lib/i18n/core'

export const noSinglePriceText = (ship: string, days: readonly number[], { t }: Words = ENGLISH): string =>
  days.length === 1
    ? t('{ship} has no single supplement for day {days}, so one guest alone is charged half a cabin. Ask the ship for its single price and add it in Rates.', { ship, days: days[0] })
    : t('{ship} has no single supplement for days {days}, so one guest alone is charged half a cabin. Ask the ship for its single price and add it in Rates.', { ship, days: days.join(', ') })

interface Item { rateId?: string | null; name?: string; rateEur?: number; rateNonEur?: number }
interface Day { dayNumber: number; slots: ReadonlyArray<{ slotId: string; customAmount?: number; selectedItems: readonly Item[] }> }

/** A Quote Builder trip for one: its ships with a price and no supplement. */
export function shipsWithNoSinglePrice(days: readonly Day[], pax: number, words: Words = ENGLISH): string[] {
  if (pax !== 1) return []
  const byShip = new Map<string, number[]>()
  for (const day of days) {
    const cruise = day.slots.find(s => s.slotId === 'cruise')
    // A typed amount is the operator's own price.
    if (!cruise || Number(cruise.customAmount) > 0) continue
    const extra = cruise.selectedItems.filter(i => String(i.rateId ?? '').endsWith('_supp'))
    const beds = cruise.selectedItems.filter(i => !extra.includes(i) && (Number(i.rateEur) > 0 || Number(i.rateNonEur) > 0))
    if (beds.length === 0 || extra.some(i => Number(i.rateEur) > 0 || Number(i.rateNonEur) > 0)) continue
    const ship = String(beds[0].name ?? '').replace(/\s*\(.*\)\s*$/, '') || words.t('The ship')
    byShip.set(ship, [...(byShip.get(ship) ?? []), day.dayNumber])
  }
  return [...byShip].map(([ship, on]) => noSinglePriceText(ship, on, words))
}
