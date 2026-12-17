// ============================================
// The company's approved WhatsApp follow-up, ready or sent
// ============================================
// After 24 hours of silence only an approved template goes through
// (lib/whatsapp-templates.ts). The inbox sends one by hand; an agent may
// PROPOSE one, which a person approves (docs/plans/ENQUIRY-AGENT.md). Both
// use this. `db` is a client the caller may trust: every read names the
// company.

import { sendWhatsAppTemplate } from '@/lib/whatsapp'
import { assignOnReply } from '@/lib/inbox/who-replied'
import { createAdminClient } from '@/lib/supabase-server'
import { findBlocked } from '@/lib/whatsapp-blocked'
import { fillTemplate, followUpOrder, readFollowUpTemplates, templateVariables, windowState, type FollowUpLanguage } from '@/lib/whatsapp-templates'
import { fpTime, type BuiltTarget } from '@/lib/agents/intents'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any }

interface Thread { id: string; phone_number: string; client_name: string | null; client_id: string | null }
const firstNameOf = (name: string | null) => (name ?? '').trim().split(/\s+/)[0] || null
const e164 = (n: string) => (n.startsWith('+') ? n : `+${n}`)

/** The conversation, and the last message each way; null when it is not this company's. */
async function readThread(db: Db, tenantId: string, id: string) {
  const last = (direction: 'inbound' | 'outbound') => db.from('whatsapp_messages').select('created_at')
    .eq('tenant_id', tenantId).eq('conversation_id', id).eq('direction', direction).order('created_at', { ascending: false }).limit(1).maybeSingle()
  const [conv, tenant, blocked, theirs, ours, inbox] = await Promise.all([
    db.from('whatsapp_conversations').select('id, phone_number, client_name, client_id').eq('id', id).eq('tenant_id', tenantId).maybeSingle(),
    db.from('tenants').select('settings').eq('id', tenantId).maybeSingle(),
    db.from('whatsapp_blocked_numbers').select('phone_number').eq('tenant_id', tenantId),
    last('inbound'), last('outbound'),
    db.from('unified_conversations').select('id').eq('tenant_id', tenantId).eq('whatsapp_conversation_id', id).limit(1).maybeSingle(),
  ])
  for (const r of [conv, tenant, blocked, theirs, ours]) if (r.error) throw new Error(r.error.message)
  if (!conv.data) return null
  return {
    thread: conv.data as Thread, templates: readFollowUpTemplates(tenant.data?.settings),
    blocked: !!findBlocked((blocked.data ?? []) as { phone_number: string }[], conv.data.phone_number),
    inboxId: (inbox.data?.id as string | undefined) ?? null,
    theirs: (theirs.data?.created_at as string | undefined) ?? null, ours: (ours.data?.created_at as string | undefined) ?? null,
  }
}

/** The texts the company may send here, the customer's language first. */
export async function followUpTexts(db: Db, tenantId: string, conversationId: string, language: string | null): Promise<{ window_open: boolean; templates: { language: FollowUpLanguage; text: string }[] }> {
  const r = await readThread(db, tenantId, conversationId)
  if (!r || r.blocked) return { window_open: false, templates: [] }
  const templates = followUpOrder(language).flatMap(l => {
    const t = r.templates[l]
    const vars = t ? templateVariables(t.body, { clientFirstName: firstNameOf(r.thread.client_name) }) : null
    return t && vars ? [{ language: l, text: fillTemplate(t.body, vars) }] : []
  })
  return { window_open: windowState(r.theirs).open, templates }
}

/** What approving would send. The fingerprint holds both last messages: anybody writing since stops it. */
export async function followUpTarget(db: Db, tenantId: string, conversationId: string, language: FollowUpLanguage): Promise<BuiltTarget> {
  const r = await readThread(db, tenantId, conversationId)
  if (!r) return { ok: false, status: 404, code: 'not_found', message: 'No such WhatsApp conversation in this company.' }
  if (r.blocked) return { ok: false, status: 409, code: 'blocked', message: 'This number is blocked.' }
  if (windowState(r.theirs).open) return { ok: false, status: 409, code: 'window_open', message: 'They wrote in the last 24 hours, so a normal message can go: draft a reply instead.' }
  const template = r.templates[language]
  if (!template) return { ok: false, status: 409, code: 'no_template', message: 'The company has no approved follow-up message in this language.' }
  const vars = templateVariables(template.body, { clientFirstName: firstNameOf(r.thread.client_name) })
  if (!vars) return { ok: false, status: 409, code: 'no_name', message: 'This follow-up message needs the client\'s name, and the conversation has none.' }
  const text = fillTemplate(template.body, vars)
  const recipient = e164(r.thread.phone_number)
  return {
    ok: true,
    target: {
      targetTable: 'whatsapp_conversations',
      payload: { conversation_id: conversationId, channel: 'whatsapp', recipient, language },
      preview: { what: `Follow up ${r.thread.client_name || recipient} on WhatsApp`, recipient_name: r.thread.client_name, recipient, channel: 'whatsapp', language, message: text, inbox_id: r.inboxId },
      fingerprint: ['follow_up', recipient, fpTime(r.theirs), fpTime(r.ours), text].join('|'),
    },
  }
}

type Sent = { ok: true; message: Record<string, unknown> } | { ok: false; status: number; error: string }

/** Send it as this person, and keep it in the conversation. */
export async function sendFollowUp(db: Db, p: { tenantId: string; userId: string; conversationId: string; language: FollowUpLanguage }): Promise<Sent> {
  const { data: conv } = await db.from('whatsapp_conversations').select('id, phone_number, client_name').eq('id', p.conversationId).eq('tenant_id', p.tenantId).maybeSingle()
  if (!conv) return { ok: false, status: 404, error: 'Conversation not found' }
  const { data: tenant } = await db.from('tenants').select('settings').eq('id', p.tenantId).maybeSingle()
  const template = readFollowUpTemplates(tenant?.settings)[p.language]
  if (!template) return { ok: false, status: 400, error: 'No approved follow-up template for this language. Add one in Settings → WhatsApp.' }
  const variables = templateVariables(template.body, { clientFirstName: firstNameOf(conv.client_name) })
  if (!variables) return { ok: false, status: 400, error: "This template needs the client's name. Add it to the conversation first." }
  const text = fillTemplate(template.body, variables)

  const sent = await sendWhatsAppTemplate({
    to: e164(String(conv.phone_number)),
    template: { contentSid: template.contentSid, meta: template.meta },
    variables,
    text,
    tenantId: p.tenantId,
    statusCallback: `${process.env.NEXT_PUBLIC_APP_URL || 'https://autoura.net'}/api/whatsapp/status-callback`,
  })
  if (!sent.success || !sent.messageId) return { ok: false, status: 502, error: sent.error || 'WhatsApp did not accept the template' }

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
