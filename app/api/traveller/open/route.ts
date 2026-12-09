import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { travellerCookieName } from '@/lib/traveller-accounts'
import { travellerCompany, travellerFromToken } from '@/lib/traveller-session'
import { findBooking, loadTravellerTrips } from '@/lib/traveller-trips'
import { travellerOpenLimited } from '@/lib/traveller-rate-limits'
import { mintOrReusePassengerLink, portalVerifyCookieName, portalVerifyCookieValue } from '@/lib/booking-portal'

/**
 * A signed-in traveller opens one of their trips (docs/plans/TRAVELLER-ACCOUNT.md).
 * GET ?company=…&booking=… or &quote=…. The trip list is worked out again
 * here, so only a trip that is theirs opens. Signed in, they need no door
 * check: the lead gets the booking's own link (the trip page once booked,
 * payments and everyone's details); a listed traveller gets their own
 * private link (their details only, decision 6). A quote opens its live link.
 */
export async function GET(request: NextRequest) {
  const limited = await travellerOpenLimited(request)
  if (limited) return limited
  const url = new URL(request.url)
  const db = adminDb()
  const company = await travellerCompany(db, url.searchParams.get('company'))
  if (!company) return NextResponse.json({ success: false, error: 'This page is not available' }, { status: 404 })
  const back = company.onTripAddress ? '/my-trips' : `/my-trips/${company.id}`
  const session = await travellerFromToken(db, company.id, request.cookies.get(travellerCookieName(company.id))?.value)
  if (!session) return go(back)

  const trips = await loadTravellerTrips(db, company.id, session.identity)
  const quoteId = url.searchParams.get('quote')
  if (quoteId) {
    if (!trips.quotes.some(q => q.id === quoteId)) return go(back)
    const { data: links } = await db.from('quote_links').select('token, expires_at, hide_price')
      .eq('tenant_id', company.id).eq('quote_id', quoteId).is('revoked_at', null).order('created_at', { ascending: false }).limit(5)
    const live = (links ?? []).find(l => l.hide_price !== true && (!l.expires_at || Date.parse(l.expires_at as string) > Date.now()))
    return live ? go(`/q/${live.token}`) : go(back)
  }

  const booking = findBooking(trips, url.searchParams.get('booking') ?? '')
  if (!booking) return go(back)
  const minted = await mintOrReusePassengerLink(db, {
    tenantId: company.id,
    bookingId: booking.id,
    passengerId: booking.role === 'lead' ? null : booking.passengerId,
    startDate: booking.endDate ?? booking.startDate,
  })
  if ('error' in minted) {
    console.error('[traveller open] link:', minted.error)
    return go(back)
  }
  const res = go(`/portal/${minted.token}`)
  res.cookies.set(portalVerifyCookieName(minted.token), portalVerifyCookieValue(minted.token), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 60,
  })
  return res
}

/** A same-site redirect by path, so it stays on the address the traveller is on (the trip address or the app's). */
function go(path: string): NextResponse {
  return new NextResponse(null, { status: 303, headers: { Location: path } })
}
