// ============================================
// A day's meals — one reader, one summary
// ============================================
// Meals are a per-day, per-meal fact: they cost money and they are part of the
// agreement with the customer. The only honest home for that is the day
// itself — itinerary[].meals — which is what the pricing engine reads.
//
// tour_templates.meals_included used to be a SECOND, independent list with no
// day attached ("Breakfast" — on which day?), read by nothing customer-facing
// or engine-facing, and wiped by the edit form on every save. It is now
// DERIVED from the days by summarizeMeals() and written on every save and
// every days import, so it can describe the itinerary but never contradict it.
//
// The three statuses mean what the PRICING ENGINE does with them:
//   included  in the hotel/cruise rate (board basis) — inside the room rate
//   external  the operator takes them to a restaurant — a priced per-pax line
//             (any meal, breakfast included)
//   none      not provided — the customer's own arrangement
// Both 'included' and 'external' are on the bill; only 'none' is not.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'

export type DayMealStatus = 'included' | 'external' | 'none'
export type MealSlot = 'breakfast' | 'lunch' | 'dinner'
export const MEAL_SLOTS: readonly MealSlot[] = ['breakfast', 'lunch', 'dinner']

/** Two shapes are live: the legacy string[] the day editor once wrote
 *  (["Breakfast"]) and the object the days sheet and the engine use. */
export type DayMeals = string[] | Partial<Record<MealSlot, DayMealStatus>>

/** Either shape to the three statuses. */
export function readDayMeals(meals: DayMeals | undefined): Record<MealSlot, DayMealStatus> {
  const out: Record<MealSlot, DayMealStatus> = { breakfast: 'none', lunch: 'none', dinner: 'none' }
  if (!meals) return out
  if (Array.isArray(meals)) {
    const lower = meals.map(m => String(m).toLowerCase())
    for (const k of MEAL_SLOTS) if (lower.includes(k)) out[k] = 'included'
    return out
  }
  for (const k of MEAL_SLOTS) if (meals[k]) out[k] = meals[k]!
  return out
}

export const MEAL_LABEL: Record<MealSlot, string> = { breakfast: msg('Breakfast'), lunch: msg('Lunch'), dinner: msg('Dinner') }

/** How the status reads on a card or in a summary. */
/** Where a meal comes from, in words. An included meal on a night ABOARD
 *  reads "included on board" (operator, 2026-09-17), not "hotel". */
export function mealStatusLabel(status: DayMealStatus, night?: string | null, { t }: Pick<Words, 't'> = ENGLISH): string {
  if (status === 'included') return night === 'cruise' ? t('included on board') : t('hotel')
  return status === 'external' ? t('restaurant') : t('not provided')
}

/**
 * The template-level summary, derived from the days and stated BY DAY, with
 * WHERE each meal comes from — because "Breakfast" with no day was the
 * ambiguity this exists to remove, and a hotel breakfast and a restaurant
 * lunch are priced completely differently. Counts everything the operator
 * PROVIDES: 'included' (in the hotel rate) and 'external' (a restaurant,
 * priced separately). Only 'none' is left out, and a day providing nothing
 * is omitted rather than listed as empty.
 *   e.g. ["Day 1: Dinner (restaurant)", "Day 2: Breakfast (hotel), Lunch (restaurant)"]
 */
export function summarizeMeals(itinerary: unknown, words: Pick<Words, 't'> = ENGLISH): string[] {
  if (!Array.isArray(itinerary)) return []
  const out: string[] = []
  itinerary.forEach((raw, i) => {
    const day = (raw ?? {}) as { day?: number; meals?: DayMeals; accommodation_type?: string | null }
    const m = readDayMeals(day.meals)
    const provided = MEAL_SLOTS
      .filter(k => m[k] !== 'none')
      .map(k => `${words.t(MEAL_LABEL[k])} (${mealStatusLabel(m[k], day.accommodation_type, words)})`)
    if (provided.length) out.push(`${words.t('Day {n}', { n: day.day ?? i + 1 })}: ${provided.join(', ')}`)
  })
  return out
}
