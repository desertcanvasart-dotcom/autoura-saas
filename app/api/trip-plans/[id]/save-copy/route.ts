// ============================================
// POST /api/trip-plans/[id]/save-copy — "Save for reuse"
// ============================================
// Keeps a copy of the plan for next time: its days, hotel level and notes;
// no customer and no dates. { name } names the copy. The plan itself is not
// changed. Saving a saved plan again makes a second one (a variation).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad } from '@/lib/trip-plans/server'
import { savedCopy, type PlanRow } from '@/lib/trip-plans/core'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const body = await request.json().catch(() => ({})) as { name?: unknown }
  const { data: cur } = await g.db.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (!cur) return bad(msg('This plan is not there any more.'), 404)
  const copy = savedCopy(cur as PlanRow)
  if (!copy.days.length) return bad(msg('Add at least one day before saving it for reuse.'))
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 200) : copy.name
  const { data, error } = await g.db.from('trip_plans')
    .insert({ ...copy, name, tenant_id: g.tenantId, created_by: g.userId, status: 'draft' })
    .select(PLAN_COLS).single()
  if (error) {
    console.error('save-copy trip-plans:', error)
    return bad(msg('Could not save it for reuse'), 500)
  }
  return NextResponse.json({ success: true, data })
}
