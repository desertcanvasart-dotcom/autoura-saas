import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { templateAccountFor } from '@/lib/whatsapp-template-account'
import { createMetaTemplate, listMetaTemplates } from '@/lib/whatsapp-templates-meta'
import { checkNewTemplate, metaTemplatePayload } from '@/lib/whatsapp-template-new'

// ============================================
// WhatsApp templates in the company's Meta WhatsApp account
// ============================================
// GET  → the account's templates with WhatsApp's verdict, or why the company
//        cannot see them (lib/whatsapp-template-account.ts).
// POST { name, language, category, body, examples } — owners and admins:
//        sent to Meta for WhatsApp's approval (lib/whatsapp-template-new.ts).

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  if (!auth.tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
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
  if (!auth.tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })

  const checked = checkNewTemplate(await request.json().catch(() => ({})))
  if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 })
  const account = await templateAccountFor(auth.tenant_id, auth.user)
  if (!account.available) return NextResponse.json({ success: false, error: account.reason }, { status: 403 })

  const created = await createMetaTemplate(account.wabaId, metaTemplatePayload(checked.template), undefined, account.ownToken)
  if (!created.ok) return NextResponse.json({ success: false, error: created.error }, { status: 502 })
  return NextResponse.json({ success: true, data: { id: created.id, status: created.status, category: created.category, name: checked.template.name, language: checked.template.language } })
}
