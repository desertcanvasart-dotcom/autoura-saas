// ============================================
// The company's approved WhatsApp follow-up, ready or sent
// ============================================
// After 24 hours of silence only an approved template goes through
// (lib/whatsapp-templates.ts), and none to somebody who said stop. The inbox sends one by hand; an agent may
// PROPOSE one, which a person approves (docs/plans/ENQUIRY-AGENT.md). Both
// use this. `db` is a client the caller may trust: every read names the
// company.

import { providerForTenant, sendWhatsAppTemplate } from '@/lib/whatsapp'
import { assignOnReply } from '@/lib/inbox/who-replied'
import { createAdminClient } from '@/lib/supabase-server'
import { findBlocked } from '@/lib/whatsapp-blocked'
import { chatPhoneText, isWhatsAppUserId } from '@/lib/whatsapp-phone'
import {
  fillTemplate, firstNameOf, followUpOrder, readTemplate, templateProblem, templateVariables, windowState,
  type FollowUpLanguage, type StoredTemplate, type TemplateValues,
} from '@/lib/whatsapp-templates'
import { fpTime, type BuiltTarget } from '@/lib/agents/intents'
import { msg } from '@/lib/i18n/core'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any }

interface Thread { id: string; phone_number: string; client_name: string | null; client_id: string | null }
const TEMPLATE_COLUMNS = 'purpose, language, body, fields, content_sid, meta_name, meta_language, status, category, rejection_reason'
type Provider = 'twilio' | 'meta'

/** The company's follow-ups that can go today, by language. */
const sendable = (rows: unknown[] | null, provider: Provider) => new Map(
  (rows ?? []).flatMap(r => readTemplate(r) ?? []).filter(t => t.purpose === 'follow_up' && !templateProblem(t, provider)).map(t => [t.language, t] as const),
)
/** Its text for this person; null when a blank has nothing to go in it. */
const textFor = (t: StoredTemplate | undefined, values: TemplateValues) => {
  const variables = t && templateVariables(t, values)
  return t && variables ? { template: t, variables, text: fillTemplate(t.body, variables) } : null
}
const e164 = (n: string) => (n.startsWith('+') || isWhatsAppUserId(n) ? n : `+${n}`)

/** Since when this phone asked to stop; null when it did not, or wrote again. */
async function stoppedAt(db: Db, tenantId: string, phone: string): Promise<string | null> {
  const { data, error } = await db.from('whatsapp_consent_events').select('kind, happened_at').eq('tenant_id', tenantId).eq('phone_number', e164(phone))
    .order('happened_at', { ascending: false }).order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.kind === 'opt_out' ? data.happened_at : null
}

/** The conversation, and the last message each way; null when it is not this company's. */
async function readThread(db: Db, tenantId: string, id: string) {
  const last = (direction: 'inbound' | 'outbound') => db.from('whatsapp_messages').select('created_at')
    .eq('tenant_id', tenantId).eq('conversation_id', id).eq('direction', direction).order('created_at', { ascending: false }).limit(1).maybeSingle()
  const [conv, tenant, blocked, theirs, ours, inbox, saved, provider] = await Promise.all([
    db.from('whatsapp_conversations').select('id, phone_number, client_name, client_id').eq('id', id).eq('tenant_id', tenantId).maybeSingle(),
    db.from('tenants').select('company_name').eq('id', tenantId).maybeSingle(),
    db.from('whatsapp_blocked_numbers').select('phone_number').eq('tenant_id', tenantId),
    last('inbound'), last('outbound'),
    db.from('unified_conversations').select('id').eq('tenant_id', tenantId).eq('whatsapp_conversation_id', id).limit(1).maybeSingle(),
    db.from('whatsapp_templates').select(TEMPLATE_COLUMNS).eq('tenant_id', tenantId),
    providerForTenant(tenantId),
  ])
  for (const r of [conv, tenant, blocked, theirs, ours, saved]) if (r.error) throw new Error(r.error.message)
  if (!conv.data) return null
  const stopped = await stoppedAt(db, tenantId, conv.data.phone_number)
  return {
    thread: conv.data as Thread, templates: sendable(saved.data, provider), stopped,
    values: { first_name: firstNameOf(conv.data.client_name), company: tenant.data?.company_name as string | undefined },
    blocked: !!findBlocked((blocked.data ?? []) as { phone_number: string }[], conv.data.phone_number),
    inboxId: (inbox.data?.id as string | undefined) ?? null,
    theirs: (theirs.data?.created_at as string | undefined) ?? null, ours: (ours.data?.created_at as string | undefined) ?? null,
  }
}

/** The texts the company may send here, the customer's language first. */
export async function followUpTexts(db: Db, tenantId: string, conversationId: string, language: string | null): Promise<{ window_open: boolean; templates: { language: FollowUpLanguage; text: string }[] }> {
  const r = await readThread(db, tenantId, conversationId)
  if (!r || r.blocked || r.stopped) return { window_open: false, templates: [] }
  const templates = followUpOrder(language).flatMap(l => {
    const ready = textFor(r.templates.get(l), r.values)
    return ready ? [{ language: l, text: ready.text }] : []
  })
  return { window_open: windowState(r.theirs).open, templates }
}

/** What approving would send. The fingerprint holds both last messages: anybody writing since stops it. */
export async function followUpTarget(db: Db, tenantId: string, conversationId: string, language: FollowUpLanguage): Promise<BuiltTarget> {
  const r = await readThread(db, tenantId, conversationId)
  if (!r) return { ok: false, status: 404, code: 'not_found', message: 'No such WhatsApp conversation in this company.' }
  if (r.blocked) return { ok: false, status: 409, code: 'blocked', message: 'This number is blocked.' }
  if (r.stopped) return { ok: false, status: 409, code: 'stopped', message: 'They asked to stop WhatsApp messages. Nothing can go until they write again.' }
  if (windowState(r.theirs).open) return { ok: false, status: 409, code: 'window_open', message: 'They wrote in the last 24 hours, so a normal message can go: draft a reply instead.' }
  const template = r.templates.get(language)
  if (!template) return { ok: false, status: 409, code: 'no_template', message: 'The company has no approved follow-up message in this language.' }
  const ready = textFor(template, r.values)
  if (!ready) return { ok: false, status: 409, code: 'no_name', message: 'This follow-up message needs the client\'s name, and the conversation has none.' }
  const { text } = ready
  const recipient = e164(r.thread.phone_number)
  return {
    ok: true,
    target: {
      targetTable: 'whatsapp_conversations',
      payload: { conversation_id: conversationId, channel: 'whatsapp', recipient, language },
      preview: { what: `Follow up ${r.thread.client_name || chatPhoneText(recipient)} on WhatsApp`, recipient_name: r.thread.client_name, recipient: chatPhoneText(recipient), channel: 'whatsapp', language, message: text, inbox_id: r.inboxId },
      fingerprint: ['follow_up', recipient, fpTime(r.theirs), fpTime(r.ours), text].join('|'),
    },
  }
}

type Sent = { ok: true; message: Record<string, unknown> } | { ok: false; status: number; error: string }

/** Send it as this person, and keep it in the conversation. */
export async function sendFollowUp(db: Db, p: { tenantId: string; userId: string; conversationId: string; language: FollowUpLanguage }): Promise<Sent> {
  const { data: conv } = await db.from('whatsapp_conversations').select('id, phone_number, client_name').eq('id', p.conversationId).eq('tenant_id', p.tenantId).maybeSingle()
  if (!conv) return { ok: false, status: 404, error: msg('Conversation not found') }
  const [{ data: tenant }, stored, provider] = await Promise.all([
    db.from('tenants').select('company_name').eq('id', p.tenantId).maybeSingle(),
    db.from('whatsapp_templates').select(TEMPLATE_COLUMNS).eq('tenant_id', p.tenantId),
    providerForTenant(p.tenantId),
  ])
  if (stored.error) return { ok: false, status: 500, error: stored.error.message }
  const template = sendable(stored.data, provider).get(p.language)
  if (!template) return { ok: false, status: 400, error: msg('No approved follow-up template for this language. Add one in Settings → WhatsApp.') }
  const ready = textFor(template, { first_name: firstNameOf(conv.client_name), company: tenant?.company_name })
  if (!ready) return { ok: false, status: 400, error: "This template needs the client's name. Add it to the conversation first." }
  const { variables, text } = ready

  const sent = await sendWhatsAppTemplate({
    to: e164(String(conv.phone_number)),
    template: { contentSid: template.contentSid ?? undefined, meta: template.meta ?? undefined },
    category: template.category ?? undefined,
    variables,
    text,
    tenantId: p.tenantId,
    statusCallback: `${process.env.NEXT_PUBLIC_APP_URL || 'https://autoura.net'}/api/whatsapp/status-callback`,
  })
  if (!sent.success || !sent.messageId) return { ok: false, status: sent.code ? 409 : 502, error: sent.error || msg('WhatsApp did not accept the template') }

  const now = new Date().toISOString()
  const { data: saved, error } = await db.from('whatsapp_messages').insert({
    tenant_id: p.tenantId,
    conversation_id: p.conversationId,
    message_sid: sent.messageId,
    direction: 'outbound',
    message_body: text,
    status: 'sent',
    sent_at: now,
    sent_by: p.userId,
    metadata: { template: 'follow_up', language: p.language, content_sid: template.contentSid ?? null, meta_template: template.meta?.name ?? null },
  }).select().single()
  if (error) return { ok: false, status: 500, error: `WhatsApp took the message, but it could not be saved here: ${error.message}` }

  await db.from('whatsapp_conversations').update({ last_message_at: now, updated_at: now }).eq('id', p.conversationId).eq('tenant_id', p.tenantId)
  await assignOnReply(createAdminClient() as never, { tenantId: p.tenantId, userId: p.userId, channel: 'whatsapp', conversationId: p.conversationId })
  return { ok: true, message: saved as Record<string, unknown> }
}
