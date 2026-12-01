// ============================================
// /api/v1 writes (Phase 3) — what an agent may change, and how
// ============================================
// Every handler here runs inside withAgent's WRITE transaction: as the
// agent, under row-level security, with agent_write (and for payments and
// operations agent_manage) set by the web service after it checked the
// token's permission (migration 481). Each one validates the whole request
// before it writes anything; a refusal (4xx) rolls back to the savepoint
// withAgent took, so nothing half-done survives. Writes are stamped with the
// agent (created_by / actor_user_id / communication_drafts.agent_id), and
// recorded in the agent's activity log with the ids they touched.
//
// Deliberately NOT here: deleting anything, blocking a client, marking a
// quote "sent" without sending it, sending a message (D6 — an agent drafts,
// a person sends), creating a priced quote (that needs the pricing engine).

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { pgClient } from './pg-query'
import { parseClientWrite } from '@/lib/clients/client-fields'
import { transitionServiceBooking } from '@/lib/bookings/service-booking-transition'
import { SERVICE_BOOKING_STATUSES, type ServiceBookingStatus } from '@/lib/bookings/service-booking-states'
import { loadEmailContext, loadWhatsAppContext } from '@/lib/copilot-suggest'

type Body = Record<string, unknown>

/** What an agent may set on a client. No notes, passports, birth dates, VIP or consent flags. */
export const AGENT_CLIENT_FIELDS = [
  'first_name', 'last_name', 'email', 'phone', 'whatsapp', 'alternative_phone', 'nationality', 'preferred_language',
  'country', 'city', 'preferred_contact_method', 'best_time_to_contact', 'timezone', 'preferred_accommodation_level',
  'company_name', 'job_title', 'dietary_restrictions', 'accessibility_needs', 'special_interests', 'client_type',
] as const

function only(body: Body, allowed: readonly string[]): { ok: true } | { ok: false; result: HandlerResult } {
  const extra = Object.keys(body).filter(k => !allowed.includes(k))
  if (extra.length) return { ok: false, result: fail(400, 'unknown_field', `Not something an agent can set here: ${extra.slice(0, 5).join(', ')}.`) }
  return { ok: true }
}

const CLIENT_OUT = 'id, first_name, last_name, full_name, email, phone, whatsapp, nationality, preferred_language, status, lead_source, created_at, updated_at'

async function clientInCompany(tx: PoolClient, ctx: AgentContext, id: string): Promise<{ id: string; status: string | null } | null> {
  if (!isUuid(id)) return null
  const { rows } = await tx.query<{ id: string; status: string | null }>('select id, status from public.clients where id = $1 and tenant_id = $2', [id, ctx.tenantId])
  return rows[0] ?? null
}

// ---------- leads:write ----------

/** POST /api/v1/leads — a new lead. Refused (409, with the id) if the email or phone is already a client. */
export async function createLead(tx: PoolClient, ctx: AgentContext, body: Body): Promise<HandlerResult> {
  const allowed = only(body, [...AGENT_CLIENT_FIELDS, 'lead_source', 'note'])
  if (!allowed.ok) return allowed.result
  const { note, ...fields } = body
  const parsed = parseClientWrite(fields, 'create')
  if ('error' in parsed) return fail(400, 'invalid', parsed.error)
  if (note !== undefined && (typeof note !== 'string' || note.length > 5000)) return fail(400, 'invalid', 'note is text, up to 5000 characters.')
  const d = parsed.data as Record<string, unknown>

  for (const [col, v] of [['email', d.email], ['phone', d.phone], ['whatsapp', d.whatsapp]] as const) {
    if (!v) continue
    const { rows } = await tx.query<{ id: string }>(`select id from public.clients where tenant_id = $1 and lower(${col}) = lower($2) limit 1`, [ctx.tenantId, v])
    if (rows[0]) return { status: 409, body: { error: { code: 'already_a_client', message: `A client with this ${col} already exists.`, client_id: rows[0].id } } }
  }

  const row: Record<string, unknown> = {
    ...d, tenant_id: ctx.tenantId, status: 'lead', client_type: d.client_type ?? 'individual', client_source: 'direct',
    full_name: [d.first_name, d.last_name].filter(Boolean).join(' '), created_by: ctx.agentId,
  }
  const cols = Object.keys(row)
  const { rows } = await tx.query(
    `insert into public.clients (${cols.map(c => `"${c}"`).join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning ${CLIENT_OUT}`,
    cols.map(c => row[c]),
  )
  const client = rows[0]
  if (typeof note === 'string' && note.trim()) {
    await tx.query(`insert into public.client_notes (tenant_id, client_id, note_text, note_type, is_internal, created_by) values ($1, $2, $3, 'general', true, $4)`,
      [ctx.tenantId, client.id, note.trim(), ctx.agentId])
  }
  return { status: 201, body: { data: client }, recordIds: [client.id] }
}

export const NOTE_TYPES = ['general', 'call', 'email', 'meeting', 'complaint', 'praise'] as const

/** POST /api/v1/leads/<id>/notes — an internal note on any client of the company. */
export async function addNote(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, ['note', 'note_type'])
  if (!allowed.ok) return allowed.result
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  if (!note || note.length > 5000) return fail(400, 'invalid', 'note is required, up to 5000 characters.')
  const type = body.note_type === undefined ? 'general' : body.note_type
  if (!NOTE_TYPES.includes(type as never)) return fail(400, 'invalid', `note_type is one of ${NOTE_TYPES.join(', ')}.`)
  if (!(await clientInCompany(tx, ctx, id))) return fail(404, 'not_found', 'No such client in this company.')
  const { rows } = await tx.query(
    `insert into public.client_notes (tenant_id, client_id, note_text, note_type, is_internal, created_by)
     values ($1, $2, $3, $4, true, $5) returning id, client_id, note_text, note_type, created_at`,
    [ctx.tenantId, id, note, type, ctx.agentId],
  )
  return { status: 201, body: { data: rows[0] }, recordIds: [id, rows[0].id] }
}

/** Stages an agent may set. Never 'blocked', and never out of 'blocked' — that's a person's call. */
export const AGENT_STAGES = ['lead', 'active', 'inactive'] as const

/** POST /api/v1/leads/<id>/stage {stage} */
export async function setStage(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, ['stage'])
  if (!allowed.ok) return allowed.result
  if (!AGENT_STAGES.includes(body.stage as never)) return fail(400, 'invalid', `stage is one of ${AGENT_STAGES.join(', ')}.`)
  const client = await clientInCompany(tx, ctx, id)
  if (!client) return fail(404, 'not_found', 'No such client in this company.')
  if (['blocked', 'blacklisted'].includes(String(client.status ?? '').toLowerCase())) return fail(409, 'blocked', 'This client is blocked; only a person can change that.')
  const { rows } = await tx.query(`update public.clients set status = $1, updated_at = now() where id = $2 and tenant_id = $3 returning ${CLIENT_OUT}`, [body.stage, id, ctx.tenantId])
  return { status: 200, body: { data: rows[0] }, recordIds: [id] }
}

// ---------- clients:write ----------

/** PATCH /api/v1/clients/<id> — contact details and preferences. */
export async function updateClient(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, AGENT_CLIENT_FIELDS)
  if (!allowed.ok) return allowed.result
  if (!Object.keys(body).length) return fail(400, 'invalid', 'Nothing to change.')
  const parsed = parseClientWrite(body, 'update')
  if ('error' in parsed) return fail(400, 'invalid', parsed.error)
  if (!(await clientInCompany(tx, ctx, id))) return fail(404, 'not_found', 'No such client in this company.')
  const d = parsed.data as Record<string, unknown>
  const cols = Object.keys(d)
  const { rows } = await tx.query(
    `update public.clients set ${cols.map((c, i) => `"${c}" = $${i + 1}`).join(', ')}, updated_at = now()
      where id = $${cols.length + 1} and tenant_id = $${cols.length + 2} returning ${CLIENT_OUT}`,
    [...cols.map(c => d[c]), id, ctx.tenantId],
  )
  return { status: 200, body: { data: rows[0] }, recordIds: [id] }
}

// ---------- quotes:write ----------

/** What an agent may set a quote to, and from where. 'sent' only happens by sending it. */
export const AGENT_QUOTE_MOVES: Record<'expired' | 'rejected', readonly string[]> = {
  expired: ['draft', 'sent', 'viewed'],
  rejected: ['sent', 'viewed'],
}

/** POST /api/v1/quotes/<id>/status {status: expired | rejected} */
export async function setQuoteStatus(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, ['status'])
  if (!allowed.ok) return allowed.result
  const to = body.status as keyof typeof AGENT_QUOTE_MOVES
  if (!(to in AGENT_QUOTE_MOVES)) return fail(400, 'invalid', 'status is expired or rejected. A quote becomes "sent" only by sending it, and "accepted" only by the customer or a person.')
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id must be a UUID.')
  for (const table of ['b2c_quotes', 'b2b_quotes'] as const) {
    const { rows } = await tx.query<{ status: string }>(`select status from public.${table} where id = $1 and tenant_id = $2 for update`, [id, ctx.tenantId])
    if (!rows[0]) continue
    if (!AGENT_QUOTE_MOVES[to].includes(rows[0].status)) return fail(409, 'not_allowed', `A ${rows[0].status} quote can't be marked ${to}.`)
    const out = await tx.query(
      `update public.${table} set status = $1, updated_at = now(), last_modified_by = $2, last_modified_at = now()
        where id = $3 and tenant_id = $4 returning id, quote_number, status, updated_at`,
      [to, ctx.agentId, id, ctx.tenantId],
    )
    return { status: 200, body: { data: { ...out.rows[0], quote_type: table === 'b2c_quotes' ? 'b2c' : 'b2b' } }, recordIds: [id] }
  }
  return fail(404, 'not_found', 'No such quote in this company.')
}

// ---------- operations:write ----------

/** POST /api/v1/bookings/<booking>/services/<service>/transition {to, note?} — through the app's own transition. */
export async function transitionService(tx: PoolClient, ctx: AgentContext, bookingId: string, serviceId: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, ['to', 'note'])
  if (!allowed.ok) return allowed.result
  if (!isUuid(bookingId) || !isUuid(serviceId)) return fail(400, 'bad_id', 'Booking and service ids are UUIDs.')
  if (!SERVICE_BOOKING_STATUSES.includes(body.to as ServiceBookingStatus)) return fail(400, 'invalid', `to is one of ${SERVICE_BOOKING_STATUSES.join(', ')}.`)
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 1000)) return fail(400, 'invalid', 'note is text, up to 1000 characters.')
  const r = await transitionServiceBooking(pgClient(tx) as never, ctx.tenantId, {
    id: serviceId, bookingId, to: body.to as ServiceBookingStatus,
    actor: 'operator', channel: 'system', actorUserId: ctx.agentId, actorLabel: `${ctx.agentName} (AI agent)`,
    note: typeof body.note === 'string' ? body.note : null,
  })
  if (!r.ok) return fail(r.status, r.status === 404 ? 'not_found' : r.status === 409 ? 'conflict' : 'invalid', r.error)
  const row = r.row as Record<string, unknown>
  return {
    status: 200,
    body: { data: { id: row.id, booking_id: row.booking_id, status: row.status, service_description: row.service_description, service_date: row.service_date, updated_at: row.updated_at } },
    recordIds: [serviceId, bookingId],
  }
}

// ---------- payments:write ----------

export const PAYMENT_TYPES = ['deposit', 'installment', 'balance', 'full_payment', 'refund', 'penalty'] as const

/** POST /api/v1/bookings/<id>/payments — in the booking's currency, through the app's own payment function. */
export async function recordPayment(tx: PoolClient, ctx: AgentContext, bookingId: string, body: Body): Promise<HandlerResult> {
  const allowed = only(body, ['amount', 'payment_type', 'payment_method', 'payment_date', 'reference', 'notes'])
  if (!allowed.ok) return allowed.result
  if (!isUuid(bookingId)) return fail(400, 'bad_id', 'The booking id is a UUID.')
  const amount = Number(body.amount)
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) return fail(400, 'invalid', 'amount is a positive number, in the booking\'s currency.')
  const type = body.payment_type ?? 'deposit'
  if (!PAYMENT_TYPES.includes(type as never)) return fail(400, 'invalid', `payment_type is one of ${PAYMENT_TYPES.join(', ')}.`)
  const date = body.payment_date ?? new Date().toISOString().slice(0, 10)
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, 'invalid', 'payment_date is YYYY-MM-DD.')
  for (const k of ['payment_method', 'reference', 'notes'] as const) {
    if (body[k] !== undefined && body[k] !== null && (typeof body[k] !== 'string' || (body[k] as string).length > 500)) return fail(400, 'invalid', `${k} is text, up to 500 characters.`)
  }
  try {
    await tx.query('savepoint agent_payment')
    const { rows } = await tx.query(
      'select * from agent_record_booking_payment($1, $2, $3, $4, $5::date, $6, $7)',
      [bookingId, amount, type, body.payment_method ?? null, date, body.reference ?? null, body.notes ?? null],
    )
    await tx.query('release savepoint agent_payment')
    return { status: 201, body: { data: rows[0] }, recordIds: [bookingId, rows[0]?.payment_id].filter(Boolean) }
  } catch (e) {
    await tx.query('rollback to savepoint agent_payment')
    const err = e as { code?: string; message?: string }
    if (err.code === '23514') return fail(409, 'not_allowed', err.message ?? 'The payment was refused.')
    if (/not found/i.test(err.message ?? '')) return fail(404, 'not_found', 'No such booking in this company.')
    throw e
  }
}

// ---------- messages:draft ----------

/** POST /api/v1/conversations/<id>/drafts {body, subject?} — into the Copilot queue, "Drafted by <agent>". */
export async function draftReply(tx: PoolClient, ctx: AgentContext, conversationId: string, body: Body): Promise<HandlerResult> {
  const agentName = ctx.agentName
  const allowed = only(body, ['body', 'subject'])
  if (!allowed.ok) return allowed.result
  const text = typeof body.body === 'string' ? body.body.trim() : ''
  if (!text || text.length > 4000) return fail(400, 'invalid', 'body is required, up to 4000 characters.')
  if (body.subject !== undefined && (typeof body.subject !== 'string' || body.subject.length > 200)) return fail(400, 'invalid', 'subject is text, up to 200 characters.')
  if (!isUuid(conversationId)) return fail(400, 'bad_id', 'The conversation id is a UUID.')

  const { rows } = await tx.query<{ id: string; whatsapp_conversation_id: string | null; contact_email: string | null }>(
    'select id, whatsapp_conversation_id, contact_email from public.unified_conversations where id = $1 and tenant_id = $2', [conversationId, ctx.tenantId])
  const conv = rows[0]
  if (!conv) return fail(404, 'not_found', 'No such conversation in this company.')

  // WhatsApp when the conversation has a WhatsApp thread, else email — the
  // same thread and inbox rows Copilot's own drafts use.
  const channel: 'whatsapp' | 'email' = conv.whatsapp_conversation_id ? 'whatsapp' : 'email'
  const db = pgClient(tx) as never
  const loaded = channel === 'whatsapp'
    ? await loadWhatsAppContext(db, ctx.tenantId, conv.whatsapp_conversation_id!)
    : await loadEmailContext(db, ctx.tenantId, conv.id)
  if (!loaded.ok) return fail(409, 'nothing_to_reply_to', loaded.error)

  const draft = await tx.query(
    `insert into public.communication_drafts
       (tenant_id, thread_id, inbox_message_id, draft_body, ai_model, ai_flags, context_used, status, send_channel, agent_id, agent_name)
     values ($1, $2, $3, $4, 'agent', $5, $6, 'pending', $7, $8, $9)
     returning id, thread_id, status, send_channel, created_at`,
    [ctx.tenantId, loaded.threadId, loaded.inboxId, text,
      JSON.stringify({ subject: channel === 'email' ? (body.subject ?? loaded.threadSubject ?? null) : null, source: 'agent' }),
      JSON.stringify({ message_count: loaded.messages.length, source: 'agent' }),
      channel, ctx.agentId, agentName],
  )
  await tx.query(`update public.communication_inbox set status = 'draft_ready' where id = $1`, [loaded.inboxId])
  await tx.query(`update public.communication_threads set last_draft_at = now() where id = $1`, [loaded.threadId])
  return { status: 201, body: { data: { ...draft.rows[0], conversation_id: conv.id, drafted_by: agentName } }, recordIds: [conv.id, draft.rows[0].id] }
}
