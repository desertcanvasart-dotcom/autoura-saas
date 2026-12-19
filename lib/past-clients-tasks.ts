// ============================================
// One task per past client due, for the seat that writes to them
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md, stage B. Opened for a past client who is
// due now and has an email address (the agent writes by email only), at most
// 5 new a day, longest waiting first. Closed as soon as they are no longer
// due: somebody wrote to them, they asked not to be contacted, they wrote to
// us, or they booked. A task a person closed is not opened again until the
// client is due again (a year later).

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { createNotification } from '@/lib/notifications'
import type { PastClient } from './past-clients'

type Admin = ReturnType<typeof createAdminClient>

export const PAST_CLIENT_TASK = 'past_client'
/** New tasks a company gets in 24 hours (owner, 2026-12-18). */
export const MAX_NEW_A_DAY = 5

interface Task { id: string; linked_id: string; status: string | null; notes: string | null; archived: boolean | null; created_at: string; generation_snapshot: unknown }
interface Seat { id: string; department_id: string; holder_member_id: string | null; holder_agent_id: string | null }
export interface Snapshot { due_on?: string }
export const snapshotOf = (t: { generation_snapshot: unknown }): Snapshot => (t.generation_snapshot as { past_client?: Snapshot } | null)?.past_client ?? {}

const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export function taskFields(c: PastClient): Record<string, unknown> {
  return {
    title: `Write to ${c.name} about a new trip`.slice(0, 250),
    description: [
      c.reason === 'trip' ? `Their last trip ended on ${longDay(c.since)}.` : `Their enquiry was closed on ${longDay(c.since)} because it was not the right time for them.`,
      ...(c.note ? [`Their trip: ${c.note}.`] : []),
      'One personal email, nothing more if they do not answer. It waits in Approvals for a person.',
      'Autoura closes this task when somebody writes to them, they write to us, they book, or they ask not to be contacted.',
    ].join('\n'),
    priority: 'low',
    generation_snapshot: { past_client: { due_on: c.due_on } satisfies Snapshot },
  }
}

/** The ones a task may open for: due now, with an email address. */
export const writable = (list: readonly PastClient[]) => list.filter(c => c.due && !!c.email)

/** Throws when the tasks cannot be read; a single task that fails is counted and tried again at the next run. */
export async function syncPastClientTasks(admin: Admin, tenantId: string, list: readonly PastClient[], at = new Date()): Promise<{ opened: number; closed: number; failed: number }> {
  const out = { opened: 0, closed: 0, failed: 0 }
  const [tasks, seatRow] = await Promise.all([
    fetchAllPages<Task, { message: string }>((from, to) =>
      admin.from('tasks').select('id, linked_id, status, notes, archived, created_at, generation_snapshot').eq('tenant_id', tenantId)
        .eq('linked_type', 'client').eq('service_type', PAST_CLIENT_TASK).order('created_at', { ascending: false }).order('id').range(from, to) as never),
    admin.from('seats').select('id, department_id, holder_member_id, holder_agent_id').eq('tenant_id', tenantId).eq('takes_past_clients', true).maybeSingle(),
  ])
  if (tasks.error || seatRow.error) throw new Error(`past-client tasks: ${(tasks.error ?? seatRow.error)!.message}`)
  const seat = seatRow.data as Seat | null
  const now = at.toISOString()
  const due = new Map(writable(list).map(c => [c.id, c]))

  const busy = new Set<string>()
  for (const t of tasks.data) {
    if (t.archived || (t.status !== 'todo' && t.status !== 'in_progress')) continue
    if (due.has(t.linked_id)) { busy.add(t.linked_id); continue }
    const notes = [t.notes, `Autoura (${now.slice(0, 16).replace('T', ' ')} UTC): Somebody wrote to them, they wrote or booked, or they asked not to be contacted, so this task is closed.`].filter(Boolean).join('\n\n')
    const { error } = await admin.from('tasks').update({ status: 'done', needs_person: false, completed_at: now, notes, updated_at: now } as never).eq('id', t.id).eq('tenant_id', tenantId)
    if (error) { out.failed++; console.error('past-client task:', error.message) } else out.closed++
  }

  // Nobody in the seat: nothing is opened.
  if (!seat || !(seat.holder_member_id || seat.holder_agent_id)) return out
  // Already had a task for this time they were due (a person may have closed it).
  const done = new Set(tasks.data.map(t => `${t.linked_id}|${snapshotOf(t).due_on}`))
  const today = tasks.data.filter(t => at.getTime() - Date.parse(t.created_at) < 864e5).length
  const next = [...due.values()].filter(c => !busy.has(c.id) && !done.has(`${c.id}|${c.due_on}`)).slice(0, Math.max(0, MAX_NEW_A_DAY - today))
  for (const c of next) {
    const fields = taskFields(c)
    const { data, error } = await admin.from('tasks').insert({
      tenant_id: tenantId, status: 'todo', linked_type: 'client', linked_id: c.id, service_type: PAST_CLIENT_TASK,
      department_id: seat.department_id, seat_id: seat.id, assigned_to: seat.holder_member_id, assigned_agent_id: seat.holder_agent_id, ...fields,
    } as never).select('id').single()
    if (error) {
      if (error.code !== '23505') { out.failed++; console.error('past-client task:', error.message) }
      continue
    }
    out.opened++
    if (seat.holder_member_id) {
      await createNotification({
        team_member_id: seat.holder_member_id, type: 'task_assigned', title: `New task: ${fields.title}`,
        message: String(fields.description).split('\n')[0], link: '/tasks', related_task_id: (data as { id: string }).id,
      }).catch(e => console.error('past-client task: could not tell its person:', e))
    }
  }
  return out
}
