// ============================================
// Approvals — the database side (lib/approvals/decide.ts)
// ============================================
// The proposal rows are written with the server's own client, scoped to the
// person's company in every query: a person can't write action_intents
// themselves (migration 487) — deciding goes through these routes, which
// check first that they may do the action. The actions themselves run with
// the PERSON's client (supplier requests) or exactly as the Send buttons do
// (quotes: the server's client, scoped to the company).

import type { SupabaseClient } from '@supabase/supabase-js'
import { expiredGate, sentRecord } from '@/lib/pricing/expired-check'
import type { ApprovalStore, Executors, IntentRow } from './decide'
import type { LineSnapshot, QuoteSnapshot } from '@/lib/agents/intents'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { sendQuoteEmail, sendQuoteWhatsApp } from '@/lib/quotes/send-quote'
import {
  buildRequest, checkAskable, emailRequest, loadRequestLine, markRequestSent, requestEmail, waUrl, type RequestActor,
} from '@/lib/bookings/supplier-request'
import type { PreviewedEmail } from '@/lib/email/email-preview'
import { rateFollowUpTarget, rateRequestTarget } from '@/lib/agents/rate-intents'
import { followUpTarget, sendFollowUp } from '@/lib/whatsapp/follow-up'
import type { FollowUpLanguage } from '@/lib/whatsapp-templates'
import { supplierMail, type SigningUser } from './supplier-mail'
import { pastClientTarget } from '@/lib/agents/past-client'
import { cairoToday, loadPastClient } from '@/lib/past-clients-server'

const COLUMNS = 'id, tenant_id, agent_id, agent_name, kind, target_table, target_id, payload, preview, target_fingerprint, reason, status, expires_at, result, task_id'

/** A joined row, whichever way the client types it (one object or a one-item list). */
function one<T>(v: unknown): T | null {
  return ((Array.isArray(v) ? v[0] : v) as T | undefined) ?? null
}

const blank = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

export function approvalStore(admin: SupabaseClient): ApprovalStore {
  return {
    async getIntent(tenantId, id) {
      const { data } = await admin.from('action_intents').select(COLUMNS).eq('id', id).eq('tenant_id', tenantId).maybeSingle()
      return (data as IntentRow | null) ?? null
    },

    async claim(tenantId, id, to, decision) {
      const { data, error } = await admin.from('action_intents')
        .update({ status: to, ...decision })
        .eq('id', id).eq('tenant_id', tenantId).eq('status', 'proposed')
        .select(COLUMNS).maybeSingle()
      if (error) throw new Error(error.message)
      return (data as IntentRow | null) ?? null
    },

    async finish(tenantId, id, from, patch) {
      const { error } = await admin.from('action_intents')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', id).eq('tenant_id', tenantId).eq('status', from)
      if (error) console.error('[approvals] could not record the outcome', id, error.message)
    },

    async quote(tenantId, table, id): Promise<QuoteSnapshot | null> {
      if (table === 'b2c_quotes') {
        const { data } = await admin.from('b2c_quotes')
          .select('id, itinerary_id, quote_number, status, updated_at, selling_price, currency, clients ( full_name, email, phone ), itineraries ( trip_name )')
          .eq('id', id).eq('tenant_id', tenantId).maybeSingle()
        if (!data) return null
        const c = one<{ full_name: string | null; email: string | null; phone: string | null }>(data.clients)
        const it = one<{ trip_name: string | null }>(data.itineraries)
        // A client quote's lines are the trip's (lib/quotes/quote-prices). Unread, the send itself refuses.
        const lines = data.itinerary_id ? await loadItineraryCompleteness(admin, data.itinerary_id, tenantId) : null
        return {
          table, id: data.id, quote_number: data.quote_number, status: data.status, updated_at: data.updated_at,
          selling_price: data.selling_price, currency: data.currency, trip_name: it?.trip_name ?? null, services_snapshot: lines?.ok ? lines.lines : undefined,
          recipient_name: c?.full_name ?? null, email: c?.email ?? null, phone: c?.phone ?? null,
        }
      }
      const { data } = await admin.from('b2b_quotes')
        .select('id, quote_number, status, updated_at, selling_price, currency, trip_name, services_snapshot, b2b_partners ( contact_name, company_name, email, phone ), itineraries ( trip_name )')
        .eq('id', id).eq('tenant_id', tenantId).maybeSingle()
      if (!data) return null
      const p = one<{ contact_name: string | null; company_name: string | null; email: string | null; phone: string | null }>(data.b2b_partners)
      const it = one<{ trip_name: string | null }>(data.itineraries)
      return {
        table, id: data.id, quote_number: data.quote_number, status: data.status, updated_at: data.updated_at,
        selling_price: data.selling_price, currency: data.currency, trip_name: data.trip_name ?? it?.trip_name ?? null,
        services_snapshot: data.services_snapshot,
        recipient_name: blank(p?.contact_name) ?? p?.company_name ?? null, email: p?.email ?? null, phone: p?.phone ?? null,
      }
    },

    async line(tenantId, id): Promise<LineSnapshot | null> {
      const { data: l } = await admin.from('booking_supplier_status')
        .select('id, booking_id, status, resource_kind, updated_at, supplier_id, supplier_name, supplier_type, service_description, service_date, service_time, requested_at, contact_email, contact_phone')
        .eq('id', id).eq('tenant_id', tenantId).maybeSingle()
      if (!l) return null
      const [{ data: s }, { data: t }] = await Promise.all([
        l.supplier_id
          ? admin.from('suppliers').select('email, contact_email, whatsapp, phone, contact_phone').eq('id', l.supplier_id).eq('tenant_id', tenantId).maybeSingle()
          : Promise.resolve({ data: null }),
        admin.from('tenants').select('operating_country').eq('id', tenantId).maybeSingle(),
      ])
      // The same order the request route uses (lib/bookings/supplier-request).
      return {
        id: l.id, booking_id: l.booking_id, status: l.status, resource_kind: l.resource_kind, updated_at: l.updated_at,
        supplier_id: l.supplier_id, supplier_name: l.supplier_name, supplier_type: l.supplier_type,
        service_description: l.service_description, service_date: l.service_date, service_time: l.service_time, requested_at: l.requested_at,
        email: blank(s?.email) ?? blank(s?.contact_email) ?? blank(l.contact_email),
        phone_raw: blank(s?.whatsapp) ?? blank(s?.phone) ?? blank(s?.contact_phone) ?? blank(l.contact_phone),
        operating_country: (t?.operating_country as string | null) ?? null,
      }
    },

    followUp: intent => followUpTarget(admin, intent.tenant_id, intent.target_id, intent.payload.language as FollowUpLanguage),

    async pastClient(intent) {
      const p = intent.payload
      const c = await loadPastClient(admin, intent.tenant_id, intent.target_id, cairoToday())
      return pastClientTarget(c, String(p.subject ?? ''), String(p.message ?? ''), (p.task_id as string | undefined) ?? null)
    },

    async rate(intent) {
      const p = intent.payload
      if (intent.kind === 'rate.request') {
        return rateRequestTarget(admin, intent.tenant_id, {
          taskId: String(p.task_id), itineraryId: String(p.itinerary_id), rowKey: String(p.row_key), rateId: intent.target_id, reference: String(p.reference),
        })
      }
      return rateFollowUpTarget(admin, intent.tenant_id, intent.kind === 'rate.remind' ? 'rate.remind' : 'rate.reply', intent.target_id, {
        message: typeof p.message === 'string' ? p.message : null, expectsAnswer: p.expects_answer !== false,
      })
    },
  }
}

/**
 * The actions. `admin` is the server's client (quotes are sent with it, as
 * the Send buttons do); `userDb` is the person's own (supplier requests run
 * under their row security, as the Ask button does).
 */
export function approvalExecutors(admin: SupabaseClient, userDb: SupabaseClient, actor: RequestActor, appBase: string, user: SigningUser): Executors {
  const loadAskable = async (bookingId: string, lineId: string) => {
    const line = await loadRequestLine(userDb, bookingId, lineId)
    if (!line) return { ok: false as const, status: 404, error: 'Service booking not found' }
    const askable = checkAskable(line)
    if (!askable.ok) return askable
    return { ok: true as const, line, status: askable.status }
  }
  return {
    sendQuote(channel, input) {
      const send = channel === 'email' ? sendQuoteEmail : sendQuoteWhatsApp
      // appBase: the quote page link (/q/…) when the send carries the page.
      return send(admin, { tenantId: actor.tenantId, ...input, appBase, sentBy: actor.userId })
    },

    async emailSupplier({ bookingId, lineId, to }) {
      const got = await loadAskable(bookingId, lineId)
      if (!got.ok) return got
      const built = await buildRequest(userDb, actor, bookingId, got.line, appBase)
      if (!built.ok) return built
      const sent = await emailRequest(userDb, actor, bookingId, got.line, got.status, built, to)
      if (!sent.ok) return sent
      return { ok: true, detail: { emailed: sent.emailed, reminded: sent.reminded } }
    },

    async prepareSupplierWhatsApp({ bookingId, lineId, to }) {
      const got = await loadAskable(bookingId, lineId)
      if (!got.ok) return got
      const built = await buildRequest(userDb, actor, bookingId, got.line, appBase)
      if (!built.ok) return built
      return { ok: true, whatsapp_url: waUrl(to, built.message), message: built.message }
    },

    async markSupplierSent({ bookingId, lineId }) {
      const got = await loadAskable(bookingId, lineId)
      if (!got.ok) return got
      const marked = await markRequestSent(userDb, actor, bookingId, got.line, got.status)
      if (!marked.ok) return marked
      return { ok: true, detail: { reminded: marked.reminded } }
    },

    async sendFollowUp(p) {
      const sent = await sendFollowUp(admin, { tenantId: actor.tenantId, userId: user.id, conversationId: p.conversation_id as string, language: p.language as FollowUpLanguage })
      return sent.ok ? { ok: true, detail: { message_id: sent.message.id ?? null } } : sent
    },

    async expiredPrices({ type, id, confirmed }) {
      const { data, error } = type === 'b2b'
        ? await admin.from('b2b_quotes').select('id, itinerary_id, services_snapshot').eq('id', id).eq('tenant_id', actor.tenantId).maybeSingle()
        : await admin.from('b2c_quotes').select('id, itinerary_id').eq('id', id).eq('tenant_id', actor.tenantId).maybeSingle()
      if (error || !data) return { status: 500, json: { success: false, error: 'Could not check the dates of the prices. Try again.' } }
      return expiredGate(admin, actor.tenantId, sentRecord(type, data), { userId: actor.userId, confirmed, record: false })
    },

    supplierMail: (intent, payload) => supplierMail({ admin, userDb, actor, user, appBase }, intent, payload),

    async previewSend(kind, p, opts) {
      if (kind === 'quote.send') {
        const shown = await sendQuoteEmail(admin, {
          tenantId: actor.tenantId, type: p.quote_type as 'b2c' | 'b2b', id: p.quote_id as string, to: p.recipient as string,
          allowIncomplete: opts.allowIncomplete, parts: opts.parts, appBase, sentBy: actor.userId, preview: true,
        })
        const emails = (shown.json as { preview?: PreviewedEmail[] }).preview
        return shown.ok && emails ? { ok: true, emails } : { ok: false, status: shown.status, error: String(shown.json.error ?? 'The email could not be prepared') }
      }
      const got = await loadAskable(p.booking_id as string, p.line_id as string)
      if (!got.ok) return got
      const built = await buildRequest(userDb, actor, p.booking_id as string, got.line, appBase)
      if (!built.ok) return built
      const mail = await requestEmail(userDb, actor, got.line, got.status, built)
      return mail.ok ? { ok: true, emails: [mail.email] } : mail
    },
  }
}
