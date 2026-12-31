// /api/bookings/[id]/flights: the group's arrival and departure, for the office.
// GET both · PUT one direction (all fields empty takes it off).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { cleanFlight } from '@/lib/flights/flight'
import { readFlights, saveFlight } from '@/lib/flights/flights'

export const dynamic = 'force-dynamic'
type Ctx = { params: Promise<{ id: string }> }

async function open(ctx: Ctx) {
  const auth = await requireAuth()
  if (auth.error !== null) return { res: NextResponse.json({ success: false, error: auth.error }, { status: auth.status }) }
  // Reading too: a flight carries the traveller's note.
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return { res: denied }
  const { id } = await ctx.params
  const admin = createAdminClient()
  const { data } = await admin.from('bookings').select('id').eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
  if (!data) return { res: NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 }) }
  return { admin, tenantId: auth.tenant_id, bookingId: id }
}

export async function GET(_request: NextRequest, ctx: Ctx) {
  const o = await open(ctx)
  if ('res' in o) return o.res
  const flights = await readFlights(o.admin, o.tenantId, o.bookingId)
  if (!flights) return NextResponse.json({ success: false, error: msg('Could not read the flights') }, { status: 500 })
  return NextResponse.json({ success: true, flights, locked: false })
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  const o = await open(ctx)
  if ('res' in o) return o.res
  const flight = cleanFlight(await request.json().catch(() => null))
  if (!flight.ok) return NextResponse.json({ success: false, error: flight.error }, { status: 400 })
  const saved = await saveFlight(o.admin, { ...o, direction: flight.direction, fields: flight.fields, via: 'office' })
  if (!saved) return NextResponse.json({ success: false, error: msg('Could not save the flight') }, { status: 500 })
  return NextResponse.json({ success: true, flights: await readFlights(o.admin, o.tenantId, o.bookingId) ?? [] })
}
