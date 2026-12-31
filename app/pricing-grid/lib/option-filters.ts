// ============================================
// Narrowing a service's dropdown: one entry per route, city and kind filters
// ============================================
// The transport list held one entry per route AND per vehicle — "Change (71
// more)" on one Cairo day — in a 150px box that stopped at 25, so finding a
// route took scrolling and guessing (operator, 2026-10-10). The vehicle in
// each entry was moot anyway: the calculator re-picks the vehicle from the
// group size (resolveTransportRate). So the list shows each route once, at
// the vehicle that seats the group, and every list can be narrowed by city
// and by its kind (transport type, fee or meal category).
//
// Pure: SlotRow and the tests share it.

import { msg } from '@/lib/i18n/core'
import type { GridDay, RateOption } from '../types'
import { isNoVehicle, noVehicleOption, seatsOf, vehicleCount, vehicleThatSeats } from '@/lib/pricing/route-vehicles'

type Located = RateOption & { origin_city?: string | null; destination_city?: string | null }

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()

/** The route a tiered transport option belongs to: `${rowId}__${tier}` → rowId. */
export const routeKey = (o: RateOption) => {
  const sep = o.id.indexOf('__')
  return sep === -1 ? o.id : o.id.slice(0, sep)
}

/** A transport option's name without its vehicle: "Van (8-12 pax) — Cairo Day Tour" → "Cairo Day Tour". */
export const routeLabel = (name: string) => name.replace(/^.*?\(\d+(?:-\d+)? pax\)\s*—\s*/, '').trim() || name

/** The vehicle part of a transport option's name: "Van (8-12 pax)". */
export const vehicleLabel = (name: string) => name.match(/^(.*?\(\d+(?:-\d+)? pax\))\s*—/)?.[1] ?? null

/** Of one route's vehicles, the one for `pax` (lib/pricing/route-vehicles).
 *  When none seats the group, the route comes back with no price: staff choose
 *  the vehicle and how many. */
export function vehicleForPax(tiers: RateOption[], pax: number): RateOption {
  return vehicleThatSeats(tiers, pax) ?? noVehicleOption(tiers, pax)
}

/** Each route once, at the vehicle that seats `pax`. Options that are not
 *  tiered pass through. Order is kept. */
export function onePerRoute(options: RateOption[], pax: number): RateOption[] {
  const groups = new Map<string, RateOption[]>()
  for (const o of options) {
    const k = routeKey(o)
    const g = groups.get(k)
    if (g) g.push(o)
    else groups.set(k, [o])
  }
  return [...groups.values()].map(g => (g[0].id.includes('__') ? vehicleForPax(g, pax) : g[0]))
}

/** Every city an option is in or runs between. */
export function optionCities(o: RateOption): string[] {
  const l = o as Located
  return [l.city, l.origin_city, l.destination_city, ...(o.cities ?? [])].map(c => String(c ?? '').trim()).filter(Boolean)
}

/** The cities a list of options covers, A→Z, each once (case-insensitive). */
export function citiesOf(options: RateOption[]): string[] {
  const byKey = new Map<string, string>()
  for (const o of options) for (const c of optionCities(o)) if (!byKey.has(norm(c))) byKey.set(norm(c), c)
  return [...byKey.values()].sort((a, b) => a.localeCompare(b))
}

export const inCity = (o: RateOption, city: string) => optionCities(o).some(c => norm(c) === norm(city))

/** What a list can be narrowed by besides city: one select per field that
 *  holds more than one value (transport type, category, guide language,
 *  board basis). */
export type FacetField = 'service_type' | 'category' | 'language' | 'board_basis'
export type Facet = { field: FacetField; values: string[] }
const FACET_FIELDS: FacetField[] = ['service_type', 'category', 'language', 'board_basis']

const facetValue = (o: RateOption, field: FacetField) => String((o as unknown as Record<string, unknown>)[field] ?? '').trim()
/** Every value an option has for a field: a guide price may speak several languages (463). */
const facetValues = (o: RateOption, field: FacetField): string[] =>
  field === 'language' && o.languages?.length ? o.languages.map(l => l.trim()).filter(Boolean) : [facetValue(o, field)].filter(Boolean)

export function facetsOf(options: RateOption[]): Facet[] {
  const out: Facet[] = []
  for (const field of FACET_FIELDS) {
    const values = [...new Set(options.flatMap(o => facetValues(o, field)))].sort()
    if (values.length > 1) out.push({ field, values })
  }
  return out
}

export const FACET_LABEL: Record<FacetField, string> = {
  service_type: msg('type'), category: msg('category'), language: msg('language'), board_basis: msg('board'),
}

/** "intercity_day_trip" → "Intercity Day Trip". */
export const humanize = (v: string) => v.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())

/** The transport kinds every company starts with, as `humanize` writes them;
 *  one it added itself shows as it wrote it. */
export const TRANSPORT_KINDS = [
  msg('Airport Transfer'), msg('City Transfer'), msg('Day Tour'), msg('Half Day'), msg('Intercity Day Trip'), msg('Intercity Dropoff'),
  msg('Intercity Overnight'), msg('Long Day Tour'), msg('Multi Day'), msg('Outside Dinner'), msg('Sound Light'),
]

export interface OptionFilter {
  /** '' = the day's own list; '*' = every city; else one city. */
  city: string
  /** Per facet field, the value chosen ('' or absent = any). */
  facets: Partial<Record<FacetField, string>>
  search: string
}

/**
 * The options to show. `dayOptions` is the day's own list (DayRow already
 * narrowed it to the day's cities); `allOptions` is everything. A search or a
 * city choice looks in everything, as the search always did.
 */
export function filterOptions(
  dayOptions: RateOption[],
  allOptions: RateOption[],
  filter: OptionFilter,
): RateOption[] {
  const q = norm(filter.search)
  let pool = filter.city === '' && !q ? dayOptions : allOptions
  if (filter.city && filter.city !== '*') pool = pool.filter(o => inCity(o, filter.city))
  for (const [field, value] of Object.entries(filter.facets) as [FacetField, string | undefined][]) {
    if (value) pool = pool.filter(o => facetValues(o, field).includes(value))
  }
  if (q) pool = pool.filter(o => searchMatches(`${o.name} ${o.details ?? ''} ${optionCities(o).join(' ')}`, q))
  return pool
}

const words = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)

/** One letter added, dropped or changed ("sarah"/"sara", "philea"/"philae" is two: no). */
function oneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0, j = 0, edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else { i++; j++ }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}

/**
 * Does a search find this option? The exact text as before, or every word of
 * the search in its words: the start of one ("sar" → "SARA"), or one letter
 * off for words of four letters or more ("Sarah" → "M/S A SARA" — the ship
 * the grid could not find, 2026-12-05). A slip is never in the first letter:
 * "Sarah" is not FARAH (operator, 2026-12-05). Punctuation and accents are
 * ignored ("m/s" = "ms", "Mövenpick" = "movenpick").
 */
export function searchMatches(text: string, query: string): boolean {
  const lower = text.toLowerCase()
  const q = query.trim().toLowerCase()
  if (!q || lower.includes(q)) return true
  const have = words(text)
  const want = words(query)
  if (want.length === 0) return false
  const joined = have.join('')
  return want.every(w =>
    have.some(h => h.startsWith(w) || (w.length >= 4 && h.length >= 3 && h[0] === w[0] && oneEdit(w, h))) ||
    // "ms" for "M/S", "kom ombo" typed as "komombo"
    (w.length >= 2 && joined.includes(w)))
}

/** Every picked transport re-picked for `pax`: a tiered route's selection
 *  moves to the vehicle that seats the group (vehicleForPax), so changing the
 *  travellers changes the vehicle in the list, the live price and the save
 *  alike. A group no vehicle seats leaves the route with no price, unless
 *  staff chose several that seat it (lib/pricing/route-vehicles). A route with no tiers in `routeOptions` (a cruise package, a typed
 *  amount) is left as it is. Returns the same days when nothing moved. */
export function repickVehicles(days: GridDay[], routeOptions: RateOption[], pax: number): GridDay[] {
  const tiersByRoute = new Map<string, RateOption[]>()
  for (const o of routeOptions) {
    if (o.id.indexOf('__') === -1) continue
    const k = routeKey(o)
    const g = tiersByRoute.get(k)
    if (g) g.push(o)
    else tiersByRoute.set(k, [o])
  }
  let changed = false
  const next = days.map(day => {
    let dayChanged = false
    const slots = day.slots.map(slot => {
      if (slot.slotId !== 'route' || slot.selectedItems.length === 0) return slot
      let slotChanged = false
      const selectedItems = slot.selectedItems.map(item => {
        const sep = item.rateId.indexOf('__')
        const tiers = sep === -1 ? undefined : tiersByRoute.get(item.rateId.slice(0, sep))
        if (!tiers) return item
        const pick = vehicleForPax(tiers, pax)
        if (isNoVehicle(pick.id)) {
          // Staff's own choice of several stays while they seat the group.
          const { id, count } = vehicleCount(item.rateId)
          const chosen = count > 1 ? tiers.find(o => o.id === id) : undefined
          if (chosen && seatsOf(chosen) * count >= pax) return item
        }
        if (pick.id === item.rateId && (!isNoVehicle(pick.id) || pick.name === item.name)) return item
        slotChanged = true
        return { ...item, rateId: pick.id, name: pick.name, rateEur: pick.rateEur, rateNonEur: pick.rateNonEur }
      })
      if (!slotChanged) return slot
      dayChanged = true
      return { ...slot, selectedItems }
    })
    if (!dayChanged) return day
    changed = true
    return { ...day, slots }
  })
  return changed ? next : days
}
