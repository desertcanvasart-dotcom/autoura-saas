// ============================================
// The hotel agent's proposals: ask for a rate, remind, answer
// ============================================
// docs/plans/AGENT-RATE-REQUESTS.md, stage B. The agent says WHICH stay and
// WHICH hotel or ship; everything else (dates, guests, rooms, address,
// wording) is rebuilt here from the company's records, once when it is
// proposed and again when a person approves it. Whatever changed in between
// changes the fingerprint, and nothing is sent.
//
// The records are read with the server's client, scoped to the company in
// every query; which tasks are the agent's own is decided by row security on
// the agent's connection.

import type { PoolClient } from 'pg'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AgentContext } from './db'
import { adminDb } from '@/lib/supabase-server'
import { loadRateRows, alternativesFor } from '@/lib/rate-requests/server'
import { MAX_ALTERNATIVES, detailsProblem, longDate, makeReference, serviceList, shownStatus, type RateRequestDetails } from '@/lib/rate-requests/core'
import type { BuiltTarget, RateIntentKind } from './intents'

const no = (status: number, code: string, message: string): BuiltTarget => ({ ok: false, status, code, message })

/** The proposals' target key: one open request per hotel, per stay, per trip. */
export const stayKey = (itineraryId: string, rowKey: string) => `${itineraryId}|${rowKey}`.slice(0, 400)

const detailsPrint = (d: RateRequestDetails) => [d.check_in, d.check_out, d.nights, d.guests, d.room_details, d.meal_plan, serviceList(d.services)].map(v => String(v ?? '')).join('~')

/** Ask one hotel or ship for its rate for one stay of a trip. */
export async function rateRequestTarget(
  db: SupabaseClient, tenantId: string,
  ask: { taskId: string; itineraryId: string; rowKey: string; rateId: string; reference?: string },
): Promise<BuiltTarget> {
  const loaded = await loadRateRows(db, tenantId, ask.itineraryId)
  if (!loaded) return no(409, 'gone', 'The trip is no longer there.')
  const row = loaded.rows.find(r => r.key === ask.rowKey)
  if (!row) return no(409, 'no_stay', 'That stay is not on the trip (any more). Read the task\'s stays again.')
  const own = row.target?.rate_id === ask.rateId
  const target = own ? row.target! : (await alternativesFor(db, tenantId, row)).find(t => t.rate_id === ask.rateId)
  if (!target) return no(409, 'not_for_stay', 'That hotel or ship is not this stay\'s, nor one of its alternatives.')
  if (!target.email) return no(409, 'no_recipient', `${target.name} has no email address on file. A person has to add it.`)
  const problem = detailsProblem(row.details)
  if (problem) return no(409, 'incomplete_stay', problem)

  const { data: sent } = await db.from('rate_requests').select('id, status')
    .eq('tenant_id', tenantId).eq('itinerary_id', ask.itineraryId).eq('row_key', ask.rowKey).eq('rate_id', ask.rateId)
    .neq('status', 'cancelled').limit(1)
  if (sent?.length) return no(409, 'already_asked', `${target.name} was already asked about this stay. Use rate.remind or rate.reply.`)

  const d = row.details
  return {
    ok: true,
    target: {
      targetTable: target.rate_table,
      targetKey: stayKey(ask.itineraryId, ask.rowKey),
      payload: {
        channel: 'email', recipient: target.email, task_id: ask.taskId, itinerary_id: ask.itineraryId, trip_start: loaded.trip.start_date,
        row_key: row.key, rate_kind: row.kind, rate_table: target.rate_table, rate_id: target.rate_id, is_alternative: !own,
        supplier_id: target.supplier_id, supplier_name: target.name, details: d,
        // Kept from proposing to sending, so the email shown carries its own reference.
        reference: ask.reference ?? makeReference(),
      },
      preview: {
        what: d.services
          ? `Ask ${target.name} for availability and rates, ${d.services.length} ${row.kind === 'guide' ? 'day' : 'line'}${d.services.length === 1 ? '' : 's'} from ${longDate(d.check_in)}`
          : `Ask ${target.name} for its rate, ${longDate(d.check_in)} to ${longDate(d.check_out)}`,
        supplier_name: target.name, recipient: target.email, channel: 'email', trip: loaded.trip.itinerary_code, stay: row.label,
        is_alternative: !own, check_in: d.check_in, check_out: d.check_out, nights: d.nights, guests: d.guests, room_details: d.room_details, meal_plan: d.meal_plan,
        ...(d.services ? { lines: serviceList(d.services) } : {}),
      },
      fingerprint: ['rate', ask.itineraryId, row.key, target.rate_table, target.rate_id, target.name, target.email, detailsPrint(d)].join('|'),
    },
  }
}

export interface RequestRow {
  id: string; task_id: string | null; itinerary_id: string | null; supplier_name: string; recipient_email: string; reference: string
  status: string; reply_due_at: string | null; reminded_at: string | null; replies: unknown; messages: unknown
}
export const REQUEST_COLUMNS = 'id, task_id, itinerary_id, supplier_name, recipient_email, reference, status, reply_due_at, reminded_at, replies, messages'
const count = (v: unknown) => (Array.isArray(v) ? v.length : 0)

/** Remind a supplier that has not answered, or answer one that has. */
export async function rateFollowUpTarget(
  db: SupabaseClient, tenantId: string, kind: 'rate.remind' | 'rate.reply', requestId: string,
  words: { message: string | null; expectsAnswer: boolean }, now = new Date(),
): Promise<BuiltTarget> {
  const { data } = await db.from('rate_requests').select(REQUEST_COLUMNS).eq('id', requestId).eq('tenant_id', tenantId).maybeSingle()
  const r = data as RequestRow | null
  if (!r) return no(404, 'not_found', 'No such rate request in this company.')
  const status = shownStatus(r, now)
  if (kind === 'rate.remind') {
    if (status !== 'no_reply') return no(409, 'not_due', status === 'sent' ? `${r.supplier_name} still has time to answer (until ${r.reply_due_at}).` : `This request is ${status}: there is nothing to remind them of.`)
    if (r.reminded_at) return no(409, 'already_reminded', `${r.supplier_name} was already reminded once and did not answer. A person should call them, or ask another hotel.`)
  } else {
    if (!count(r.replies)) return no(409, 'no_answer_yet', `${r.supplier_name} has not answered yet: there is nothing to reply to.`)
    if (status === 'cancelled') return no(409, 'cancelled', 'This request was cancelled.')
  }
  return {
    ok: true,
    target: {
      targetTable: 'rate_requests',
      payload: {
        channel: 'email', recipient: r.recipient_email, request_id: r.id,
        ...(kind === 'rate.reply' ? { message: words.message, expects_answer: words.expectsAnswer } : {}),
      },
      preview: {
        what: `${kind === 'rate.remind' ? 'Remind' : 'Reply to'} ${r.supplier_name} (${r.reference})`,
        supplier_name: r.supplier_name, recipient: r.recipient_email, channel: 'email', reference: r.reference,
        ...(kind === 'rate.reply' ? { message: words.message } : {}),
      },
      // A new reply, or words already sent, make what was written out of date.
      fingerprint: [kind, r.id, r.recipient_email, r.reminded_at ? 'reminded' : '', count(r.replies), count(r.messages)].join('|'),
    },
  }
}

/** Build what an agent proposes, for its own task only. */
export async function proposedRateTarget(
  tx: PoolClient, ctx: AgentContext, kind: RateIntentKind, body: Record<string, unknown>, taskId: string | null, message: string | null,
): Promise<BuiltTarget> {
  const db = adminDb() as unknown as SupabaseClient
  const targetId = body.target_id as string
  if (kind === 'rate.request') {
    if (!taskId) return no(400, 'invalid', 'task_id is needed: a rate is asked for one of this agent\'s tasks.')
    const rowKey = typeof body.row_key === 'string' ? body.row_key : ''
    if (!rowKey) return no(400, 'invalid', 'row_key is the stay, as get_rate_requests gives it.')
    // Row security: only this agent's own tasks.
    const task = (await tx.query<{ linked_type: string | null; linked_id: string | null }>(
      'select linked_type, linked_id from public.tasks where id = $1 and tenant_id = $2', [taskId, ctx.tenantId])).rows[0]
    if (task?.linked_type !== 'itinerary' || !task.linked_id) return no(409, 'no_trip', 'Only a task made from a trip can ask for rates.')
    const built = await rateRequestTarget(db, ctx.tenantId, { taskId, itineraryId: task.linked_id, rowKey, rateId: targetId })
    if (!built.ok || !built.target.payload.is_alternative) return built
    // Alternatives already asked or waiting for approval, for this stay.
    const { data: asked } = await db.from('rate_requests').select('rate_id')
      .eq('tenant_id', ctx.tenantId).eq('itinerary_id', task.linked_id).eq('row_key', rowKey).eq('is_alternative', true).neq('status', 'cancelled')
    const { data: waiting } = await db.from('action_intents').select('target_id, payload')
      .eq('tenant_id', ctx.tenantId).eq('kind', 'rate.request').eq('status', 'proposed').eq('target_key', stayKey(task.linked_id, rowKey))
    const others = new Set([
      ...(asked ?? []).map(r => r.rate_id as string),
      ...(waiting ?? []).filter(w => (w.payload as { is_alternative?: unknown } | null)?.is_alternative === true).map(w => w.target_id as string),
    ])
    others.delete(targetId)
    if (others.size >= MAX_ALTERNATIVES) return no(409, 'enough_alternatives', `At most ${MAX_ALTERNATIVES} alternatives per stay.`)
    return built
  }

  const req = (await tx.query<{ itinerary_id: string | null }>(
    `select r.itinerary_id from public.rate_requests r
      where r.id = $1 and r.tenant_id = $2
        and (r.agent_id = $3 or exists (select 1 from public.tasks t where t.id = r.task_id and t.tenant_id = r.tenant_id))`,
    [targetId, ctx.tenantId, ctx.agentId])).rows[0]
  if (!req) return no(404, 'not_found', 'No such rate request among this agent\'s tasks.')
  if (message && req.itinerary_id) {
    const { data: trip } = await db.from('itineraries').select('client_name').eq('id', req.itinerary_id).eq('tenant_id', ctx.tenantId).maybeSingle()
    if (namesClient(message, (trip?.client_name as string | null) ?? null)) {
      return no(400, 'client_name', 'The client\'s name does not go to a hotel with a rate request. Write it without the name.')
    }
  }
  return rateFollowUpTarget(db, ctx.tenantId, kind, targetId, { message, expectsAnswer: body.expects_answer !== false })
}

/** The client's full name, or their family name, in the words for a hotel. */
export function namesClient(message: string, clientName: string | null): boolean {
  const name = (clientName ?? '').trim().replace(/\s+/g, ' ')
  if (name.length < 3) return false
  const words = ` ${message.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `
  const norm = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  const last = name.split(' ').at(-1)!
  return words.includes(norm(name)) || (name.includes(' ') && last.length >= 4 && words.includes(norm(last)))
}
