// ============================================
// The itinerary's pin on the rate row it was priced from (migration 353)
// ============================================
// itinerary_services.rate_table + rate_id say WHICH hotel/ship/restaurant
// row the pricing grid priced a line from. Anything that re-prices the
// itinerary later (the B2B quote, a single supplement) reads that row and
// never re-chooses one by tier.

import { mealRateRowId } from '@/lib/meals/meal-rate-meals'
import { vehicleCount } from '@/lib/pricing/route-vehicles'

/** Grid slot → the rate table its options come from (see /api/pricing-grid/rates). */
const SLOT_RATE_TABLE: Record<string, string> = {
  accommodation: 'accommodation_rates',
  cruise: 'nile_cruises',
  meals: 'meal_rates',
  guide: 'guide_rates',
  entrance_fees: 'entrance_fees',
  experiences: 'activity_rates',
  flights: 'flight_rates',
  airport_services: 'airport_staff_rates',
  hotel_services: 'hotel_staff_rates',
  tipping: 'tipping_rates',
  sleeping_trains: 'sleeping_train_rates',
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The rate pin for a grid item, or nothing. Only a plain row id in a slot
 * whose table is known is a pin; synthetic ids (`<id>_supp`, `<id>__tier`,
 * `water-standard`) and slots that merge several tables (route) are not.
 */
export function ratePin(slotId: string, rateId: unknown): { rate_table: string; rate_id: string } | Record<string, never> {
  const table = SLOT_RATE_TABLE[slotId]
  if (!table || typeof rateId !== 'string') return {}
  // A meal price that covers several meals is listed once per meal
  // (`<row id>~<meal>`, migration 467): every entry is the one row's price.
  const rowId = slotId === 'meals' ? mealRateRowId(rateId) : rateId
  if (!UUID_RE.test(rowId)) return {}
  return { rate_table: table, rate_id: rowId }
}


/**
 * The rate row a line's SUPPLIER CURRENCY is read from — wider than the pin.
 * A transport option's id is synthetic (`<route keeper row>__<vehicle>`) and
 * the route slot merges two tables, so it is never pinned (a re-price picks
 * the vehicle again by group size). But the option names the vehicle's own
 * row and its table (`row_id`, `row_table`), and that row's rate_currency is
 * what the transport company is paid in: EGP, not the quote's currency. Boat
 * rides are activity_rates rows. Only the currency is read from it; the pin
 * (and everything that re-prices from the pin) is unchanged.
 */
export function currencySource(
  slotId: string,
  rateId: unknown,
  routeOptions: Array<{ id: string; row_id?: string; row_table?: string }> = [],
): { table: string; id: string } | null {
  const pin = ratePin(slotId, rateId)
  if ('rate_table' in pin) return { table: pin.rate_table, id: pin.rate_id }
  if (typeof rateId !== 'string' || !rateId) return null
  if (slotId === 'route') {
    // By option id, or by the vehicle's own row id (an AI-parsed line).
    // Two of one vehicle are paid in that vehicle's currency.
    const own = vehicleCount(rateId).id
    const o = routeOptions.find(x => x.id === own) ?? routeOptions.find(x => x.row_id === rateId)
    if (!o?.row_id || !o.row_table || !UUID_RE.test(o.row_id)) return null
    return { table: o.row_table, id: o.row_id }
  }
  if (slotId === 'boat_rides' && UUID_RE.test(rateId)) return { table: 'activity_rates', id: rateId }
  return null
}
