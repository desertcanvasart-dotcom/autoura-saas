// GET /api/rates/hotels/zone-suggestion?property_id=…&city=…&exclude=<rate id>
// The zone the nearest zoned hotels suggest for this one (docs/integrations/
// LOCATIONS.md, stage C). Read-only: the hotel form shows it and a person
// chooses. The hotel's position is its property's pin (stage B, migration 495).
//
// → { success, data: ZoneSuggestion | null, reason?: 'no_position' | 'no_neighbours' }

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { cityMatch, ANY_ZONE } from '@/lib/rates/city-zones'
import { suggestZone, type ZonedHotel } from '@/lib/maps/zone-suggest'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const supabase = auth.supabase!
  const tenantId = auth.tenant_id!

  const params = request.nextUrl.searchParams
  const propertyId = params.get('property_id') ?? ''
  const city = cityMatch(params.get('city'))
  const exclude = params.get('exclude') ?? ''
  if (!propertyId || !city) return NextResponse.json({ success: false, error: 'property_id and city are required' }, { status: 400 })

  const { data: own } = await supabase.from('supplier_properties').select('lat, lng')
    .eq('tenant_id', tenantId).eq('id', propertyId).maybeSingle()
  if (!own || own.lat === null || own.lng === null) return NextResponse.json({ success: true, data: null, reason: 'no_position' })

  // The company's other hotels in this city that have a zone chosen.
  const { data: rows, error } = await supabase.from('accommodation_rates')
    .select('id, hotel_name, property_name, city, zone, property_id')
    .eq('tenant_id', tenantId).not('zone', 'is', null).not('property_id', 'is', null)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  const peers = (rows ?? []).filter(r =>
    cityMatch(r.city) === city && r.id !== exclude && r.property_id !== propertyId && r.zone && r.zone !== ANY_ZONE)
  if (peers.length === 0) return NextResponse.json({ success: true, data: null, reason: 'no_neighbours' })

  const ids = [...new Set(peers.map(r => r.property_id as string))]
  const { data: props, error: propsError } = await supabase.from('supplier_properties')
    .select('id, name, lat, lng').eq('tenant_id', tenantId).in('id', ids).not('lat', 'is', null)
  if (propsError) return NextResponse.json({ success: false, error: propsError.message }, { status: 500 })
  const at = new Map((props ?? []).map(p => [p.id, p]))

  // One vote per property (a hotel has several rate rows: room types, tiers).
  const seen = new Set<string>()
  const neighbours: ZonedHotel[] = []
  for (const r of peers) {
    const p = at.get(r.property_id as string)
    if (!p || p.lat === null || p.lng === null || seen.has(p.id)) continue
    seen.add(p.id)
    neighbours.push({ name: r.hotel_name || r.property_name || p.name, lat: p.lat, lng: p.lng, zone: r.zone as string })
  }

  const suggestion = suggestZone({ lat: own.lat, lng: own.lng }, neighbours)
  return NextResponse.json({ success: true, data: suggestion, ...(suggestion ? {} : { reason: 'no_neighbours' }) })
}
