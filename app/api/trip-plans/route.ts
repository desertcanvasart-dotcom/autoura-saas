// ============================================
// /api/trip-plans — trip plans and saved plans (docs/plans/TRIP-PLAN-FIRST.md)
// ============================================
// GET  ?kind=plan|saved (default plan) — the company's plans, newest first.
//      ?suggest=Cairo,Aswan&days=5 with kind=saved — ordered by fit.
// POST — a new plan: { from_saved_id } copies a saved plan (and counts the
//      use); otherwise the fields given (name, client, dates, days…).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad, ownClient } from '@/lib/trip-plans/server'
import { cleanDays, cleanOptions, readPatch, savedPlanScore, suggestedName, type PlanRow } from '@/lib/trip-plans/core'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const url = new URL(request.url)
  const kind = url.searchParams.get('kind') === 'saved' ? 'saved' : 'plan'
  const clientId = url.searchParams.get('client_id')
  let q = g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('kind', kind)
  if (kind === 'plan' && url.searchParams.get('archived') !== '1') q = q.neq('status', 'archived')
  if (clientId) q = q.eq('client_id', clientId)
  const { data, error } = await q.order('updated_at', { ascending: false }).limit(500)
  if (error) {
    console.error('GET trip-plans:', error)
    return bad(msg('Could not load the plans'), 500)
  }
  let rows = (data ?? []) as PlanRow[]
  const suggest = url.searchParams.get('suggest')
  if (kind === 'saved' && suggest) {
    const wanted = { cities: suggest.split(',').map(s => s.trim()).filter(Boolean), days: Number(url.searchParams.get('days')) || 0 }
    rows = rows
      .map(r => ({ r, score: savedPlanScore(cleanDays(r.days), wanted) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score || b.r.times_used - a.r.times_used)
      .slice(0, 5)
      .map(x => x.r)
  }
  return NextResponse.json({ success: true, data: rows })
}

export async function POST(request: NextRequest) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return bad(msg('Nothing was sent'))
  const { patch, error } = readPatch(body)
  if (error) return bad(error)

  const source = typeof body.source === 'string' && ['whatsapp', 'email', 'manual'].includes(body.source) ? body.source : 'manual'
  const row: Record<string, unknown> = {
    tenant_id: g.tenantId,
    kind: 'plan',
    status: 'draft',
    source,
    created_by: g.userId,
    name: patch.name ?? '',
    client_id: patch.client_id ?? null,
    client_name: patch.client_name ?? null,
    start_date: patch.start_date ?? null,
    adults: patch.adults ?? null,
    child_ages: patch.child_ages ?? [],
    hotel_level: patch.hotel_level ?? null,
    days: patch.days ?? [],
    notes: patch.notes ?? null,
    request_text: patch.request_text ?? null,
  }

  // Starting from a saved plan: its days, level and name; the customer's own
  // details (client, date, travellers) come from the request.
  const fromSaved = typeof body.from_saved_id === 'string' ? body.from_saved_id : null
  let saved: PlanRow | null = null
  if (fromSaved) {
    const { data } = await g.db.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('kind', 'saved').eq('id', fromSaved).maybeSingle()
    saved = (data as PlanRow | null) ?? null
    if (!saved) return bad(msg('That saved plan is not there any more.'), 404)
    row.days = cleanDays(saved.days)
    row.option_label = saved.option_label
    row.options = cleanOptions(saved.options)
    row.hotel_level = patch.hotel_level ?? saved.hotel_level
    row.name = patch.name || saved.name
    row.notes = patch.notes ?? saved.notes
    row.from_saved_id = saved.id
  }

  if (row.client_id) {
    const client = await ownClient(g.db, g.tenantId, row.client_id as string)
    if (!client) return bad(msg('That client is not one of yours.'))
    if (!row.client_name) row.client_name = client.full_name
  }
  if (!row.name) row.name = suggestedName(cleanDays(row.days))

  const { data, error: insErr } = await g.db.from('trip_plans').insert(row).select(PLAN_COLS).single()
  if (insErr) {
    console.error('POST trip-plans:', insErr)
    return bad(msg('Could not save the plan'), 500)
  }
  if (saved) {
    await g.db.from('trip_plans').update({ times_used: (saved.times_used ?? 0) + 1 }).eq('tenant_id', g.tenantId).eq('id', saved.id)
  }
  return NextResponse.json({ success: true, data })
}
