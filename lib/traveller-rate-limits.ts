import { NextResponse, type NextRequest } from 'next/server'
import { getClientIdentifier } from '@/lib/rate-limit'
import { checkSharedRateLimit } from '@/lib/rate-limit-shared'
import type { Identity } from '@/lib/traveller-accounts'

// Rate limits on the traveller sign-in (docs/plans/TRAVELLER-ACCOUNT.md).
// Counted per address AND per email/number, before the lookup: a known
// traveller and a stranger hit the same wall with the same answer.

export const TRAVELLER_SLOW_DOWN = 'Too many tries — please wait 15 minutes and try again'

function tooMany(resetTime: number, message = TRAVELLER_SLOW_DOWN) {
  const retryAfter = Math.max(1, Math.ceil((resetTime - Date.now()) / 1000))
  return NextResponse.json({ success: false, error: message }, { status: 429, headers: { 'Retry-After': String(retryAfter) } })
}

/** null = go ahead; otherwise the 429 to send back (the same for everyone). */
export async function travellerSignInLimited(request: NextRequest, tenantId: string, identity: Identity, step: 'code' | 'verify', message = TRAVELLER_SLOW_DOWN): Promise<NextResponse | null> {
  const byIp = await checkSharedRateLimit(`traveller-sign-in:${getClientIdentifier(request)}`, 'travellerSignInIp')
  if (!byIp.success) return tooMany(byIp.resetTime, message)
  const byIdentity = await checkSharedRateLimit(`traveller-${step}:${tenantId}:${identity.kind}:${identity.value}`, step === 'code' ? 'travellerCodeIdentity' : 'travellerVerifyIdentity')
  if (!byIdentity.success) return tooMany(byIdentity.resetTime, message)
  return null
}

export async function travellerOpenLimited(request: NextRequest): Promise<NextResponse | null> {
  const byIp = await checkSharedRateLimit(`traveller-open:${getClientIdentifier(request)}`, 'travellerOpen')
  return byIp.success ? null : tooMany(byIp.resetTime, 'Too many taps — please wait a minute and try again')
}
