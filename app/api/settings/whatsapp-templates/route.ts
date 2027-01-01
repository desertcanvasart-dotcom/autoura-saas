import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import {
  blanksIn, isContentSid, isFollowUpLanguage, isMetaTemplateName, isTemplatePurpose, purposeInfo, templateProblem,
  type StoredTemplate, type TemplateField,
} from '@/lib/whatsapp-templates'
import { companyTemplates, fieldsFor, ownMetaAccount, refreshStatuses, removeTemplate, saveTemplate } from '@/lib/whatsapp-template-store'
import { fetchTwilioTemplate } from '@/lib/whatsapp-templates-twilio'
import { fetchMetaTemplate } from '@/lib/whatsapp-templates-meta'
import { providerForTenant } from '@/lib/whatsapp'

// ============================================
// The company's WhatsApp templates (lib/whatsapp-templates.ts)
// ============================================
// GET → every saved one with WhatsApp's verdict, asked again now, and what
//       still keeps it from being sent; and which connection the number uses.
// PUT { purpose, language, contentSid | metaName } — owners and admins.
//       Checked where it lives (Twilio, or Meta's WhatsApp account): it must
//       exist, and its text is kept. One WhatsApp is still reading is saved
//       and waits. "" removes that id; with neither left, the row goes.
// PUT { purpose, language, fields } → what goes in each blank.

type Row = StoredTemplate & { problem: string | null }

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  try {
    const [saved, provider] = await Promise.all([companyTemplates(tenant_id), providerForTenant(tenant_id)])
    const templates: Row[] = (await refreshStatuses(tenant_id, saved, provider)).map(t => ({ ...t, problem: templateProblem(t, provider) }))
    return NextResponse.json({ success: true, data: { templates, provider } })
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { purpose, language } = body
  const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 })
  if (!isTemplatePurpose(purpose)) return fail(msg('Choose what the template is for.'))
  if (!isFollowUpLanguage(language)) return fail(msg('Choose a language from the list.'))

  try {
    const was = (await companyTemplates(tenant_id)).find(t => t.purpose === purpose && t.language === language)
    let next: StoredTemplate

    if ('fields' in body) {
      if (!was) return NextResponse.json({ success: false, error: msg('This template is not saved yet.') }, { status: 404 })
      const allowed: readonly string[] = purposeInfo(purpose).fields
      const fields: unknown[] = Array.isArray(body.fields) ? body.fields : []
      if (fields.length !== blanksIn(was.body) || !fields.every(f => typeof f === 'string' && allowed.includes(f))) return fail(msg('Choose what goes in each blank.'))
      next = { ...was, fields: fields as TemplateField[] }
    } else {
      const asMeta = 'metaName' in body
      const raw = String((asMeta ? body.metaName : body.contentSid) ?? '').trim()
      const base: StoredTemplate = was ?? { purpose, language, body: '', fields: [], contentSid: null, meta: null, status: 'pending', category: null, rejectionReason: null }
      if (!raw) {
        next = asMeta ? { ...base, meta: null } : { ...base, contentSid: null }
        if (!next.meta && !next.contentSid) {
          await removeTemplate(tenant_id, purpose, language)
          return NextResponse.json({ success: true, data: { template: null } })
        }
      } else {
        if (asMeta && !isMetaTemplateName(raw)) return fail(msg('A Meta template name has lower-case letters, digits and underscores only, as in WhatsApp Manager.'))
        if (!asMeta && !isContentSid(raw)) return fail(msg('A Twilio template ID starts with HX and has 34 characters.'))
        let info: { approval: string; body: string; rejectionReason: string | null; category?: string | null }
        let ids: Pick<StoredTemplate, 'meta' | 'contentSid'>
        try {
          if (asMeta) {
            const found = await fetchMetaTemplate(raw, language, undefined, await ownMetaAccount(tenant_id))
            info = found
            ids = { contentSid: base.contentSid, meta: { name: found.name, language: found.language } }
          } else {
            info = await fetchTwilioTemplate(raw)
            ids = { contentSid: raw, meta: base.meta }
          }
        } catch (e) {
          return fail(asMeta ? (e as Error).message : msg('Twilio has no template with this ID.'))
        }
        if (['rejected', 'disabled', 'unsubmitted'].includes(info.approval)) {
          return fail(`WhatsApp has not approved this template: it is "${info.approval}"${info.rejectionReason ? ` (${info.rejectionReason})` : ''}.`)
        }
        if (!info.body.trim()) return fail(msg('This template has no text Autoura can send.'))
        next = {
          ...base, ...ids, body: info.body, fields: fieldsFor(info.body, purpose, was),
          status: info.approval, category: info.category ?? base.category, rejectionReason: info.rejectionReason,
        }
      }
    }
    await saveTemplate(tenant_id, next)
    const provider = await providerForTenant(tenant_id)
    return NextResponse.json({ success: true, data: { template: { ...next, problem: templateProblem(next, provider) } } })
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 500 })
  }
}
