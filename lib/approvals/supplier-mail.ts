// ============================================
// The hotel agent's approved emails (migration 533)
// ============================================
// One function makes the email ready; showing it and sending it use the same
// one, so what the approver sees is what goes, signed with their name.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { IntentRow, ReadyEmail } from './decide'
import { loadRequestLine, supplierNotice, type RequestActor } from '@/lib/bookings/supplier-request'
import { buildEmail, type RateRequestDetails, type RateRequestKind } from '@/lib/rate-requests/core'
import { senderFor, templateFor } from '@/lib/rate-requests/server'
import { followUp, sendRateRequest } from '@/lib/rate-requests/send'
import { messageEmailHtml } from '@/lib/supplier-reply-link'

export type SigningUser = NonNullable<Parameters<typeof senderFor>[2]>
type Refused = { ok: false; status: number; error: string }

export async function supplierMail(
  who: { admin: SupabaseClient; userDb: SupabaseClient; actor: RequestActor; user: SigningUser }, intent: IntentRow, p: Record<string, unknown>,
): Promise<ReadyEmail | Refused> {
  const { admin, userDb, actor, user } = who
  const { tenantId } = actor
  const to = p.recipient as string

  if (intent.kind === 'rate.request') {
    const kind = p.rate_kind as RateRequestKind
    const details = p.details as RateRequestDetails
    const [signing, template] = await Promise.all([senderFor(admin, tenantId, user), templateFor(admin, tenantId, kind)])
    const compose = (reference: string) => buildEmail(template, p.supplier_name as string, details, signing.sender, reference)
    const reference = p.reference as string
    const { subject, body } = compose(reference)
    return {
      ok: true,
      email: { to, subject, html: messageEmailHtml(body) },
      async send() {
        const sent = await sendRateRequest(admin, {
          tenantId, taskId: p.task_id as string, itineraryId: p.itinerary_id as string, tripStart: (p.trip_start as string | null) ?? null,
          rowKey: p.row_key as string, kind, rateTable: p.rate_table as string, rateId: p.rate_id as string, isAlternative: p.is_alternative === true,
          supplierId: (p.supplier_id as string | null) ?? null, supplierName: p.supplier_name as string, to, details, compose,
          tenant: signing.tenant, replyTo: signing.replyTo, userId: actor.userId, reference, agentId: intent.agent_id,
        })
        return sent.ok ? { ok: true, detail: { emailed: to, request_id: sent.id, reference: sent.reference } } : { ok: false, status: 502, error: sent.error }
      },
    }
  }

  if (intent.kind === 'rate.remind' || intent.kind === 'rate.reply') {
    const ready = await followUp(admin, tenantId, user, p.request_id as string,
      intent.kind === 'rate.reply' ? { message: p.message as string, expectsAnswer: p.expects_answer !== false } : {})
    if (!ready.ok) return ready
    return {
      ok: true,
      email: ready.email,
      async send() {
        const sent = await ready.send()
        return sent.ok ? { ok: true, detail: { emailed: sent.emailed, request_id: p.request_id } } : sent
      },
    }
  }

  // About a service on a booking: under the person's own row security, as its buttons are.
  const bookingId = p.booking_id as string
  const line = await loadRequestLine(userDb, bookingId, p.line_id as string)
  if (!line) return { ok: false, status: 404, error: 'Service booking not found' }
  let what: Parameters<typeof supplierNotice>[4] = { kind: 'cancel' }
  if (intent.kind === 'supplier.message') {
    const { sender, replyTo } = await senderFor(admin, tenantId, user)
    const signOff = ['Kind regards,', sender.agent_name, sender.company_name, sender.company_phone].filter(Boolean).join('\n')
    what = { kind: 'message', text: `${p.message as string}\n\n${signOff}`, replyTo }
  }
  const ready = await supplierNotice(userDb, actor, bookingId, line, what, to)
  if (!ready.ok) return ready
  return {
    ok: true,
    email: ready.email,
    async send() {
      const sent = await ready.send()
      return sent.ok ? { ok: true, detail: { emailed: sent.emailed } } : sent
    },
  }
}
