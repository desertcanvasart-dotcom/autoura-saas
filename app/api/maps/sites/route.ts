// /api/maps/sites — where sites are (docs/integrations/LOCATIONS.md, stage B,
// migration 496). The positions are one shared list; each company sees only
// the sites in its own entrance fees (names, prices and everything priced
// from stay its own). Autoura's super admin sees every company's sites with
// ?scope=all.
//
// GET  → { data: MapSite[] }
// PUT  { name, city, lat, lng, position_source }  → place / move a site
//      { name, city, lat: null, lng: null }        → clear it
// A company may place a site nobody has placed and change one it placed
// itself (canEditSite); the super admin may change any.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { isConfirmedSuperAdmin } from '@/lib/super-admin-shared'
import { positionFields } from '@/lib/maps/position'
import { siteKey, companySites, canEditSite, type MapSiteRow } from '@/lib/maps/sites'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'

export const dynamic = 'force-dynamic'

const ROW_COLS = 'name, city, match_key, lat, lng, position_source, set_by_tenant'

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const superAdmin = isConfirmedSuperAdmin(auth.user)
  const all = request.nextUrl.searchParams.get('scope') === 'all'
  if (all && !superAdmin) return NextResponse.json({ success: false, error: msg('Only Autoura can see every company\'s sites.') }, { status: 403 })

  const admin = createAdminClient()
  const { data: lines, error } = await fetchAllPages((from, to) => {
    const q = admin.from('entrance_fees').select('attraction_name, city')
    return (all ? q : q.eq('tenant_id', auth.tenant_id!)).order('id').range(from, to)
  })
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })

  const { data: rows, error: rowsError } = await admin.from('map_sites').select(ROW_COLS)
  if (rowsError) return NextResponse.json({ success: false, error: rowsError.message }, { status: 500 })

  return NextResponse.json({
    success: true,
    data: companySites(lines ?? [], (rows ?? []) as MapSiteRow[], auth.tenant_id!, superAdmin),
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const superAdmin = isConfirmedSuperAdmin(auth.user)

  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const city = typeof body?.city === 'string' ? body.city.trim() : ''
  if (!name || !city) return NextResponse.json({ success: false, error: msg('name and city are required') }, { status: 400 })
  if (!body || !('lat' in body) || !('lng' in body)) return NextResponse.json({ success: false, error: msg('lat and lng are required (null to clear)') }, { status: 400 })
  const pos = positionFields(body)
  if (!pos.ok) return NextResponse.json({ success: false, error: pos.error }, { status: 400 })

  const key = siteKey(name, city)
  const admin = createAdminClient()

  // A company may only place sites it sells: one of its own entrance-fee lines.
  if (!superAdmin) {
    const { data: own, error: ownError } = await fetchAllPages((from, to) =>
      admin.from('entrance_fees').select('attraction_name, city').eq('tenant_id', auth.tenant_id!).order('id').range(from, to))
    if (ownError) return NextResponse.json({ success: false, error: msg('Could not read your entrance fees.') }, { status: 500 })
    if (!own.some(l => siteKey(l.attraction_name, l.city) === key)) {
      return NextResponse.json({ success: false, error: msg('That site is not in your entrance fees.') }, { status: 404 })
    }
  }

  const { data: existing } = await admin.from('map_sites').select(ROW_COLS).eq('match_key', key).maybeSingle()
  if (!canEditSite(existing as MapSiteRow | null, auth.tenant_id!, superAdmin)) {
    return NextResponse.json({ success: false, error: msg('This site was placed for everyone. If the pin is wrong, tell Autoura through Support.') }, { status: 403 })
  }

  const value = pos.value!
  const record = {
    ...value,
    // Autoura's own changes belong to no company.
    set_by_tenant: value.lat === null ? null : (superAdmin ? null : auth.tenant_id),
    updated_at: new Date().toISOString(),
  }
  const { error } = existing
    ? await admin.from('map_sites').update(record).eq('match_key', key)
    : await admin.from('map_sites').insert({ name, city, match_key: key, ...record })
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
