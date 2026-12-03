// ============================================
// PATCH /api/v1/tasks/{id} — an agent works its own task
// ============================================
// docs/integrations/SEATS-AND-TASKS.md, stage B. Reading is the `tasks`
// resource (lib/agents/resources.ts). Here an agent may:
//   - move the status on: todo → in_progress → done (never back, never cancelled);
//   - add a note (appended to the task's notes, signed with its name; notes are
//     write-only for an agent, as every resource keeps internal notes back);
//   - tick checklist rows booked / unbooked and set a confirmation;
//   - attach deliverables: links {type, id} to what it produced.
// Nothing else: no title, due date, priority, assignee or seat, no delete.
// Migration 490 holds the same line in the database (row security plus the
// tasks_agent_guard trigger), so a mistake here cannot widen it.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import {
  applyChecklistChange, completeChecklist, statusFromChecklist,
  type ChecklistChange, type ChecklistItem,
} from '@/lib/tasks/itinerary-tasks'

type Body = Record<string, unknown>

export const DELIVERABLE_TYPES = ['quote', 'itinerary', 'booking', 'intent', 'draft', 'document'] as const
export type DeliverableType = typeof DELIVERABLE_TYPES[number]
export interface Deliverable { type: DeliverableType; id: string }
export const MAX_DELIVERABLES = 10
export const MAX_NOTE = 2000
export const MAX_CHECKLIST_CHANGES = 50

const ALLOWED = ['status', 'note', 'checklist', 'deliverables'] as const

/** Forward only. */
export function statusMoveAllowed(from: string | null, to: string): boolean {
  const f = from ?? 'todo'
  if (f === to) return true
  return (f === 'todo' && (to === 'in_progress' || to === 'done')) || (f === 'in_progress' && to === 'done')
}

/** Clean a deliverables list. Returns the problem instead when there is one. */
export function parseDeliverables(input: unknown): { ok: true; items: Deliverable[] } | { ok: false; message: string } {
  if (!Array.isArray(input)) return { ok: false, message: 'deliverables is a list of {type, id}.' }
  const items: Deliverable[] = []
  for (const d of input) {
    if (!d || typeof d !== 'object') return { ok: false, message: 'Each deliverable is {type, id}.' }
    const { type, id, ...rest } = d as Record<string, unknown>
    if (Object.keys(rest).length) return { ok: false, message: 'A deliverable has only type and id.' }
    if (!(DELIVERABLE_TYPES as readonly unknown[]).includes(type)) {
      return { ok: false, message: `A deliverable's type is one of ${DELIVERABLE_TYPES.join(', ')}.` }
    }
    if (!isUuid(id)) return { ok: false, message: "A deliverable's id is a UUID." }
    items.push({ type: type as DeliverableType, id: id.toLowerCase() })
  }
  return { ok: true, items }
}

/** Existing first, new ones added once each, at most MAX_DELIVERABLES. */
export function mergeDeliverables(existing: Deliverable[], added: Deliverable[]): Deliverable[] | null {
  const seen = new Set(existing.map(d => `${d.type}:${d.id}`))
  const out = [...existing]
  for (const d of added) {
    const k = `${d.type}:${d.id}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(d)
  }
  return out.length > MAX_DELIVERABLES ? null : out
}

/** Only ticks and confirmations: a removed row's "cancelled" is a person's call. */
export function parseChecklistChanges(input: unknown): { ok: true; changes: ChecklistChange[] } | { ok: false; message: string } {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, message: 'checklist is a non-empty list of changes.' }
  if (input.length > MAX_CHECKLIST_CHANGES) return { ok: false, message: `At most ${MAX_CHECKLIST_CHANGES} checklist changes at once.` }
  const changes: ChecklistChange[] = []
  for (const c of input) {
    if (!c || typeof c !== 'object') return { ok: false, message: 'Each checklist change is {key, booked} or {key, confirmation}.' }
    const o = c as Record<string, unknown>
    if (typeof o.key !== 'string' || !o.key) return { ok: false, message: 'Each checklist change names the row key.' }
    const keys = Object.keys(o).filter(k => k !== 'key')
    if (keys.length === 1 && keys[0] === 'booked' && typeof o.booked === 'boolean') {
      changes.push({ key: o.key, booked: o.booked })
    } else if (keys.length === 1 && keys[0] === 'confirmation' && (o.confirmation === null || typeof o.confirmation === 'string')) {
      changes.push({ key: o.key, confirmation: o.confirmation as string | null })
    } else {
      return { ok: false, message: 'A checklist change is {key, booked: true|false} or {key, confirmation: text|null}.' }
    }
  }
  return { ok: true, changes }
}

const OUT = `id, title, description, status, priority, due_date, linked_type, linked_id, service_type,
  department_id, seat_id, assigned_agent_id, checklist, deliverables, completed_at, completed_by_agent_id, created_at, updated_at`

interface TaskRow {
  id: string
  status: string | null
  notes: string | null
  checklist: ChecklistItem[] | null
  deliverables: Deliverable[] | null
}

/** PATCH /api/v1/tasks/{id} {status?, note?, checklist?, deliverables?} */
export async function patchTask(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id must be a UUID.')
  const extra = Object.keys(body).filter(k => !(ALLOWED as readonly string[]).includes(k))
  if (extra.length) {
    return fail(400, 'unknown_field', `Not something an agent can change on a task: ${extra.slice(0, 5).join(', ')}. It may change status, note, checklist and deliverables.`)
  }
  if (!ALLOWED.some(k => body[k] !== undefined)) return fail(400, 'invalid', 'Send at least one of status, note, checklist, deliverables.')

  // Row security returns only this agent's own tasks; FOR UPDATE holds it.
  const { rows } = await tx.query<TaskRow>(
    `select id, status, notes, checklist, deliverables from public.tasks
      where id = $1 and tenant_id = $2 and coalesce(archived, false) = false for update`,
    [id, ctx.tenantId],
  )
  const task = rows[0]
  if (!task) return fail(404, 'not_found', 'No such task among this agent\'s tasks.')

  const now = new Date().toISOString()
  const set: Record<string, unknown> = {}
  let checklist = Array.isArray(task.checklist) ? task.checklist : null

  if (body.checklist !== undefined) {
    if (!checklist) return fail(409, 'no_checklist', 'This task has no checklist.')
    const parsed = parseChecklistChanges(body.checklist)
    if (!parsed.ok) return fail(400, 'invalid', parsed.message)
    for (const change of parsed.changes) {
      const next = applyChecklistChange(checklist, change, now)
      if (!next) return fail(400, 'invalid', `No checklist row with key ${change.key.slice(0, 80)}.`)
      checklist = next
    }
    set.checklist = JSON.stringify(checklist)
  }

  let status: string | null = null
  if (body.status !== undefined) {
    if (body.status !== 'in_progress' && body.status !== 'done') return fail(400, 'invalid', 'status is in_progress or done.')
    if (!statusMoveAllowed(task.status, body.status)) {
      return fail(409, 'bad_status_move', `A task moves todo → in_progress → done. This one is ${task.status ?? 'todo'}.`)
    }
    status = body.status
    // Finishing a checklist task ticks every row, as for people (app/api/tasks/[id]).
    if (status === 'done' && checklist) {
      const done = completeChecklist(checklist, now)
      if (!done.ok) {
        return fail(409, 'to_cancel', `${done.toCancel} booking${done.toCancel === 1 ? '' : 's'} left the itinerary and must be cancelled first. A person does that.`)
      }
      checklist = done.items
      set.checklist = JSON.stringify(checklist)
    }
  } else if (checklist && body.checklist !== undefined) {
    // Ticks move the status on as they do for people, but never back.
    const implied = statusFromChecklist(checklist, task.status)
    if (implied !== task.status && statusMoveAllowed(task.status, implied)) status = implied
  }
  if (status && status !== (task.status ?? 'todo')) set.status = status
  if (set.status === 'done') set.completed_at = now

  if (body.note !== undefined) {
    if (typeof body.note !== 'string' || !body.note.trim() || body.note.length > MAX_NOTE) {
      return fail(400, 'invalid', `note is text, up to ${MAX_NOTE} characters.`)
    }
    const line = `${ctx.agentName} (${now.slice(0, 16).replace('T', ' ')} UTC): ${body.note.trim()}`
    set.notes = task.notes ? `${task.notes}\n\n${line}` : line
  }

  if (body.deliverables !== undefined) {
    const parsed = parseDeliverables(body.deliverables)
    if (!parsed.ok) return fail(400, 'invalid', parsed.message)
    const merged = mergeDeliverables(Array.isArray(task.deliverables) ? task.deliverables : [], parsed.items)
    if (!merged) return fail(400, 'too_many', `A task holds at most ${MAX_DELIVERABLES} deliverables.`)
    set.deliverables = JSON.stringify(merged)
  }

  if (Object.keys(set).length === 0) {
    const same = await tx.query(`select ${OUT} from public.tasks where id = $1 and tenant_id = $2`, [id, ctx.tenantId])
    return { status: 200, body: { data: same.rows[0] }, recordIds: [id] }
  }
  set.updated_at = now
  const cols = Object.keys(set)
  const casts: Record<string, string> = { checklist: '::jsonb', deliverables: '::jsonb', completed_at: '::timestamptz', updated_at: '::timestamptz' }
  const assignments = cols.map((c, i) => `"${c}" = $${i + 3}${casts[c] ?? ''}`).join(', ')
  const updated = await tx.query(
    `update public.tasks set ${assignments} where id = $1 and tenant_id = $2 returning ${OUT}`,
    [id, ctx.tenantId, ...cols.map(c => set[c])],
  )
  if (!updated.rows[0]) return fail(404, 'not_found', 'No such task among this agent\'s tasks.')
  return { status: 200, body: { data: updated.rows[0] }, recordIds: [id] }
}
