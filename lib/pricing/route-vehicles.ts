// ============================================
// Which vehicle takes the group, and how many
// ============================================
// Owner, 2026-12-29: a group bigger than every vehicle on a route was priced
// at ONE of the largest: 14 people in a car of 12. Now such a day has no price
// until staff choose the vehicle and how many of it.
//
// The choice lives in the option's id, as a jeep's number of people does, so
// it is saved, reloaded, re-priced and shared by versions with no field of its
// own:
//
//   <route>__hiace-x2      2 of the route's hiaces, at twice its price
//   <route>__no-vehicle    nothing on the route seats the group: no price
//
// A jeep (people-prices.ts) already fills one car after another, so it is
// never asked about.
//
// Pure.

/** What picking needs to know of a route's vehicle: a grid option has it all. */
export interface VehicleOption {
  id: string
  name: string
  rateEur: number
  rateNonEur: number
  capacity_min?: number
  capacity_max?: number
  on_request?: boolean
}

const NO_VEHICLE = 'no-vehicle'
const NO_LIMIT = 99

const round2 = (n: number) => Math.round(n * 100) / 100
/** How many people one of them takes; a card with no number on it is not limited. */
export const seatsOf = (o: { capacity_max?: number }) => o.capacity_max ?? NO_LIMIT

export const isNoVehicle = (rateId: unknown): boolean => String(rateId ?? '').endsWith(`__${NO_VEHICLE}`)

/** `<route>__hiace-x2` → the hiace, twice. Any other id is one of itself. */
export function vehicleCount(rateId: unknown): { id: string; count: number } {
  const m = String(rateId ?? '').match(/^(.+__.+)-x(\d+)$/)
  return m ? { id: m[1], count: Number(m[2]) } : { id: String(rateId ?? ''), count: 1 }
}

/** The vehicle whose band holds the group (the cheapest of several), else the
 *  smallest that seats it, else null: nothing here seats it. */
export function vehicleThatSeats<T extends { capacity_min?: number; capacity_max?: number; rateEur: number }>(vehicles: readonly T[], people: number): T | null {
  const fits = vehicles.filter(o => (o.capacity_min ?? 1) <= people && people <= seatsOf(o))
  if (fits.length) return [...fits].sort((a, b) => a.rateEur - b.rateEur)[0]
  return vehicles.filter(o => seatsOf(o) >= people).sort((a, b) => seatsOf(a) - seatsOf(b))[0] ?? null
}

/** What the vehicle's name says after the vehicle: "Van (8-12 pax) — Cairo Day Tour" → "Cairo Day Tour". */
const routeOf = (name: string) => name.replace(/^.*?\(\d+(?:-\d+)? pax\)\s*—\s*/, '').trim() || name

/** The route with no vehicle for the group: no price, until staff choose. */
export function noVehicleOption<T extends VehicleOption>(vehicles: readonly T[], people: number): T {
  const largest = [...vehicles].sort((a, b) => seatsOf(b) - seatsOf(a))[0]
  return {
    ...largest,
    id: `${largest.id.split('__')[0]}__${NO_VEHICLE}`,
    name: `Vehicle to be confirmed (${people} pax) — ${routeOf(largest.name)}`,
    rateEur: 0,
    rateNonEur: 0,
  }
}

/** `count` of one vehicle: its price times the number. */
export function severalOf<T extends VehicleOption>(vehicle: T, count: number): T {
  if (count <= 1) return vehicle
  return {
    ...vehicle,
    id: `${vehicle.id}-x${count}`,
    name: `${count} × ${vehicle.name}`,
    rateEur: round2(vehicle.rateEur * count),
    rateNonEur: round2(vehicle.rateNonEur * count),
    capacity_max: seatsOf(vehicle) * count,
  }
}

/** The most of one vehicle staff can choose for a day. */
export const MAX_VEHICLES = 20

/** What staff choose from: each of the route's vehicles, and the fewest of it that seat the group. */
export function vehicleChoices<T extends VehicleOption>(vehicles: readonly T[], people: number): Array<{ vehicle: T; fewest: number }> {
  return vehicles
    .map(vehicle => ({ vehicle, fewest: Math.max(1, Math.ceil(people / Math.max(1, seatsOf(vehicle)))) }))
    .filter(c => c.fewest <= MAX_VEHICLES)
    .sort((a, b) => a.fewest - b.fewest || a.vehicle.rateEur - b.vehicle.rateEur)
}

/** The option a picked line is priced from: the route's own, or several of one. */
export function routeOptionFor<T extends VehicleOption>(options: readonly T[], rateId: unknown): T | undefined {
  const own = options.find(o => o.id === rateId)
  if (own) return own
  const { id, count } = vehicleCount(rateId)
  const one = count > 1 ? options.find(o => o.id === id) : undefined
  return one ? severalOf(one, count) : undefined
}

/**
 * The route a picked line is on: its own option, or for several vehicles, or
 * none yet, any of the route's (its kind, city and name are the same). For
 * code that asks what a day's transport IS, never what it costs.
 */
export function routeCards<T extends VehicleOption>(options: readonly T[]): { get(rateId: string): T | undefined } {
  const byId = new Map(options.map(o => [o.id, o]))
  const byRoute = new Map<string, T>()
  for (const o of options) {
    const route = o.id.split('__')[0]
    if (o.id.includes('__') && !byRoute.has(route)) byRoute.set(route, o)
  }
  return {
    get: rateId => byId.get(rateId)
      ?? (isNoVehicle(rateId) || vehicleCount(rateId).count > 1 ? byRoute.get(rateId.split('__')[0]) : undefined),
  }
}
