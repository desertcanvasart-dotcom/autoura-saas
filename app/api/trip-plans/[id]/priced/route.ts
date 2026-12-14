// ============================================
// POST /api/trip-plans/[id]/priced — the trip priced from this plan
// ============================================
// The Pricing Grid calls this after it saves a trip opened with "Price this
// plan": { itinerary_id }. The plan then shows "Priced" and links to it. The
// trip must be the company's own.

import { NextRequest, NextResponse } from 'next/server'
import { gate, bad } from '@/lib/trip-plans/server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const body = await request.json().catch(() => ({})) as { itinerary_id?: unknown }
  if (typeof body.itinerary_id !== 'string') return bad('Which trip?')
  const { data: itn } = await g.db.from('itineraries').select('id').eq('tenant_id', g.tenantId).eq('id', body.itinerary_id).maybeSingle()
  if (!itn) return bad('That trip is not one of yours.')
  const now = new Date().toISOString()
  const { data, error } = await g.db.from('trip_plans')
    .update({ priced_itinerary_id: itn.id, priced_at: now, status: 'priced', updated_at: now })
    .eq('tenant_id', g.tenantId).eq('id', id).eq('kind', 'plan').select('id')
  if (error) return bad('Could not link the plan to its trip', 500)
  if (!data?.length) return bad('This plan is not there any more.', 404)
  return NextResponse.json({ success: true })
}
