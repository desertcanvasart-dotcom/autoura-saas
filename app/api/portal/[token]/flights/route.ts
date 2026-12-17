// /api/portal/[token]/flights: the traveller's side of the booking's flights.
// The whole-booking link only (they are the group's flights), behind the door
// check, and closed once the office locks the details. The trip's person is
// told, because a driver goes by these times.

import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { isPortalVerified, isValidPortalToken, portalLinkState, portalVerifyCookieName } from '@/lib/booking-portal'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'
import { cleanFlight, flightLine, type Flight, type FlightFields } from '@/lib/flights/flight'
import { readFlights, saveFlight } from '@/lib/flights/flights'
import { notifyUserOnce } from '@/lib/notifications'
import { tripPeople } from '@/lib/trip-check/people'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ token: string }> }
const NOT_FOUND = () => NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })

async function open(request: NextRequest, ctx: Ctx) {
  const { token } = await ctx.params
  if (!isValidPortalToken(token)) return null
  if (!isPortalVerified(token, request.cookies.get(portalVerifyCookieName(token))?.value)) return null
  const admin = createAdminClient()
  const { data: link } = await admin.from('booking_portal_links')
    .select('tenant_id, booking_id, passenger_id, revoked_at, expires_at, form_locked').eq('token', token).maybeSingle()
  if (!link || !portalLinkState(link).usable || link.passenger_id) return null
  return { admin, tenantId: link.tenant_id, bookingId: link.booking_id, locked: !!link.form_locked }
}

/** Who typed it in, and when, is the office's business. */
const forTraveller = (flights: Flight[]) => flights.map(f => ({
  direction: f.direction, flight_number: f.flight_number, flight_date: f.flight_date, flight_time: f.flight_time, airport: f.airport, note: f.note,
}))

export async function GET(request: NextRequest, ctx: Ctx) {
  const o = await open(request, ctx)
  if (!o) return NOT_FOUND()
  const flights = await readFlights(o.admin, o.tenantId, o.bookingId)
  if (!flights) return NextResponse.json({ success: false, error: 'Could not load the flights.' }, { status: 500 })
  return NextResponse.json({ success: true, flights: forTraveller(flights), locked: o.locked })
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  if (!checkRateLimit(`portal-flights:${getClientIdentifier(request)}`, 'api').success) {
    return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 })
  }
  const o = await open(request, ctx)
  if (!o) return NOT_FOUND()
  if (o.locked) return NextResponse.json({ success: false, error: 'Details are confirmed and locked — contact your agency for changes.' }, { status: 409 })

  const flight = cleanFlight(await request.json().catch(() => null))
  if (!flight.ok) return NextResponse.json({ success: false, error: flight.error }, { status: 400 })
  const before = (await readFlights(o.admin, o.tenantId, o.bookingId))?.find(f => f.direction === flight.direction)
  const saved = await saveFlight(o.admin, { ...o, direction: flight.direction, fields: flight.fields, via: 'traveller' })
  if (!saved) return NextResponse.json({ success: false, error: 'Could not save. Please try again.' }, { status: 500 })

  const said = (f: FlightFields | null | undefined) => (f ? [flightLine(f), f.note].filter(Boolean).join('. ') : '')
  const was = said(before)
  const now = said(flight.fields)
  // The same form sent twice tells nobody again.
  if (was !== now) {
    try {
      const { data: b } = await o.admin.from('bookings').select('booking_number, assigned_to').eq('id', o.bookingId).maybeSingle()
      for (const user_id of (await tripPeople(o.admin, o.tenantId))(b?.assigned_to)) {
        await notifyUserOnce({
          user_id, type: 'trip_flight', link: `/bookings/${o.bookingId}#flights`,
          dedupe_key: `flight:${o.bookingId}:${flight.direction}:${Date.now()}`,
          title: `${b?.booking_number ?? 'A booking'}: ${flight.direction} flight ${!now ? 'removed' : was ? 'changed' : 'added'} by the traveller`,
          message: now && was ? `${now} (was ${was})` : now || `It was ${was}`,
        })
      }
    } catch (e) {
      // The flight is saved; the booking shows it either way.
      console.error('portal flights: could not tell the office:', e instanceof Error ? e.message : e)
    }
  }
  return NextResponse.json({ success: true, flights: forTraveller(await readFlights(o.admin, o.tenantId, o.bookingId) ?? []) })
}
