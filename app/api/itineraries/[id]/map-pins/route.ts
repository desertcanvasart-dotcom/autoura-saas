// GET /api/itineraries/[id]/map-pins — the trip's hotels and sites for its
// route map (lib/maps/trip-pins). → { data: MapPin[] }

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { loadTripPins } from '@/lib/maps/trip-pins'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { id } = await params
  const { data: trip } = await auth.supabase!
    .from('itineraries').select('id').eq('id', id).eq('tenant_id', auth.tenant_id!).maybeSingle()
  if (!trip) return NextResponse.json({ success: false, error: msg('Itinerary not found') }, { status: 404 })
  // The shared site list is read with the service role, as /api/maps/sites does.
  const data = await loadTripPins(createAdminClient() as never, auth.tenant_id!, id)
  return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } })
}
