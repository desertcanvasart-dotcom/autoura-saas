// ============================================
// A jeep: used only when asked for, priced by the people in it
// ============================================
// Owner, 2026-12-29: the 4x4 in Siwa and Bahariya takes 4 people at most, and
// its price differs for 1, 2, 3 and 4. Two rules, in one place for the tour
// engine, the Quote Builder and the rate lines an agent reads:
//
//   · ONLY WHEN ASKED. A vehicle marked "only when a day asks for it"
//     (Settings → Your vocabulary → Vehicle types; a 4x4 unless its entry says
//     otherwise) is never the car picked by group size. Added to the list as
//     "1–4 people", a 4x4 sat between the sedan and the Hiace, so every
//     ordinary tour for 3 or 4 asked for a 4x4 and found no price.
//   · BY THE PEOPLE IN IT. `people_prices` (migration 566) is the WHOLE car's
//     price with 1 person, 2, 3 … A bigger group takes more cars, each filled
//     before the next: 5 people in cars of 4 = the price for 4 + the price
//     for 1. A jeep with one price costs that price per car.
//
// Pure.

import { ENGLISH, type Words } from '@/lib/i18n/core'

/** The most people one car's price list goes to. */
export const MAX_PEOPLE_PRICES = 12

export interface CarRow {
  base_rate_eur?: number | string | null
  capacity_max?: number | string | null
  /** The whole car's price with 1 person, 2, 3 … */
  people_prices?: unknown
  /** Stamped by the caller from the agency's vehicle list. */
  on_request?: boolean
}

/** Is this vehicle used only when a day asks for it? */
export function isOnRequestVehicle(vehicle: { key: string; meta?: Record<string, unknown> | null }): boolean {
  const said = vehicle.meta?.on_request
  return typeof said === 'boolean' ? said : vehicle.key.trim().toLowerCase() === '4x4'
}

const slug = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')

/** The same, for a vehicle named on a rate row, against the agency's list. */
export function onRequestIn(vehicles: ReadonlyArray<{ key: string; meta?: Record<string, unknown> | null; on_request?: boolean }>, vehicleType: unknown): boolean {
  const key = slug(vehicleType)
  const entry = vehicles.find(v => slug(v.key) === key)
  if (!entry) return isOnRequestVehicle({ key })
  return entry.on_request ?? isOnRequestVehicle(entry)
}

/** The stored list, or null when there is none or any price in it is unusable. */
export function parsePeoplePrices(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_PEOPLE_PRICES) return null
  const prices = value.map(v => (v === null || v === '' ? NaN : Number(v)))
  return prices.every(p => Number.isFinite(p) && p > 0) ? prices : null
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** What `people` pay for this card, and in how many cars. An ordinary vehicle
 *  is one car at its price, as ever. */
export function carCost(row: CarRow, people: number): { cost: number; cars: number } {
  const base = Number(row.base_rate_eur)
  const prices = parsePeoplePrices(row.people_prices)
  if (!prices && !row.on_request) return { cost: base, cars: 1 }
  const seats = prices ? prices.length : Math.trunc(Number(row.capacity_max))
  if (!(seats > 0)) return { cost: base, cars: 1 }
  const group = Math.max(1, Math.floor(people) || 1)
  const full = Math.floor(group / seats), rest = group % seats
  const priceOf = (n: number) => (prices ? prices[n - 1] : base)
  return { cost: round2(full * priceOf(seats) + (rest ? priceOf(rest) : 0)), cars: full + (rest ? 1 : 0) }
}

/**
 * The boxes of the rate form as the row stores them. Every number of people
 * needs its price: a blank would be a guess. One price for all of them is
 * stored as one price.
 */
export function cleanPeoplePrices(input: unknown, what = 'This vehicle', t: Words['t'] = ENGLISH.t): { ok: true; prices: number[] | null; full: number } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, error: t('{vehicle}: enter its price for each number of people', { vehicle: what }) }
  if (input.length > MAX_PEOPLE_PRICES) return { ok: false, error: t('{vehicle}: prices by number of people go up to {max} people', { vehicle: what, max: MAX_PEOPLE_PRICES }) }
  const prices = parsePeoplePrices(input)
  if (!prices) {
    const at = input.findIndex(v => v === null || v === '' || !(Number(v) > 0))
    return { ok: false, error: at === 0 ? t('{vehicle}: enter the price for 1 person', { vehicle: what }) : t('{vehicle}: enter the price for {people} people', { vehicle: what, people: at + 1 }) }
  }
  return { ok: true, prices: prices.every(p => p === prices[0]) ? null : prices, full: prices[prices.length - 1] }
}

// ---- The sheet cell: "3000; 3500; 4000; 5000" (1 person, 2, 3, 4) ----------

export const formatPeoplePricesCell = (value: unknown): string => parsePeoplePrices(value)?.join('; ') ?? ''

export function parsePeoplePricesCell(cell: string): { prices: number[] } | { error: string } {
  const prices = parsePeoplePrices(cell.split(';').map(p => p.trim()))
  return prices ? { prices } : { error: `"${cell}": write the car's price for 1 person, 2, 3 and so on, separated by semicolons (3000; 3500; 4000; 5000)` }
}
