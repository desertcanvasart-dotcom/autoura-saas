// ============================================
// When is a waiting customer late?
// ============================================
// Counted in the company's working hours (tenants.working_hours, in
// tenants.timezone): someone who writes at midnight is not late at 9 am.
// Amber after 2 working hours, red after 8 (owner, 2026-12-07).

export interface WorkingHours {
  /** 0 = Sunday … 6 = Saturday. */
  days: number[]
  /** HH:MM, the same day: start before end. */
  start: string
  end: string
}

export const DEFAULT_WORKING_HOURS: WorkingHours = { days: [0, 1, 2, 3, 4, 5, 6], start: '09:00', end: '18:00' }

export const AMBER_MINUTES = 2 * 60
export const RED_MINUTES = 8 * 60

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** Working hours as sent or stored; null when they are not usable. */
export function parseWorkingHours(value: unknown): WorkingHours | null {
  if (!value || typeof value !== 'object') return null
  const { days, start, end } = value as Record<string, unknown>
  if (!Array.isArray(days) || days.length === 0 || !days.every(d => Number.isInteger(d) && d >= 0 && d <= 6)) return null
  if (typeof start !== 'string' || typeof end !== 'string' || !TIME.test(start) || !TIME.test(end) || start >= end) return null
  return { days: [...new Set(days as number[])].sort((a, b) => a - b), start, end }
}

/** How far the zone's clock is ahead of UTC at an instant, in ms. */
function offsetAt(at: number, timeZone: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(at).map(x => [x.type, Number(x.value)]),
  )
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000
}

/** The instant a clock in the zone shows this day and time. */
function instantOf(dayUtc: number, time: string, timeZone: string): number {
  const [h, m] = time.split(':').map(Number)
  const wall = dayUtc + (h * 60 + m) * 60000
  // Twice: the first guess can land on the other side of a clock change.
  return wall - offsetAt(wall - offsetAt(wall, timeZone), timeZone)
}

const DAY = 864e5

/** Working minutes between two instants; stops counting at `cap`. */
export function workingMinutes(from: Date, to: Date, hours: WorkingHours, timeZone: string, cap = RED_MINUTES): number {
  let zone = timeZone
  try { offsetAt(from.getTime(), zone) } catch { zone = 'UTC' }
  const a = from.getTime()
  const b = to.getTime()
  let total = 0
  for (let day = Math.floor((a + offsetAt(a, zone)) / DAY) * DAY; total < cap; day += DAY) {
    const opens = instantOf(day, hours.start, zone)
    if (opens >= b) break
    if (!hours.days.includes(new Date(day).getUTCDay())) continue
    total += Math.max(0, Math.min(b, instantOf(day, hours.end, zone)) - Math.max(a, opens)) / 60000
  }
  return Math.min(total, cap)
}

/** The office's last closing time up to `at`; null when it is open at `at`, or did not open in the week before. */
export function lastWorkingEnd(at: Date, hours: WorkingHours, timeZone: string): Date | null {
  let zone = timeZone
  try { offsetAt(at.getTime(), zone) } catch { zone = 'UTC' }
  const t = at.getTime()
  const today = Math.floor((t + offsetAt(t, zone)) / DAY) * DAY
  for (let day = today; day >= today - 7 * DAY; day -= DAY) {
    if (!hours.days.includes(new Date(day).getUTCDay())) continue
    const end = instantOf(day, hours.end, zone)
    if (end <= t) return new Date(end)
    if (instantOf(day, hours.start, zone) <= t) return null
  }
  return null
}

export type Lateness = 'ok' | 'amber' | 'red'

export function latenessOf(since: string | null, now: Date, hours: WorkingHours, timeZone: string): Lateness {
  if (!since) return 'ok'
  const waited = workingMinutes(new Date(since), now, hours, timeZone)
  return waited >= RED_MINUTES ? 'red' : waited >= AMBER_MINUTES ? 'amber' : 'ok'
}
