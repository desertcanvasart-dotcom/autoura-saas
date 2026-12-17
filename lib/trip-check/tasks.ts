// ============================================
// One task per trip, for the seat that chases
// ============================================
// docs/plans/TRIP-CHECKER.md, stage C. The morning job gives a trip's
// chaseable problems to the seat chosen in Settings > Seats, as ONE task that
// is kept up to date and closed when they are solved. Its holder (an agent or
// a person) works it like any other task. What an agent cannot settle by
// writing to someone stays with people, in the morning bell.

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { createNotification } from '@/lib/notifications'
import { isProblem, type TripBooking, type TripCheck, type TripCheckType } from '@/lib/trip-check/rules'
import { checkText } from '@/lib/trip-check/text'
import { newsSince, problemsOf, type SeenProblems } from '@/lib/trip-check/morning'

type Admin = ReturnType<typeof createAdminClient>

export const TRIP_CHECK_TASK = 'trip_check'

/** Settled by writing to a supplier or the traveller. The rest is a person's decision. */
export const CHASEABLE: readonly TripCheckType[] = [
  'balance_due', 'travellers_missing', 'details_missing', 'flights_missing',
  'stay_not_asked', 'stay_not_confirmed', 'guide_not_asked', 'guide_not_confirmed', 'car_not_asked', 'car_not_confirmed',
]

/** A deposit is not chased: until it arrives the trip is still being sold. */
export const toChase = (checks: readonly TripCheck[]) =>
  checks.filter(c => isProblem(c) && CHASEABLE.includes(c.type) && !c.detail.deposit)

export type TripTaskBooking = TripBooking & { booking_number?: string | null; trip_name?: string | null }
export interface TripTask { id: string; linked_id: string; status: string | null; notes: string | null; generation_snapshot: unknown }
export interface TripSeat { id: string; department_id: string; holder_member_id: string | null; holder_agent_id: string | null }

const seenBy = (t: TripTask | undefined): SeenProblems =>
  ((t?.generation_snapshot as { trip_check?: SeenProblems } | null)?.trip_check ?? {})

const describe = (chase: readonly TripCheck[]) =>
  `Found by the trip check, and kept up to date each morning:\n${chase.map(c => `- ${checkText(c.type, c.detail)}${c.state === 'late' ? ' (late)' : ''}`).join('\n')}`

export type TripTaskStep =
  | { do: 'nothing' }
  | { do: 'close'; id: string }
  | { do: 'open'; fields: Record<string, unknown> }
  | { do: 'update'; id: string; fields: Record<string, unknown> }

/**
 * What to do for one trip. `open` is its open task; `last` its last closed
 * one: a closed task is followed by a new one only for something new, so
 * closing it is respected.
 */
export function tripTaskStep(b: TripTaskBooking, checks: readonly TripCheck[], open: TripTask | undefined, last: TripTask | undefined, now: string): TripTaskStep {
  const chase = toChase(checks)
  if (chase.length === 0) return open ? { do: 'close', id: open.id } : { do: 'nothing' }
  const news = newsSince(seenBy(open ?? last), chase).length > 0
  if (!open && !news) return { do: 'nothing' }
  const fields = {
    title: `Trip check: ${[b.trip_name, b.booking_number].filter(Boolean).join(', ') || 'a trip'}`.slice(0, 250),
    description: describe(chase),
    priority: chase.some(c => c.state === 'late') ? 'high' : 'medium',
    due_date: b.start_date ? String(b.start_date).slice(0, 10) : null,
    generation_snapshot: { trip_check: problemsOf(chase) },
  }
  if (!open) return { do: 'open', fields }
  // New work also takes back a task that was waiting for a person.
  return { do: 'update', id: open.id, fields: { ...fields, ...(news ? { woken_at: now, needs_person: false } : {}) } }
}

/** Throws when the tasks cannot be read; a single task that fails is counted and tried again tomorrow. */
export async function syncTripTasks(admin: Admin, tenantId: string, trips: readonly { booking: TripTaskBooking; checks: TripCheck[] }[]): Promise<{ opened: number; closed: number; failed: number }> {
  const out = { opened: 0, closed: 0, failed: 0 }
  const [tasks, seatRow] = await Promise.all([
    fetchAllPages<TripTask & { archived: boolean | null }, { message: string }>((from, to) =>
      admin.from('tasks').select('id, linked_id, status, notes, archived, generation_snapshot').eq('tenant_id', tenantId)
        .eq('linked_type', 'booking').eq('service_type', TRIP_CHECK_TASK).order('created_at', { ascending: false }).order('id').range(from, to) as never),
    admin.from('seats').select('id, department_id, holder_member_id, holder_agent_id').eq('tenant_id', tenantId).eq('takes_trip_checks', true).maybeSingle(),
  ])
  if (tasks.error || seatRow.error) throw new Error(`trip check tasks: ${(tasks.error ?? seatRow.error)!.message}`)
  const seat = seatRow.data as TripSeat | null
  const isOpen = (t: TripTask & { archived: boolean | null }) => !t.archived && (t.status === 'todo' || t.status === 'in_progress')
  const now = new Date().toISOString()
  const save = async (id: string, fields: Record<string, unknown>) => {
    const { error } = await admin.from('tasks').update({ ...fields, updated_at: now } as never).eq('id', id).eq('tenant_id', tenantId)
    if (error) { out.failed++; console.error('trip check task:', error.message) }
    return !error
  }
  const close = async (t: TripTask, status: 'done' | 'cancelled', why: string) => {
    if (await save(t.id, { status, needs_person: false, completed_at: status === 'done' ? now : null, notes: [t.notes, `Autoura (${now.slice(0, 16).replace('T', ' ')} UTC): ${why}`].filter(Boolean).join('\n\n') })) out.closed++
  }

  for (const { booking, checks } of trips) {
    const mine = tasks.data.filter(t => t.linked_id === booking.id)
    const open = mine.find(isOpen)
    const step = tripTaskStep(booking, checks, open, mine.find(t => !isOpen(t)), now)
    if (step.do === 'close') await close(open!, 'done', 'Everything on this task is done now, so the trip check closed it.')
    if (step.do === 'update') await save(step.id, step.fields)
    // Nobody in the seat: the morning bell still tells people.
    if (step.do !== 'open' || !seat || !(seat.holder_member_id || seat.holder_agent_id)) continue
    const { data, error } = await admin.from('tasks').insert({
      tenant_id: tenantId, status: 'todo', linked_type: 'booking', linked_id: booking.id, service_type: TRIP_CHECK_TASK,
      department_id: seat.department_id, seat_id: seat.id, assigned_to: seat.holder_member_id, assigned_agent_id: seat.holder_agent_id, ...step.fields,
    } as never).select('id').single()
    if (error) {
      // 23505: another run of this job was first.
      if (error.code !== '23505') { out.failed++; console.error('trip check task:', error.message) }
      continue
    }
    out.opened++
    if (seat.holder_member_id) {
      await createNotification({
        team_member_id: seat.holder_member_id, type: 'task_assigned', title: `New task: ${step.fields.title}`,
        message: String(step.fields.description).split('\n').slice(1, 4).join('\n'), link: '/tasks', related_task_id: (data as { id: string }).id,
      }).catch(e => console.error('trip check task: could not tell its person:', e))
    }
  }

  // Cancelled, finished, or back to waiting for its deposit: nothing left to chase.
  const checked = new Set(trips.map(t => t.booking.id))
  for (const t of tasks.data) if (isOpen(t) && !checked.has(t.linked_id)) await close(t, 'cancelled', 'The trip is over or was cancelled, so the trip check closed this task.')
  return out
}
