// ============================================
// The guide's meal, paid for (2026-12-19)
// ============================================
// Restaurants usually feed the guide for free; some don't. Each meal picked
// on a day carries a "+ guide" tick: ticked, the guide's portion is bought
// at that meal's price, once per guide working that day, as a group cost.
// Untouched, it follows the old rule: on for a guide travelling the whole
// trip with a party of 3 or fewer (lib/auto-pricing-service GUIDE_MEALS_MAX_PAX).

import type { GridConfig, GridDay, SelectedItem } from '../types'

export const GRID_GUIDE_MEALS_MAX_PAX = 3

/** The tick when staff never touched it. */
export const guideMealByDefault = (config: Pick<GridConfig, 'guideMode' | 'pax'>): boolean =>
  config.guideMode === 'throughout' && config.pax <= GRID_GUIDE_MEALS_MAX_PAX

/** Whether this meal buys the guide's portion. */
export const guideMealOn = (item: Pick<SelectedItem, 'guideMeal'>, config: Pick<GridConfig, 'guideMode' | 'pax'>): boolean =>
  item.guideMeal ?? guideMealByDefault(config)

/** Portions to buy: one travelling guide, else each guide picked that day (at least one). */
export function guidePortions(day: GridDay, config: Pick<GridConfig, 'guideMode'>): number {
  if (config.guideMode === 'throughout') return 1
  const guides = day.slots.find(s => s.slotId === 'guide')?.selectedItems.length ?? 0
  return Math.max(1, guides)
}

/** The saved line's marker, read back by the reload (slot-mapping.ts). */
export const guideMealNote = (item: Pick<SelectedItem, 'guideMeal'>): string =>
  item.guideMeal === undefined ? '' : ` |guide_meal:${item.guideMeal ? 1 : 0}`

export function readGuideMealNote(description: string): boolean | undefined {
  const m = description.match(/\|guide_meal:([01])/)
  return m ? m[1] === '1' : undefined
}

/** A day guide's meal line: kept apart from the travelling guide's, whose tag
 *  tells the reload the trip had a guide throughout. */
export const DAY_GUIDE_MEAL = 'meal (day guide)'
