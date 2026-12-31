// ============================================
// Another version of a quote: the changes staff ticked, made on its days
// ============================================
// docs/plans/QUOTE-VERSIONS.md. Each choice changes its own lines and nothing
// else. Nothing is guessed: a day with no guide in the language keeps the one
// it has and is named, and Save asks before it goes out that way.
//
// Pure: the Quote Builder, the save route and the tests share it.

import { ENGLISH, type TripWords, type Words } from '@/lib/i18n/core'
import type { NightProperty } from '@/lib/pricing/night-text'
import { dayText, hotelLevel, inside, type LevelChoice, type VariantChoices } from '@/lib/quotes/variant-choices'
import type { GridDay, RateOption, SelectedItem } from '../types'
import { dayList } from './grid-completeness'
import { coverNewShips } from './ship-covers'
import { optionsOfEveryTier } from './rate-options'
import { alignGuideLanguage, daysNotInLanguage, guideLanguages, majorityGuideLanguage } from './guide-language'
import { changeLevel, daysNotAtLevel, nightsOf, usualLevel, type Level, type NightSlot } from './night-level'
import { removeHotels } from './own-hotels'

/** What staff ticked on the quote's page. */
export interface VariantAsk {
  /** Without hotels. */
  hotels: boolean
  /** The hotels' new level (a tier's key), and whether the ship moves to it too. */
  level: string | null
  ship: boolean
  guide: string | null
  restaurants: boolean
  /** Another start date (YYYY-MM-DD). */
  start: string | null
}

const isoDay = (v: string | null | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : null)

/** The ask in the Quote Builder's address, and back. */
export function variantAddress(mainId: string, ask: VariantAsk): string {
  const q = new URLSearchParams({ variant_of: mainId })
  if (ask.hotels) q.set('hotels', 'without')
  if (ask.level) q.set('level', ask.level)
  if (ask.level && ask.ship) q.set('ship', 'too')
  if (ask.guide) q.set('guide', ask.guide)
  if (ask.restaurants) q.set('restaurants', 'without')
  if (ask.start) q.set('start', ask.start)
  return `/pricing-grid?${q}`
}
export const readVariantAsk = (q: { get(key: string): string | null }): VariantAsk => ({
  hotels: q.get('hotels') === 'without',
  level: q.get('level')?.trim() || null,
  ship: q.get('ship') === 'too',
  guide: q.get('guide')?.trim() || null,
  restaurants: q.get('restaurants') === 'without',
  start: isoDay(q.get('start')),
})
export const askOf = (c: VariantChoices): VariantAsk =>
  ({ hotels: c.hotels === 'without', level: hotelLevel(c)?.level ?? c.ship?.level ?? null, ship: !!c.ship, guide: c.guide?.language ?? null, restaurants: !!c.restaurants, start: c.dates?.start ?? null })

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

/** The rates a version is made and checked with: hotels and ships of every tier. */
export interface VariantRates {
  guides: RateOption[]
  hotels: RateOption[]
  ships: RateOption[]
  /** The version's first day: a new hotel or ship is priced for its own night. */
  startDate?: string | null
  /** The cars, to know a sightseeing one. */
  route?: RateOption[]
  /** Our own guide travels the whole trip (ship-covers.ts). */
  guideThroughout?: boolean
}
export const variantRates = (rates: object | null | undefined): VariantRates => ({
  route: optionsOfEveryTier(rates ?? {}, 'route'),
  guides: optionsOfEveryTier(rates ?? {}, 'guide'),
  hotels: optionsOfEveryTier(rates ?? {}, 'accommodation'),
  ships: optionsOfEveryTier(rates ?? {}, 'cruise'),
})

export interface NotAsNamed { what: 'guide' | 'hotels' | 'ship'; days: number[]; text: string }

/** Where the version is not what its name says: staff agree to each before it
 *  is first saved. */
export function notAsNamed(c: VariantChoices, words: Words = ENGLISH): NotAsNamed[] {
  const { t } = words
  const level = (what: 'hotels' | 'ship', l: { name: string; except: number[] } | null | undefined) =>
    (l?.except.length ? [{ what, days: l.except, text: `${dayList(l.except, words)}: ${what === 'ship' ? t('the ship is not {level}.', { level: inside(t, l.name) }) : t('the hotel is not {level}.', { level: inside(t, l.name) })}` }] : [])
  return [
    ...level('hotels', hotelLevel(c)),
    ...level('ship', c.ship),
    ...(c.guide?.except.length ? [{ what: 'guide' as const, days: c.guide.except, text: `${dayList(c.guide.except, words)}: ${t('the guide does not speak {language}.', { language: inside(t, c.guide.language) })}` }] : []),
  ]
}

/** A level the version is named after and not one night has: there is nothing to sell under that name. */
export function levelMissing(c: VariantChoices, days: readonly GridDay[], { t }: Words = ENGLISH): string | null {
  const none = (slotId: NightSlot, l: { except: number[] } | null | undefined) => !!l && l.except.length >= nightsOf(days, slotId).length
  if (none('accommodation', hotelLevel(c))) return t('No night is at a {level} hotel yet. Choose one, then save.', { level: inside(t, hotelLevel(c)!.name) })
  if (none('cruise', c.ship)) return t('No night is on a {level} ship yet. Choose one, then save.', { level: inside(t, c.ship!.name) })
  return null
}

/** The choices as the days are now: which days are not as the version says. */
export function currentChoices(choices: VariantChoices, days: GridDay[], rates: VariantRates, withGuide = true): VariantChoices {
  const { guides } = rates
  const hotels = hotelLevel(choices)
  return {
    ...choices,
    ...(hotels ? { hotels: { ...hotels, except: daysNotAtLevel(days, 'accommodation', rates.hotels, hotels.level) } } : {}),
    ...(choices.ship ? { ship: { ...choices.ship, except: daysNotAtLevel(days, 'cruise', rates.ships, choices.ship.level) } } : {}),
    ...(choices.guide ? { guide: { ...choices.guide, except: withGuide ? daysNotInLanguage(days, guides, choices.guide.language) : [] } } : {}),
    ...(choices.restaurants ? { restaurants: { except: restaurantDays(days) } } : {}),
  }
}

export type MadeVariant =
  | { ok: true; days: GridDay[]; choices: VariantChoices; notes: string[] }
  | { ok: false; error: string }

/**
 * The main quote's days with the ticked changes made, and what to check.
 * Another start date changes no line here: the Quote Builder opens on that
 * date, with every line at its rates (`days` should be priced for it).
 */
export function makeVariant(main: GridDay[], ask: VariantAsk, rates: VariantRates & { properties: readonly NightProperty[]; levels: readonly Level[] }, mainStart: string | null = null, words: TripWords = ENGLISH): MadeVariant {
  const { t } = words
  const day = words.day ?? dayText
  if (!ask.hotels && !ask.level && !ask.guide && !ask.restaurants && !ask.start) return { ok: false, error: t('Nothing was chosen to be different.') }
  let days = main
  const choices: VariantChoices = {}
  const notes: string[] = []

  if (ask.start) {
    if (ask.start === mainStart) return { ok: false, error: t('It already starts on {date}.', { date: day(ask.start) }) }
    choices.dates = { start: ask.start, main: mainStart }
    notes.push(t('The trip starts on {date}: every line is at that date\'s rates. Check the hotels and the ship have a price on these dates.', { date: day(ask.start) }))
  }

  if (ask.hotels) {
    const without = removeHotels(days, rates.properties, words)
    if (without.nights === 0) return { ok: false, error: t('It has no hotel nights in its price, so there is nothing to take out.') }
    days = without.days
    choices.hotels = 'without'
    notes.push(...without.notes)
  }

  if (ask.level && !ask.hotels) {
    const level = rates.levels.find(l => l.key === ask.level)
    if (!level) return { ok: false, error: t('That hotel level is no longer in your settings.') }
    const move = (slotId: NightSlot, options: RateOption[]): { error: string } | { choice: LevelChoice } => {
      const nights = nightsOf(days, slotId).length
      if (nights === 0) return { error: slotId === 'cruise' ? t('It has no ship nights in its price, so the level cannot change.') : t('It has no hotel nights in its price, so the level cannot change.') }
      if (daysNotAtLevel(days, slotId, options, level.key).length === 0) return { error: slotId === 'cruise' ? t('Its ship is already {level}.', { level: inside(t, level.label) }) : t('Its hotels are already {level}.', { level: inside(t, level.label) }) }
      const usual = usualLevel(days, slotId, options)
      const moved = changeLevel(days, slotId, level, options, rates.properties, rates.startDate, words)
      const except = daysNotAtLevel(moved.days, slotId, options, level.key)
      // Some nights may be at the level already; with none, and none to choose, there is no such version.
      if (except.length === nights && moved.toChoose.length === 0) {
        return { error: slotId === 'cruise' ? t('No {level} ship in your rates has a price for the same sailing on these dates.', { level: inside(t, level.label) }) : t('No {level} hotel in your rates has a price for the cities and dates of this trip.', { level: inside(t, level.label) }) }
      }
      // A new ship that includes the visits takes them off its days.
      const covered = slotId === 'cruise'
        ? coverNewShips(days, moved.days, { cruise: options, route: rates.route }, { guideThroughout: rates.guideThroughout }, words)
        : { days: moved.days, notes: [] }
      days = covered.days
      notes.push(...moved.notes, ...covered.notes)
      return { choice: { level: level.key, name: level.label, main: usual && usual !== level.key ? rates.levels.find(l => l.key === usual)?.label ?? null : null, except } }
    }
    const hotels = move('accommodation', rates.hotels)
    const ship = ask.ship ? move('cruise', rates.ships) : null
    if ('choice' in hotels) choices.hotels = hotels.choice
    if (ship && 'choice' in ship) choices.ship = ship.choice
    const errors = [hotels, ship].flatMap(m => (m && 'error' in m ? [m.error] : []))
    // One of the two is enough: a cruise has no hotels, a land trip no ship.
    if (!choices.hotels && !choices.ship) return { ok: false, error: errors.join(' ') }
    notes.push(...errors)
    if (!ask.ship && nightsOf(days, 'cruise').length) notes.push(t('The ship is the same.'))
  }

  if (ask.guide) {
    const wanted = ask.guide.toLowerCase()
    const language = guideLanguages(rates.guides).find(l => l.toLowerCase() === wanted)
    if (!language) return { ok: false, error: t('There is no {language} guide in your rates.', { language: inside(t, ask.guide) }) }
    const before = daysNotInLanguage(days, rates.guides, language)
    const guided = days.some(d => d.slots.some(s => s.slotId === 'guide' && (s.selectedItems.length > 0 || s.customAmount > 0)))
    if (!guided) return { ok: false, error: t('It has no guide in its price, so the language cannot change.') }
    if (before.length === 0) return { ok: false, error: t('Its guides already speak {language}.', { language: inside(t, language) }) }
    const mainLanguage = majorityGuideLanguage(days, rates.guides)
    const aligned = alignGuideLanguage(days, rates.guides, language)
    if (aligned.changed.length === 0) return { ok: false, error: t('No {language} guide in your rates works in the cities of this trip.', { language: inside(t, language) }) }
    days = aligned.days
    const except = daysNotInLanguage(days, rates.guides, language)
    choices.guide = { language, main: mainLanguage && mainLanguage !== language ? mainLanguage : null, except }
    notes.push(`${dayList(aligned.changed, words)}: ${t('the guide is now {language}.', { language: inside(t, language) })}`)
    if (except.length) {
      notes.push(`${dayList(except, words)}: ${t('no {language} guide found, so the guide is the same as in the main quote. Choose another, or keep it when you save: the customer is told.', { language: inside(t, language) })}`)
    }
  }

  if (ask.restaurants) {
    const without = removeRestaurants(days)
    if (without.taken.length === 0) return { ok: false, error: t('It has no restaurant in its price, so there is nothing to take out.') }
    days = without.days
    choices.restaurants = { except: [] }
    notes.push(`${dayList(without.taken, words)}: ${t('lunches and dinners taken out. Breakfast and meals on board stay.')}`)
    if (without.mentioned.length) notes.push(`${dayList(without.mentioned, words)}: ${t('the text mentions a meal. Read it again, as that meal is no longer in the price.')}`)
  }

  if (!ask.hotels) notes.push(t('Everything else is as in the main quote.'))
  return { ok: true, days, choices, notes }
}
