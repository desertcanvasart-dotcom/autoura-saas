// ============================================
// GET /api/trip-plans/[id]/pdf — the plan's PDF as it stands now (staff preview)
// ============================================
// The same PDF a sending attaches, made from the plan as it is now.
// ?language=es (or fr): in that language, once its translation is approved
// (&asWritten=1: the plan is already written in it).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad } from '@/lib/trip-plans/server'
import { cleanDays, type PlanRow } from '@/lib/trip-plans/core'
import { planSnapshotIn } from '@/lib/trip-plans/language'
import { planLanguage } from '@/lib/customer-language/trip-plan-words'
import { hotelLevelLabel, pdfFileName, renderPlanPdf } from '@/lib/trip-plans/send-server'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  const plan = data as PlanRow | null
  if (!plan) return bad(msg('This plan is not there any more.'), 404)
  if (!cleanDays(plan.days).length) return bad(msg('This plan has no days yet.'))
  const q = new URL(request.url).searchParams
  const made = await planSnapshotIn(g.db, g.tenantId, plan, await hotelLevelLabel(g.db, g.tenantId, plan.hotel_level), planLanguage(q.get('language')), q.get('asWritten') === '1')
  if ('error' in made) return bad(made.error, 409)
  const { snapshot } = made
  const bytes = await renderPlanPdf(snapshot, g.tenantId, new Date().toISOString().slice(0, 10))
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${pdfFileName(snapshot)}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
