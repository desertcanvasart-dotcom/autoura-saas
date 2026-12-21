// ============================================
// The booking's line for each of the trip's services
// ============================================
// A booking's supplier line (booking_supplier_status) points at the trip's
// service it was made from (itinerary_service_id). Saving the trip again in
// the Quote Builder replaces its services, and the link is lost: the line
// still holds what the office set and what the supplier agreed (pickup,
// confirmed cost), but nothing found it. A line with no link is matched on
// the same day of the trip, the same kind of service and the same name.
// The day, not the date: a trip moved to other dates keeps its days.
// Two equal candidates are never guessed between: neither is matched.
//
// Pure: the documents route and the tests share it.

import { supplierTypeFor } from '@/lib/bookings/booking-suppliers'
import { isCancelled } from '@/lib/bookings/service-booking-states'
import type { ServiceLineFacts } from './service-line-facts'
import type { PlanDay } from './plan-supplier-documents'

export interface BookingLineRow extends ServiceLineFacts {
  itinerary_service_id: string | null
  service_date: string | null
  service_description: string | null
  supplier_type: string | null
  confirmed_cost: number | string | null
  cost_currency: string | null
  updated_at?: string | null
}

export const BOOKING_LINE_COLUMNS =
  'itinerary_service_id, status, service_time, pickup_location, dropoff_location, assigned_vehicle_plate, assigned_guide_name, assigned_guide_phone, driver_note, updated_at, service_date, service_description, supplier_type, confirmed_cost, cost_currency'

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
const dayMs = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)

/** The kind of supplier a trip service is booked with, as booking lines record it. */
function typeOf(s: Record<string, unknown>): string | null {
  // The grid saves a cruise as 'accommodation'; its slot tag says cruise.
  if (String(s.description ?? '').startsWith('[pricing-grid:cruise]')) return 'cruise'
  return supplierTypeFor(s.service_type as string | null)
}

const newer = (a: BookingLineRow, b: BookingLineRow | undefined) => !b || (a.updated_at ?? '') > (b.updated_at ?? '')

/**
 * Each trip service's booking line, by the service's id. `bookingStart`: the
 * booking's first day, to tell a line's day of the trip from its date.
 */
export function matchBookingLines(days: readonly PlanDay[], rows: readonly BookingLineRow[], bookingStart: string | null): Record<string, BookingLineRow> {
  const live = rows.filter(r => !isCancelled(r.status))
  const services = days.flatMap(d => (d.services ?? []).map(s => ({ s: s as Record<string, unknown>, day: d.day_number })))
    .filter(x => typeof x.s.id === 'string')
  const ids = new Set(services.map(x => x.s.id as string))

  const out: Record<string, BookingLineRow> = {}
  for (const r of live) {
    const id = r.itinerary_service_id
    if (id && ids.has(id) && newer(r, out[id])) out[id] = r
  }

  // The rest, by day of the trip + kind + name.
  const start = bookingStart && !Number.isNaN(dayMs(bookingStart)) ? dayMs(bookingStart) : null
  const keyOfLine = (r: BookingLineRow) => {
    if (start === null || !r.service_date || Number.isNaN(dayMs(r.service_date))) return null
    const day = Math.round((dayMs(r.service_date) - start) / 864e5) + 1
    return `${day}|${r.supplier_type ?? ''}|${norm(r.service_description)}`
  }
  const keyOfService = (x: { s: Record<string, unknown>; day: number }) =>
    `${x.day}|${typeOf(x.s) ?? ''}|${norm(x.s.notes || x.s.service_name)}`

  const loose = live.filter(r => !r.itinerary_service_id || !ids.has(r.itinerary_service_id))
  const linesByKey = new Map<string, BookingLineRow[]>()
  for (const r of loose) {
    const k = keyOfLine(r)
    if (k) linesByKey.set(k, [...(linesByKey.get(k) ?? []), r])
  }
  const open = services.filter(x => !out[x.s.id as string] && typeOf(x.s))
  const servicesByKey = new Map<string, string[]>()
  for (const x of open) {
    const k = keyOfService(x)
    servicesByKey.set(k, [...(servicesByKey.get(k) ?? []), x.s.id as string])
  }
  for (const [k, sids] of servicesByKey) {
    const lines = linesByKey.get(k) ?? []
    if (sids.length === 1 && lines.length === 1) out[sids[0]] = lines[0]
  }
  return out
}

/** What the booking says the supplier is paid for this line, in its currency; null when not agreed yet. */
export function confirmedCostOf(line: Partial<BookingLineRow> | undefined, tripCurrency: string): { amount: number; currency: string } | null {
  if (!line || line.confirmed_cost === null || line.confirmed_cost === undefined || line.confirmed_cost === '') return null
  const amount = Number(line.confirmed_cost)
  if (!Number.isFinite(amount) || amount < 0) return null
  // No currency on the line = the booking's, which is the trip's.
  return { amount: Math.round(amount * 100) / 100, currency: String(line.cost_currency || tripCurrency).trim().toUpperCase() }
}
