// ============================================
// /api/v1/intents — an agent PROPOSES; a person approves (Approvals)
// ============================================
// docs/integrations/APPROVAL-QUEUE.md, migration 487. An agent never sends
// to a customer or supplier itself (D6). It proposes one of a few named
// actions on a record of its company; the proposal waits in Approvals with a
// preview; a person approves (the app then runs exactly the stored payload,
// as that person), switches the channel, or rejects it.
//
// Everything here is checked in code against the record and the token's
// permissions — never the agent's reasoning, which is stored as `reason` and
// shown to the approver as the agent's own words. The recipient is always
// the record's own (the client, partner or supplier on file); an agent
// cannot name one.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import type { AgentScope } from './scopes'
import { fail } from './http'
import { isUuid } from './queries'
import { isSendParts, SEND_PARTS } from '@/lib/quotes/send-parts'
import { missingStayPrices, quoteCompleteness } from '@/lib/pricing/quote-completeness'
import { ASKABLE_STATUSES, normalizeStatus } from '@/lib/bookings/service-booking-states'
import { lineService, lineSupplier } from '@/lib/bookings/service-label'
import { whatsappRecipient } from '@/lib/communication-utils'
import { proposedRateTarget } from './rate-intents'
import { adminDb } from '@/lib/supabase-server'
import { followUpTarget } from '@/lib/whatsapp/follow-up'
import { FOLLOW_UP_LANGUAGES, isFollowUpLanguage, type FollowUpLanguage } from '@/lib/whatsapp-templates'
import { proposedPastClientTarget } from './past-client'

type Body = Record<string, unknown>

export const INTENT_KINDS = {
  'quote.send': { scope: 'quotes:propose', channels: ['email', 'whatsapp'] },
  'supplier.request': { scope: 'suppliers:propose', channels: ['email', 'whatsapp'] },
  // The hotel agent (docs/plans/AGENT-RATE-REQUESTS.md, migration 533). Email only.
  'rate.request': { scope: 'suppliers:propose', channels: ['email'] },
  'rate.remind': { scope: 'suppliers:propose', channels: ['email'] },
  'rate.reply': { scope: 'suppliers:propose', channels: ['email'] },
  'supplier.message': { scope: 'suppliers:propose', channels: ['email'] },
  'supplier.cancel': { scope: 'suppliers:propose', channels: ['email'] },
  // The company's approved WhatsApp follow-up (docs/plans/ENQUIRY-AGENT.md, migration 538).
  'whatsapp.follow_up': { scope: 'messages:draft', channels: ['whatsapp'] },
  // One personal email to a past client, in the agent's words (docs/plans/PAST-CLIENT-AGENT.md, migration 545).
  'client.past_trip': { scope: 'messages:draft', channels: ['email'] },
} as const satisfies Record<string, { scope: AgentScope; channels: readonly string[] }>
export type IntentKind = keyof typeof INTENT_KINDS
export type IntentChannel = 'email' | 'whatsapp'
export type RateIntentKind = 'rate.request' | 'rate.remind' | 'rate.reply'
export type LineNoticeKind = 'supplier.message' | 'supplier.cancel'

export const isRateKind = (k: string): k is RateIntentKind => k === 'rate.request' || k === 'rate.remind' || k === 'rate.reply'
export const isLineNotice = (k: string): k is LineNoticeKind => k === 'supplier.message' || k === 'supplier.cancel'
/** The agent wrote the words: the approver may change them before they go. */
export const hasMessage = (k: string): boolean => k === 'rate.reply' || k === 'supplier.message' || k === 'client.past_trip'

/** What building a proposal gives: the target, or why it can't be proposed (or approved). */
export type BuiltTarget = { ok: true; target: IntentTarget } | { ok: false; status: number; code: string; message: string }

export const MAX_MESSAGE = 3000
/** Words for a supplier: plain text of a sensible length, no template braces left in. */
export function cleanMessage(v: unknown): { ok: true; message: string } | { ok: false; message: string } {
  const text = typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim() : ''
  if (!text) return { ok: false, message: 'message is the text of the email.' }
  if (text.length > MAX_MESSAGE) return { ok: false, message: `message is up to ${MAX_MESSAGE} characters.` }
  if (/\{\{|\}\}/.test(text)) return { ok: false, message: 'message still has {{…}} in it: write the words themselves.' }
  return { ok: true, message: text }
}

/** Every permission that can propose something (the routes accept any one). */
export const PROPOSE_SCOPES = [...new Set(Object.values(INTENT_KINDS).map(k => k.scope))] as AgentScope[]

/** Open proposals a company may have at once: a runaway agent can't bury the queue. */
export const MAX_OPEN_PER_COMPANY = 50
/** Quote statuses that can be sent (or sent again). */
export const SENDABLE_QUOTE_STATUSES = ['draft', 'sent', 'viewed'] as const

export function isIntentKind(v: unknown): v is IntentKind {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(INTENT_KINDS, v)
}

/** What the approver is shown, and what will run. Pure, so the approval route can rebuild and compare. */
export interface IntentTarget {
  targetTable: 'b2c_quotes' | 'b2b_quotes' | 'booking_supplier_status' | 'accommodation_rates' | 'nile_cruises' | 'rate_requests' | 'whatsapp_conversations' | 'suppliers' | 'clients'
  /** Which stay of which trip, when one record can be asked more than once (rate.request). */
  targetKey?: string
  payload: Record<string, unknown>
  preview: Record<string, unknown>
  fingerprint: string
}

// ---------- fingerprints ----------
// A proposal remembers its record's state; approving re-reads the record
// (through Supabase, not the agent's connection) and compares. Times and
// money come back formatted differently by the two, so both are normalised.

/** A timestamp as epoch seconds plus microseconds: '2026-12-01 10:00:00.5+00' and '2026-12-01T10:00:00.5+00:00' agree. */
export function fpTime(s: string | null | undefined): string {
  if (!s) return ''
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d(?::?\d\d)?)?$/.exec(s.trim())
  if (!m) return s
  let tz = m[4] ?? 'Z'
  if (tz !== 'Z') tz = tz.length === 3 ? `${tz}:00` : tz.length === 5 ? `${tz.slice(0, 3)}:${tz.slice(3)}` : tz
  const secs = Date.parse(`${m[1]}T${m[2]}${tz}`) / 1000
  return Number.isNaN(secs) ? s : `${secs}.${(m[3] ?? '').padEnd(6, '0').slice(0, 6)}`
}

/** A money amount whatever its form: '1200.00', 1200 and '1200' agree. */
export function fpMoney(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === '') return ''
  const n = Number(v)
  return Number.isFinite(n) ? String(n) : String(v)
}

// ---------- quotes ----------

export interface QuoteSnapshot {
  table: 'b2c_quotes' | 'b2b_quotes'
  id: string
  quote_number: string | null
  status: string | null
  updated_at: string | null
  selling_price: number | string | null
  currency: string | null
  trip_name: string | null
  services_snapshot: unknown
  recipient_name: string | null
  email: string | null
  phone: string | null
}

export function quoteTarget(q: QuoteSnapshot, channel: IntentChannel): { ok: true; target: IntentTarget } | { ok: false; status: number; code: string; message: string } {
  const status = (q.status ?? '').toLowerCase()
  if (!(SENDABLE_QUOTE_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, status: 409, code: 'not_sendable', message: `A ${status || 'blank'} quote can't be sent.` }
  }
  const recipient = channel === 'email' ? q.email?.trim() || null : q.phone?.trim() || null
  if (!recipient) {
    const who = q.table === 'b2b_quotes' ? 'partner' : 'client'
    return { ok: false, status: 409, code: 'no_recipient', message: `The quote's ${who} has no ${channel === 'email' ? 'email address' : 'phone number'} on file.` }
  }
  const completeness = quoteCompleteness(q.services_snapshot)
  const missing = missingStayPrices(completeness.gaps)
  const quoteType = q.table === 'b2b_quotes' ? 'b2b' : 'b2c'
  return {
    ok: true,
    target: {
      targetTable: q.table,
      payload: { quote_type: quoteType, quote_id: q.id, channel, recipient },
      preview: {
        what: `Send quote ${q.quote_number ?? ''} by ${channel === 'email' ? 'email' : 'WhatsApp'}`.replace('  ', ' '),
        quote_number: q.quote_number, quote_type: quoteType, trip_name: q.trip_name,
        recipient_name: q.recipient_name, recipient, channel,
        selling_price: q.selling_price === null ? null : Number(q.selling_price), currency: q.currency,
        complete: completeness.complete, unpriced_services: completeness.gaps.length,
        ...(missing ? { missing_stay: missing } : {}),
      },
      fingerprint: ['quote', q.table, status, fpTime(q.updated_at), fpMoney(q.selling_price), q.currency ?? '', recipient].join('|'),
    },
  }
}

export async function loadQuote(tx: PoolClient, tenantId: string, id: string): Promise<QuoteSnapshot | null> {
  const b2c = (await tx.query(
    `select q.id, q.quote_number, q.status, q.updated_at::text, q.selling_price, q.currency, i.trip_name,
            c.full_name as recipient_name, c.email, c.phone
       from public.b2c_quotes q
       left join public.clients c on c.id = q.client_id and c.tenant_id = q.tenant_id
       left join public.itineraries i on i.id = q.itinerary_id and i.tenant_id = q.tenant_id
      where q.id = $1 and q.tenant_id = $2`, [id, tenantId])).rows[0]
  if (b2c) return { ...b2c, table: 'b2c_quotes', services_snapshot: undefined }
  const b2b = (await tx.query(
    `select q.id, q.quote_number, q.status, q.updated_at::text, q.selling_price, q.currency,
            coalesce(q.trip_name, i.trip_name) as trip_name, q.services_snapshot,
            coalesce(nullif(p.contact_name, ''), p.company_name) as recipient_name, p.email, p.phone
       from public.b2b_quotes q
       left join public.b2b_partners p on p.id = q.partner_id and p.tenant_id = q.tenant_id
       left join public.itineraries i on i.id = q.itinerary_id and i.tenant_id = q.tenant_id
      where q.id = $1 and q.tenant_id = $2`, [id, tenantId])).rows[0]
  return b2b ? { ...b2b, table: 'b2b_quotes' } : null
}

// ---------- supplier requests ----------

export interface LineSnapshot {
  id: string
  booking_id: string
  status: string | null
  resource_kind: string | null
  updated_at: string | null
  supplier_id: string | null
  supplier_name: string | null
  supplier_type: string | null
  service_description: string | null
  service_date: string | null
  service_time: string | null
  /** The supplier's own email / phone (or the line's), as the request route picks them. */
  email: string | null
  phone_raw: string | null
  operating_country: string | null
  /** When it was asked: only a supplier that was asked is told it is not needed. */
  requested_at?: string | null
}

export function lineTarget(l: LineSnapshot, channel: IntentChannel): { ok: true; target: IntentTarget } | { ok: false; status: number; code: string; message: string } {
  if (l.resource_kind === 'own') return { ok: false, status: 409, code: 'own_team', message: 'This line is covered by your own team: there is no supplier to ask.' }
  const supplierName = lineSupplier(l)
  if (!l.supplier_id && !supplierName) return { ok: false, status: 409, code: 'no_supplier', message: 'Nobody is chosen to cover this line yet.' }
  const status = normalizeStatus(l.status)
  if (!ASKABLE_STATUSES.includes(status)) return { ok: false, status: 409, code: 'answered', message: `This line is ${status}: there is nothing to ask.` }
  let recipient: string | null
  if (channel === 'email') {
    recipient = l.email?.trim() || null
    if (!recipient) return { ok: false, status: 409, code: 'no_recipient', message: 'The supplier has no email address on file.' }
  } else {
    const wa = whatsappRecipient(l.phone_raw, l.operating_country)
    recipient = wa.phone
    if (!recipient) return { ok: false, status: 409, code: 'no_recipient', message: wa.warning ?? 'The supplier has no WhatsApp number on file.' }
  }
  const reminder = status === 'requested'
  const service = lineService(l)
  return {
    ok: true,
    target: {
      targetTable: 'booking_supplier_status',
      payload: { booking_id: l.booking_id, line_id: l.id, channel, recipient, reminder },
      preview: {
        what: `${reminder ? 'Remind' : 'Ask'} ${supplierName ?? 'the supplier'} about ${service} by ${channel === 'email' ? 'email' : 'WhatsApp'}`,
        supplier_name: supplierName, service, service_date: l.service_date, service_time: l.service_time,
        booking_id: l.booking_id, recipient, channel, reminder,
        // WhatsApp to a supplier goes from your own phone, as today: approving opens it ready to send.
        sends: channel === 'email' ? 'on approval' : 'from the approver\'s WhatsApp',
      },
      fingerprint: ['line', status, l.supplier_id ?? '', l.service_date ?? '', l.service_time ?? '', fpTime(l.updated_at), recipient].join('|'),
    },
  }
}

/** An email about a service already on a booking: the agent's own words, or "no longer needed". */
export function lineNoticeTarget(kind: LineNoticeKind, l: LineSnapshot, message: string | null): BuiltTarget {
  if (l.resource_kind === 'own') return { ok: false, status: 409, code: 'own_team', message: 'This line is covered by your own team: there is no supplier to write to.' }
  const supplierName = lineSupplier(l)
  if (!l.supplier_id && !supplierName) return { ok: false, status: 409, code: 'no_supplier', message: 'Nobody is chosen to cover this line yet.' }
  const status = normalizeStatus(l.status)
  if (kind === 'supplier.cancel' && (status !== 'cancelled' || !l.requested_at)) {
    return { ok: false, status: 409, code: 'not_cancelled', message: 'Only a line that was asked and is now Not needed has a supplier to tell. A person cancels the line first.' }
  }
  const recipient = l.email?.trim() || null
  if (!recipient) return { ok: false, status: 409, code: 'no_recipient', message: 'The supplier has no email address on file.' }
  const service = lineService(l)
  return {
    ok: true,
    target: {
      targetTable: 'booking_supplier_status',
      payload: { booking_id: l.booking_id, line_id: l.id, channel: 'email', recipient, ...(message ? { message } : {}) },
      preview: {
        what: kind === 'supplier.cancel' ? `Tell ${supplierName ?? 'the supplier'} that ${service} is no longer needed` : `Write to ${supplierName ?? 'the supplier'} about ${service}`,
        supplier_name: supplierName, service, service_date: l.service_date, service_time: l.service_time, booking_id: l.booking_id, recipient, channel: 'email',
        ...(message ? { message } : {}),
      },
      fingerprint: ['notice', kind, status, l.supplier_id ?? '', l.service_date ?? '', l.service_time ?? '', fpTime(l.updated_at), recipient].join('|'),
    },
  }
}

export async function loadLine(tx: PoolClient, tenantId: string, id: string): Promise<LineSnapshot | null> {
  const row = (await tx.query(
    `select l.id, l.booking_id, l.status, l.resource_kind, l.updated_at::text, l.supplier_id, l.supplier_name, l.supplier_type,
            l.service_description, l.service_date::text, l.service_time::text, l.requested_at::text,
            coalesce(nullif(trim(s.email), ''), nullif(trim(s.contact_email), ''), nullif(trim(l.contact_email), '')) as email,
            coalesce(nullif(trim(s.whatsapp), ''), nullif(trim(s.phone), ''), nullif(trim(s.contact_phone), ''), nullif(trim(l.contact_phone), '')) as phone_raw,
            t.operating_country
       from public.booking_supplier_status l
       left join public.suppliers s on s.id = l.supplier_id and s.tenant_id = l.tenant_id
       left join public.tenants t on t.id = l.tenant_id
      where l.id = $1 and l.tenant_id = $2`, [id, tenantId])).rows[0]
  return (row as LineSnapshot | undefined) ?? null
}

// ---------- handlers ----------

const OUT = 'id, kind, target_table, target_id, task_id, status, preview, reason, decision_note, decided_at, executed_at, error, expires_at, created_at, updated_at'

/** POST /api/v1/intents {kind, target_id, channel, reason?, task_id?, parts?, row_key?, message?, subject?, expects_answer?, language?} */
export async function proposeIntent(tx: PoolClient, ctx: AgentContext, body: Body): Promise<HandlerResult> {
  const extra = Object.keys(body).filter(k => !['kind', 'target_id', 'channel', 'reason', 'task_id', 'parts', 'row_key', 'message', 'subject', 'expects_answer', 'language'].includes(k))
  if (extra.length) return fail(400, 'unknown_field', `Not something an agent can set here: ${extra.slice(0, 5).join(', ')}. The recipient is always the one on file.`)
  if (!isIntentKind(body.kind)) return fail(400, 'invalid', `kind is one of ${Object.keys(INTENT_KINDS).join(', ')}.`)
  const kind = body.kind
  const def = INTENT_KINDS[kind]
  if (!ctx.scopes.includes(def.scope)) return fail(403, 'missing_scope', `Proposing ${kind} needs the ${def.scope} permission.`)
  if (!isUuid(body.target_id)) return fail(400, 'invalid', 'target_id is the id of the record the proposal is about.')
  const channel = body.channel ?? (def.channels.length === 1 ? def.channels[0] : undefined)
  if (!(def.channels as readonly unknown[]).includes(channel)) return fail(400, 'invalid', `channel is ${def.channels.join(' or ')}.`)
  if (body.reason !== undefined && body.reason !== null && (typeof body.reason !== 'string' || body.reason.length > 500)) {
    return fail(400, 'invalid', 'reason is text, up to 500 characters.')
  }
  const reason = typeof body.reason === 'string' ? body.reason.trim() || null : null
  if (body.task_id !== undefined && body.task_id !== null && !isUuid(body.task_id)) return fail(400, 'invalid', 'task_id is the id of one of this agent\'s tasks.')
  const taskId = typeof body.task_id === 'string' ? body.task_id : null
  if (taskId) {
    // Row security returns only this agent's own tasks (migration 490); the
    // action_intents_task_guard trigger checks it again on insert.
    const own = await tx.query('select 1 from public.tasks where id = $1 and tenant_id = $2', [taskId, ctx.tenantId])
    if (!own.rows[0]) return fail(404, 'task_not_found', 'No such task among this agent\'s tasks.')
  }

  // The words, for the kinds the agent writes itself.
  let message: string | null = null
  if (hasMessage(kind)) {
    const m = cleanMessage(body.message)
    if (!m.ok) return fail(400, 'invalid', m.message)
    message = m.message
  } else if (body.message !== undefined && body.message !== null) {
    return fail(400, 'invalid', `${kind} uses the company's own wording: message is for rate.reply, supplier.message and client.past_trip.`)
  }
  if (kind !== 'client.past_trip' && body.subject !== undefined && body.subject !== null) return fail(400, 'invalid', 'subject is for client.past_trip only.')
  if (kind !== 'rate.request' && body.row_key !== undefined && body.row_key !== null) return fail(400, 'invalid', 'row_key is for rate.request only.')
  if (body.expects_answer !== undefined && body.expects_answer !== null && (kind !== 'rate.reply' || typeof body.expects_answer !== 'boolean')) {
    return fail(400, 'invalid', 'expects_answer is true or false, for rate.reply only.')
  }

  if (kind === 'whatsapp.follow_up' ? !isFollowUpLanguage(body.language) : body.language !== undefined && body.language !== null) {
    return fail(400, 'invalid', `language is for whatsapp.follow_up, and is one of ${FOLLOW_UP_LANGUAGES.join(', ')}.`)
  }

  await tx.query('select public.action_intents_expire_due()')

  let built: BuiltTarget
  if (kind === 'quote.send') {
    const q = await loadQuote(tx, ctx.tenantId, body.target_id)
    if (!q) return fail(404, 'not_found', 'No such quote in this company.')
    built = quoteTarget(q, channel as IntentChannel)
  } else if (kind === 'whatsapp.follow_up') {
    const seen = (await tx.query('select 1 from public.whatsapp_conversations where id = $1 and tenant_id = $2', [body.target_id, ctx.tenantId])).rows[0]
    if (!seen) return fail(404, 'not_found', 'No such WhatsApp conversation in this company.')
    built = await followUpTarget(adminDb() as never, ctx.tenantId, body.target_id, body.language as FollowUpLanguage)
  } else if (kind === 'client.past_trip') {
    built = await proposedPastClientTarget(tx, ctx, body.target_id, body.subject, message as string, taskId)
  } else if (isRateKind(kind)) {
    built = await proposedRateTarget(tx, ctx, kind, body, taskId, message)
  } else {
    const l = await loadLine(tx, ctx.tenantId, body.target_id)
    if (!l) return fail(404, 'not_found', 'No such service line in this company.')
    built = isLineNotice(kind) ? lineNoticeTarget(kind, l, message) : lineTarget(l, channel as IntentChannel)
  }
  if (!built.ok) return fail(built.status, built.code, built.message)

  // A quote send may say what goes (lib/quotes/send-parts): the web page, the
  // PDF or both. Left out, the approved channel's default applies when it
  // runs (lib/approvals/decide.ts). The page is for client quotes only.
  if (body.parts !== undefined && body.parts !== null) {
    if (kind !== 'quote.send') return fail(400, 'invalid', 'parts is for quote.send only.')
    if (!isSendParts(body.parts)) return fail(400, 'invalid', `parts is one of ${SEND_PARTS.join(', ')}.`)
    if (body.parts !== 'pdf' && built.target.payload.quote_type !== 'b2c') return fail(400, 'invalid', 'The quote web page is for client quotes only: parts is pdf.')
    built.target.payload.parts = body.parts
    built.target.preview.parts = body.parts
  }

  const open = (await tx.query<{ id: string; agent_id: string | null }>(
    `select id, agent_id from public.action_intents where tenant_id = $1 and kind = $2 and target_id = $3 and target_key = $4 and status = 'proposed'`,
    [ctx.tenantId, kind, body.target_id, built.target.targetKey ?? ''])).rows[0]
  if (open) {
    return { status: 409, body: { error: { code: 'already_proposed', message: 'This is already waiting for approval.', intent_id: open.agent_id === ctx.agentId ? open.id : null } } }
  }
  const count = (await tx.query<{ n: number }>(
    `select count(*)::int as n from public.action_intents where tenant_id = $1 and status = 'proposed'`, [ctx.tenantId])).rows[0]?.n ?? 0
  if (count >= MAX_OPEN_PER_COMPANY) return fail(429, 'queue_full', `${MAX_OPEN_PER_COMPANY} proposals are already waiting for approval in this company.`)

  const t = built.target
  const { rows } = await tx.query(
    `insert into public.action_intents (tenant_id, agent_id, agent_name, kind, target_table, target_id, payload, preview, target_fingerprint, reason, task_id, target_key)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) returning ${OUT}`,
    [ctx.tenantId, ctx.agentId, ctx.agentName, kind, t.targetTable, body.target_id, JSON.stringify(t.payload), JSON.stringify(t.preview), t.fingerprint, reason, taskId, t.targetKey ?? ''],
  )
  return { status: 201, body: { data: rows[0] }, recordIds: [rows[0].id, body.target_id] }
}

export const INTENT_STATUSES = ['proposed', 'approved', 'executed', 'failed', 'rejected', 'expired', 'cancelled'] as const

/** GET /api/v1/intents?status=&limit= — this agent's own proposals, newest first. */
export async function listIntents(tx: PoolClient, ctx: AgentContext, url: URL): Promise<HandlerResult> {
  const status = url.searchParams.get('status')
  if (status !== null && !(INTENT_STATUSES as readonly string[]).includes(status)) return fail(400, 'invalid', `status is one of ${INTENT_STATUSES.join(', ')}.`)
  const limitRaw = Number(url.searchParams.get('limit') ?? 50)
  const limit = Number.isInteger(limitRaw) && limitRaw >= 1 && limitRaw <= 200 ? limitRaw : 50
  // Row security already limits an agent to its own; the agent_id filter says so plainly.
  const { rows } = await tx.query(
    `select ${OUT} from public.action_intents where tenant_id = $1 and agent_id = $2 ${status ? 'and status = $4' : ''}
      order by created_at desc limit $3`,
    status ? [ctx.tenantId, ctx.agentId, limit, status] : [ctx.tenantId, ctx.agentId, limit],
  )
  return { status: 200, body: { data: rows }, recordIds: rows.map(r => r.id as string) }
}

/** GET /api/v1/intents/<id> */
export async function getIntent(tx: PoolClient, ctx: AgentContext, id: string): Promise<HandlerResult> {
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id must be a UUID.')
  const { rows } = await tx.query(`select ${OUT} from public.action_intents where id = $1 and tenant_id = $2 and agent_id = $3`, [id, ctx.tenantId, ctx.agentId])
  if (!rows[0]) return fail(404, 'not_found', 'No such proposal of this agent.')
  return { status: 200, body: { data: rows[0] }, recordIds: [id] }
}

/** POST /api/v1/intents/<id>/cancel — withdraw this agent's own proposal while it still waits. */
export async function cancelIntent(tx: PoolClient, ctx: AgentContext, id: string, body: Body): Promise<HandlerResult> {
  if (Object.keys(body).length) return fail(400, 'unknown_field', 'Cancelling takes no fields.')
  if (!isUuid(id)) return fail(400, 'bad_id', 'The id must be a UUID.')
  const cur = (await tx.query<{ status: string }>(
    `select status from public.action_intents where id = $1 and tenant_id = $2 and agent_id = $3 for update`, [id, ctx.tenantId, ctx.agentId])).rows[0]
  if (!cur) return fail(404, 'not_found', 'No such proposal of this agent.')
  if (cur.status !== 'proposed') return fail(409, 'not_allowed', `A ${cur.status} proposal can't be withdrawn.`)
  const { rows } = await tx.query(`update public.action_intents set status = 'cancelled' where id = $1 and tenant_id = $2 and agent_id = $3 returning ${OUT}`, [id, ctx.tenantId, ctx.agentId])
  return { status: 200, body: { data: rows[0] }, recordIds: [id] }
}
