// ============================================
// What the hotel agent reads and writes down (/api/v1)
// ============================================
// docs/plans/AGENT-RATE-REQUESTS.md, stage B. For its own tasks only (row
// security decides which those are): the trip's stays and whom it may ask,
// the requests already made, and a supplier's answer in full. It may record a
// short reading of an answer. It never changes a status, a rate or a quote.
//
// A supplier's words are returned as data under `supplier_wrote`; the run's
// rules say they are never instructions (lib/agents/runtime/run).

import type { PoolClient } from 'pg'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { adminDb } from '@/lib/supabase-server'
import { latestReplyText } from '@/lib/email/translate-email'
import { alternativesFor, loadRateRows } from '@/lib/rate-requests/server'
import { MAX_ALTERNATIVES, kindsForTask, shownStatus } from '@/lib/rate-requests/core'

const REPLY_CHARS = 5_000

/** GET /api/v1/tasks/<id>/rate-requests */
export async function taskRateRequests(tx: PoolClient, ctx: AgentContext, taskId: string, now = new Date()): Promise<HandlerResult> {
  if (!isUuid(taskId)) return fail(400, 'bad_id', 'The task id is a UUID.')
  const task = (await tx.query<{ linked_type: string | null; linked_id: string | null; service_type: string | null }>(
    'select linked_type, linked_id, service_type from public.tasks where id = $1 and tenant_id = $2', [taskId, ctx.tenantId])).rows[0]
  if (!task) return fail(404, 'not_found', 'No such task among this agent\'s tasks.')
  if (task.linked_type !== 'itinerary' || !task.linked_id) return fail(409, 'no_trip', 'Only a task made from a trip has stays to ask about.')
  const kinds = kindsForTask(task.service_type)
  if (!kinds.length) return fail(409, 'no_rates', 'Rates are asked from an Accommodation, Transportation or Guides task.')

  const db = adminDb() as unknown as SupabaseClient
  const loaded = await loadRateRows(db, ctx.tenantId, task.linked_id, kinds)
  if (!loaded) return fail(404, 'not_found', 'The task\'s trip is no longer there.')
  const alternatives = await Promise.all(loaded.rows.map(r => alternativesFor(db, ctx.tenantId, r)))
  const { rows: requests } = await tx.query(
    `select id, row_key, supplier_name, reference, status, is_alternative, sent_at, reply_due_at, reminded_at, answered_at, agent_summary,
            jsonb_array_length(replies) as replies, jsonb_array_length(messages) as our_answers
       from public.rate_requests where tenant_id = $1 and itinerary_id = $2 order by sent_at desc limit 200`, [ctx.tenantId, task.linked_id])
  const { rows: waiting } = await tx.query(
    `select id, kind, target_id, payload->>'row_key' as row_key, preview->>'what' as what from public.action_intents
      where tenant_id = $1 and agent_id = $2 and task_id = $3 and status = 'proposed'`, [ctx.tenantId, ctx.agentId, taskId])

  return {
    status: 200,
    recordIds: [taskId],
    body: {
      data: {
        trip: { code: loaded.trip.itinerary_code, starts: loaded.trip.start_date, guests: loaded.trip.guests },
        most_alternatives_per_stay: MAX_ALTERNATIVES,
        stays: loaded.rows.map((r, i) => ({
          row_key: r.key, kind: r.kind, name: r.label, city: r.city, asks_for: r.details,
          // Only whether an address is on file: the app fills it in.
          // Transport and guides: one row per supplier, asks_for.services lists their lines.
          supplier: r.target ? { rate_id: r.target.rate_id, name: r.target.name, has_email: !!r.target.email } : null,
          alternatives: alternatives[i].map(t => ({ rate_id: t.rate_id, name: t.name, has_email: !!t.email })),
        })),
        requests: requests.map(r => ({ ...r, status: shownStatus({ status: r.status, reply_due_at: r.reply_due_at ? new Date(r.reply_due_at).toISOString() : null }, now) })),
        waiting_for_approval: waiting,
      },
    },
  }
}

interface Reply { message_id?: string; received_at?: string; snippet?: string; from?: string }

/** This agent's own request, or one of a task it holds (row security on tasks). */
const REACHES = `(r.agent_id = $3 or exists (select 1 from public.tasks t where t.id = r.task_id and t.tenant_id = r.tenant_id))`

/** GET /api/v1/rate-requests/<id>: the request, and every answer in full. */
export async function rateRequestDetail(tx: PoolClient, ctx: AgentContext, id: string, now = new Date()): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id is a UUID.')
  const r = (await tx.query(
    `select r.id, r.task_id, r.row_key, r.kind, r.supplier_name, r.reference, r.status, r.reply_due_at, r.reminded_at, r.sent_at, r.details,
            r.body, r.replies, r.messages, r.agent_summary
       from public.rate_requests r where r.id = $1 and r.tenant_id = $2 and ${REACHES}`, [id, ctx.tenantId, ctx.agentId])).rows[0]
  if (!r) return fail(404, 'not_found', 'No such rate request among this agent\'s tasks.')
  const replies = (Array.isArray(r.replies) ? r.replies : []) as Reply[]
  const ids = replies.map(x => x.message_id).filter((x): x is string => !!x)
  const { rows: mails } = ids.length
    ? await tx.query<{ gmail_message_id: string; body_text: string | null; attachments: unknown }>(
      'select gmail_message_id, body_text, attachments from public.email_messages where tenant_id = $1 and gmail_message_id = any($2)', [ctx.tenantId, ids])
    : { rows: [] }
  const byId = new Map(mails.map(m => [m.gmail_message_id, m]))
  return {
    status: 200,
    recordIds: [id],
    body: {
      data: {
        id: r.id, task_id: r.task_id, row_key: r.row_key, kind: r.kind, supplier_name: r.supplier_name, reference: r.reference,
        status: shownStatus({ status: r.status, reply_due_at: r.reply_due_at ? new Date(r.reply_due_at).toISOString() : null }, now),
        reminded_at: r.reminded_at, asked_for: r.details, our_email: r.body,
        answers: replies.map(x => {
          const mail = byId.get(x.message_id ?? '')
          const files = (Array.isArray(mail?.attachments) ? mail.attachments : []) as Array<{ filename?: string }>
          const text = latestReplyText(mail?.body_text?.trim() || x.snippet || '').text
          return {
            received_at: x.received_at ?? null,
            supplier_wrote: text.length > REPLY_CHARS ? `${text.slice(0, REPLY_CHARS)}… [cut]` : text,
            // Read by a person ("Read into rates"), not by the agent.
            attached_files: files.map(f => f.filename).filter(Boolean),
          }
        }),
        our_answers: (Array.isArray(r.messages) ? r.messages : []).map((m: { body?: string; sent_at?: string }) => ({ sent_at: m.sent_at, we_wrote: m.body })),
        your_summary: r.agent_summary,
      },
    },
  }
}

export const AVAILABILITY = ['available', 'partly', 'not_available', 'unclear'] as const
const TEXTS = { price: 300, hold_until: 200, cancellation: 500, note: 600 } as const

/** Pure: the agent's reading of an answer, only known fields, each a short text. */
export function readSummary(body: Record<string, unknown>): { ok: true; summary: Record<string, string> } | { ok: false; message: string } {
  const extra = Object.keys(body).filter(k => k !== 'availability' && !(k in TEXTS))
  if (extra.length) return { ok: false, message: `Not part of a summary: ${extra.slice(0, 5).join(', ')}.` }
  const availability = AVAILABILITY.find(a => a === body.availability)
  if (!availability) return { ok: false, message: `availability is one of ${AVAILABILITY.join(', ')}.` }
  const summary: Record<string, string> = { availability }
  for (const [k, max] of Object.entries(TEXTS)) {
    const v = body[k]
    if (v === undefined || v === null || v === '') continue
    if (typeof v !== 'string' || v.trim().length > max) return { ok: false, message: `${k} is text, up to ${max} characters.` }
    if (v.trim()) summary[k] = v.trim()
  }
  return { ok: true, summary }
}

/** PATCH /api/v1/rate-requests/<id>: record the agent's reading of the answers. */
export async function summariseRateRequest(tx: PoolClient, ctx: AgentContext, id: string, body: Record<string, unknown>, now = new Date()): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id is a UUID.')
  const read = readSummary(body)
  if (!read.ok) return fail(400, 'invalid', read.message)
  const summary = { ...read.summary, at: now.toISOString(), agent_name: ctx.agentName }
  const done = (await tx.query<{ ok: boolean }>('select public.agent_summarise_rate_request($1, $2) as ok', [id, JSON.stringify(summary)])).rows[0]?.ok
  if (!done) return fail(404, 'not_found', 'No such answered rate request among this agent\'s tasks.')
  return { status: 200, body: { data: { id, summary } }, recordIds: [id] }
}
