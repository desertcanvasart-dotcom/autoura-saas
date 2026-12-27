// The follow-up messages of a company that has just connected its own
// WhatsApp account: created there, one per language, for WhatsApp to approve
// (docs/plans/CONNECT-WHATSAPP.md, stage B). Server only.
//
// Templates belong to an account, so the ones a company used before do not
// come along. Its own wording is kept when it has any; else a plain text with
// its name. An admin adds each under Follow-up templates once it is approved.
// MARKETING, because Meta counts writing first to an enquiry as that.

import type { SupabaseClient } from '@supabase/supabase-js'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'
import { checkNewTemplate, examplesNeeded, metaTemplatePayload } from '@/lib/whatsapp-template-new'
import { FOLLOW_UP_LANGUAGES, readFollowUpTemplates, type FollowUpLanguage } from '@/lib/whatsapp-templates'
import { createMetaTemplate, listMetaTemplates } from '@/lib/whatsapp-templates-meta'

export const FOLLOW_UP_NAME = 'follow_up'

const TEXT: Record<FollowUpLanguage, (company: string) => string> = {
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
    const [{ data: tenant, error }, existing] = await Promise.all([
      db.from('tenants').select('company_name, settings').eq('id', tenantId).maybeSingle(),
      listMetaTemplates(connection.wabaId, undefined, token),
    ])
    if (error) throw new Error(error.message)
    const company = String(tenant?.company_name ?? '').replace(/[{}\s]+/g, ' ').trim()
    if (!company) return { sent: 0, failed: 0 }
    const saved = readFollowUpTemplates(tenant?.settings)

    const results = await Promise.all(FOLLOW_UP_LANGUAGES.map(async language => {
      const own = saved[language]
      const name = own?.meta?.name ?? FOLLOW_UP_NAME
      const code = own?.meta?.language ?? language
      if (existing.some(t => t.name === name && t.language === code)) return null
      const body = own?.body ?? TEXT[language](company)
      const checked = checkNewTemplate({ name, language: code, category: 'MARKETING', body, examples: Array(examplesNeeded(body)).fill('Maria') })
      if (!checked.ok) return false
      return (await createMetaTemplate(connection.wabaId, metaTemplatePayload(checked.template), undefined, token)).ok
    }))
    return { sent: results.filter(r => r === true).length, failed: results.filter(r => r === false).length }
  } catch (error) {
    console.error('Follow-up templates not created:', (error as Error).message)
    return { sent: 0, failed: FOLLOW_UP_LANGUAGES.length }
  }
}
