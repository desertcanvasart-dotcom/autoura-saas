import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import {
  SESSION_DAYS, canTryCode, checkLoginCode, generateSessionToken, hashSessionToken, normalizeIdentity, sessionExpiry, travellerCookie,
} from '@/lib/traveller-accounts'
import { travellerCompany } from '@/lib/traveller-session'
import { TRAVELLER_SLOW_DOWN, travellerSignInLimited } from '@/lib/traveller-rate-limits'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { signInAnswer } from '@/lib/customer-language/traveller-page-words'

/**
 * Traveller sign-in, step 2: email or number + code → a session cookie for
 * this company only. Each wrong try counts (5 per code); the try is taken
 * before comparing, so parallel guesses cannot slip past the cap.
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
    const limited = await travellerSignInLimited(request, company.id, identity, 'verify', signInAnswer(TRAVELLER_SLOW_DOWN, language))
    if (limited) return limited
    const now = new Date()

    const { data: account } = await db.from('traveller_accounts').select('id, disabled_at')
      .eq('tenant_id', company.id).eq('identity_kind', identity.kind).eq('identity', identity.value).maybeSingle()
    const { data: row } = account
      ? await db.from('traveller_login_codes').select('id, code_hash, expires_at, attempts, used_at')
        .eq('account_id', account.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
      : { data: null }
    const live = account && !account.disabled_at ? row : null
    const allowed = canTryCode(live, body.code, now)
    if (!allowed.ok) return NextResponse.json({ success: false, error: signInAnswer(allowed.error, language) }, { status: 400 })

    const { data: taken } = await db.from('traveller_login_codes').update({ attempts: live!.attempts + 1 })
      .eq('id', live!.id).eq('attempts', live!.attempts).is('used_at', null).select('id')
    if (!taken || taken.length === 0) return NextResponse.json({ success: false, error: signInAnswer('Too many tries at once — wait a moment and try again', language) }, { status: 429 })
    const check = checkLoginCode(live, body.code, account!.id, now)
    if (!check.ok) return NextResponse.json({ success: false, error: signInAnswer(check.error, language) }, { status: 400 })

    const { data: spent } = await db.from('traveller_login_codes').update({ used_at: now.toISOString() }).eq('id', live!.id).is('used_at', null).select('id')
    if (!spent || spent.length === 0) return NextResponse.json({ success: false, error: signInAnswer('Ask for a new code', language) }, { status: 400 })

    const token = generateSessionToken()
    const { error } = await db.from('traveller_sessions').insert({
      account_id: account!.id, tenant_id: company.id, token_hash: hashSessionToken(token), expires_at: sessionExpiry(now),
    })
    if (error) return NextResponse.json({ success: false, error: signInAnswer('Could not sign you in — please try again', language) }, { status: 500 })
    await db.from('traveller_accounts').update({ last_login_at: now.toISOString() }).eq('id', account!.id)

    const res = NextResponse.json({ success: true })
    res.cookies.set(travellerCookie(company.id, token, SESSION_DAYS * 86_400))
    return res
  } catch (error) {
    console.error('[traveller sign-in] verify:', error)
    return NextResponse.json({ success: false, error: signInAnswer('Could not sign you in — please try again', language) }, { status: 500 })
  }
}
