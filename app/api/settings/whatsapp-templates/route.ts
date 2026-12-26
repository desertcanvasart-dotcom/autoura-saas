import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import {
  FOLLOW_UP_LANGUAGES,
  isContentSid,
  isFollowUpLanguage,
  isMetaTemplateName,
  readFollowUpTemplates,
  withFollowUpTemplates,
  type FollowUpTemplate,
} from '@/lib/whatsapp-templates'
import { fetchTwilioTemplate } from '@/lib/whatsapp-templates-twilio'
import { fetchMetaTemplate, type OwnMetaAccount } from '@/lib/whatsapp-templates-meta'
import { providerForTenant } from '@/lib/whatsapp'
import { connectionForTenant, connectionToken } from '@/lib/whatsapp-connection'

// ============================================
// The company's WhatsApp follow-up templates (lib/whatsapp-templates.ts)
// ============================================
// GET → the saved template per language (EN/ES/JA): its Twilio ID and/or Meta
//       name, each with WhatsApp's current approval, and which connection
//       the company's number is on (that one is used to send).
// PUT { language, contentSid } or { language, metaName } — owners and admins.
//       Checked where it lives (Twilio, or Meta's WhatsApp account): it must
//       exist and be APPROVED; its approved text is stored beside it. The
//       other connection's id is kept. "" removes that id; a language with
//       neither left is removed.

/** The company's own WhatsApp account, or null to look in the platform's. Throws when it cannot be used. */
async function ownAccount(tenantId: string): Promise<OwnMetaAccount | null> {
  const connection = await connectionForTenant(tenantId)
  return connection && { wabaId: connection.wabaId, token: connectionToken(connection) }
}

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  // An own account that cannot be read shows its templates as "unknown", never the platform's.
  const own = ownAccount(tenant_id)
  own.catch(() => {})
  const [{ data }, provider] = await Promise.all([
    supabase.from('tenants').select('settings').eq('id', tenant_id).maybeSingle(),
    providerForTenant(tenant_id).catch(() => null),
  ])
  const saved = readFollowUpTemplates(data?.settings)
  const templates = await Promise.all(
    FOLLOW_UP_LANGUAGES.map(async (language) => {
      const t = saved[language]
      if (!t) return { language, contentSid: null, approval: null, metaName: null, metaApproval: null, body: null }
      const [twilio, meta] = await Promise.all([
        t.contentSid ? fetchTwilioTemplate(t.contentSid).catch(() => null) : null,
        t.meta ? own.then(account => fetchMetaTemplate(t.meta!.name, t.meta!.language, undefined, account)).catch(() => null) : null,
      ])
      return {
        language, body: t.body,
        contentSid: t.contentSid ?? null, approval: t.contentSid ? twilio?.approval ?? 'unknown' : null,
        metaName: t.meta?.name ?? null, metaApproval: t.meta ? meta?.approval ?? 'unknown' : null,
      }
    })
  )
  return NextResponse.json({ success: true, data: { templates, provider } })
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  if (!isFollowUpLanguage(body.language)) {
    return NextResponse.json({ success: false, error: `Language must be one of ${FOLLOW_UP_LANGUAGES.join(', ')}` }, { status: 400 })
  }
  const lang = body.language as keyof ReturnType<typeof readFollowUpTemplates>
  const asMeta = 'metaName' in body
  const raw = String((asMeta ? body.metaName : body.contentSid) ?? '').trim()

  const { data: current, error: readError } = await supabase.from('tenants').select('settings').eq('id', tenant_id).maybeSingle()
  if (readError) return NextResponse.json({ success: false, error: readError.message }, { status: 500 })
  const templates = readFollowUpTemplates(current?.settings)
  const was: Partial<FollowUpTemplate> = templates[lang] ?? {}
  const fail = (error: string) => NextResponse.json({ success: false, error }, { status: 400 })

  let next: Partial<FollowUpTemplate>
  if (!raw) {
    next = asMeta ? { ...was, meta: undefined } : { ...was, contentSid: undefined }
  } else if (asMeta) {
    if (!isMetaTemplateName(raw)) return fail('A Meta template name has lower-case letters, digits and underscores only, as in WhatsApp Manager.')
    let info
    try {
      info = await fetchMetaTemplate(raw, lang, undefined, await ownAccount(tenant_id))
    } catch (e) {
      return fail((e as Error).message)
    }
    if (info.approval !== 'approved') {
      const why = info.rejectionReason ? ` (${info.rejectionReason})` : ''
      return fail(`WhatsApp has not approved this template yet: it is "${info.approval}"${why}. Save it once it shows approved in WhatsApp Manager.`)
    }
    if (!info.body.trim()) return fail('This template has no text Autoura can send.')
    next = { ...was, meta: { name: info.name, language: info.language }, body: info.body }
  } else {
    if (!isContentSid(raw)) return fail('A Twilio template ID starts with HX and has 34 characters.')
    let info
    try {
      info = await fetchTwilioTemplate(raw)
    } catch {
      return fail('Twilio has no template with this ID.')
    }
    if (info.approval !== 'approved') {
      const why = info.rejectionReason ? ` (${info.rejectionReason})` : ''
      return fail(`WhatsApp has not approved this template yet: it is "${info.approval}"${why}. Save it once it shows approved in Twilio.`)
    }
    if (!info.body.trim()) return fail('This template has no text Autoura can send.')
    next = { ...was, contentSid: raw, body: info.body }
  }
  if ((next.contentSid || next.meta) && next.body) {
    templates[lang] = { ...(next.contentSid && { contentSid: next.contentSid }), ...(next.meta && { meta: next.meta }), body: next.body }
  } else {
    delete templates[lang]
  }

  const { error } = await supabase
    .from('tenants')
    .update({ settings: withFollowUpTemplates(current?.settings, templates) as never })
    .eq('id', tenant_id)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data: { language: body.language, template: templates[body.language as keyof typeof templates] ?? null } })
}
