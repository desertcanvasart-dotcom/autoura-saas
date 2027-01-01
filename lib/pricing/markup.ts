// ============================================
// Markup by type of service — the one calculation
// ============================================
// A company may mark up hotels at 15% and cars at 30% instead of one
// percentage for everything (docs/plans/PARTNER-PRICING.md, stage A). A type
// with no percentage of its own uses the general markup, so a company that
// sets none prices exactly as before.
//
// What a quote was priced with is kept on it (itineraries.markup_rules) and on
// each line (itinerary_services.markup_percent): changing Settings later never
// changes an old trip. itineraries.margin_percent stays the overall markup on
// cost, for reports and the minimum-margin warning.
//
// Cruises were part of 'stay' until 2026-12-12. A company or a saved trip with
// a hotel percentage and none for cruises still sells cruises at the hotel
// percentage, so splitting them moved no price.
//
// Pure: the Quote Builder, its save and the tests share it.

import { msg } from '@/lib/i18n/core'

export const MARKUP_TYPES = ['stay', 'cruise', 'transport', 'guide', 'tickets', 'activities', 'meals', 'flights', 'other'] as const
export type MarkupType = (typeof MARKUP_TYPES)[number]

/** The types in the operator's words (Settings, the Quote Builder, the tour calculator). */
export const MARKUP_TYPE_LABELS: Record<MarkupType, string> = {
  stay: msg('Hotels'),
  cruise: msg('Nile cruises'),
  transport: msg('Cars and trains'),
  guide: msg('Guides'),
  tickets: msg('Entrance tickets'),
  activities: msg('Activities and boat rides'),
  meals: msg('Meals'),
  flights: msg('Flights'),
  other: msg('Everything else'),
}

/** Percentages on cost, for the types that have their own. 0 is a real one. */
export type MarkupByType = Partial<Record<MarkupType, number>>

/** What a trip was priced with (itineraries.markup_rules). */
export interface MarkupRules {
  general: number
  byType: MarkupByType
}

/** The Quote Builder's own cap (calculator.ts). */
export const MARKUP_MAX = 200

/** The type of each Quote Builder slot; anything not named is 'other'. */
const SLOT_TYPE: Record<string, MarkupType> = {
  accommodation: 'stay',
  cruise: 'cruise',
  route: 'transport',
  sleeping_trains: 'transport',
  guide: 'guide',
  // The throughout guide's bed, meals and seats are what the guide costs.
  throughout_guide: 'guide',
  entrance_fees: 'tickets',
  experiences: 'activities',
  boat_rides: 'activities',
  meals: 'meals',
  flights: 'flights',
}

export function markupTypeOfSlot(slotId: string): MarkupType {
  return Object.prototype.hasOwnProperty.call(SLOT_TYPE, slotId) ? SLOT_TYPE[slotId] : 'other'
}

/**
 * The type of a service line, by the words the tour engine, programme rows and
 * saved trips use. A guide's own bed or seat is the caller's to name 'guide'.
 */
const SERVICE_TYPE: Record<string, MarkupType> = {
  accommodation: 'stay', hotel: 'stay', cruise: 'cruise',
  transportation: 'transport', transport: 'transport', transfer: 'transport', train: 'transport', sleeping_train: 'transport',
  guide: 'guide',
  entrance: 'tickets', entrance_fee: 'tickets',
  // A land package is picked in the Quote Builder's Activities row.
  activity: 'activities', experience: 'activities', package: 'activities', land_package: 'activities',
  meal: 'meals',
  flight: 'flights',
}

export function markupTypeOfService(serviceType: string | null | undefined): MarkupType {
  const key = String(serviceType ?? '').toLowerCase()
  return Object.prototype.hasOwnProperty.call(SERVICE_TYPE, key) ? SERVICE_TYPE[key] : 'other'
}

/** A saved trip line: the Quote Builder row it came from, else its service type. */
export function markupTypeOfLine(line: { service_type?: string | null; description?: string | null }): MarkupType {
  const slot = /^\[pricing-grid:([a-z_]+)\]/.exec(line.description ?? '')?.[1]
  return slot ? markupTypeOfSlot(slot) : markupTypeOfService(line.service_type)
}

const percent = (v: unknown): number | null => {
  if (typeof v !== 'number' && typeof v !== 'string') return null
  if (v === '') return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 && n <= MARKUP_MAX ? Math.round(n * 100) / 100 : null
}

/** Percentages from a request or the database: known types and real percentages only; null when none is left. */
export function cleanMarkupByType(raw: unknown): MarkupByType | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const out: MarkupByType = {}
  for (const type of MARKUP_TYPES) {
    const n = percent((raw as Record<string, unknown>)[type])
    if (n !== null) out[type] = n
  }
  return Object.keys(out).length > 0 ? out : null
}

/** The same percentages with one type set, or left to the general markup (null). */
export function withMarkupType(byType: MarkupByType | null | undefined, type: MarkupType, value: number | null): MarkupByType | null {
  const next: MarkupByType = { ...byType }
  if (value === null) delete next[type]
  else next[type] = value
  return Object.keys(next).length > 0 ? next : null
}

/** Whether two sets of percentages are the same; none and an empty set are. */
export function sameMarkupByType(a: MarkupByType | null | undefined, b: MarkupByType | null | undefined): boolean {
  return MARKUP_TYPES.every(type => a?.[type] === b?.[type])
}

/** Why percentages sent to Settings cannot be saved, or null. */
export function markupByTypeError(raw: unknown): string | null {
  if (raw === null) return null
  if (typeof raw !== 'object' || Array.isArray(raw)) return msg('The markup by type is not a list of percentages')
  for (const [type, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!(MARKUP_TYPES as readonly string[]).includes(type)) return `Unknown type of service: ${type}`
    if (typeof value !== 'number' || percent(value) === null) {
      return `${MARKUP_TYPE_LABELS[type as MarkupType]}: the markup must be between 0 and ${MARKUP_MAX}%`
    }
  }
  return null
}

/** A saved trip's rules; null when it was priced at one markup. */
export function readMarkupRules(raw: unknown): MarkupRules | null {
  if (!raw || typeof raw !== 'object') return null
  const general = percent((raw as Record<string, unknown>).general)
  const byType = cleanMarkupByType((raw as Record<string, unknown>).byType)
  return general !== null && byType ? { general, byType } : null
}

/**
 * What a type with no percentage of its own sells at: cruises at the hotels'
 * percentage when there is one (they were one type until 2026-12-12), every
 * other type at the general markup.
 */
export function inheritedMarkup(type: MarkupType, general: number, byType: MarkupByType | null | undefined): number {
  return type === 'cruise' ? byType?.stay ?? general : general
}

/** The markup one type sells at. */
export function markupFor(type: MarkupType, general: number, byType: MarkupByType | null | undefined): number {
  return byType?.[type] ?? inheritedMarkup(type, general, byType)
}

/**
 * What the types' own percentages add to (or take from) the price at the
 * general markup. Added to the price the engine already works out, so with no
 * types set nothing is recalculated and no cent can move.
 */
export function markupAdjustment(
  costByType: Partial<Record<MarkupType, number>>,
  general: number,
  byType: MarkupByType | null | undefined,
): number {
  if (!byType) return 0
  let adjustment = 0
  for (const type of MARKUP_TYPES) {
    const own = markupFor(type, general, byType)
    if (own === general) continue
    adjustment += ((costByType[type] ?? 0) * (own - general)) / 100
  }
  return adjustment
}

/** The overall markup on cost, as margin_percent stores it; `fallback` when nothing costs anything. */
export function overallMarkup(cost: number, price: number, fallback: number): number {
  return cost > 0 ? Math.round(((price - cost) / cost) * 10000) / 100 : fallback
}
