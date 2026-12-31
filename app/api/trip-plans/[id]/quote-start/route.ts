// ============================================
// GET /api/trip-plans/[id]/quote-start — "Price this plan"
// ============================================
// What the Pricing Grid opens with: the client, arrival date, travellers and
// the plan's days, in the same shape as "Quote this tour"
// (lib/publish/quote-from-enquiry), so the grid matches them to the day
// blocks and prices them the same way. ?option=n prices that option (529);
// without it, the one the customer chose, else the first. Reads only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad } from '@/lib/trip-plans/server'
import { planOptions, planQuoteStart, type PlanRow } from '@/lib/trip-plans/core'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (!data) return bad(msg('This plan is not there any more.'), 404)
  const plan = data as PlanRow
  if (plan.kind !== 'plan') return bad(msg('A saved plan is priced from a trip plan: start a plan from it first.'))
  const all = planOptions(plan)
  const asked = new URL(request.url).searchParams.get('option')
  const option = asked !== null && asked !== '' ? Number(asked) : plan.chosen_option ?? 0
  if (!Number.isInteger(option) || option < 0 || option >= all.length) return bad(msg('That option is not in the plan.'))
  if (!all[option].days.length) return bad(msg('This option has no days yet.'))
  return NextResponse.json({ success: true, data: { ...planQuoteStart(plan, option), option, hotelLevel: plan.hotel_level } })
}
