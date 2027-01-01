import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { templateAccountFor } from '@/lib/whatsapp-template-account'
import { createMetaTemplate, listMetaTemplates } from '@/lib/whatsapp-templates-meta'
import { checkNewTemplate, metaTemplatePayload } from '@/lib/whatsapp-template-new'
import { blanksIn, isTemplatePurpose, purposeInfo, type TemplateField } from '@/lib/whatsapp-templates'
import { companyTemplates, languageOfMeta, saveTemplate } from '@/lib/whatsapp-template-store'

// ============================================
// WhatsApp templates in the company's Meta WhatsApp account
// ============================================
// GET  → the account's templates with WhatsApp's verdict, or why the company
//        cannot see them (lib/whatsapp-template-account.ts).
// POST { name, language, category, body, examples } — owners and admins:
//        sent to Meta for WhatsApp's approval (lib/whatsapp-template-new.ts).
//        With { purpose, fields } it is also saved as the company's template
//        for that, and is used by itself once WhatsApp approves it.

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  if (!auth.tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const account = await templateAccountFor(auth.tenant_id, auth.user)
  if (!account.available) return NextResponse.json({ success: true, data: { available: false, reason: account.reason, templates: [] } })
  try {
    const templates = await listMetaTemplates(account.wabaId, undefined, account.ownToken)
    return NextResponse.json({ success: true, data: { available: true, number: account.number, shared: account.shared, templates } })
  } catch (error) {
    return NextResponse.json({ success: true, data: { available: false, reason: `Could not read the templates from Meta: ${(error as Error).message}`, templates: [] } })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  if (!auth.tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const checked = checkNewTemplate(body)
  if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 })
  const { template } = checked
  const purpose = isTemplatePurpose(body.purpose) ? body.purpose : null
  const language = languageOfMeta(template.language)
  const fields: unknown[] = Array.isArray(body.fields) ? body.fields.slice(0, blanksIn(template.body)) : []
  if (purpose) {
    const { fields: allowed, needs } = purposeInfo(purpose)
    if (!language) return NextResponse.json({ success: false, error: msg('Autoura does not write to customers in this language, so nothing would send it. Choose another language, or no purpose.') }, { status: 400 })
    if (fields.length !== blanksIn(template.body) || !fields.every(f => (allowed as readonly unknown[]).includes(f)) || (needs && !fields.includes(needs))) {
      return NextResponse.json({ success: false, error: needs && !fields.includes(needs) ? msg('This one needs a blank for the link to the quote.') : msg('Choose what goes in each blank.') }, { status: 400 })
    }
  }
  const account = await templateAccountFor(auth.tenant_id, auth.user)
  if (!account.available) return NextResponse.json({ success: false, error: account.reason }, { status: 403 })

  const created = await createMetaTemplate(account.wabaId, metaTemplatePayload(template), undefined, account.ownToken)
  if (!created.ok) return NextResponse.json({ success: false, error: created.error }, { status: 502 })

  let saved = false
  if (purpose && language) {
    try {
      // One already working is left alone: this one still waits for WhatsApp.
      const was = (await companyTemplates(auth.tenant_id)).find(t => t.purpose === purpose && t.language === language)
      if (!was || was.status !== 'approved') {
        await saveTemplate(auth.tenant_id, {
          purpose, language, body: template.body, fields: fields as TemplateField[], contentSid: null, meta: { name: template.name, language: template.language },
          status: created.status, category: created.category ?? template.category, rejectionReason: null,
        })
        saved = true
      }
    } catch (error) {
      console.error('WhatsApp template created, not saved here:', (error as Error).message)
    }
  }
  return NextResponse.json({ success: true, data: { id: created.id, status: created.status, category: created.category, name: template.name, language: template.language, saved } })
}
