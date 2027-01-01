// /api/settings/road-times — road distance and driving time between cities
// (docs/integrations/LOCATIONS.md, stage D; migration 497).
//
// GET    ?city=Luxor → every other city with its distance and time from Luxor,
//        and where each figure comes from (yours / OpenStreetMap / estimate);
//        always the company's own figures as `rows`, for the drive checks
//        (lib/maps/day-drives.ts)
// PUT    { from, to, km, time } → keep the company's own figure for a pair
// DELETE ?from=…&to=…          → drop it; the shared figure applies again
//
// Reads: any staff. Writes: managers and up. RLS scopes road_times to the
// caller's company; the company is never taken from the request.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied, roleAllows } from '@/lib/api-role-gate'
import { EGYPT_CITY_COORDINATES } from '@/lib/constants/egypt-city-coordinates'
import { ROAD_TIMES_CREDIT } from '@/lib/constants/egypt-road-times'
import { roadTime, roadPair, roadCityName, parseRoadInput, type RoadTimeRow } from '@/lib/maps/road-times'

export const dynamic = 'force-dynamic'

const CITY_NAMES = [...new Set(Object.values(EGYPT_CITY_COORDINATES).map(c => c.label))].sort()

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied

  const { data, error } = await auth.supabase!.from('road_times').select('city_a, city_b, km, minutes').eq('tenant_id', auth.tenant_id!)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  const yours = (data ?? []) as RoadTimeRow[]

  const city = request.nextUrl.searchParams.get('city')
  const from = city ? roadCityName(city) : null
  const pairs = from
    ? CITY_NAMES.filter(c => c !== from).map(to => ({ from, to, ...roadTime(from, to, yours) }))
      .filter(p => p.km !== undefined)
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0))
    : []

  return NextResponse.json({
    success: true,
    data: { cities: CITY_NAMES, pairs, yours: yours.length, rows: yours, canWrite: roleAllows(auth.role, 'manage'), credit: ROAD_TIMES_CREDIT },
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied

  const body = await request.json().catch(() => ({})) as Record<string, unknown>
  const v = parseRoadInput(body)
  if (!v.ok) return NextResponse.json({ success: false, error: v.error }, { status: 400 })

  const { error } = await auth.supabase!.from('road_times').upsert({
    tenant_id: auth.tenant_id!, ...v.value, updated_by: auth.user?.id ?? null, updated_at: new Date().toISOString(),
  }, { onConflict: 'tenant_id,city_a,city_b' })
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied

  const p = request.nextUrl.searchParams
  const [a, b] = roadPair(p.get('from') ?? '', p.get('to') ?? '')
  if (!a || !b || a === b) return NextResponse.json({ success: false, error: msg('from and to are required') }, { status: 400 })
  const { error } = await auth.supabase!.from('road_times').delete().eq('tenant_id', auth.tenant_id!).eq('city_a', a).eq('city_b', b)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
