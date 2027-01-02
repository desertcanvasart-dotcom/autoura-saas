// ============================================
// Sending a trip plan (server)
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage B. One function sends: it keeps the
// snapshot, makes the page link (one live link per plan), renders the PDF
// when it goes, and sends by WhatsApp (the company's number, saved in the
// chat) or email (the company's sender, replies to the company). The new link
// is stored before the message goes and removed again if sending fails, so a
// message never carries a link that does not open; the plan's earlier link
// is closed only after the message went.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { generateShareToken, isValidShareToken } from '@/lib/itinerary-share'
import { loadDocumentIdentity } from '@/lib/document-identity'
import { uploadShareablePdf } from '@/lib/storage/shareable-pdf'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { sendMail } from '@/lib/email-send'
import type { PreviewedEmail } from '@/lib/email/email-preview'
import { suppressedAmong } from '@/lib/email-suppression'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { resolveSender } from '@/lib/tenant-email-domain'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { loadVocabularyForTenant } from '@/lib/vocabulary-server'
import { labelFor } from '@/lib/vocabulary'
import { includesPage, includesPdf } from '@/lib/quotes/send-parts'
import TripPlanPDF from '@/components/pdf/TripPlanPDF'
import { optionName, planOptions, type PlanRow } from './core'
import { PLAN_COLS } from './server'
import { planSnapshotIn } from './language'
import { documentText } from '@/lib/customer-language/document-words'
import '@/lib/customer-language/document-language-server'
import {
  planEmailHtml, planEmailSubject, planLinkExpiresAt, planPageUrl, planWhatsAppText, readSnapshot,
  statusAfterSend, type PlanSnapshot, type SendRequest,
} from './send'

export interface PlanSendRow {
  id: string
  tenant_id: string
  plan_id: string
  token: string
  snapshot: unknown
  channel: string
  parts: string
  recipient: string | null
  message: string | null
  created_at: string
  expires_at: string
  revoked_at: string | null
  view_count: number
  first_viewed_at: string | null
  last_viewed_at: string | null
  answer: 'agreed' | 'changes' | null
  answer_note: string | null
  answer_option: number | null
  answer_name: string | null
  answered_at: string | null
}

export const SEND_COLS = 'id, tenant_id, plan_id, token, snapshot, channel, parts, recipient, message, created_at, expires_at, revoked_at, view_count, first_viewed_at, last_viewed_at, answer, answer_note, answer_option, answer_name, answered_at'

/** The live sending for a token: unknown, closed or expired is null (a 404). */
export async function loadLiveSend(db: SupabaseClient, token: string, now: Date): Promise<PlanSendRow | null> {
  if (!isValidShareToken(token)) return null
  const { data } = await db.from('trip_plan_sends').select(SEND_COLS).eq('token', token).maybeSingle()
  const row = data as PlanSendRow | null
  if (!row || row.revoked_at || new Date(row.expires_at) <= now) return null
  return row
}

/** The hotel level in the company's words ("No hotels" for none). */
export async function hotelLevelLabel(db: SupabaseClient, tenantId: string, level: string | null): Promise<string | null> {
  if (!level) return null
  if (level === 'none') return 'No hotels'
  const tiers = await loadVocabularyForTenant(db as never, tenantId, 'tier').catch(() => [])
  return labelFor(tiers, level) || level
}

export async function renderPlanPdf(snapshot: PlanSnapshot, tenantId: string, reference: string): Promise<Buffer> {
  const identity = await loadDocumentIdentity(tenantId)
  const own = snapshot.language ? documentText(snapshot.language).w : null
  const company = own ? { ...identity, footerLabels: { license: own.licenseNo, tax: own.taxNo } } : identity
  return (await renderToBuffer(createElement(TripPlanPDF, { snapshot, company, reference }) as never)) as Buffer
}

export const pdfFileName = (s: PlanSnapshot) => `${s.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').slice(0, 80) || 'trip-plan'}.pdf`

export type SendOutcome =
  | { ok: true; send: PlanSendRow; pageUrl: string | null; warning?: string }
  | { ok: false; status: number; error: string }

export async function sendPlan(db: SupabaseClient, o: {
  tenantId: string
  userId: string | null
  planId: string
  req: SendRequest
  appBase: string
  /** Answer with the email itself; nothing is sent, kept or linked. */
  preview?: boolean
}): Promise<SendOutcome | { ok: true; preview: PreviewedEmail }> {
  const { tenantId, req } = o
  const { data } = await db.from('trip_plans').select(PLAN_COLS).eq('tenant_id', tenantId).eq('id', o.planId).maybeSingle()
  const plan = data as PlanRow | null
  if (!plan) return { ok: false, status: 404, error: msg('This plan is not there any more.') }
  if (plan.kind !== 'plan') return { ok: false, status: 400, error: msg('A saved plan is not sent: start a plan from it for the customer.') }
  const empty = planOptions(plan).findIndex(o => !o.days.length)
  if (empty === 0 && planOptions(plan).length === 1) return { ok: false, status: 400, error: msg('Add the days before sending the plan.') }
  if (empty >= 0) return { ok: false, status: 400, error: `${optionName(planOptions(plan)[empty], empty)} has no days yet: add them, or remove that option.` }

  const made = await planSnapshotIn(db, tenantId, plan, await hotelLevelLabel(db, tenantId, plan.hotel_level), req.language ?? 'en', req.asWritten === true)
  if ('error' in made) return { ok: false, status: 409, error: made.error }
  const { snapshot } = made
  const now = new Date()
  const token = generateShareToken()
  const base = await customerLinkBaseFor(db, tenantId, o.appBase)
  const withPage = includesPage(req.parts)
  const pageUrl = withPage ? planPageUrl(base, token) : null
  const sender = await loadSenderTenant(tenantId)
  const company = sender?.company_name || ''

  if (req.channel === 'email' && req.to && (await suppressedAmong([req.to])).size > 0) {
    return { ok: false, status: 422, error: `Not sent: ${req.to} bounced or reported spam before. Check the address with the client.` }
  }

  const email = {
    to: req.to ?? '',
    subject: planEmailSubject(snapshot, company),
    html: planEmailHtml({ snapshot, company, pageUrl, pdf: includesPdf(req.parts), note: req.note }),
  }
  if (o.preview) return { ok: true, preview: { ...email, attachments: includesPdf(req.parts) ? [pdfFileName(snapshot)] : [] } }

  // Kept first, so the link in the message opens.
  const { data: inserted, error: insErr } = await db.from('trip_plan_sends').insert({
    tenant_id: tenantId,
    plan_id: plan.id,
    token,
    snapshot,
    channel: req.channel,
    parts: req.parts,
    recipient: req.to,
    message: req.note,
    sent_by: o.userId,
    expires_at: planLinkExpiresAt(now).toISOString(),
  }).select(SEND_COLS).single()
  if (insErr || !inserted) {
    console.error('sendPlan insert:', insErr)
    return { ok: false, status: 500, error: msg('Could not keep the sending') }
  }
  const send = inserted as PlanSendRow
  const undo = async () => { await db.from('trip_plan_sends').delete().eq('id', send.id) }

  let warning: string | undefined
  try {
    const pdf = includesPdf(req.parts) ? await renderPlanPdf(snapshot, tenantId, now.toISOString().slice(0, 10)) : null
    if (req.channel === 'whatsapp') {
      let mediaUrl: string | undefined
      if (pdf) {
        const up = await uploadShareablePdf(db, { tenantId, kind: 'quotes', fileName: `plan-${plan.id}-${Date.now()}.pdf`, bytes: pdf, bucket: 'quote-pdfs' })
        if (!up.ok) { await undo(); return { ok: false, status: 500, error: msg('Could not make the PDF for WhatsApp') } }
        mediaUrl = up.url
      }
      const body = req.note ? `${req.note}\n\n${planWhatsAppText({ snapshot, company, pageUrl, pdf: !!pdf })}` : planWhatsAppText({ snapshot, company, pageUrl, pdf: !!pdf })
      const sent = await sendWhatsAppMessage({ chat: 'save', tenantId, to: req.to!, body, ...(mediaUrl ? { mediaUrl } : {}) })
      if (!sent.success) { await undo(); return { ok: false, status: 502, error: sent.error || 'WhatsApp did not take the message' } }
      warning = sent.warning
    } else if (req.channel === 'email') {
      const sentMail = await sendMail({
        ...email,
        from: resolveSender(sender, process.env.RESEND_FROM_EMAIL || 'quotes@getautoura.net').from,
        ...(sender?.contact_email ? { replyTo: sender.contact_email } : {}),
        ...(pdf ? { attachments: [{ filename: pdfFileName(snapshot), content: pdf.toString('base64') }] } : {}),
      })
      if (!sentMail.success) { await undo(); return { ok: false, status: 502, error: sentMail.error || 'The email did not go' } }
    }
  } catch (err) {
    console.error('sendPlan:', err)
    await undo()
    return { ok: false, status: 500, error: msg('The plan could not be sent') }
  }

  // Sent: the plan's earlier link closes (one live link per plan), and the
  // plan shows Sent.
  await db.from('trip_plan_sends').update({ revoked_at: now.toISOString() })
    .eq('tenant_id', tenantId).eq('plan_id', plan.id).neq('id', send.id).is('revoked_at', null)
  await db.from('trip_plans').update({ status: statusAfterSend(plan.status), updated_at: now.toISOString() })
    .eq('tenant_id', tenantId).eq('id', plan.id)
  return { ok: true, send, pageUrl, ...(warning ? { warning } : {}) }
}

export { readSnapshot }
