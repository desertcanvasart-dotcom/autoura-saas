// ============================================
// One task per request, for the seat that follows up
// ============================================
// docs/plans/ENQUIRY-AGENT.md. Opened when a customer waited too long, went
// silent, or asked for a tour that can be priced; closed as soon as somebody wrote, or the request was
// booked or closed. A task a person closed is not opened again for the same
// reason. The sales board's cards are never touched.
// With no seat that follows up, the task goes to the person the request is
// assigned to, else it is open and the owner is told (CONVERSATIONAL-CRM.md, phase 4).

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { createNotification } from '@/lib/notifications'
import type { Enquiry } from './load'
import { stillHere, tell } from './tell'

type Admin = ReturnType<typeof createAdminClient>

export const ENQUIRY_TASK = 'enquiry'
/** New tasks a company gets in 24 hours (owner, 2026-12-17). */
export const MAX_NEW_A_DAY = 10

interface EnquiryTask { id: string; linked_id: string; status: string | null; notes: string | null; archived: boolean | null; created_at: string; generation_snapshot: unknown }
interface Seat { id: string; department_id: string; holder_member_id: string | null; holder_agent_id: string | null }
export interface Snapshot { case_id?: string; key?: string }

export const snapshotOf = (t: { generation_snapshot: unknown }): Snapshot => (t.generation_snapshot as { enquiry?: Snapshot } | null)?.enquiry ?? {}

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** What the request is about, in one line; null when nothing is known. */
export function aboutLine(e: Enquiry): string | null {
  const { enquiry: q, brief, itinerary } = e.facts
  const dates = q?.dates ? [q.dates.from, q.dates.to].filter(Boolean).join(' to ') || q.dates.month : brief?.dates
  const people = q?.travellers ?? brief?.travellers ?? itinerary?.travellers
  return [q?.tour ?? itinerary?.trip_name, dates, people ? `${people} traveller${people === 1 ? '' : 's'}` : null].filter(Boolean).join(', ') || null
}

export function taskFields(e: Enquiry): Record<string, unknown> {
  const step = e.step!
  const who = e.facts.client_name || 'a customer'
  const about = aboutLine(e)
  return {
    title: `${step.do === 'answer' ? 'Answer' : step.do === 'quote' ? 'Quote' : 'Follow up'} ${who}`.slice(0, 250),
    description: [
      step.do === 'answer'
        ? `Waiting for our answer since ${day(step.since)}.`
        : step.do === 'quote' ? 'They asked for one of your day tours and gave the day and the number of travellers, so it can be priced.'
          : `We last wrote on ${day(step.since)} and they have not answered. This is ${step.number === 1 ? 'the first follow-up' : 'the second and last follow-up'}.`,
      ...(about ? [`They asked about: ${about}.`] : []),
      'Autoura closes this task when somebody writes, when a quote is made, or when the request is booked or closed. If you handled it outside Autoura, mark it done.',
    ].join('\n'),
    priority: step.do === 'follow_up' ? 'medium' : 'high',
    generation_snapshot: { enquiry: { case_id: e.facts.id, key: step.key } satisfies Snapshot },
  }
}

/** Those waiting for us first, then the most recent. */
function firstThingsFirst(a: Enquiry, b: Enquiry): number {
  const later = (e: Enquiry) => Number(e.step!.do === 'follow_up')
  if (later(a) !== later(b)) return later(a) - later(b)
  return Date.parse(b.step!.since) - Date.parse(a.step!.since)
}

/** Who has the request: on the sales board, else in the inbox. */
const assignee = (e: Enquiry) => e.facts.assigned_to ?? e.conversations.find(v => v.assigned_team_member_id)?.assigned_team_member_id ?? null

/** `alerts`: the company also wants these with no seat to take them (tenant_features.quiet_alerts).
 *  Throws when the tasks cannot be read; a single task that fails is counted and tried again at the next run. */
export async function syncEnquiryTasks(admin: Admin, tenantId: string, enquiries: readonly Enquiry[], at = new Date(), alerts = false): Promise<{ opened: number; closed: number; failed: number }> {
  const out = { opened: 0, closed: 0, failed: 0 }
  const [tasks, seatRow] = await Promise.all([
    fetchAllPages<EnquiryTask, { message: string }>((from, to) =>
      admin.from('tasks').select('id, linked_id, status, notes, archived, created_at, generation_snapshot').eq('tenant_id', tenantId)
        .eq('linked_type', 'client').eq('service_type', ENQUIRY_TASK).order('created_at', { ascending: false }).order('id').range(from, to) as never),
    admin.from('seats').select('id, department_id, holder_member_id, holder_agent_id').eq('tenant_id', tenantId).eq('takes_enquiries', true).maybeSingle(),
  ])
  if (tasks.error || seatRow.error) throw new Error(`enquiry tasks: ${(tasks.error ?? seatRow.error)!.message}`)
  const seat = seatRow.data as Seat | null
  const now = at.toISOString()
  const save = async (id: string, fields: Record<string, unknown>) => {
    const { error } = await admin.from('tasks').update({ ...fields, updated_at: now } as never).eq('id', id).eq('tenant_id', tenantId)
    if (error) { out.failed++; console.error('enquiry task:', error.message) }
    return !error
  }

  // A returning customer can have two requests: the newest that needs something.
  const needs = new Map<string, Enquiry>()
  const open = new Map<string, Enquiry>()
  for (const e of [...enquiries].sort((a, b) => Date.parse(a.facts.opened_at) - Date.parse(b.facts.opened_at))) {
    open.set(e.facts.client_id, e)
    if (e.step) needs.set(e.facts.client_id, e)
  }

  const busy = new Set<string>()
  for (const t of tasks.data) {
    if (t.archived || (t.status !== 'todo' && t.status !== 'in_progress')) continue
    const e = needs.get(t.linked_id)
    if (e) {
      busy.add(t.linked_id)
      // Something else now: the agent looks again, also if a person had it.
      if (snapshotOf(t).key !== e.step!.key) await save(t.id, { ...taskFields(e), woken_at: now, needs_person: false })
      continue
    }
    const still = open.get(t.linked_id)
    const why = !still ? 'The request was booked or closed, so this task is closed.'
      : snapshotOf(t).key?.startsWith('quote:') && still.facts.quotes.length ? 'The request has a quote now, so this task is closed.'
      : still.talk.ours.length ? 'A message went to the customer, so this task is closed.'
        : 'The customer wrote, or the request went quiet, so this task is closed.'
    if (await save(t.id, { status: 'done', needs_person: false, completed_at: now, notes: [t.notes, `Autoura (${now.slice(0, 16).replace('T', ' ')} UTC): ${why}`].filter(Boolean).join('\n\n') })) out.closed++
  }

  // Nobody in the seat: a person hears, where the company has alerts on.
  const held = seat && (seat.holder_member_id || seat.holder_agent_id) ? seat : null
  if (!held && !alerts) return out
  const done = new Set(tasks.data.map(t => `${t.linked_id}|${snapshotOf(t).key}`))
  const today = tasks.data.filter(t => at.getTime() - Date.parse(t.created_at) < 864e5).length
  const next = [...needs.values()].filter(e => !busy.has(e.facts.client_id) && !done.has(`${e.facts.client_id}|${e.step!.key}`))
    .sort(firstThingsFirst).slice(0, Math.max(0, MAX_NEW_A_DAY - today))
  const here = held ? new Set<string>() : await stillHere(admin, tenantId, next.map(assignee))
  for (const e of next) {
    const theirs = assignee(e)
    const person = held ? held.holder_member_id : theirs && here.has(theirs) ? theirs : null
    const fields = taskFields(e)
    const { data, error } = await admin.from('tasks').insert({
      tenant_id: tenantId, status: 'todo', linked_type: 'client', linked_id: e.facts.client_id, service_type: ENQUIRY_TASK,
      department_id: held?.department_id ?? null, seat_id: held?.id ?? null, assigned_to: person, assigned_agent_id: held?.holder_agent_id ?? null, ...fields,
    } as never).select('id').single()
    if (error) {
      // 23505: another run of this job was first.
      if (error.code !== '23505') { out.failed++; console.error('enquiry task:', error.message) }
      continue
    }
    out.opened++
    const taskId = (data as { id: string }).id
    const text = { type: 'task_assigned', title: `New task: ${fields.title}`, message: String(fields.description).split('\n')[0], link: '/tasks' }
    await (person ? createNotification({ team_member_id: person, related_task_id: taskId, ...text })
      : held ? Promise.resolve() : tell(admin, tenantId, null, { key: `enquiry-task:${taskId}`, ...text }))
      .catch(e => console.error('enquiry task: could not tell its person:', e))
  }
  return out
}
