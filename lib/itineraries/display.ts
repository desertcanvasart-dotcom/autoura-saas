// ============================================
// How an itinerary's stored words read on its page
// ============================================
// Two things on the itinerary page read like debug output:
//
//   · service names saved as codes — "airport_transfer sedan Cairo",
//     "full_service CAI", "checkin_assist" — because a rate's key travelled
//     into the line's name;
//   · the Notes box showing "Created via Pricing Grid | B2C | 2 pax", which
//     the Grid's save writes, as if a person had written it.
//
// Display only: what is stored is unchanged. Pure, for the page and tests.

import { msg } from '@/lib/i18n/core'

const WORDS: Record<string, string> = {
  checkin: 'check-in',
  checkout: 'check-out',
}

/** "airport_transfer sedan Cairo" → "Airport transfer sedan Cairo". A name
 *  already written for people (no underscores) is left exactly as it is. */
export function serviceLabel(name: string | null | undefined): string {
  const raw = String(name ?? '').trim()
  if (!raw.includes('_')) return raw
  const words = raw
    .replace(/_+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    // Codes stay codes ("CAI"); ordinary words are lower-cased, then the
    // first letter of the whole name is capitalised.
    .map(w => (/^[A-Z0-9]{2,4}$/.test(w) ? w : WORDS[w.toLowerCase()] ?? w.toLowerCase()))
  // A city keeps its capital: it was capitalised in the source.
  const original = raw.replace(/_+/g, ' ').split(/\s+/).filter(Boolean)
  const restored = words.map((w, i) => (/^[A-Z][a-z]/.test(original[i] ?? '') ? original[i] : w))
  const text = restored.join(' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** The kinds a service line has, so a screen can translate them. */
const SERVICE_TYPES: Record<string, string> = {
  accommodation: msg('Accommodation'), hotel: msg('Hotel'), cruise: msg('Cruise'), transportation: msg('Transportation'),
  transport: msg('Transport'), transfer: msg('Transfer'), guide: msg('Guide'), entrance: msg('Entrance'), entrance_fee: msg('Entrance fee'),
  activity: msg('Activity'), meal: msg('Meal'), flight: msg('Flight'), tips: msg('Tips'), tip: msg('Tip'), supplies: msg('Supplies'),
  service_fee: msg('Service fee'), airport_service: msg('Airport service'), airport_staff: msg('Airport staff'), hotel_service: msg('Hotel service'),
  other: msg('Other'),
}

/** "hotel_service" → "Hotel service". */
export function serviceTypeLabel(type: string | null | undefined): string {
  const text = String(type ?? '').replace(/_+/g, ' ').trim().toLowerCase()
  return SERVICE_TYPES[text.replace(/ /g, '_')] ?? (text ? text.charAt(0).toUpperCase() + text.slice(1) : '')
}

const SYSTEM_NOTE = /^created via ([^|\n]+?)((?:\s*\|\s*[^|\n]+)*)\s*(?:\n|$)/i

/**
 * The Notes field, split into what the system wrote ("Pricing Grid · B2C ·
 * 2 pax") and what a person wrote (the rest, or null).
 */
export function splitSystemNote(notes: string | null | undefined): { source: string | null; note: string | null } {
  const text = String(notes ?? '').trim()
  const m = text.match(SYSTEM_NOTE)
  if (!m) return { source: null, note: text || null }
  const parts = [m[1], ...m[2].split('|')].map(p => p.trim()).filter(Boolean)
  const rest = text.slice(m[0].length).trim()
  return { source: parts.join(' · '), note: rest || null }
}

// A day's services, grouped by kind: how the day runs (flight, the night,
// the car, the guide), then what is visited, eaten and tipped, then the rest.
// Lines were listed in the order they were added, so a ticket added later sat
// after the guide (live ITN-S-2026-8527).
const KIND_ORDER = [
  'flight', 'accommodation', 'hotel', 'cruise',
  'transportation', 'transfer', 'airport_service', 'hotel_service',
  'guide', 'entrance', 'entrance_fee', 'activity',
  'meal', 'lunch', 'dinner', 'tipping', 'other',
]

/** Stable: inside a kind, lines keep the order they had. Unknown kinds go
 *  just before "other". */
export function byServiceKind<T extends { service_type?: string | null }>(lines: T[]): T[] {
  const rank = (t: string | null | undefined) => {
    const i = KIND_ORDER.indexOf(String(t ?? '').toLowerCase())
    return i === -1 ? KIND_ORDER.length - 1.5 : i
  }
  return lines.map((l, i) => ({ l, i })).sort((a, b) => rank(a.l.service_type) - rank(b.l.service_type) || a.i - b.i).map(x => x.l)
}
