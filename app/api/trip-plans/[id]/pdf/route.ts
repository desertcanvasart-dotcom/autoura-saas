// ============================================
// GET /api/trip-plans/[id]/pdf — the plan's PDF as it stands now (staff preview)
// ============================================
// The same PDF a sending attaches, made from the plan as it is now.

import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad } from '@/lib/trip-plans/server'
import { cleanDays, type PlanRow } from '@/lib/trip-plans/core'
import { makeSnapshot } from '@/lib/trip-plans/send'
import { hotelLevelLabel, pdfFileName, renderPlanPdf } from '@/lib/trip-plans/send-server'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  const plan = data as PlanRow | null
  if (!plan) return bad('This plan is not there any more.', 404)
  if (!cleanDays(plan.days).length) return bad('This plan has no days yet.')
  const snapshot = makeSnapshot(plan, await hotelLevelLabel(g.db, g.tenantId, plan.hotel_level))
  const bytes = await renderPlanPdf(snapshot, g.tenantId, new Date().toISOString().slice(0, 10))
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${pdfFileName(snapshot)}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
