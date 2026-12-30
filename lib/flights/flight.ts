// What a flight is, and what counts as one. Pure: the form uses it too.

import { msg } from '@/lib/i18n/core'

export const DIRECTIONS = ['arrival', 'departure'] as const
export type Direction = (typeof DIRECTIONS)[number]

export interface FlightFields {
  flight_number: string | null
  flight_date: string | null
  /** Local time at `airport`. */
  flight_time: string | null
  airport: string | null
  note: string | null
}
export interface Flight extends FlightFields {
  direction: Direction
  entered_via: 'office' | 'traveller'
  updated_at: string
}

export const FLIGHT_COLS = 'direction, flight_number, flight_date, flight_time, airport, note, entered_via, updated_at'

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) || null : null)

function realDate(v: string): boolean {
  const d = new Date(`${v}T00:00:00Z`)
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

/** A form as sent. `fields` null = everything was cleared. */
export function cleanFlight(body: unknown): { ok: true; direction: Direction; fields: FlightFields | null } | { ok: false; error: string } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const direction = DIRECTIONS.find(d => d === b.direction)
  if (!direction) return { ok: false, error: msg('Say whether it is the arrival or the departure.') }
  const fields: FlightFields = {
    flight_number: text(b.flight_number, 12)?.toUpperCase().replace(/\s+/g, '') ?? null,
    flight_date: text(b.flight_date, 10),
    flight_time: text(b.flight_time, 8)?.slice(0, 5) ?? null,
    airport: text(b.airport, 80),
    note: text(b.note, 300),
  }
  if (fields.flight_number && !/^[A-Z0-9-]+$/.test(fields.flight_number)) return { ok: false, error: msg('Please check the flight number.') }
  if (fields.flight_date && !realDate(fields.flight_date)) return { ok: false, error: msg('Please check the date.') }
  if (fields.flight_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.flight_time)) return { ok: false, error: msg('Please check the time.') }
  return { ok: true, direction, fields: Object.values(fields).some(Boolean) ? fields : null }
}

/** Enough to send a driver: which flight, what day, what time. */
export function flightComplete(f: Pick<FlightFields, 'flight_number' | 'flight_date' | 'flight_time'> | null | undefined): boolean {
  return Boolean(f?.flight_number && f.flight_date && f.flight_time)
}

/** "MS777, 2027-03-21 14:30, Cairo" */
export function flightLine(f: FlightFields): string {
  return [f.flight_number, [f.flight_date, f.flight_time?.slice(0, 5)].filter(Boolean).join(' '), f.airport].filter(Boolean).join(', ')
}

/** The trip page's words that the office's copy of the form says too. */
export const FLIGHT_WORDS = [
  'flightsText', 'flightsLoadFailed', 'loading', 'saveFailed', 'flightCheck', 'flightArrival', 'flightDeparture', 'flightNotYet', 'flightChange', 'add',
  'flightNumber', 'flightAirport', 'flightDate', 'flightLands', 'flightLeaves', 'flightNote', 'saving', 'flightSave', 'cancel', 'saved', 'flightsTitle',
] as const
