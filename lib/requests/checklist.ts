// ============================================
// What the customer asked for, checked against the quote
// ============================================
// The Quote Builder could lose something the customer asked for and nobody
// would see it: "What I understood" is written from the grid, so a thing that
// never reached the grid is not in it either (an airport drop-off,
// ITN-S-2026-8417, 2026-12-08). The request is now read into a list on its own
// (lib/ai/request-reading), in the customer's words, and each item is looked
// for in the days as they stand. It is priced, in the programme, or open;
// nothing is left out of the list because the quote has no place for it.
//
// The status is worked out here, by rules, never by the AI, and again on
// every change. Staff can mark an item as dealt with. Pure.

import { msg } from '@/lib/i18n/core'
import type { GridDay, SlotValue } from '@/app/pricing-grid/types'
import { soldItems } from '@/app/pricing-grid/lib/guide-rule'
import { MEAL_CRUISE } from '@/lib/pricing/meal-cruise'

export const REQUEST_KINDS = [
  'airport_pickup', 'airport_dropoff', 'pickup', 'dropoff', 'transport', 'stop', 'activity', 'guide', 'no_guide',
  'hotel', 'cruise', 'flight', 'train', 'meal', 'vehicle', 'exclusion', 'question', 'other',
] as const
export type RequestKind = (typeof REQUEST_KINDS)[number]

/** priced: a line of the quote. included: in the programme, or covered by one.
 *  open: asked for and not there. check: only a person can tell. reply: a
 *  question to answer. noted: nothing to price. */
export const REQUEST_STATUSES = ['priced', 'included', 'open', 'check', 'reply', 'noted'] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

export interface RequestItem {
  kind: RequestKind
  /** In plain words: "Airport drop-off at Cairo Airport, Terminal 2". */
  label: string
  /** The customer's own words, when they are in the request as written. */
  quote: string | null
  /** The day it is for; null = the whole trip, or not said. */
  day: number | null
  /** What to look for in the quote: the place's or the service's names. */
  names: string[]
  /** Staff marked it as dealt with. */
  done?: boolean
}

export interface CheckedItem extends RequestItem {
  status: RequestStatus
  /** Why, where the status alone does not say it. */
  why?: string
}

const MAX_ITEMS = 60
const clip = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

/** A list from the AI, the browser or the database: only what fits, nothing else. */
export function cleanRequestItems(raw: unknown): RequestItem[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, MAX_ITEMS).flatMap((r): RequestItem[] => {
    if (!r || typeof r !== 'object') return []
    const o = r as Record<string, unknown>
    const label = clip(o.label, 200)
    if (!label) return []
    const day = Number(o.day)
    const kind: RequestKind = (REQUEST_KINDS as readonly unknown[]).includes(o.kind) ? (o.kind as RequestKind) : 'other'
    return [{
      // A dinner or sunset cruise is a meal: as a "cruise" it waited for a
      // ship that was never coming (lib/pricing/meal-cruise).
      kind: kind === 'cruise' && MEAL_CRUISE.test(`${label} ${clip(o.quote, 300)}`) ? 'meal' : kind,
      label,
      quote: clip(o.quote, 300) || null,
      day: Number.isInteger(day) && day > 0 ? day : null,
      names: Array.isArray(o.names) ? o.names.map(n => clip(n, 80)).filter(Boolean).slice(0, 8) : [],
      ...(o.done === true ? { done: true } : {}),
    }]
  })
}

const words = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** The text holds one of the names, as whole words. */
const holds = (text: string, names: string[]) => {
  const t = ` ${words(text)} `
  return names.some(n => words(n).length > 2 && t.includes(` ${words(n)} `))
}

interface TripLike {
  days: GridDay[]
  withGuide: boolean
  /** Airport ends priced on a day (app/pricing-grid/lib/airport-legs). */
  airportLegs: (day: GridDay) => number
  /** Names of the entrance tickets the company has a price for (free sites left out). */
  tickets?: readonly string[]
  /** Days whose ship's price includes the tickets, the guide and the car. */
  shipCovers?: (day: GridDay) => boolean
}

export function checkRequest(items: readonly RequestItem[], trip: TripLike): CheckedItem[] {
  const { days, withGuide } = trip
  const slot = (d: GridDay, id: string): SlotValue | undefined => d.slots.find(s => s.slotId === id)
  const sold = (d: GridDay, id: string) => {
    const s = slot(d, id)
    return s ? soldItems(s, withGuide) : []
  }
  const has = (ds: GridDay[], ...ids: string[]) =>
    ds.some(d => ids.some(id => sold(d, id).length > 0 || ((slot(d, id)?.customAmount ?? 0) > 0 && (withGuide || id !== 'guide'))))
  const sells = (ds: GridDay[], names: string[], ...ids: string[]) =>
    ds.some(d => ids.some(id => sold(d, id).some(i => holds(i.name, names))))
  const askedBothEnds = items.some(i => i.kind === 'airport_pickup') && days.length === 1

  return items.map((item): CheckedItem => {
    const as = (status: RequestStatus, why?: string): CheckedItem => ({ ...item, status, ...(why ? { why } : {}) })
    const own = item.day ? days.filter(d => d.dayNumber === item.day) : []
    const ds = own.length ? own : days
    const names = item.names.length ? item.names : [item.label]
    switch (item.kind) {
      case 'airport_pickup': {
        const d = own[0] ?? days[0]
        return d && trip.airportLegs(d) >= 1 ? as('priced') : as('open')
      }
      case 'airport_dropoff': {
        const d = own[0] ?? days[days.length - 1]
        return d && trip.airportLegs(d) >= (askedBothEnds ? 2 : 1) ? as('priced') : as('open')
      }
      case 'transport':
        return has(ds, 'route') ? as('priced') : as('open')
      case 'pickup':
      case 'dropoff':
        return has(ds, 'route') ? as('included', msg('by the car of the day')) : as('open', msg('no car is priced'))
      case 'stop':
        if (sells(ds, names, 'entrance_fees', 'experiences', 'boat_rides')) return as('priced')
        if (!ds.some(d => holds(`${d.title} ${d.description}`, names))) return as('open', msg('not in the programme'))
        if (trip.shipCovers && ds.some(d => trip.shipCovers!(d) && holds(`${d.title} ${d.description}`, names))) return as('included', msg('in the ship’s price'))
        // Some customers buy their own tickets, so this is for a person to say.
        return trip.tickets?.some(t => holds(t, names))
          ? as('check', msg('in the programme, but its ticket is not in the price'))
          : as('included', msg('in the programme, no ticket priced'))
      case 'activity':
        return sells(ds, names, 'experiences', 'boat_rides', 'entrance_fees') ? as('priced') : as('open')
      case 'guide':
        if (has(ds, 'guide')) return as('priced')
        return trip.shipCovers && ds.some(trip.shipCovers) ? as('included', msg('in the ship’s price')) : as('open')
      case 'no_guide':
        return has(days, 'guide') ? as('open', msg('a guide is in the price')) : as('noted')
      case 'hotel':
        if (ds.some(d => d.ownHotel)) return as('noted', msg('this version is without hotels'))
        return has(ds, 'accommodation') ? as('priced') : as('open')
      case 'cruise':
        return has(ds, 'cruise') ? as('priced') : as('open')
      case 'flight':
        return has(ds, 'flights') ? as('priced') : as('open')
      case 'train':
        return sells(ds, [...names, 'train'], 'flights', 'experiences') ? as('priced') : as('check')
      case 'meal': {
        if (has(ds, 'cruise')) return as('included', msg('on board'))
        const kind = ['breakfast', 'lunch', 'dinner'].filter(m => holds(`${item.label} ${names.join(' ')}`, [m]))
        if (kind.length === 1 && kind[0] === 'breakfast' && has(ds, 'accommodation')) return as('included', msg('with the hotel'))
        return (kind.length ? kind.every(m => sells(ds, [m], 'meals') || (m === 'breakfast' && has(ds, 'accommodation'))) : has(ds, 'meals')) ? as('priced') : as('open')
      }
      case 'vehicle':
        return as('check')
      case 'question':
        return as('reply')
      case 'exclusion':
        return as('noted')
      default:
        return as('check')
    }
  })
}

/** Asked for, not in the quote, and nobody said it is dealt with. */
export const openItems = <T extends { status?: unknown; done?: boolean }>(items: readonly T[]): T[] =>
  items.filter(i => i.status === 'open' && !i.done)

/** The list as it was at the last save (itineraries.request_checklist). */
export function savedChecklist(raw: unknown): CheckedItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap(r => {
    const [item] = cleanRequestItems([r])
    if (!item) return []
    const { status, why } = r as { status?: unknown; why?: unknown }
    return [{
      ...item,
      status: (REQUEST_STATUSES as readonly unknown[]).includes(status) ? (status as RequestStatus) : 'check',
      ...(clip(why, 120) ? { why: clip(why, 120) } : {}),
    }]
  })
}
