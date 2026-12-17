// ============================================
// Trip check: what will go wrong before the trip does
// ============================================
// docs/plans/TRIP-CHECKER.md. One list of fixed rules for a booked trip, read
// by the booking's Trip check card AND the dashboard's Needs attention, so
// the two cannot disagree. Each check is fine, not due yet, due, or late.
//
// Pure. A fact that could not be read is null, and its checks are left out:
// "unknown" must never look like "missing" (a false alarm) nor like "fine".
// Passport and medical details never leave here, only how many travellers.

import { DIRECTIONS, flightComplete, type Flight } from '@/lib/flights/flight'
import { isCovered, isCancelled, normalizeStatus } from '@/lib/bookings/service-booking-states'

export const TRIP_CHECK_TYPES = [
  'balance_due', 'travellers_missing', 'details_missing', 'passport_expiring', 'traveller_needs', 'flights_missing', 'no_guide',
  'stay_not_asked', 'stay_not_confirmed', 'guide_not_asked', 'guide_not_confirmed', 'car_not_asked', 'car_not_confirmed',
  'supplier_declined', 'service_details_missing', 'double_booked',
] as const
export type TripCheckType = (typeof TRIP_CHECK_TYPES)[number]
export type TripCheckState = 'ok' | 'later' | 'due' | 'late'

export interface TripCheck {
  type: TripCheckType
  state: TripCheckState
  detail: Record<string, unknown>
  href: string
  /** For a 'later' check: the day it becomes due. */
  from?: string | null
  /** The service lines behind it, when it is about services. */
  lines?: string[]
}

/** Days before the trip starts. `due` null = as soon as the trip is confirmed. */
export const TIMINGS = {
  travellers_missing: { due: 60, late: 30 },
  details_missing: { due: 60, late: 21 },
  traveller_needs: { due: 30, late: 7 },
  flights_missing: { due: 30, late: 7 },
  no_guide: { due: 30, late: 14 },
  stay_not_asked: { due: null, late: 60 },
  stay_not_confirmed: { due: 60, late: 30 },
  guide_not_asked: { due: 30, late: 14 },
  guide_not_confirmed: { due: 14, late: 5 },
  car_not_asked: { due: 30, late: 14 },
  car_not_confirmed: { due: 14, late: 5 },
  service_details_missing: { due: 7, late: 3 },
  double_booked: { due: null, late: 14 },
} as const satisfies Partial<Record<TripCheckType, { due: number | null; late: number }>>

/** A balance is chased from this many days before its deadline (or, with no deadline, before the trip). */
export const BALANCE_DUE_DAYS = 14
export const BALANCE_LATE_BEFORE_START = 7
export const PASSPORT_MONTHS = 6

export interface TripBooking {
  id: string
  status?: string | null
  start_date?: string | null
  end_date?: string | null
  num_travelers?: number | null
  itinerary_id?: string | null
  balance_due?: number | string | null
  payment_deadline?: string | null
}

export interface TripTraveller {
  id: string
  passport_number?: string | null
  passport_expiry?: string | null
  date_of_birth?: string | null
  meal_preference?: string | null
  mobility_requirements?: string | null
  medical_conditions?: string | null
}

export interface TripLine {
  id: string
  status: string | null
  supplier_type: string | null
  service_date: string | null
  service_time: string | null
  pickup_location: string | null
}

/** Someone or a car assigned under the trip's Operations. */
export interface TripResource {
  resource_type: string
  start_date: string | null
  end_date: string | null
  status?: string | null
}

export interface TripClash { name: string; trip: string; dates: string }

export type TripFlight = Pick<Flight, 'direction' | 'flight_number' | 'flight_date' | 'flight_time'>

export interface TripFacts {
  travellers: TripTraveller[] | null
  flights: TripFlight[] | null
  lines: TripLine[] | null
  resources: TripResource[] | null
  /** The itinerary's own guide and vehicle; null when it was not read. */
  itinerary: { assigned_guide_id: string | null; assigned_vehicle_id: string | null } | null
  clashes: TripClash[] | null
}

const iso = (d: string | null | undefined) => (d ? String(d).slice(0, 10) : null)
const filled = (v: string | null | undefined) => Boolean(v && String(v).trim())

export function daysUntil(today: string, date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5)
}

export function addDaysIso(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10)
}

/** Six months after 31 August is 28 (or 29) February, not early March. */
export function addMonthsIso(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10)
}

/** A short mark of a state, so "not needed" ends when the state changes —
 *  without carrying what the state was. */
export function signature(parts: readonly string[]): string {
  let h = 0x811c9dc5
  for (const c of [...parts].sort().join('|')) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0
  return h.toString(36)
}

/** A traveller counts as complete once we hold their passport number and date
 *  of birth. From the data, not a "submitted" flag, so details the office
 *  typed in are not reported as outstanding for ever. */
export function travellerComplete(t: Pick<TripTraveller, 'passport_number' | 'date_of_birth'>): boolean {
  return filled(t.passport_number) && Boolean(t.date_of_birth)
}

const NO_NEED = /^(-|n\/?a|no|none|nothing|no preference|standard|regular|normal)\.?$/i
function needsOf(t: TripTraveller): string[] {
  return [t.meal_preference, t.mobility_requirements, t.medical_conditions]
    .map(v => String(v ?? '').trim())
    .filter(v => v && !NO_NEED.test(v))
}

const STAY = new Set(['hotel', 'cruise'])
const FULL_CHECK = new Set(['confirmed', 'paid_full', 'in_progress'])

/** Is this a trip to check at all? Finished and cancelled ones are not. */
export function isCheckable(b: TripBooking, today: string): boolean {
  const status = String(b.status ?? '')
  if (status !== 'pending_deposit' && !FULL_CHECK.has(status)) return false
  const end = iso(b.end_date) ?? iso(b.start_date)
  return !end || end >= today
}

export function tripChecks(b: TripBooking, facts: TripFacts, today: string): TripCheck[] {
  if (!isCheckable(b, today)) return []
  const start = iso(b.start_date)
  const left = start ? daysUntil(today, start) : null
  const page = (tab: string) => `/bookings/${b.id}?tab=${tab}`
  const out: TripCheck[] = []

  /** A problem that exists now: how pressing is it? */
  const problem = (type: keyof typeof TIMINGS, detail: Record<string, unknown>, href: string, lines?: string[]) => {
    const { due, late } = TIMINGS[type]
    const state: TripCheckState = left !== null && left <= late ? 'late'
      : due === null || (left !== null && left <= due) ? 'due' : 'later'
    out.push({ type, state, detail, href, ...(lines ? { lines } : {}), ...(state === 'later' ? { from: start && due !== null ? addDaysIso(start, -due) : null } : {}) })
  }
  const fine = (type: TripCheckType, href: string) => out.push({ type, state: 'ok', detail: {}, href })

  // ---------- Money ----------
  const deposit = b.status === 'pending_deposit'
  const balance = Number(b.balance_due)
  if (Number.isFinite(balance) && balance > 0) {
    const deadline = iso(b.payment_deadline)
    const overdue = Boolean(deadline && deadline <= today)
    const late = overdue || (left !== null && left <= BALANCE_LATE_BEFORE_START)
    const dueOn = deadline ?? start
    const due = deposit || Boolean(dueOn && daysUntil(today, dueOn) <= BALANCE_DUE_DAYS)
    out.push({
      type: 'balance_due', state: late ? 'late' : due ? 'due' : 'later',
      detail: { balanceDue: balance, deadline, overdue, ...(deposit ? { deposit: true } : {}) }, href: page('payments'),
      ...(!late && !due ? { from: dueOn ? addDaysIso(dueOn, -BALANCE_DUE_DAYS) : null } : {}),
    })
  } else if (Number.isFinite(balance) && b.balance_due != null) fine('balance_due', page('payments'))

  // Until the deposit arrives nothing else is promised to anyone.
  if (deposit) return out

  const started = left !== null && left <= 0

  // ---------- Travellers (too late to ask once they are here) ----------
  if (facts.travellers && !started) {
    const t = facts.travellers
    const expected = Number(b.num_travelers) || 0
    if (expected > 0) {
      if (t.length < expected) problem('travellers_missing', { entered: t.length, expected }, page('passengers'))
      else fine('travellers_missing', page('passengers'))
    }
    if (t.length > 0) {
      const complete = t.filter(travellerComplete).length
      if (complete < t.length) problem('details_missing', { complete, total: t.length }, page('passengers'))
      else fine('details_missing', page('passengers'))

      const end = iso(b.end_date) ?? start
      const known = t.filter(x => iso(x.passport_expiry))
      if (end && known.length > 0) {
        const limit = addMonthsIso(end, PASSPORT_MONTHS)
        const short = known.filter(x => iso(x.passport_expiry)! < limit)
        if (short.length > 0) {
          out.push({ type: 'passport_expiring', state: 'late', detail: { count: short.length, limit, sig: signature(short.map(x => `${x.id}:${iso(x.passport_expiry)}`)) }, href: page('passengers') })
        } else if (known.length === t.length) fine('passport_expiring', page('passengers'))
      }

      const needs = t.map(x => ({ id: x.id, needs: needsOf(x) })).filter(x => x.needs.length > 0)
      if (needs.length > 0) problem('traveller_needs', { count: needs.length, sig: signature(needs.map(x => `${x.id}:${x.needs.join('/')}`)) }, page('passengers'))
    }
  }

  // ---------- Flights: the arrival matters until they land, the departure until the end ----------
  if (facts.flights) {
    const here = `/bookings/${b.id}#flights`
    const missing = DIRECTIONS.filter(d => !(started && d === 'arrival') && !flightComplete(facts.flights!.find(f => f.direction === d)))
    if (missing.length) problem('flights_missing', { count: missing.length, missing }, here)
    else fine('flights_missing', here)
  }

  // ---------- Suppliers: what is still to come ----------
  const assigned = (types: readonly string[], date: string | null) => (facts.resources ?? []).some(r => {
    if (!types.includes(r.resource_type) || String(r.status ?? '').toLowerCase() === 'cancelled') return false
    const from = iso(r.start_date)
    if (!from || !date) return false
    return from <= date && date <= (iso(r.end_date) ?? from)
  })

  if (facts.lines) {
    const live = facts.lines.filter(l => !isCancelled(l.status) && (!iso(l.service_date) || iso(l.service_date)! >= today))
    const suppliers = (ls: TripLine[]) => `${page('suppliers')}${ls.length === 1 ? `&line=${ls[0].id}` : ''}`
    const group = (ls: TripLine[]) => ({ count: ls.length, sig: signature(ls.map(l => l.id)) })
    const covered = (l: TripLine) => isCovered(l.status)
      || (l.supplier_type === 'guide' && (Boolean(facts.itinerary?.assigned_guide_id) || assigned(['guide'], iso(l.service_date))))
      || (l.supplier_type === 'transport' && (Boolean(facts.itinerary?.assigned_vehicle_id) || assigned(['vehicle', 'driver'], iso(l.service_date))))
    const open = live.filter(l => !covered(l))

    const kinds = [
      { of: (l: TripLine) => STAY.has(String(l.supplier_type)), ask: 'stay_not_asked', confirm: 'stay_not_confirmed' },
      { of: (l: TripLine) => l.supplier_type === 'guide', ask: 'guide_not_asked', confirm: 'guide_not_confirmed' },
      { of: (l: TripLine) => l.supplier_type === 'transport', ask: 'car_not_asked', confirm: 'car_not_confirmed' },
    ] as const
    // With the assignments unread, "nobody" could be wrong: say nothing.
    const peopleKnown = facts.resources !== null && (!b.itinerary_id || facts.itinerary !== null)
    for (const k of kinds) {
      if (k.ask !== 'stay_not_asked' && !peopleKnown) continue
      const all = live.filter(k.of)
      if (all.length === 0) continue
      const waiting = open.filter(k.of)
      const notAsked = waiting.filter(l => normalizeStatus(l.status) === 'pending')
      const asked = waiting.filter(l => normalizeStatus(l.status) === 'requested')
      if (notAsked.length) problem(k.ask, group(notAsked), suppliers(notAsked), notAsked.map(l => l.id))
      if (asked.length) problem(k.confirm, group(asked), suppliers(asked), asked.map(l => l.id))
      if (waiting.length === 0) fine(k.confirm, page('suppliers'))
    }

    const refused = open.filter(l => (peopleKnown || STAY.has(String(l.supplier_type))) && ['declined', 'expired'].includes(normalizeStatus(l.status)))
    if (refused.length) out.push({ type: 'supplier_declined', state: 'late', detail: group(refused), href: suppliers(refused) })

    // Cars only: the guide rides with them, and a hotel needs neither.
    const cars = live.filter(l => l.supplier_type === 'transport')
    const vague = cars.filter(l => !filled(l.service_time) || !filled(l.pickup_location))
    if (vague.length) problem('service_details_missing', group(vague), suppliers(vague))
    else if (cars.length) fine('service_details_missing', page('suppliers'))

    // Services were never listed, so the guide can only be read off the itinerary.
    if (facts.lines.length === 0 && b.itinerary_id && facts.itinerary && facts.resources) {
      const guide = Boolean(facts.itinerary.assigned_guide_id)
        || facts.resources.some(r => r.resource_type === 'guide' && String(r.status ?? '').toLowerCase() !== 'cancelled')
      if (!guide) problem('no_guide', {}, `/itineraries/${b.itinerary_id}/edit`)
    }
  }

  if (facts.clashes && facts.clashes.length > 0) {
    const first = facts.clashes[0]
    problem('double_booked', {
      count: facts.clashes.length, name: first.name, trip: first.trip,
      sig: signature(facts.clashes.map(c => `${c.name}:${c.trip}:${c.dates}`)),
    }, b.itinerary_id ? `/itineraries/${b.itinerary_id}` : page('suppliers'))
  }

  return out
}

export const isProblem = (c: TripCheck) => c.state === 'due' || c.state === 'late'
