// ============================================
// Another version of a quote: the changes staff ticked, made on its days
// ============================================
// docs/plans/QUOTE-VERSIONS.md. Each choice changes its own lines and nothing
// else. Nothing is guessed: a day with no guide in the language keeps the one
// it has and is named, and Save asks before it goes out that way.
//
// Pure: the Quote Builder, the save route and the tests share it.

import type { NightProperty } from '@/lib/pricing/night-text'
import type { VariantChoices } from '@/lib/quotes/variant-choices'
import type { GridDay, RateOption, SelectedItem } from '../types'
import { dayList } from './grid-completeness'
import { alignGuideLanguage, daysNotInLanguage, guideLanguages, majorityGuideLanguage } from './guide-language'
import { removeHotels } from './own-hotels'

/** What staff ticked on the quote's page. */
export interface VariantAsk {
  hotels: boolean
  guide: string | null
  restaurants: boolean
}

/** The ask in the Quote Builder's address, and back. */
export function variantAddress(mainId: string, ask: VariantAsk): string {
  const q = new URLSearchParams({ variant_of: mainId })
  if (ask.hotels) q.set('hotels', 'without')
  if (ask.guide) q.set('guide', ask.guide)
  if (ask.restaurants) q.set('restaurants', 'without')
  return `/pricing-grid?${q}`
}
export const readVariantAsk = (q: { get(key: string): string | null }): VariantAsk => ({
  hotels: q.get('hotels') === 'without',
  guide: q.get('guide')?.trim() || null,
  restaurants: q.get('restaurants') === 'without',
})
export const askOf = (c: VariantChoices): VariantAsk =>
  ({ hotels: !!c.hotels, guide: c.guide?.language ?? null, restaurants: !!c.restaurants })

// Breakfast stays: it belongs to the night, not to a restaurant.
const isBreakfast = (i: SelectedItem) => /\bbreakfast\b/i.test(i.name) && !/\b(lunch|dinner)\b/i.test(i.name)
const mealsOf = (d: GridDay) => d.slots.find(s => s.slotId === 'meals')
const hasRestaurant = (d: GridDay) => {
  const slot = mealsOf(d)
  return !!slot && (slot.customAmount > 0 || slot.selectedItems.some(i => !isBreakfast(i)))
}

/** The days with a lunch or dinner in the price. */
export const restaurantDays = (days: readonly GridDay[]): number[] => days.filter(hasRestaurant).map(d => d.dayNumber)

/** Lunches and dinners out of the price, typed amounts included. Meals on
 *  board are part of the ship's price, so they are not here to take out. */
export function removeRestaurants(days: GridDay[]): { days: GridDay[]; taken: number[]; mentioned: number[] } {
  const taken = restaurantDays(days)
  return {
    days: days.map(d => (hasRestaurant(d)
      ? { ...d, slots: d.slots.map(s => (s.slotId === 'meals' ? { slotId: s.slotId, selectedItems: s.selectedItems.filter(isBreakfast), customAmount: 0 } : s)) }
      : d)),
    taken,
    mentioned: days.filter(d => taken.includes(d.dayNumber) && /\b(lunch|dinner|restaurants?|meals?)\b/i.test(`${d.title} ${d.description}`)).map(d => d.dayNumber),
  }
}

/** The choices as the days are now: which days are not as the version says. */
export function currentChoices(choices: VariantChoices, days: GridDay[], guides: RateOption[], withGuide = true): VariantChoices {
  return {
    ...choices,
    ...(choices.guide ? { guide: { ...choices.guide, except: withGuide ? daysNotInLanguage(days, guides, choices.guide.language) : [] } } : {}),
    ...(choices.restaurants ? { restaurants: { except: restaurantDays(days) } } : {}),
  }
}

export type MadeVariant =
  | { ok: true; days: GridDay[]; choices: VariantChoices; notes: string[] }
  | { ok: false; error: string }

/** The main quote's days with the ticked changes made, and what to check. */
export function makeVariant(main: GridDay[], ask: VariantAsk, rates: { guides: RateOption[]; properties: readonly NightProperty[] }): MadeVariant {
  if (!ask.hotels && !ask.guide && !ask.restaurants) return { ok: false, error: 'Nothing was chosen to be different.' }
  let days = main
  const choices: VariantChoices = {}
  const notes: string[] = []

  if (ask.hotels) {
    const without = removeHotels(days, rates.properties)
    if (without.nights === 0) return { ok: false, error: 'It has no hotel nights in its price, so there is nothing to take out.' }
    days = without.days
    choices.hotels = 'without'
    notes.push(...without.notes)
  }

  if (ask.guide) {
    const wanted = ask.guide.toLowerCase()
    const language = guideLanguages(rates.guides).find(l => l.toLowerCase() === wanted)
    if (!language) return { ok: false, error: `There is no ${ask.guide} guide in your rates.` }
    const before = daysNotInLanguage(days, rates.guides, language)
    const guided = days.some(d => d.slots.some(s => s.slotId === 'guide' && (s.selectedItems.length > 0 || s.customAmount > 0)))
    if (!guided) return { ok: false, error: 'It has no guide in its price, so the language cannot change.' }
    if (before.length === 0) return { ok: false, error: `Its guides already speak ${language}.` }
    const mainLanguage = majorityGuideLanguage(days, rates.guides)
    const aligned = alignGuideLanguage(days, rates.guides, language)
    if (aligned.changed.length === 0) return { ok: false, error: `No ${language} guide in your rates works in the cities of this trip.` }
    days = aligned.days
    const except = daysNotInLanguage(days, rates.guides, language)
    choices.guide = { language, main: mainLanguage && mainLanguage !== language ? mainLanguage : null, except }
    notes.push(`${dayList(aligned.changed)}: the guide is now ${language}.`)
    if (except.length) {
      notes.push(`${dayList(except)}: no ${language} guide found, so the guide is the same as in the main quote. Choose another, or keep it when you save: the customer is told.`)
    }
  }

  if (ask.restaurants) {
    const without = removeRestaurants(days)
    if (without.taken.length === 0) return { ok: false, error: 'It has no restaurant in its price, so there is nothing to take out.' }
    days = without.days
    choices.restaurants = { except: [] }
    notes.push(`${dayList(without.taken)}: lunches and dinners taken out. Breakfast and meals on board stay.`)
    if (without.mentioned.length) notes.push(`${dayList(without.mentioned)}: the text mentions a meal. Read it again, as that meal is no longer in the price.`)
  }

  if (!ask.hotels) notes.push('Everything else is as in the main quote.')
  return { ok: true, days, choices, notes }
}
