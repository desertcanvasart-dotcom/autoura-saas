// ============================================
// RATE REQUESTS — sending, replies and the No reply check
// ============================================

import type { SupabaseClient } from '@supabase/supabase-js'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { messageEmailHtml } from '@/lib/supplier-reply-link'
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
}

export type SendResult =
  | { ok: true; id: string; reference: string; to: string }
  | { ok: false; error: string }

/** Email one request, then record it. A failed send records nothing. */
export async function sendRateRequest(db: Db, input: SendInput, now = new Date()): Promise<SendResult> {
  // A reference no other request of the company has (5 characters: a clash is rare, so a few tries suffice).
  let reference = makeReference()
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
    return { ok: false, error: sent.suppressed ? 'That address bounced before: check it on the rate' : `Email not sent: ${sent.error ?? 'unknown error'}` }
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
  }).select('id').single()
  if (error || !row) {
    // The email went; say so rather than pretend it failed.
    console.error('[rate-requests] sent but not recorded:', error?.message)
    return { ok: false, error: `Emailed ${input.to}, but it could not be recorded: ${error?.message ?? 'unknown error'}` }
  }
  return { ok: true, id: row.id as string, reference, to: input.to }
}

/** The follow-up text above the original request. */
export function reminderBody(original: string): string {
  return `Just following up on our request below. Could you let us know your availability and rate when you can?\n\n— Original request —\n${original}`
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
