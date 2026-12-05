import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isValidQuoteToken } from '@/lib/quotes/quote-link'
import { loadQuoteLink } from '@/lib/quotes/quote-page-data'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { loadBookedTrip } from '@/lib/trip-page/booked'
import { isPortalVerified, portalVerifyCookieName } from '@/lib/booking-portal'
import { fileTravellerReport } from '@/lib/trip-page/report'

/**
 * "Report a problem" on the trip page (/q/<token>, docs/plans/TRIP-PAGE.md
 * stage C). Only once the quote is booked, and only for a visitor who passed
 * the door check: the same signed cookie that opens the travellers' details.
 * The report itself is the share page's (lib/trip-page/report): an urgent
 * task on the trip, the owner notified.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params
    if (!isValidQuoteToken(token)) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

    const ip = getClientIdentifier(request)
    if (!checkRateLimit(`quote-report:${ip}`, 'contact').success || !checkRateLimit(`quote-report:${token}`, 'contact').success) {
      return NextResponse.json({ success: false, error: 'Too many requests — please try again in a minute.' }, { status: 429 })
    }

    const admin = adminDb()
    const link = await loadQuoteLink(admin, token, new Date())
    // A link without the price (migration 501) has no booked-trip parts.
    if (!link || link.hide_price) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    const { data: quote } = await admin
      .from('b2c_quotes')
      .select('itinerary_id')
      .eq('id', link.quote_id)
      .eq('tenant_id', link.tenant_id)
      .maybeSingle()
    const itineraryId = (quote as { itinerary_id?: string | null } | null)?.itinerary_id
    if (!itineraryId) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

    const booked = await loadBookedTrip(admin, link.tenant_id, link.quote_id)
    const portalToken = booked?.portalToken
    if (!portalToken || !isPortalVerified(portalToken, request.cookies.get(portalVerifyCookieName(portalToken))?.value)) {
      return NextResponse.json({ success: false, error: 'Please confirm it’s you first.' }, { status: 403 })
    }

    let body: unknown
    try { body = await request.json() } catch {
      return NextResponse.json({ success: false, error: 'Invalid request' }, { status: 400 })
    }
    const result = await fileTravellerReport(admin, { tenantId: link.tenant_id, itineraryId, body, via: 'the trip page' })
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[quote report POST]', err)
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
