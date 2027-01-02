// ============================================
// How long each day spends on the road (docs/integrations/LOCATIONS.md)
// ============================================
// The road table (stage D) knows how far and how long between two cities.
// This reads a trip's days and says, for each, how much of it is driving:
//
//  · a road move — from where the party woke up to where it sleeps tonight,
//    through the day's city when that is a third place (Cairo → Fayoum →
//    Bahariya);
//  · a day trip — out from the stay to the day's city and back the same day
//    (Alexandria from a Cairo hotel), so the drive counts twice;
//  · a departure day — from the last night to the day's city (the airport).
//
// A flight, train or sleeper day, a night aboard a ship and the first day
// (nothing to drive from) have no road time. Places a few km apart (Giza and
// Cairo) are the same place for a vehicle (citiesFarApart).
//
// Used by the day editor's "Check before sending" (a long-drive warning), the
// Pricing Grid (where the AI generator's trips land), and the client's
// documents ("About 3h30 by road from Luxor"). Pure.

import { durationIn, ENGLISH, type Words } from '@/lib/i18n/core'
import { citiesFarApart } from '@/lib/pricing/day-trip'
import { DAY_TRIP_MINUTES } from '@/lib/itineraries/overnight-city'
import { aboard } from './travel'
import { roadTime, formatDriveTime, type RoadTimeRow, type RoadTimeSource } from './road-times'

export interface DriveDay {
  day_number: number
  /** Where the day is spent. */
  city: string | null | undefined
  /** Where the night is slept; null on a departure day. */
  overnight_city?: string | null
  intercity?: string | null
  /** flight / train / sleeping_train move the party by ticket, not by road. */
  transport_type?: string | null
  is_cruise_day?: boolean | null
  day_type?: string | null
  title?: string | null
  /** The day has a flight or train line booked (ticketLine): a flight day
   *  often says so only there (live ITN-S-2026-7981, "Fly to Cairo"). */
  ticket?: boolean
}

export interface DriveLeg { from: string; to: string; km: number; minutes: number; source: RoadTimeSource }

export interface DayDrive {
  day_number: number
  kind: 'move' | 'day-trip'
  /** Where the drive starts: the night before. */
  from: string
  /** Where it ends: tonight's bed on a move; the sightseeing city on a day trip. */
  to: string
  legs: DriveLeg[]
  km: number
  minutes: number
  /** A leg came from the straight line, not road data. */
  estimate: boolean
  /** Over LONG_DRIVE_MINUTES. */
  long: boolean
  /** The day says it goes by road (intercity 'road'), not just that the city changed. */
  roadSaid: boolean
}

/** More than five hours in the vehicle is a long day. */
export const LONG_DRIVE_MINUTES = 300

const clean = (s: string | null | undefined) => String(s ?? '').trim()
const TICKETS = new Set(['flight', 'train', 'sleeping_train'])

export { ticketLine } from './travel'

/** Two names for one place, as far as a vehicle is concerned. */
function samePlace(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase() || !citiesFarApart(a, b)
}

/** Each day's drive, in day order; days with no road time are left out. */
export function dayDrives(days: readonly DriveDay[], yours: RoadTimeRow[] = []): DayDrive[] {
  const sorted = [...days].sort((a, b) => a.day_number - b.day_number)
  const out: DayDrive[] = []
  let woke: string | null = null

  for (const day of sorted) {
    const city = clean(day.city)
    const night = clean(day.overnight_city)
    const onBoard = aboard(day)
    const ticket = day.ticket === true || day.intercity === 'flight' || TICKETS.has(clean(day.transport_type).toLowerCase())

    if (woke && city && !onBoard && !ticket) {
      const dayTrip = !!night && samePlace(night, woke) && !samePlace(city, woke)
      const stops = dayTrip ? [woke, city, woke] : [woke, city, ...(night ? [night] : [])]
      // Consecutive stops that are the same place are one stop.
      const path = stops.filter((s, i) => i === 0 || !samePlace(s, stops[i - 1]))
      const legs: DriveLeg[] = []
      let known = true
      for (let i = 1; i < path.length; i++) {
        const t = roadTime(path[i - 1], path[i], yours)
        if (!t) { known = false; break }
        legs.push({ from: path[i - 1], to: path[i], ...t })
      }
      if (known && legs.length > 0) {
        const minutes = legs.reduce((s, l) => s + l.minutes, 0)
        out.push({
          day_number: day.day_number,
          kind: dayTrip ? 'day-trip' : 'move',
          from: woke,
          to: dayTrip ? city : path[path.length - 1],
          legs,
          km: Math.round(legs.reduce((s, l) => s + l.km, 0)),
          minutes,
          estimate: legs.some(l => l.source === 'estimate'),
          long: minutes > LONG_DRIVE_MINUTES,
          roadSaid: day.intercity === 'road',
        })
      }
    }

    // Where the next day starts. A ship moves the party on its own, so the
    // night before says nothing after it; a departure day ends the trip.
    if (onBoard) woke = null
    else if (night) woke = night
  }
  return out
}

/** "About 3h30": road figures assume clear roads, so a quarter-hour is as close as it gets. */
export function aboutDriveTime(minutes: number): string {
  return formatDriveTime(Math.max(15, Math.round(minutes / 15) * 15))
}

/** The editor's warning for a long day on the road. */
export function longDriveMessage(d: DayDrive, { t, language = 'en' }: Words & { language?: string } = ENGLISH): string {
  const time = durationIn(formatDriveTime(d.minutes), language)
  const rough = d.estimate ? ` ${t('(a rough estimate)')}` : ''
  return d.kind === 'day-trip'
    ? t('About {time} on the road there and back ({route}){rough}. A long day trip: consider a night there, or a flight or train.', { time, route: `${d.from} ↔ ${d.to}`, rough })
    : t('About {time} by road ({route}){rough}. A long day in the vehicle: consider a flight, a train or a night on the way.', { time, route: d.legs.map(l => l.from).concat(d.to).join(' → '), rough })
}

/**
 * The line a client reads on the day: "About 3h30 by road from Luxor", or
 * "About 2h45 each way by road from Cairo" on a day trip. Null for a rough
 * estimate: a guess is not put in front of a client. Null too for a long move
 * the day does not mark as by road: Aswan to Cairo with no transfer type is
 * far likelier an unrecorded flight than an eleven-hour drive. And null for a
 * "day trip" too far to be one: the night on file is wrong, not the traveller
 * sitting seven hours each way.
 */
export function documentDriveLine(d: DayDrive): string | null {
  if (d.estimate) return null
  if (d.kind === 'move' && d.long && !d.roadSaid) return null
  if (d.kind === 'day-trip') {
    const out = d.legs[0]
    if (out.minutes > DAY_TRIP_MINUTES) return null
    return `About ${aboutDriveTime(out.minutes)} each way by road from ${d.from}`
  }
  return `About ${aboutDriveTime(d.minutes)} by road from ${d.from}`
}
