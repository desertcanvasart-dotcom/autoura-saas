// ============================================
// POST /api/trip-plans/[id]/priced — the trip priced from this plan
// ============================================
// The Pricing Grid calls this after it saves a trip opened with "Price this
// plan": { itinerary_id, option }. The option priced becomes the chosen one. The plan then shows "Priced" and links to it. The
// trip must be the company's own.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { gate, bad } from '@/lib/trip-plans/server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const body = await request.json().catch(() => ({})) as { itinerary_id?: unknown; option?: unknown }
  if (typeof body.itinerary_id !== 'string') return bad(msg('Which trip?'))
  const { data: itn } = await g.db.from('itineraries').select('id').eq('tenant_id', g.tenantId).eq('id', body.itinerary_id).maybeSingle()
  if (!itn) return bad(msg('That trip is not one of yours.'))
  const now = new Date().toISOString()
  const option = Number.isInteger(body.option) && (body.option as number) >= 0 && (body.option as number) <= 2 ? body.option as number : null
  const { data: cur } = await g.db.from('trip_plans').select('options').eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  const fits = option !== null && cur && option <= (Array.isArray(cur.options) ? cur.options.length : 0)
  const { data, error } = await g.db.from('trip_plans')
    .update({ priced_itinerary_id: itn.id, priced_at: now, status: 'priced', updated_at: now, ...(fits ? { chosen_option: option } : {}) })
    .eq('tenant_id', g.tenantId).eq('id', id).eq('kind', 'plan').select('id')
  if (error) return bad(msg('Could not link the plan to its trip'), 500)
  if (!data?.length) return bad(msg('This plan is not there any more.'), 404)
  return NextResponse.json({ success: true })
}
