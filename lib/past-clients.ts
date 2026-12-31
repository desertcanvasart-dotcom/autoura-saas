// ============================================
// PAST CLIENTS — who to write to again for a new trip
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md (choices settled 2026-12-18, as recommended).
// Pure: the server reads the facts, this decides. Two ways to be due:
//   trip — the last trip ended 11 months ago (booked in Autoura, or the date
//          written in the past-clients upload for a client from before);
//   lost — an enquiry closed as lost for timing ("Not travelling now",
//          "Dates not available"), 10 months after it was closed.
// Nobody more than once in 12 months; never somebody who asked us to stop,
// is blocked, has an open enquiry or a trip not yet over, or is a partner.

import { msg } from '@/lib/i18n/core'

export const TRIP_MONTHS = 11
export const LOST_MONTHS = 10
export const GAP_MONTHS = 12
/** Lost-reason keys that mean "not now", not "not you" (migration 507's list). */
export const TIMING_REASONS = ['not_travelling', 'dates_unavailable'] as const

export interface PastClientFacts {
  id: string
  name: string
  email: string | null
  phone: string | null
  language: string | null
  status: string | null
  client_type: string | null
  is_travel_agent: boolean | null
  do_not_contact: boolean
  past_client_written_at: string | null
  /** From the upload, for a trip before Autoura. */
  last_trip_ended_on: string | null
  last_trip_note: string | null
  /** Their bookings in Autoura. */
  bookings: Array<{ end_date: string | null; status: string | null }>
  /** Their sales-board cards. */
  cases: Array<{ closed_as: string | null; closed_at: string | null; lost_reason: string | null }>
  blocked: boolean
}

export type DueReason = 'trip' | 'lost'

export interface PastClient {
  id: string
  name: string
  email: string | null
  phone: string | null
  language: string | null
  reason: DueReason
  /** The trip's last day, or the day the enquiry was closed. */
  since: string
  /** The day they may be written to. */
  due_on: string
  due: boolean
  note: string | null
  written_at: string | null
}

const day = (iso: string) => iso.slice(0, 10)

/** The same day, `n` months later (the 31st becomes the month's last day). */
export function addMonths(isoDay: string, n: number): string {
  const [y, m, d] = isoDay.slice(0, 10).split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + n, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(d, last))
  return first.toISOString().slice(0, 10)
}

/** Why this client is not on the list, or null when they are. */
export function excluded(c: PastClientFacts, today: string): string | null {
  if (c.do_not_contact) return 'asked not to be contacted'
  if (c.blocked || c.status === 'blocked') return 'blocked'
  if (c.is_travel_agent || c.client_type === 'agent') return 'a partner'
  if (c.cases.some(k => !k.closed_as)) return 'has an open enquiry'
  if (c.bookings.some(b => b.status !== 'cancelled' && (!b.end_date || b.end_date >= today))) return 'has a trip not yet over'
  return null
}

/** The client's place on the list, or null when they have none. */
export function pastClient(c: PastClientFacts, today: string): PastClient | null {
  if (excluded(c, today)) return null
  const trips = [
    ...c.bookings.filter(b => b.status !== 'cancelled' && b.end_date && b.end_date < today).map(b => b.end_date as string),
    ...(c.last_trip_ended_on && c.last_trip_ended_on < today ? [c.last_trip_ended_on] : []),
  ].sort()
  const lastTrip = trips.at(-1) ?? null
  const lost = c.cases
    .filter(k => k.closed_as === 'lost' && k.closed_at && (TIMING_REASONS as readonly string[]).includes(k.lost_reason ?? ''))
    .map(k => day(k.closed_at as string)).sort().at(-1) ?? null

  // An enquiry lost after their last trip is the newer news; otherwise the trip.
  let reason: DueReason, since: string, dueOn: string
  if (lost && (!lastTrip || lost > lastTrip)) { reason = 'lost'; since = lost; dueOn = addMonths(lost, LOST_MONTHS) }
  else if (lastTrip) { reason = 'trip'; since = lastTrip; dueOn = addMonths(lastTrip, TRIP_MONTHS) }
  else return null

  if (c.past_client_written_at) {
    const again = addMonths(day(c.past_client_written_at), GAP_MONTHS)
    if (again > dueOn) dueOn = again
  }
  return {
    id: c.id, name: c.name, email: c.email, phone: c.phone, language: c.language,
    reason, since, due_on: dueOn, due: dueOn <= today,
    note: reason === 'trip' && lastTrip === c.last_trip_ended_on ? c.last_trip_note : null,
    written_at: c.past_client_written_at,
  }
}

/** Due first (longest waiting first), then the next ones by date. */
export function pastClientList(all: PastClientFacts[], today: string): PastClient[] {
  return all.map(c => pastClient(c, today)).filter((p): p is PastClient => !!p)
    .sort((a, b) => (a.due === b.due ? a.due_on.localeCompare(b.due_on) : a.due ? -1 : 1))
}

// ---------- The upload (clients from before Autoura) ----------

export const UPLOAD_COLUMNS = ['first_name', 'last_name', 'email', 'phone', 'country', 'language', 'last_trip_ended_on', 'last_trip_note'] as const

export interface UploadRow {
  line: number
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  country: string | null
  language: string | null
  last_trip_ended_on: string
  last_trip_note: string | null
}

const cell = (r: Record<string, string>, ...keys: string[]): string | null => {
  for (const k of keys) {
    const hit = Object.keys(r).find(h => h.trim().toLowerCase().replace(/[\s-]+/g, '_') === k)
    const v = hit ? String(r[hit] ?? '').trim() : ''
    if (v) return v
  }
  return null
}

/** A date written as 2025-03-14, 14/03/2025 or 14.03.2025, as YYYY-MM-DD. */
export function sheetDate(raw: string | null): string | null {
  if (!raw) return null
  let y: number, m: number, d: number
  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  const dmy = raw.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/)
  if (iso) [y, m, d] = [+iso[1], +iso[2], +iso[3]]
  else if (dmy) [d, m, y] = [+dmy[1], +dmy[2], +dmy[3]]
  else return null
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return t.toISOString().slice(0, 10)
}

/** The sheet's rows, read; rows that can't be read are named with the reason. */
export function readUpload(rows: Array<Record<string, string>>, today: string): { rows: UploadRow[]; problems: Array<{ line: number; problem: string }> } {
  const out: UploadRow[] = []
  const problems: Array<{ line: number; problem: string }> = []
  rows.forEach((r, i) => {
    const line = i + 2 // the header is line 1
    let first = cell(r, 'first_name', 'firstname', 'name', 'full_name')
    let last = cell(r, 'last_name', 'lastname', 'surname')
    if (first && !last && /\s/.test(first) && !cell(r, 'first_name', 'firstname')) {
      const parts = first.split(/\s+/); last = parts.pop() ?? null; first = parts.join(' ')
    }
    const email = cell(r, 'email', 'e_mail')?.toLowerCase() ?? null
    const phone = cell(r, 'phone', 'mobile', 'whatsapp')
    const rawDate = cell(r, 'last_trip_ended_on', 'last_trip', 'trip_end', 'trip_ended', 'end_date')
    const ended = sheetDate(rawDate)
    if (!first) { problems.push({ line, problem: msg('No name') }); return }
    if (!email && !phone) { problems.push({ line, problem: msg('No email or phone') }); return }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { problems.push({ line, problem: `"${email}" is not an email address` }); return }
    if (!ended) { problems.push({ line, problem: rawDate ? `"${rawDate}" is not a date (use 2025-03-14 or 14/03/2025)` : msg('No last trip date') }); return }
    if (ended >= today) { problems.push({ line, problem: msg('The trip has not ended yet') }); return }
    out.push({
      line, first_name: first, last_name: last, email, phone,
      country: cell(r, 'country'), language: cell(r, 'language', 'preferred_language')?.slice(0, 20) ?? null,
      last_trip_ended_on: ended, last_trip_note: cell(r, 'last_trip_note', 'trip', 'note', 'notes')?.slice(0, 500) ?? null,
    })
  })
  return { rows: out, problems }
}

/** Phone digits only, for matching (leading zeros and + dropped). */
export const phoneKey = (p: string | null | undefined): string | null => {
  const d = (p ?? '').replace(/\D/g, '').replace(/^0+/, '')
  return d.length >= 7 ? d : null
}

export interface ExistingClient { id: string; email: string | null; phone: string | null; whatsapp: string | null; last_trip_ended_on: string | null }

export interface UploadPlan {
  add: UploadRow[]
  /** Already in Autoura: only the trip date (when newer) and note are filled in. */
  update: Array<{ row: UploadRow; id: string }>
  same: number
}

/** Match each row to a client already in Autoura by email, else phone. */
export function planUpload(rows: UploadRow[], existing: ExistingClient[]): UploadPlan {
  const byEmail = new Map<string, ExistingClient>()
  const byPhone = new Map<string, ExistingClient>()
  for (const c of existing) {
    if (c.email) byEmail.set(c.email.toLowerCase(), c)
    for (const p of [c.phone, c.whatsapp]) { const k = phoneKey(p); if (k) byPhone.set(k, c) }
  }
  const plan: UploadPlan = { add: [], update: [], same: 0 }
  const seen = new Set<string>()
  // Newest trip first, so a person twice in the sheet keeps their latest trip.
  for (const row of [...rows].sort((a, b) => b.last_trip_ended_on.localeCompare(a.last_trip_ended_on))) {
    const k = phoneKey(row.phone)
    const hit = (row.email && byEmail.get(row.email)) || (k && byPhone.get(k)) || null
    const key = hit?.id ?? row.email ?? k ?? String(row.line)
    if (seen.has(key)) { plan.same++; continue } // the same person twice in the sheet
    seen.add(key)
    if (!hit) plan.add.push(row)
    else if (!hit.last_trip_ended_on || hit.last_trip_ended_on < row.last_trip_ended_on) plan.update.push({ row, id: hit.id })
    else plan.same++
  }
  return plan
}
