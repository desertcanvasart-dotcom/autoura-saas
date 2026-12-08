// ============================================
// A trip whose customer books their own hotels (itineraries.own_hotels, 514)
// ============================================
// The nights left out of the price, and where each one is. The quote page, the
// PDFs and the messages say it from here, so they cannot disagree.

import { listWords } from '@/lib/trip-page/story'

export interface OwnHotelNight {
  day: number
  /** The hotel the main quote has that night (accommodation_rates). */
  rate_id: string | null
  city: string | null
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** The stored nights; [] for every other trip. */
export function readOwnHotels(raw: unknown): OwnHotelNight[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap(n => {
    const day = Number((n as Partial<OwnHotelNight> | null)?.day)
    return Number.isInteger(day) && day > 0 ? [{ day, rate_id: text(n.rate_id), city: text(n.city) }] : []
  })
}

/** What the customer reads (owner, 2026-12-07); null when every night is in the price. */
export function ownHotelsNote(nights: readonly OwnHotelNight[]): string | null {
  if (nights.length === 0) return null
  const cities = [...new Set(nights.flatMap(n => (n.city ? [n.city] : [])))]
  return `Pick-up from your hotel${cities.length ? ` in ${listWords(cities)}` : ''}. The price may change if it is outside the usual area.`
}

const SUFFIX = ' (without hotels)'

/** The version's trip name; the main trip's when it is taken off again. */
export const withoutHotelsName = (name: string) => `${mainTripName(name)}${SUFFIX}`
export const mainTripName = (name: string) => (name.endsWith(SUFFIX) ? name.slice(0, -SUFFIX.length) : name)
