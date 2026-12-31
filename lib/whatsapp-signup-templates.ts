// The follow-up messages of a company that has just connected its own
// WhatsApp account: created there, one per language, for WhatsApp to approve
// (docs/plans/CONNECT-WHATSAPP.md, stage B). Server only.
//
// Templates belong to an account, so the ones a company used before do not
// come along. Its own wording is kept when it has any; else a plain text with
// its name. Each is saved as the company's follow-up and waits for WhatsApp's
// approval, which arrives by itself (lib/whatsapp-template-store).
// MARKETING, because Meta counts writing first to an enquiry as that.

import type { SupabaseClient } from '@supabase/supabase-js'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'
import { checkNewTemplate, examplesNeeded, metaTemplatePayload } from '@/lib/whatsapp-template-new'
import { companyTemplates, saveTemplate } from '@/lib/whatsapp-template-store'
import { createMetaTemplate, listMetaTemplates } from '@/lib/whatsapp-templates-meta'

export const FOLLOW_UP_NAME = 'follow_up'

const LANGUAGES = ['en', 'es', 'ja'] as const
const TEXT: Record<(typeof LANGUAGES)[number], (company: string) => string> = {
  en: c => `Hello from ${c}. You wrote to us about a trip, and we would be glad to help you plan it. Reply here whenever suits you.`,
  es: c => `Hola, le escribe ${c}. Nos contactó sobre un viaje y con gusto le ayudamos a organizarlo. Responda aquí cuando le venga bien.`,
  ja: c => `${c}です。ご旅行についてお問い合わせいただき、ありがとうございます。ご計画をお手伝いいたしますので、ご都合のよいときにこちらへご返信ください。`,
}

/** How many were sent for approval. Never throws: the number works without them, and an admin can create them by hand. */
export async function sendFollowUpsForApproval(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: SupabaseClient<any, any, any>,
  tenantId: string,
): Promise<{ sent: number; failed: number }> {
  try {
    const connection = await connectionForTenant(tenantId)
    if (!connection) return { sent: 0, failed: 0 }
    const token = connectionToken(connection)
    const [{ data: tenant, error }, existing, saved] = await Promise.all([
      db.from('tenants').select('company_name').eq('id', tenantId).maybeSingle(),
      listMetaTemplates(connection.wabaId, undefined, token),
      companyTemplates(tenantId),
    ])
    if (error) throw new Error(error.message)
    const company = String(tenant?.company_name ?? '').replace(/[{}\s]+/g, ' ').trim()
    if (!company) return { sent: 0, failed: 0 }

    const results = await Promise.all(LANGUAGES.map(async language => {
      const own = saved.find(t => t.purpose === 'follow_up' && t.language === language)
      const name = own?.meta?.name ?? FOLLOW_UP_NAME
      const code = own?.meta?.language ?? language
      const body = own?.body ?? TEXT[language](company)
      // Saved with this account's verdict: the old account's approval says nothing here.
      const keep = (status: string, category: string | null) => saveTemplate(tenantId, {
        purpose: 'follow_up', language, body, fields: own?.fields ?? [], contentSid: own?.contentSid ?? null,
        meta: { name, language: code }, status, category, rejectionReason: null,
      })
      const there = existing.find(t => t.name === name && t.language === code)
      if (there) {
        if (there.body === body) await keep(there.status, there.category)
        return null
      }
      const checked = checkNewTemplate({ name, language: code, category: 'MARKETING', body, examples: Array(examplesNeeded(body)).fill('Maria') })
      if (!checked.ok) return false
      const made = await createMetaTemplate(connection.wabaId, metaTemplatePayload(checked.template), undefined, token)
      if (made.ok) await keep(made.status, made.category ?? 'MARKETING')
      return made.ok
    }))
    return { sent: results.filter(r => r === true).length, failed: results.filter(r => r === false).length }
  } catch (error) {
    console.error('Follow-up templates not created:', (error as Error).message)
    return { sent: 0, failed: LANGUAGES.length }
  }
}
