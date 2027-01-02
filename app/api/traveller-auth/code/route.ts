import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'
import { whatsAppCodeTemplate } from '@/lib/supplier-accounts'
import {
  CODE_SEND_WINDOW_MINUTES, SAME_ANSWER, canSendCode, codeChannel, codeExpiry, generateLoginCode, hashLoginCode, normalizeIdentity,
} from '@/lib/traveller-accounts'
import { travellerCompany } from '@/lib/traveller-session'
import { identityKnown } from '@/lib/traveller-trips'
import { TRAVELLER_SLOW_DOWN, travellerSignInLimited } from '@/lib/traveller-rate-limits'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { codeEmail, signInAnswer } from '@/lib/customer-language/traveller-page-words'

/**
 * Traveller sign-in, step 1 (docs/plans/TRAVELLER-ACCOUNT.md): an email or
 * WhatsApp number → a 6-digit code to that address or number, only when the
 * company has a client or traveller with it. Public; the answer is the SAME
 * whether or not the traveller is known, so nobody can probe who travels
 * with the company. Phone codes need the WhatsApp code template (decision 8).
 */
export async function POST(request: NextRequest) {
  let language: ContractLanguage = 'en'
  try {
    const body = await request.json().catch(() => ({}))
    language = contractLanguage(body.language as string)
    const db = adminDb()
    const company = await travellerCompany(db, typeof body.company === 'string' ? body.company : null)
    if (!company) return NextResponse.json({ success: false, error: signInAnswer('This page is not available', language) }, { status: 404 })
    const parsed = normalizeIdentity(body.identity)
    if (!parsed.ok) return NextResponse.json({ success: false, error: signInAnswer(parsed.error, language) }, { status: 400 })
    const identity = parsed.identity
    const template = whatsAppCodeTemplate()
    const channel = codeChannel(identity.kind, !!template)
    // Says nothing about the traveller: it is the same for every number.
    if (!channel) return NextResponse.json({ success: false, error: signInAnswer('Sign in with your email address for now.', language) }, { status: 400 })

    const limited = await travellerSignInLimited(request, company.id, identity, 'code', signInAnswer(TRAVELLER_SLOW_DOWN, language))
    if (limited) return limited
    if (!(await identityKnown(db, company.id, identity))) return NextResponse.json({ success: true, message: signInAnswer(SAME_ANSWER, language) })

    await db.from('traveller_accounts').upsert(
      { tenant_id: company.id, identity_kind: identity.kind, identity: identity.value },
      { onConflict: 'tenant_id,identity_kind,identity', ignoreDuplicates: true },
    )
    const { data: account } = await db.from('traveller_accounts').select('id, disabled_at')
      .eq('tenant_id', company.id).eq('identity_kind', identity.kind).eq('identity', identity.value).maybeSingle()
    if (!account || account.disabled_at) return NextResponse.json({ success: true, message: signInAnswer(SAME_ANSWER, language) })

    const now = new Date()
    const since = new Date(now.getTime() - CODE_SEND_WINDOW_MINUTES * 60_000).toISOString()
    const { data: recent } = await db.from('traveller_login_codes').select('created_at').eq('account_id', account.id).gte('created_at', since)
    if (!canSendCode((recent ?? []).map(r => r.created_at as string), now)) return NextResponse.json({ success: true, message: signInAnswer(SAME_ANSWER, language) })

    const code = generateLoginCode()
    const { error: insertError } = await db.from('traveller_login_codes').insert({
      account_id: account.id, code_hash: hashLoginCode(code, account.id), channel, expires_at: codeExpiry(now),
    })
    if (insertError) return NextResponse.json({ success: false, error: signInAnswer('Could not send a code — please try again', language) }, { status: 500 })

    if (channel === 'whatsapp') {
      const sent = await sendWhatsAppTemplate({ to: identity.value, template: template!, variables: { 1: code }, code, text: 'Sign-in code', tenantId: company.id, record: false })
      if (!sent.success) console.error('[traveller sign-in] WhatsApp code failed:', sent.error)
    } else {
      const { data: tenant } = await db.from('tenants').select('company_name, email_domain, email_from_local, email_domain_status').eq('id', company.id).maybeSingle()
      const from = resolveSender(tenant as never, process.env.RESEND_FROM_EMAIL ?? '').from
      const sent = await sendMail({
        to: identity.value,
        from,
        ...codeEmail(language, company.name, escapeHtml(company.name), code),
      })
      if (!sent.success) console.error('[traveller sign-in] code email failed:', sent.error)
    }
    return NextResponse.json({ success: true, message: signInAnswer(SAME_ANSWER, language) })
  } catch (error) {
    console.error('[traveller sign-in] code:', error)
    return NextResponse.json({ success: false, error: signInAnswer('Could not send a code — please try again', language) }, { status: 500 })
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}
