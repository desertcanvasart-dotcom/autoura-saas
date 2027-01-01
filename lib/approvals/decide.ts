// ============================================
// Approvals: a person decides an agent's proposal
// ============================================
// docs/integrations/APPROVAL-QUEUE.md, stage B. The agent proposed (stage A,
// /api/v1/intents); here a person approves — optionally switching the
// channel, the one edit there is — or rejects it.
//
// Approving:
//   1. the proposal must still be waiting, and not overdue;
//   2. the person must be allowed to do the action themselves (the role the
//      Send button needs; the route also applies the send limits);
//   3. the record is re-read and must be as it was when proposed (the
//      fingerprint) — otherwise the proposal fails and nothing is sent;
//   4. the proposal is claimed (waiting → approved) in one statement, so two
//      people approving at once can't send twice;
//   5. the same code the Send buttons use runs it, as the person.
// A supplier asked by WhatsApp goes from the person's own phone, as today:
// approving gives them the chat ready to send, and the proposal is done when
// they say they sent it (/sent).

import { msg } from '@/lib/i18n/core'
import { CHANNEL_DEFAULT, isSendParts, type SendParts } from '@/lib/quotes/send-parts'
import { confirmedKeys } from '@/lib/pricing/expired-prices'
import { roleAllows, type RoleLevel } from '@/lib/api-role-gate'
import type { PreviewedEmail } from '@/lib/email/email-preview'
import { INTENT_KINDS, cleanMessage, hasMessage, isIntentKind, isLineNotice, isRateKind, lineNoticeTarget, lineTarget, quoteTarget, type BuiltTarget, type IntentChannel, type IntentKind, type IntentTarget, type LineSnapshot, type QuoteSnapshot } from '@/lib/agents/intents'

export interface IntentRow {
  id: string
  tenant_id: string
  agent_id: string | null
  agent_name: string | null
  kind: string
  target_table: string
  target_id: string
  payload: Record<string, unknown>
  preview: Record<string, unknown>
  target_fingerprint: string
  reason: string | null
  status: string
  expires_at: string
  result: Record<string, unknown> | null
  task_id?: string | null
}

export interface Decision {
  decided_by: string
  decided_by_name: string | null
  decided_at: string
  decision_note: string | null
  edited: boolean
  edit_diff: Record<string, unknown> | null
}

/** Everything that reads or writes the database (lib/approvals/store.ts in the app; a fake in tests). */
export interface ApprovalStore {
  getIntent(tenantId: string, id: string): Promise<IntentRow | null>
  /** waiting → `to`, only if still waiting; the row, or null when someone else got there first. */
  claim(tenantId: string, id: string, to: 'approved' | 'rejected', decision: Decision): Promise<IntentRow | null>
  /** approved → `to` (or waiting → failed/expired), with what happened. */
  finish(tenantId: string, id: string, from: string, patch: { status: 'approved' | 'executed' | 'failed' | 'expired'; result?: Record<string, unknown>; error?: string | null; executed_at?: string | null }): Promise<void>
  quote(tenantId: string, table: 'b2c_quotes' | 'b2b_quotes', id: string): Promise<QuoteSnapshot | null>
  line(tenantId: string, id: string): Promise<LineSnapshot | null>
  /** A rate request, reminder or reply rebuilt from today's records (lib/agents/rate-intents). */
  rate(intent: IntentRow): Promise<BuiltTarget>
  /** A WhatsApp follow-up rebuilt from the conversation as it is now (lib/whatsapp/follow-up). */
  followUp(intent: IntentRow): Promise<BuiltTarget>
  /** An email to a past client rebuilt from the client as they are now (lib/agents/past-client). */
  pastClient(intent: IntentRow): Promise<BuiltTarget>
}

type Failed = { ok: false; status: number; error: string }
/** An email ready to go: shown first, then this very one is sent. */
export type ReadyEmail = { ok: true; email: PreviewedEmail; send: () => Promise<{ ok: true; detail: Record<string, unknown> } | Failed> }

/** The actions themselves, as the person (the Send buttons' code). */
export interface Executors {
  sendQuote(channel: IntentChannel, input: { type: 'b2c' | 'b2b'; id: string; to: string; allowIncomplete: boolean; confirmExpired: string[]; parts: SendParts }): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }>
  /** Email the supplier now; the line becomes Requested (or a reminder is noted). */
  emailSupplier(input: { bookingId: string; lineId: string; to: string }): Promise<{ ok: true; detail: Record<string, unknown> } | { ok: false; status: number; error: string }>
  /** The reply link and message for the person's own WhatsApp; nothing changes yet. */
  prepareSupplierWhatsApp(input: { bookingId: string; lineId: string; to: string }): Promise<{ ok: true; whatsapp_url: string; message: string } | { ok: false; status: number; error: string }>
  /** The person sent it from their WhatsApp: Requested (or a reminder noted). */
  markSupplierSent(input: { bookingId: string; lineId: string }): Promise<{ ok: true; detail: Record<string, unknown> } | { ok: false; status: number; error: string }>
  /** The agents' own emails: rate requests, reminders, replies, notices about a booked service, and a past client's email. */
  supplierMail(intent: IntentRow, payload: Record<string, unknown>): Promise<ReadyEmail | Failed>
  /** The company's approved WhatsApp follow-up, sent now. */
  sendFollowUp(payload: Record<string, unknown>): Promise<{ ok: true; detail: Record<string, unknown> } | Failed>
  /** Prices the quote uses outside their dates that nobody confirmed yet, or null. Records nothing. */
  expiredPrices(input: { type: 'b2c' | 'b2b'; id: string; confirmed: string[] }): Promise<{ status: number; json: Record<string, unknown> } | null>
  /** The email a quote or a service request would send, not sent. */
  previewSend(kind: 'quote.send' | 'supplier.request', payload: Record<string, unknown>, opts: { allowIncomplete: boolean; parts: SendParts }): Promise<{ ok: true; emails: PreviewedEmail[] } | Failed>
}

export interface Person { id: string; name: string | null; role: string | null; tenantId: string }

export type Outcome = { status: number; body: Record<string, unknown> }
const out = (status: number, body: Record<string, unknown>): Outcome => ({ status, body })
const refuse = (status: number, code: string, error: string, extra: Record<string, unknown> = {}): Outcome =>
  out(status, { success: false, code, error, ...extra })

/** The role the Send button for this proposal needs. */
export function requiredRole(intent: Pick<IntentRow, 'kind' | 'payload'>): RoleLevel {
  if (intent.kind === 'quote.send') return intent.payload.quote_type === 'b2b' ? 'manage' : 'staff'
  // As "Ask for rates" on the task: any staff member.
  if (isRateKind(intent.kind)) return 'staff'
  // As the follow-up button in the inbox.
  if (intent.kind === 'whatsapp.follow_up') return 'staff'
  // As writing to a client from the Past clients list.
  if (intent.kind === 'client.past_trip') return 'staff'
  return 'manage'
}

export function channelOf(intent: Pick<IntentRow, 'payload'>): IntentChannel {
  return intent.payload.channel === 'whatsapp' ? 'whatsapp' : 'email'
}

/** The proposal can be decided now, by this person — or why not. */
export async function checkDecidable(store: ApprovalStore, person: Person, id: string, now = new Date()): Promise<{ ok: true; intent: IntentRow } | { ok: false; outcome: Outcome }> {
  const intent = await store.getIntent(person.tenantId, id)
  if (!intent) return { ok: false, outcome: refuse(404, 'not_found', msg('No such proposal in this company.')) }
  if (!isIntentKind(intent.kind)) return { ok: false, outcome: refuse(409, 'unknown_kind', msg('This kind of proposal can\'t be decided here.')) }
  if (!roleAllows(person.role, requiredRole(intent))) {
    return { ok: false, outcome: refuse(403, 'not_allowed', msg('You can only approve what you could do yourself.')) }
  }
  if (intent.status !== 'proposed') return { ok: false, outcome: refuse(409, 'decided', `This proposal is already ${intent.status}.`, { intent_status: intent.status }) }
  if (new Date(intent.expires_at).getTime() <= now.getTime()) {
    await store.finish(person.tenantId, id, 'proposed', { status: 'expired' })
    return { ok: false, outcome: refuse(409, 'expired', msg('This proposal waited more than 7 days and has expired.')) }
  }
  return { ok: true, intent }
}

/** Re-read the record and rebuild what would run, on a channel. */
async function rebuild(store: ApprovalStore, intent: IntentRow, channel: IntentChannel): Promise<BuiltTarget> {
  if (isRateKind(intent.kind)) return store.rate(intent)
  if (intent.kind === 'whatsapp.follow_up') return store.followUp(intent)
  if (intent.kind === 'client.past_trip') return store.pastClient(intent)
  if (intent.kind === 'quote.send') {
    const q = await store.quote(intent.tenant_id, intent.target_table as 'b2c_quotes' | 'b2b_quotes', intent.target_id)
    if (!q) return { ok: false, status: 409, code: 'gone', message: 'The quote is no longer there.' }
    return quoteTarget(q, channel)
  }
  const l = await store.line(intent.tenant_id, intent.target_id)
  if (!l) return { ok: false, status: 409, code: 'gone', message: 'The service line is no longer there.' }
  if (isLineNotice(intent.kind)) return lineNoticeTarget(intent.kind, l, typeof intent.payload.message === 'string' ? intent.payload.message : null)
  return lineTarget(l, channel)
}

export interface ApproveInput { channel?: unknown; allow_incomplete?: unknown; confirm_expired?: unknown; note?: unknown; parts?: unknown; message?: unknown }

interface Plan {
  kind: IntentKind
  channel: IntentChannel
  target: IntentTarget
  parts: SendParts
  edit: Record<string, unknown> | null
}

/** Steps 1–3 of approving: what would run, checked against the record as it is now. The same for showing it and for doing it. */
async function planApproval(store: ApprovalStore, run: Executors, person: Person, intent: IntentRow, body: ApproveInput): Promise<{ ok: true; plan: Plan } | { ok: false; outcome: Outcome }> {
  const refused = (o: Outcome) => ({ ok: false as const, outcome: o })
  const kind = intent.kind as IntentKind
  const proposed = channelOf(intent)
  const channel = body.channel === undefined || body.channel === null ? proposed : body.channel
  if (!(INTENT_KINDS[kind].channels as readonly unknown[]).includes(channel)) return refused(refuse(400, 'invalid', `channel is ${INTENT_KINDS[kind].channels.join(' or ')}.`))
  if (body.parts !== undefined && body.parts !== null && !isSendParts(body.parts)) {
    return refused(refuse(400, 'invalid', 'parts is page, pdf or both.'))
  }

  // 3. As it was when proposed?
  const asProposed = await rebuild(store, intent, proposed)
  if (!asProposed.ok || asProposed.target.fingerprint !== intent.target_fingerprint) {
    const why = asProposed.ok ? 'It changed after it was proposed.' : asProposed.message
    await store.finish(person.tenantId, intent.id, 'proposed', { status: 'failed', error: `Not sent: ${why}` })
    return refused(refuse(409, 'changed', `Not sent: ${why} Ask the agent to propose it again if it's still wanted.`))
  }
  let target = asProposed.target
  if (channel !== proposed) {
    const switched = await rebuild(store, intent, channel as IntentChannel)
    if (!switched.ok) return refused(refuse(switched.status, switched.code, switched.message))
    target = switched.target
  }

  // A hotel or ship with no price is not sent, whoever says so.
  if (kind === 'quote.send' && target.preview.missing_stay) {
    return refused(refuse(422, 'missing_price', `${String(target.preview.missing_stay)} Add the price and save the trip again.`))
  }
  // Unpriced services: the person must say they mean it, as on the Send button.
  // Asked before claiming, so the proposal is still there to approve again.
  if (kind === 'quote.send' && target.preview.complete === false && body.allow_incomplete !== true) {
    return refused(refuse(422, 'incomplete', `This quote has ${target.preview.unpriced_services} service(s) with no price. Approve with "send anyway" to send it as it is.`))
  }

  // Prices used outside their dates: confirmed by the approver, also before claiming.
  if (kind === 'quote.send') {
    const expired = await run.expiredPrices({ type: target.payload.quote_type as 'b2c' | 'b2b', id: target.payload.quote_id as string, confirmed: confirmedKeys(body.confirm_expired) })
    if (expired) return refused({ status: expired.status, body: { ...expired.json, code: 'expired_prices' } })
  }

  // What goes, for a quote: the approver's choice, else the agent's, else the
  // channel's default (owner decision 8). A partner's rate sheet is the PDF.
  const quoteType = intent.payload.quote_type === 'b2b' ? 'b2b' : 'b2c'
  const agentParts = isSendParts(intent.payload.parts) ? intent.payload.parts : null
  const parts: SendParts = quoteType === 'b2b'
    ? 'pdf'
    : (isSendParts(body.parts) ? body.parts : agentParts ?? CHANNEL_DEFAULT[channel as IntentChannel])
  const partsChanged = kind === 'quote.send' && isSendParts(body.parts) && body.parts !== (agentParts ?? CHANNEL_DEFAULT[proposed])

  // Words the agent wrote: the approver may change them.
  let words: { from: string; to: string } | null = null
  if (body.message !== undefined && body.message !== null) {
    if (!hasMessage(kind)) return refused(refuse(400, 'invalid', msg('This email uses your company\'s own wording: there is no text to change here.')))
    const m = cleanMessage(body.message)
    if (!m.ok) return refused(refuse(400, 'invalid', m.message))
    const was = String(target.payload.message ?? '')
    if (m.message !== was) {
      words = { from: was, to: m.message }
      target = { ...target, payload: { ...target.payload, message: m.message } }
    }
  }

  const edit = {
    ...(channel !== proposed ? { channel: { from: proposed, to: channel } } : {}),
    ...(partsChanged ? { parts: { from: agentParts ?? CHANNEL_DEFAULT[proposed], to: parts } } : {}),
    ...(words ? { message: words } : {}),
  }
  return { ok: true, plan: { kind, channel: channel as IntentChannel, target, parts, edit: Object.keys(edit).length ? edit : null } }
}

/** The email approving would send, as this person, not sent. */
export async function previewIntent(store: ApprovalStore, run: Executors, person: Person, intent: IntentRow, body: ApproveInput): Promise<Outcome> {
  const planned = await planApproval(store, run, person, intent, body)
  if (!planned.ok) return planned.outcome
  const { kind, channel, target, parts } = planned.plan
  if (channel !== 'email') return refuse(409, 'not_email', msg('Only an email can be shown before it goes.'))
  if (kind === 'quote.send' || kind === 'supplier.request') {
    const shown = await run.previewSend(kind, target.payload, { allowIncomplete: body.allow_incomplete === true, parts })
    return shown.ok ? out(200, { success: true, preview: shown.emails }) : refuse(shown.status, 'not_ready', shown.error)
  }
  const ready = await run.supplierMail(intent, target.payload)
  return ready.ok ? out(200, { success: true, preview: [ready.email] }) : refuse(ready.status, 'not_ready', ready.error)
}

export async function approveIntent(store: ApprovalStore, run: Executors, person: Person, intent: IntentRow, body: ApproveInput, now = new Date()): Promise<Outcome> {
  const planned = await planApproval(store, run, person, intent, body)
  if (!planned.ok) return planned.outcome
  const { kind, channel, target, parts, edit } = planned.plan
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) || null : null

  // 4. Claim it.
  const claimed = await store.claim(person.tenantId, intent.id, 'approved', {
    decided_by: person.id, decided_by_name: person.name, decided_at: now.toISOString(), decision_note: note,
    edited: edit !== null, edit_diff: edit,
  })
  if (!claimed) return refuse(409, 'decided', msg('Someone else has just decided this proposal.'))

  // 5. Run it.
  const p = target.payload
  try {
    if (kind === 'quote.send') {
      const sent = await run.sendQuote(channel, {
        type: p.quote_type as 'b2c' | 'b2b', id: p.quote_id as string, to: p.recipient as string,
        allowIncomplete: body.allow_incomplete === true,
        confirmExpired: confirmedKeys(body.confirm_expired),
        parts,
      })
      if (!sent.ok) {
        const error = String(sent.json.error ?? 'Not sent')
        await store.finish(person.tenantId, intent.id, 'approved', { status: 'failed', error })
        return out(sent.status, { ...sent.json, code: 'not_sent' })
      }
      const result = { ran: { ...p, parts }, sent: sent.json }
      await store.finish(person.tenantId, intent.id, 'approved', { status: 'executed', result, executed_at: now.toISOString() })
      return out(200, { success: true, status: 'executed', result })
    }
    if (kind !== 'supplier.request') {
      const ready = kind === 'whatsapp.follow_up' ? null : await run.supplierMail(intent, p)
      const sent = ready === null ? await run.sendFollowUp(p) : ready.ok ? await ready.send() : ready
      if (!sent.ok) {
        await store.finish(person.tenantId, intent.id, 'approved', { status: 'failed', error: sent.error })
        return refuse(sent.status, 'not_sent', sent.error)
      }
      const result = { ran: p, sent: sent.detail }
      await store.finish(person.tenantId, intent.id, 'approved', { status: 'executed', result, executed_at: now.toISOString() })
      return out(200, { success: true, status: 'executed', result })
    }
    const ref = { bookingId: p.booking_id as string, lineId: p.line_id as string, to: p.recipient as string }
    if (channel === 'email') {
      const sent = await run.emailSupplier(ref)
      if (!sent.ok) {
        await store.finish(person.tenantId, intent.id, 'approved', { status: 'failed', error: sent.error })
        return refuse(sent.status, 'not_sent', sent.error)
      }
      const result = { ran: p, sent: sent.detail }
      await store.finish(person.tenantId, intent.id, 'approved', { status: 'executed', result, executed_at: now.toISOString() })
      return out(200, { success: true, status: 'executed', result })
    }
    const ready = await run.prepareSupplierWhatsApp(ref)
    if (!ready.ok) {
      await store.finish(person.tenantId, intent.id, 'approved', { status: 'failed', error: ready.error })
      return refuse(ready.status, 'not_sent', ready.error)
    }
    // Stays approved until the person says it went (/sent).
    await store.finish(person.tenantId, intent.id, 'approved', { status: 'approved', result: { ran: p, whatsapp_url: ready.whatsapp_url } })
    return out(200, { success: true, status: 'approved', whatsapp_url: ready.whatsapp_url, message: ready.message })
  } catch (e) {
    const error = (e as Error)?.message || 'Failed'
    await store.finish(person.tenantId, intent.id, 'approved', { status: 'failed', error })
    return refuse(500, 'not_sent', error)
  }
}

/** A supplier asked from the person's own WhatsApp: they say it went. */
export async function confirmSent(store: ApprovalStore, run: Executors, person: Person, id: string, now = new Date()): Promise<Outcome> {
  const intent = await store.getIntent(person.tenantId, id)
  if (!intent) return refuse(404, 'not_found', msg('No such proposal in this company.'))
  if (!roleAllows(person.role, requiredRole(intent))) return refuse(403, 'not_allowed', msg('You can only do what you could do yourself.'))
  if (intent.kind !== 'supplier.request' || intent.status !== 'approved' || !intent.result?.whatsapp_url) {
    return refuse(409, 'not_waiting', msg('Only an approved WhatsApp request to a supplier waits to be marked sent.'))
  }
  const ran = (intent.result.ran ?? intent.payload) as Record<string, unknown>
  const marked = await run.markSupplierSent({ bookingId: ran.booking_id as string, lineId: ran.line_id as string })
  if (!marked.ok) {
    await store.finish(person.tenantId, id, 'approved', { status: 'failed', error: marked.error })
    return refuse(marked.status, 'not_sent', marked.error)
  }
  const result = { ...intent.result, sent: marked.detail }
  await store.finish(person.tenantId, id, 'approved', { status: 'executed', result, executed_at: now.toISOString() })
  return out(200, { success: true, status: 'executed', result })
}

export async function rejectIntent(store: ApprovalStore, person: Person, intent: IntentRow, body: { note?: unknown }, now = new Date()): Promise<Outcome> {
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) || null : null
  const claimed = await store.claim(person.tenantId, intent.id, 'rejected', {
    decided_by: person.id, decided_by_name: person.name, decided_at: now.toISOString(), decision_note: note, edited: false, edit_diff: null,
  })
  if (!claimed) return refuse(409, 'decided', msg('Someone else has just decided this proposal.'))
  return out(200, { success: true, status: 'rejected' })
}
