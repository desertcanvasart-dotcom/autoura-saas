import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { hashSessionToken, travellerCookie, travellerCookieName } from '@/lib/traveller-accounts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Sign the traveller out of one company: the session is revoked and the cookie cleared. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))
  const company = typeof body.company === 'string' && UUID.test(body.company) ? body.company : null
  if (!company) return NextResponse.json({ success: false, error: 'Missing company' }, { status: 400 })
  const token = request.cookies.get(travellerCookieName(company))?.value
  if (token) {
    const { error } = await adminDb().from('traveller_sessions').update({ revoked_at: new Date().toISOString() })
      .eq('token_hash', hashSessionToken(token)).eq('tenant_id', company).is('revoked_at', null)
    if (error) console.error('[traveller sign-out]', error.message)
  }
  const res = NextResponse.json({ success: true })
  res.cookies.set(travellerCookie(company, '', 0))
  return res
}
