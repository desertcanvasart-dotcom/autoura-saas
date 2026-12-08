// ============================================
// What is different in another version of a quote (b2c_quotes.variant_choices, 517)
// ============================================
// docs/plans/QUOTE-VERSIONS.md. The name, the labels beside the prices and what
// the customer reads are all written from the choices here, so the app, the
// page, the PDF and the messages cannot disagree.
//
// Pure: the Quote Builder, the routes and the tests share it.

import { listWords } from '@/lib/trip-page/story'

/** Hotels or a ship at another level (tier). `level`: its key in the rates.
 *  `name` and `main`: this version's and the main quote's, in the agency's
 *  words. `except`: the nights that are not at it, which staff agreed to. */
export interface LevelChoice { level: string; name: string; main: string | null; except: number[] }

export interface VariantChoices {
  /** 'without': the customer books their own (itineraries.own_hotels has the nights). */
  hotels?: 'without' | LevelChoice
  ship?: LevelChoice
  /** Guides in another language. `main`: the main quote's. `except`: the days
   *  whose guide does not speak it, which staff agreed to. */
  guide?: { language: string; main: string | null; except: number[] }
  /** Lunches and dinners taken out. `except`: the days that still have one. */
  restaurants?: { except: number[] }
}

/** Other versions a main quote can have (517 holds the same number). */
export const MAX_VARIANTS = 3

/** A quote that can still be sent or accepted. */
export const isOpenQuote = (status: unknown) => ['draft', 'sent', 'viewed'].includes(String(status))

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : null)
const dayNumbers = (v: unknown) =>
  (Array.isArray(v) ? [...new Set(v.map(Number))].filter(n => Number.isInteger(n) && n > 0).sort((a, b) => a - b) : [])

function readLevel(raw: unknown): LevelChoice | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const level = text(r.level)
  return level ? { level, name: text(r.name) ?? level, main: text(r.main), except: dayNumbers(r.except) } : null
}
/** The hotels' level; null when they are the same, or not included. */
export const hotelLevel = (c: VariantChoices | null | undefined): LevelChoice | null => (c?.hotels && c.hotels !== 'without' ? c.hotels : null)

/** The stored or received choices; null when nothing is different. */
export function readVariantChoices(raw: unknown): VariantChoices | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const guide = (r.guide ?? null) as Record<string, unknown> | null
  const restaurants = (r.restaurants ?? null) as Record<string, unknown> | null
  const language = text(guide?.language)
  const hotels = r.hotels === 'without' ? 'without' as const : readLevel(r.hotels)
  const ship = readLevel(r.ship)
  const out: VariantChoices = {
    ...(hotels ? { hotels } : {}),
    ...(ship ? { ship } : {}),
    ...(language ? { guide: { language, main: text(guide?.main), except: dayNumbers(guide?.except) } } : {}),
    ...(restaurants && typeof restaurants === 'object' ? { restaurants: { except: dayNumbers(restaurants.except) } } : {}),
  }
  return Object.keys(out).length ? out : null
}

/** Two versions with the same key are the same offer: one is made again, not added. */
export const variantKey = (c: VariantChoices): string =>
  [c.hotels === 'without' ? 'without' : c.hotels ? `level ${c.hotels.level}` : '', c.ship?.level ?? '', c.guide?.language.toLowerCase() ?? '', c.restaurants ? 'without' : ''].join('|')

/** "Deluxe hotels, Spanish guide, without restaurants" */
export const variantName = (c: VariantChoices): string =>
  [c.hotels && (c.hotels === 'without' ? 'without hotels' : `${c.hotels.name} hotels`), c.ship && `${c.ship.name} ship`, c.guide && `${c.guide.language} guide`, c.restaurants && 'without restaurants'].filter(Boolean).join(', ')

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The version's trip name, and the main trip's when it is taken off again. */
export const variantTripName = (name: string, c: VariantChoices) => `${name} (${variantName(c)})`
export const mainTripName = (name: string, c: VariantChoices | null) => {
  const suffix = c ? ` (${variantName(c)})` : ''
  return suffix && name.endsWith(suffix) ? name.slice(0, -suffix.length) : name
}

/**
 * What each price is, told apart from the others beside it: "With hotels,
 * English guide" next to "Without hotels, English guide". Only what differs
 * somewhere in the list is named. The main quote has no choices (null).
 */
export function variantLabels(list: ReadonlyArray<VariantChoices | null>): string[] {
  const hotels = list.some(c => c?.hotels)
  const guide = list.some(c => c?.guide)
  const restaurants = list.some(c => c?.restaurants)
  const ship = list.some(c => c?.ship)
  const mainHotels = list.map(c => hotelLevel(c)?.main).find(Boolean) ?? null
  const mainShip = list.find(c => c?.ship?.main)?.ship?.main ?? null
  // With no level in the list, only whether the hotels are included.
  const sameHotels = list.some(hotelLevel) ? (mainHotels ? `${mainHotels} hotels` : 'hotels as in the main quote') : 'with hotels'
  const mainLanguage = list.find(c => c?.guide?.main)?.guide?.main ?? null
  return list.map(c => {
    const language = c?.guide?.language ?? mainLanguage
    const parts = [
      hotels && (c?.hotels === 'without' ? 'without hotels' : c?.hotels ? `${c.hotels.name} hotels` : sameHotels),
      ship && (c?.ship ? `${c.ship.name} ship` : mainShip ? `${mainShip} ship` : 'ship as in the main quote'),
      guide && (language ? `${language} guide` : 'guide as in the main quote'),
      restaurants && (c?.restaurants ? 'without restaurants' : 'with restaurants'),
    ].filter(Boolean)
    return capital(parts.join(', ')) || 'This trip'
  })
}

const days = (list: number[]) => `${list.length === 1 ? 'day' : 'days'} ${listWords(list.map(String))}`

/** Which nights are not at the level the version is named after; null when none. */
export function variantNightsNote(raw: unknown): string | null {
  const c = readVariantChoices(raw)
  const hotels = hotelLevel(c)
  const nights = (list: number[]) => `the ${list.length === 1 ? 'night' : 'nights'} of ${days(list)}`
  return [
    ...(hotels?.except.length ? [`Your hotels are ${hotels.name}, except on ${nights(hotels.except)}.`] : []),
    ...(c?.ship?.except.length ? [`Your ship is ${c.ship.name}, except on ${nights(c.ship.except)}.`] : []),
  ].join(' ') || null
}

/** Which days the guide does not speak the version's language; null when none. */
export function variantGuideNote(raw: unknown): string | null {
  const guide = readVariantChoices(raw)?.guide
  return guide?.except.length ? `Your guide speaks ${guide.language}, except on ${days(guide.except)}.` : null
}

/** What the customer should know about the version, besides the hotels
 *  (lib/quotes/own-hotels says where they are picked up). */
export function variantNotes(raw: unknown): Array<{ heading: string; text: string }> {
  const c = readVariantChoices(raw)
  const guide = variantGuideNote(raw)
  const nights = variantNightsNote(raw)
  return [
    ...(nights ? [{ heading: 'Hotel level', text: nights }] : []),
    ...(c?.restaurants ? [{
      heading: 'Restaurants',
      text: c.restaurants.except.length
        ? `Lunches and dinners in restaurants are not included, except on ${days(c.restaurants.except)}.`
        : 'Lunches and dinners in restaurants are not included.',
    }] : []),
    ...(guide ? [{ heading: 'Guide language', text: guide }] : []),
  ]
}
