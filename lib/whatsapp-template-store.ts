// ============================================
// A company's WhatsApp templates: read, saved, kept up to date. Server only.
// ============================================
// The table is written with the server's own client; every caller has checked
// that the person is an owner or admin, or that Meta signed the news.

import { createAdminClient } from '@/lib/supabase-server'
import { conversationPhoneKeys } from '@/lib/whatsapp-phone'
import { languageFromPreferred } from '@/lib/customer-language/languages'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'
import { metaBusinessAccountIds } from '@/lib/whatsapp-meta-numbers'
import { fetchMetaTemplate, type OwnMetaAccount } from '@/lib/whatsapp-templates-meta'
import { fetchTwilioTemplate } from '@/lib/whatsapp-templates-twilio'
import type { MetaTemplateUpdate } from '@/lib/whatsapp-cloud-api'
import {
  blanksIn, isFollowUpLanguage, readTemplate, type FollowUpLanguage, type StoredTemplate, type TemplateField, type TemplatePurpose,
} from '@/lib/whatsapp-templates'

const COLUMNS = 'purpose, language, body, fields, content_sid, meta_name, meta_language, status, category, rejection_reason'

/** Throws when they cannot be read. */
export async function companyTemplates(tenantId: string): Promise<StoredTemplate[]> {
  const { data, error } = await createAdminClient().from('whatsapp_templates').select(COLUMNS).eq('tenant_id', tenantId)
  if (error) throw new Error(`WhatsApp templates: ${error.message}`)
  return (data ?? []).flatMap(r => readTemplate(r) ?? [])
}

/** The preferred language of the client this phone chats as; null when none is saved. */
export async function chatLanguage(tenantId: string, phone: string): Promise<FollowUpLanguage | null> {
  const db = createAdminClient()
  const { data: chat } = await db.from('whatsapp_conversations').select('client_id')
    .eq('tenant_id', tenantId).in('phone_number', conversationPhoneKeys(phone)).not('client_id', 'is', null).limit(1).maybeSingle()
  if (!chat?.client_id) return null
  const { data: client } = await db.from('clients').select('preferred_language').eq('id', chat.client_id).eq('tenant_id', tenantId).maybeSingle()
  return client?.preferred_language ? languageFromPreferred(client.preferred_language) : null
}

/** The company's own WhatsApp account, or null to look in the platform's. Throws when it cannot be used. */
export async function ownMetaAccount(tenantId: string): Promise<OwnMetaAccount | null> {
  const connection = await connectionForTenant(tenantId)
  return connection && { wabaId: connection.wabaId, token: connectionToken(connection) }
}

/** Kept whole: one row per purpose and language. */
export async function saveTemplate(tenantId: string, t: StoredTemplate): Promise<void> {
  const now = new Date().toISOString()
  const { error } = await createAdminClient().from('whatsapp_templates').upsert({
    tenant_id: tenantId, purpose: t.purpose, language: t.language, body: t.body, fields: t.fields,
    content_sid: t.contentSid, meta_name: t.meta?.name ?? null, meta_language: t.meta?.language ?? null,
    status: t.status, category: t.category, rejection_reason: t.rejectionReason, status_at: now, updated_at: now,
  }, { onConflict: 'tenant_id,purpose,language' })
  if (error) throw new Error(error.message)
}

export async function removeTemplate(tenantId: string, purpose: TemplatePurpose, language: FollowUpLanguage): Promise<void> {
  const { error } = await createAdminClient().from('whatsapp_templates').delete()
    .eq('tenant_id', tenantId).eq('purpose', purpose).eq('language', language)
  if (error) throw new Error(error.message)
}

/** Its blanks, as far as the old choices still fit a new text. {{1}} alone is nearly always the name; anything else is asked. */
export const fieldsFor = (body: string, purpose: TemplatePurpose, was: StoredTemplate | undefined): TemplateField[] =>
  was && was.body === body ? was.fields : purpose === 'follow_up' && blanksIn(body) === 1 ? ['first_name'] : []

/**
 * WhatsApp's verdict on each, asked again where the company's number sends
 * from. One that cannot be asked keeps what is known; a changed one is saved.
 */
export async function refreshStatuses(tenantId: string, list: StoredTemplate[], provider: 'twilio' | 'meta'): Promise<StoredTemplate[]> {
  const own = provider === 'meta' ? ownMetaAccount(tenantId) : Promise.resolve(null)
  own.catch(() => {}) // each lookup below says so for itself
  return Promise.all(list.map(async t => {
    try {
      const now = provider === 'meta'
        ? t.meta && await fetchMetaTemplate(t.meta.name, t.meta.language, undefined, await own)
        : t.contentSid ? { category: t.category, ...(await fetchTwilioTemplate(t.contentSid)) } : null
      if (!now) return t
      const next = { ...t, status: now.approval, category: now.category, rejectionReason: now.rejectionReason }
      if (next.status !== t.status || next.category !== t.category || next.rejectionReason !== t.rejectionReason) await saveTemplate(tenantId, next)
      return next
    } catch {
      return t
    }
  }))
}

/**
 * Meta's news about a template (field message_template_status_update). A
 * company that connected its own account hears about that account only; the
 * platform's accounts are for the companies that did not.
 */
export async function applyTemplateUpdate(u: MetaTemplateUpdate): Promise<void> {
  const db = createAdminClient()
  const [own, connected, rows] = await Promise.all([
    db.from('whatsapp_connections').select('tenant_id').eq('waba_id', u.wabaId),
    db.from('whatsapp_connections').select('tenant_id').in('state', ['active', 'needs_attention']),
    db.from('whatsapp_templates').select('id, tenant_id').eq('meta_name', u.name).eq('meta_language', u.language),
  ])
  for (const r of [own, connected, rows]) if (r.error) throw new Error(r.error.message)
  const mine = new Set((own.data ?? []).map(r => r.tenant_id))
  const elsewhere = new Set((connected.data ?? []).map(r => r.tenant_id))
  const platform = metaBusinessAccountIds().includes(u.wabaId)
  const ids = (rows.data ?? []).filter(r => mine.has(r.tenant_id) || (platform && !elsewhere.has(r.tenant_id))).map(r => r.id)
  if (!ids.length) return
  const now = new Date().toISOString()
  const { error } = await db.from('whatsapp_templates')
    .update({ status: u.status, rejection_reason: u.reason, status_at: now, updated_at: now }).in('id', ids)
  if (error) throw new Error(error.message)
}

/** Meta's code as one of our languages: "pt_BR" → pt, "zh_CN" → zh. */
export const languageOfMeta = (code: string): FollowUpLanguage | null => {
  const l = code.split('_')[0]
  return isFollowUpLanguage(l) ? l : null
}
