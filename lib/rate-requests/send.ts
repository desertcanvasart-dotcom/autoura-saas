// ============================================
// RATE REQUESTS — sending, replies and the No reply check
// ============================================

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { messageEmailHtml } from '@/lib/supplier-reply-link'
import { senderFor } from './server'
import { notifyUserOnce, bellSnippet } from '@/lib/notifications'
import {
  makeReference, replyDueAt, matchReply, bareAddress,
  type OpenRequest, type RateRequestDetails, type RateRequestKind,
} from './core'

type Db = SupabaseClient

export interface SendInput {
  tenantId: string
  taskId: string | null
  itineraryId: string
  tripStart: string | null
  rowKey: string
  kind: RateRequestKind
  rateTable: string
  rateId: string
  isAlternative: boolean
  supplierId: string | null
  supplierName: string
  to: string
  details: RateRequestDetails
  /** Builds subject and body for the reference given. */
  compose: (reference: string) => { subject: string; body: string }
  tenant: Record<string, unknown> | null
  replyTo: string | null
  userId: string | null
  /** Shown to the person before it went (an approved proposal): used unless another request has it. */
  reference?: string
  /** The AI agent that proposed it, when one did: its reply wakes that agent. */
  agentId?: string | null
}

export type SendResult =
  | { ok: true; id: string; reference: string; to: string }
  | { ok: false; error: string }

/** Email one request, then record it. A failed send records nothing. */
export async function sendRateRequest(db: Db, input: SendInput, now = new Date()): Promise<SendResult> {
  // A reference no other request of the company has (5 characters: a clash is rare, so a few tries suffice).
  let reference = input.reference ?? makeReference()
  for (let i = 0; i < 4; i++) {
    const { data } = await db.from('rate_requests').select('id').eq('tenant_id', input.tenantId).eq('reference', reference).maybeSingle()
    if (!data) break
    reference = makeReference()
  }
  const { subject, body } = input.compose(reference)
  const sent = await sendMail({
    to: input.to,
    subject,
    html: messageEmailHtml(body),
    from: resolveSender((input.tenant ?? {}) as Parameters<typeof resolveSender>[0], process.env.RESEND_FROM_EMAIL || '').from,
    ...(input.replyTo ? { replyTo: input.replyTo } : {}),
  })
  if (!sent.success) {
    return { ok: false, error: sent.suppressed ? msg('That address bounced before: check it on the rate') : `Email not sent: ${sent.error ?? 'unknown error'}` }
  }
  const { data: row, error } = await db.from('rate_requests').insert({
    tenant_id: input.tenantId,
    task_id: input.taskId,
    itinerary_id: input.itineraryId,
    row_key: input.rowKey,
    kind: input.kind,
    rate_table: input.rateTable,
    rate_id: input.rateId,
    is_alternative: input.isAlternative,
    supplier_id: input.supplierId,
    supplier_name: input.supplierName,
    recipient_email: input.to,
    reference,
    details: input.details,
    subject,
    body,
    status: 'sent',
    sent_at: now.toISOString(),
    reply_due_at: replyDueAt(now, input.tripStart).toISOString(),
    created_by: input.userId,
    agent_id: input.agentId ?? null,
  }).select('id').single()
  if (error || !row) {
    // The email went; say so rather than pretend it failed.
    console.error('[rate-requests] sent but not recorded:', error?.message)
    return { ok: false, error: `Emailed ${input.to}, but it could not be recorded: ${error?.message ?? 'unknown error'}` }
  }
  return { ok: true, id: row.id as string, reference, to: input.to }
}

/**
 * A request a person sends on WhatsApp from their own phone (decision 3):
 * nothing is sent by the app. It is recorded as Sent with its reference, so
 * the person can mark it answered and paste the reply later.
 */
export async function recordWhatsAppRequest(
  db: Db,
  input: Omit<SendInput, 'to' | 'compose' | 'tenant' | 'replyTo' | 'reference' | 'agentId'> & { phone: string; compose: (reference: string) => string },
  now = new Date(),
): Promise<{ ok: true; id: string; reference: string; text: string } | { ok: false; error: string }> {
  let reference = makeReference()
  for (let i = 0; i < 4; i++) {
    const { data } = await db.from('rate_requests').select('id').eq('tenant_id', input.tenantId).eq('reference', reference).maybeSingle()
    if (!data) break
    reference = makeReference()
  }
  const text = input.compose(reference)
  const { data: row, error } = await db.from('rate_requests').insert({
    tenant_id: input.tenantId,
    task_id: input.taskId,
    itinerary_id: input.itineraryId,
    row_key: input.rowKey,
    kind: input.kind,
    rate_table: input.rateTable,
    rate_id: input.rateId,
    is_alternative: input.isAlternative,
    supplier_id: input.supplierId,
    supplier_name: input.supplierName,
    channel: 'whatsapp',
    recipient_email: null,
    recipient_phone: input.phone,
    reference,
    details: input.details,
    subject: `WhatsApp [${reference}]`,
    body: text,
    status: 'sent',
    sent_at: now.toISOString(),
    reply_due_at: replyDueAt(now, input.tripStart).toISOString(),
    created_by: input.userId,
  }).select('id').single()
  if (error || !row) return { ok: false, error: `It could not be recorded: ${error?.message ?? 'unknown error'}` }
  return { ok: true, id: row.id as string, reference, text }
}

/** The follow-up text above the original request. */
export function reminderBody(original: string): string {
  return `Just following up on our request below. Could you let us know your availability and rate when you can?\n\n— Original request —\n${original}`
}

interface FollowUpRow {
  id: string; status: string; recipient_email: string | null; subject: string; body: string; itinerary_id: string | null; replies: unknown; messages: unknown
}
type Refused = { ok: false; status: number; error: string }

/**
 * Write again on a request already sent: a reminder, or our answer to their
 * reply (`message`). Same subject, so its reference still matches the next
 * reply. `email` is what is shown before it goes; `send` sends that one.
 */
export async function followUp(
  db: Db, tenantId: string, user: Parameters<typeof senderFor>[2], id: string,
  say: { message?: string; expectsAnswer?: boolean } = {},
): Promise<{ ok: true; email: { to: string; subject: string; html: string }; send: (now?: Date) => Promise<{ ok: true; emailed: string } | Refused> } | Refused> {
  const { data } = await db.from('rate_requests')
    .select('id, status, recipient_email, subject, body, itinerary_id, replies, messages')
    .eq('id', id).eq('tenant_id', tenantId).maybeSingle()
  const req = data as FollowUpRow | null
  if (!req) return { ok: false, status: 404, error: msg('Rate request not found') }
  if (!req.recipient_email) return { ok: false, status: 409, error: msg('This one was asked on WhatsApp: write to them there') }
  const to = req.recipient_email
  const answering = say.message !== undefined
  if (!answering && req.status !== 'sent' && req.status !== 'no_reply') {
    return { ok: false, status: 409, error: msg('Only a request still waiting for an answer can be reminded') }
  }
  if (answering && (req.status === 'cancelled' || !Array.isArray(req.replies) || !req.replies.length)) {
    return { ok: false, status: 409, error: msg('Only a request they answered can be replied to') }
  }
  const who = await senderFor(db, tenantId, user)
  const signOff = ['Kind regards,', who.sender.agent_name, who.sender.company_name, who.sender.company_phone].filter(Boolean).join('\n')
  const email = {
    to,
    subject: /^re:/i.test(req.subject) ? req.subject : `Re: ${req.subject}`,
    html: messageEmailHtml(answering ? `${say.message}\n\n${signOff}` : reminderBody(req.body)),
  }
  return {
    ok: true,
    email,
    async send(now = new Date()) {
      const sent = await sendMail({
        ...email,
        from: resolveSender((who.tenant ?? {}) as Parameters<typeof resolveSender>[0], process.env.RESEND_FROM_EMAIL || '').from,
        ...(who.replyTo ? { replyTo: who.replyTo } : {}),
      })
      if (!sent.success) {
        return { ok: false, status: 502, error: sent.suppressed ? msg('That address bounced before: check it on the rate') : `Email not sent: ${sent.error ?? 'unknown error'}` }
      }
      const { data: it } = req.itinerary_id
        ? await db.from('itineraries').select('start_date').eq('id', req.itinerary_id).eq('tenant_id', tenantId).maybeSingle()
        : { data: null }
      const at = now.toISOString()
      // Waiting for them again, unless it was only a thank-you.
      const waiting = !answering || say.expectsAnswer !== false
      const { error } = await db.from('rate_requests').update({
        ...(waiting ? { status: 'sent', reply_due_at: replyDueAt(now, (it?.start_date as string | null) ?? null).toISOString(), no_reply_notified_at: null } : {}),
        ...(answering
          // They were answered: a later silence may be reminded again.
          ? { messages: [...(Array.isArray(req.messages) ? req.messages : []), { body: say.message, sent_at: at, sent_by: user?.id ?? null }], reminded_at: null }
          : { reminded_at: at }),
        updated_at: at,
      }).eq('id', id).eq('tenant_id', tenantId)
      if (error) {
        console.error('[rate-requests] follow-up sent but not recorded:', error.message)
        return { ok: false, status: 500, error: `Emailed ${email.to}, but it could not be recorded: ${error.message}` }
      }
      return { ok: true, emailed: email.to }
    },
  }
}

// ---------- replies ----------

export interface SyncedReply {
  messageId: string
  threadId?: string | null
  fromEmail?: string | null
  subject?: string | null
  snippet?: string | null
  inbound?: boolean
  receivedAt?: string | null
}

/**
 * Match newly synced inbound email to this company's rate requests. A match
 * is added to the request's replies, marks it Answered, and rings the bell
 * of whoever sent it. Returns how many replies were matched.
 */
export async function matchRateReplies(db: Db, tenantId: string, emails: readonly SyncedReply[]): Promise<number> {
  const inbound = emails.filter(e => e.inbound)
  if (!inbound.length) return 0
  const since = new Date(Date.now() - 90 * 24 * 3600_000).toISOString()
  const { data } = await db.from('rate_requests')
    .select('id, reference, recipient_email, status, supplier_name, replies, created_by, task_id')
    .eq('tenant_id', tenantId).neq('status', 'cancelled').gte('sent_at', since)
  const requests = (data ?? []) as Array<OpenRequest & { supplier_name: string; replies: unknown; created_by: string | null; task_id: string | null }>
  if (!requests.length) return 0

  let matched = 0
  for (const e of inbound) {
    const hit = matchReply({ subject: e.subject ?? null, fromEmail: bareAddress(e.fromEmail) }, requests)
    if (!hit) continue
    const req = requests.find(r => r.id === hit.id)!
    const replies = Array.isArray(req.replies) ? (req.replies as Array<{ message_id?: string }>) : []
    if (replies.some(r => r.message_id === e.messageId)) continue
    const reply = {
      message_id: e.messageId, thread_id: e.threadId ?? null, from: bareAddress(e.fromEmail),
      subject: e.subject ?? null, snippet: bellSnippet(e.snippet, 300), received_at: e.receivedAt ?? new Date().toISOString(),
      matched_by: hit.by,
    }
    const nextStatus = req.status === 'sent' || req.status === 'no_reply' ? 'answered' : req.status
    const { error } = await db.from('rate_requests').update({
      replies: [...replies, reply],
      // When it was matched here, not when they wrote it: what wakes the agent (lib/agents/runtime/tick).
      last_reply_at: new Date().toISOString(),
      status: nextStatus,
      ...(nextStatus === 'answered' && req.status !== 'answered' ? { answered_at: reply.received_at } : {}),
      updated_at: new Date().toISOString(),
    }).eq('id', req.id).eq('tenant_id', tenantId)
    if (error) { console.error('[rate-requests] reply not saved:', error.message); continue }
    req.replies = [...replies, reply]
    req.status = nextStatus
    matched++
    if (req.created_by) {
      await notifyUserOnce({
        user_id: req.created_by,
        dedupe_key: `rate-reply:${e.messageId}`,
        type: 'rate_request_reply',
        title: `Rate reply from ${req.supplier_name}`,
        message: bellSnippet(e.snippet || e.subject || '', 140),
        link: '/tasks',
      }).catch(err => console.error('[rate-requests] bell failed:', err instanceof Error ? err.message : err))
    }
  }
  return matched
}

// ---------- No reply ----------

/** Requests past their reply time become No reply, and their sender's bell rings once. */
export async function markNoReplies(db: Db, now = new Date()): Promise<{ waiting: number; expired: number; failures: string[] }> {
  const { data, error } = await db.from('rate_requests')
    .select('id, tenant_id, supplier_name, created_by, reference')
    .eq('status', 'sent').lte('reply_due_at', now.toISOString()).limit(500)
  if (error) return { waiting: 0, expired: 0, failures: [`read: ${error.message}`] }
  const failures: string[] = []
  let expired = 0
  for (const r of data ?? []) {
    const { error: upErr } = await db.from('rate_requests')
      .update({ status: 'no_reply', no_reply_notified_at: now.toISOString(), updated_at: now.toISOString() })
      .eq('id', r.id).eq('status', 'sent')
    if (upErr) { failures.push(`${r.id}: ${upErr.message}`); continue }
    expired++
    if (r.created_by) {
      await notifyUserOnce({
        user_id: r.created_by as string,
        dedupe_key: `rate-no-reply:${r.id}`,
        type: 'rate_request_no_reply',
        title: `No reply from ${r.supplier_name}`,
        message: `Rate request ${r.reference} has had no answer. Remind them, or ask another.`,
        link: '/tasks',
      }).catch(err => failures.push(`${r.id} bell: ${err instanceof Error ? err.message : err}`))
    }
  }
  return { waiting: (data ?? []).length, expired, failures }
}
