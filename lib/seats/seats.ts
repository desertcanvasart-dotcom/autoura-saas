// ============================================
// Seats — who holds each kind of work (My Company step 5, stage A)
// ============================================
// docs/integrations/SEATS-AND-TASKS.md; migration 489. A seat is a named job
// in a department, held by one person (team_members) or one AI agent, or
// vacant. The department's "takes generated tasks" seat receives the tasks
// the itinerary task generator makes for it.
//
// The pure rules live here (tests: lib/__tests__/seats.test.ts); the routes
// under app/api/settings/seats only read, check and write.

import { msg } from '@/lib/i18n/core'

export const SEAT_COLS = 'id, tenant_id, department_id, name, description, holder_member_id, holder_agent_id, backup_member_id, takes_generated, takes_trip_checks, takes_enquiries, takes_past_clients, sort_order, created_at, updated_at'

export interface SeatRow {
  id: string
  tenant_id: string
  department_id: string
  name: string
  description: string | null
  holder_member_id: string | null
  holder_agent_id: string | null
  /** Hears when the seat's agent hands a task back (493). */
  backup_member_id?: string | null
  takes_generated: boolean
  /** Gets one task per trip with something to chase (537); one seat per company. */
  takes_trip_checks?: boolean
  /** Gets a task for each request to answer or follow up (538); one seat per company. */
  takes_enquiries?: boolean
  /** Gets a task for each past client due a message about a new trip (545); one seat per company. */
  takes_past_clients?: boolean
  sort_order: number
}

/** Who holds a seat, as the form sends it. */
export type Holder = { kind: 'person'; id: string } | { kind: 'agent'; id: string } | { kind: 'vacant' }

export const holderOf = (s: Pick<SeatRow, 'holder_member_id' | 'holder_agent_id'>): Holder =>
  s.holder_member_id ? { kind: 'person', id: s.holder_member_id }
    : s.holder_agent_id ? { kind: 'agent', id: s.holder_agent_id }
      : { kind: 'vacant' }

export const holderColumns = (h: Holder) => ({
  holder_member_id: h.kind === 'person' ? h.id : null,
  holder_agent_id: h.kind === 'agent' ? h.id : null,
})

/** The task columns for a holder: a person or an agent, never both. */
export const assigneeColumns = (h: Holder) => ({
  assigned_to: h.kind === 'person' ? h.id : null,
  assigned_agent_id: h.kind === 'agent' ? h.id : null,
})

export const sameHolder = (a: Holder, b: Holder) =>
  a.kind === b.kind && (a.kind === 'vacant' || a.id === (b as { id: string }).id)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseHolder(v: unknown): { ok: true; holder: Holder } | { ok: false; error: string } {
  if (v === null || v === undefined || v === '' || (typeof v === 'object' && (v as { kind?: unknown }).kind === 'vacant')) return { ok: true, holder: { kind: 'vacant' } }
  if (typeof v !== 'object') return { ok: false, error: 'holder is { kind: "person" | "agent", id } or { kind: "vacant" }.' }
  const { kind, id } = v as { kind?: unknown; id?: unknown }
  if ((kind !== 'person' && kind !== 'agent') || typeof id !== 'string' || !UUID.test(id)) {
    return { ok: false, error: 'holder is { kind: "person" | "agent", id } or { kind: "vacant" }.' }
  }
  return { ok: true, holder: { kind, id } }
}

export interface SeatInput {
  department_id?: string
  name?: string
  description?: string | null
  holder?: Holder
  backup_member_id?: string | null
  takes_generated?: boolean
  takes_trip_checks?: boolean
  takes_enquiries?: boolean
  takes_past_clients?: boolean
  sort_order?: number
}

/** A new seat (`create`) or a change to one: only the fields sent. */
export function validateSeat(body: unknown, create: boolean): { ok: true; value: SeatInput } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'Send a JSON object.' }
  const b = body as Record<string, unknown>
  const out: SeatInput = {}
  if (create || b.department_id !== undefined) {
    if (typeof b.department_id !== 'string' || !UUID.test(b.department_id)) return { ok: false, error: msg('Choose the department this seat is in.') }
    out.department_id = b.department_id
  }
  if (create || b.name !== undefined) {
    const name = typeof b.name === 'string' ? b.name.trim().replace(/\s+/g, ' ') : ''
    if (!name) return { ok: false, error: msg('Give the seat a name, for example "Reservations desk".') }
    if (name.length > 80) return { ok: false, error: msg('Keep the name under 80 characters.') }
    out.name = name
  }
  if (b.description !== undefined) {
    const d = typeof b.description === 'string' ? b.description.trim() : ''
    if (d.length > 300) return { ok: false, error: msg('Keep the description under 300 characters.') }
    out.description = d || null
  }
  if (b.holder !== undefined) {
    const h = parseHolder(b.holder)
    if (!h.ok) return h
    out.holder = h.holder
  }
  if (b.backup_member_id !== undefined) {
    if (b.backup_member_id === null || b.backup_member_id === '') out.backup_member_id = null
    else if (typeof b.backup_member_id === 'string' && UUID.test(b.backup_member_id)) out.backup_member_id = b.backup_member_id
    else return { ok: false, error: msg('Choose a backup person from your team, or none.') }
  }
  if (b.takes_generated !== undefined) {
    if (typeof b.takes_generated !== 'boolean') return { ok: false, error: 'takes_generated is true or false.' }
    out.takes_generated = b.takes_generated
  }
  if (b.takes_trip_checks !== undefined) {
    if (typeof b.takes_trip_checks !== 'boolean') return { ok: false, error: 'takes_trip_checks is true or false.' }
    out.takes_trip_checks = b.takes_trip_checks
  }
  if (b.takes_enquiries !== undefined) {
    if (typeof b.takes_enquiries !== 'boolean') return { ok: false, error: 'takes_enquiries is true or false.' }
    out.takes_enquiries = b.takes_enquiries
  }
  if (b.takes_past_clients !== undefined) {
    if (typeof b.takes_past_clients !== 'boolean') return { ok: false, error: 'takes_past_clients is true or false.' }
    out.takes_past_clients = b.takes_past_clients
  }
  if (b.sort_order !== undefined) {
    if (typeof b.sort_order !== 'number' || !Number.isInteger(b.sort_order) || b.sort_order < 0 || b.sort_order > 10_000) return { ok: false, error: 'sort_order is a whole number.' }
    out.sort_order = b.sort_order
  }
  return { ok: true, value: out }
}

/** A database refusal, in words. */
export function seatWriteError(message: string): string {
  if (/seats_name_per_department/.test(message)) return msg('That department already has a seat with this name.')
  if (/seats_one_generated_per_department/.test(message)) return msg('Another seat in this department already takes its generated tasks.')
  if (/seats_one_trip_check_per_company/.test(message)) return msg('Another seat already gets the trip checks.')
  if (/seats_one_enquiry_per_company/.test(message)) return msg('Another seat already follows up enquiries.')
  if (/another company|not an agent of this company/.test(message)) return msg('That department, person or agent is not one of your company’s.')
  return message
}

// ---------- the task generator ----------

export interface GeneratedSeat {
  id: string
  department_id: string
  /** Already checked: an active person of the company. */
  holder_member_id: string | null
  /** Already checked: an active agent of the company. */
  holder_agent_id: string | null
}

/**
 * Who a generated task for `departmentId` goes to, and its seat.
 *   1. a person picked in the dialog for that department (already checked);
 *   2. for a task that exists, whoever already has it (a person or an agent);
 *   3. the holder of the department's "takes generated tasks" seat;
 *   4. nobody.
 * The task belongs to the department's seat whoever is picked (a task that
 * already has a seat keeps it).
 */
export function generatedAssignee(
  departmentId: string,
  opts: {
    picked?: string | null
    current?: { assigned_to: string | null; assigned_agent_id?: string | null; seat_id?: string | null } | null
    seats: readonly GeneratedSeat[]
  },
): { assigned_to: string | null; assigned_agent_id: string | null; seat_id: string | null } {
  const seat = opts.seats.find(s => s.department_id === departmentId) ?? null
  const seat_id = opts.current?.seat_id ?? seat?.id ?? null
  if (opts.current?.assigned_to || opts.current?.assigned_agent_id) {
    return { assigned_to: opts.current.assigned_to ?? null, assigned_agent_id: opts.current.assigned_agent_id ?? null, seat_id }
  }
  if (opts.picked) return { assigned_to: opts.picked, assigned_agent_id: null, seat_id }
  if (seat?.holder_member_id) return { assigned_to: seat.holder_member_id, assigned_agent_id: null, seat_id }
  if (seat?.holder_agent_id) return { assigned_to: null, assigned_agent_id: seat.holder_agent_id, seat_id }
  return { assigned_to: null, assigned_agent_id: null, seat_id }
}
