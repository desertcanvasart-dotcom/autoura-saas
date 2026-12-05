import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { isValidShareToken } from '@/lib/itinerary-share'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { fileTravellerReport } from '@/lib/trip-page/report'

/**
 * "Report a problem" from the traveller share page. Token-authenticated (the
 * traveller has no login — the unrevoked share token IS the credential), on
 * the middleware self-auth allowlist. Everything except the message text and
 * an optional name is derived server-side from the share row: tenant,
 * itinerary, assignee. The report lands where the office already works — a
 * task on the trip — and alerts follow the existing rails (notification to
 * the trip owner, push to the tenant). Nothing here writes customer input
 * anywhere a traveller page could read it back unsanitized: tasks are an
 * internal, session-gated surface.
 */

// The message checks, the hourly cap and the alerts: lib/trip-page/report.

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    if (!isValidShareToken(token)) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    }

    // Hardened client IP — never the client-controllable leftmost XFF entry.
    const ip = getClientIdentifier(request)
    if (!checkRateLimit(`share-report:${ip}`, 'contact').success ||
        !checkRateLimit(`share-report:${token}`, 'contact').success) {
      return NextResponse.json(
        { success: false, error: 'Too many requests — please try again in a minute.' },
        { status: 429 }
      )
    }

    const supabase = createAdminClient()
    const { data: share } = await supabase
      .from('itinerary_shares')
      .select('itinerary_id, tenant_id, revoked_at')
      .eq('token', token)
      .maybeSingle()
    if (!share || share.revoked_at) {
      return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 })
    }
    const result = await fileTravellerReport(supabase, {
      tenantId: share.tenant_id, itineraryId: share.itinerary_id, body, via: 'the trip share page',
    })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[share report POST]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
