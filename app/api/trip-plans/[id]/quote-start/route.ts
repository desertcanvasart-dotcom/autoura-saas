// ============================================
// GET /api/trip-plans/[id]/quote-start — "Price this plan"
// ============================================
// What the Pricing Grid opens with: the client, arrival date, travellers and
// the plan's days, in the same shape as "Quote this tour"
// (lib/publish/quote-from-enquiry), so the grid matches them to the day
// blocks and prices them the same way. Reads only.

import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad } from '@/lib/trip-plans/server'
import { cleanDays, planQuoteStart, type PlanRow } from '@/lib/trip-plans/core'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (!data) return bad('This plan is not there any more.', 404)
  const plan = data as PlanRow
  if (plan.kind !== 'plan') return bad('A saved plan is priced from a trip plan: start a plan from it first.')
  if (!cleanDays(plan.days).length) return bad('This plan has no days yet.')
  return NextResponse.json({ success: true, data: { ...planQuoteStart(plan), hotelLevel: plan.hotel_level } })
}
