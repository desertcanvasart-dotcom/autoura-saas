// ============================================
// /api/trip-plans/[id] — one plan or saved plan
// ============================================
// GET    — the plan, the trip priced from it (code) when there is one, and
//          the client's email and phone to send it to.
// PATCH  — change its fields; { status: 'archived' | 'draft' } puts it away
//          or back; { used_saved_id } records a saved plan whose days it took.
//          A saved plan never takes a client or a date.
// DELETE — removes it. A priced plan's trip is not touched.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { PLAN_COLS, gate, bad, ownClient } from '@/lib/trip-plans/server'
import { cleanOptions, readPatch, type PlanRow } from '@/lib/trip-plans/core'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data, error } = await g.supabase.from('trip_plans').select(PLAN_COLS).eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (error) return bad(msg('Could not load the plan'), 500)
  if (!data) return bad(msg('This plan is not there any more.'), 404)
  const plan = data as PlanRow
  let priced: { id: string; itinerary_code: string | null } | null = null
  if (plan.priced_itinerary_id) {
    const { data: itn } = await g.db.from('itineraries').select('id, itinerary_code').eq('tenant_id', g.tenantId).eq('id', plan.priced_itinerary_id).maybeSingle()
    priced = (itn as typeof priced) ?? null
  }
  // The client's own address and number, to send the plan to.
  let contact: { email: string | null; phone: string | null } | null = null
  if (plan.client_id) {
    const { data: c } = await g.supabase.from('clients').select('email, phone').eq('tenant_id', g.tenantId).eq('id', plan.client_id).maybeSingle()
    contact = (c as typeof contact) ?? null
  }
  return NextResponse.json({ success: true, data: { ...plan, priced, contact } })
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return bad(msg('Nothing was sent'))
  const { patch, error } = readPatch(body)
  if (error) return bad(error)

  const { data: cur } = await g.db.from('trip_plans').select('id, kind, status, options, chosen_option').eq('tenant_id', g.tenantId).eq('id', id).maybeSingle()
  if (!cur) return bad(msg('This plan is not there any more.'), 404)
  const update: Record<string, unknown> = { ...patch, updated_at: new Date().toISOString() }
  if (cur.kind === 'saved') {
    delete update.client_id
    delete update.client_name
    delete update.start_date
    delete update.chosen_option
  }
  // The chosen option must still be there: an option removed forgets the choice.
  const optionCount = 1 + (patch.options ?? cleanOptions(cur.options)).length
  const chosen = 'chosen_option' in update ? patch.chosen_option ?? null : cur.chosen_option
  if (chosen !== null && chosen >= optionCount) {
    if ('chosen_option' in update) return bad(msg('That option is not in the plan.'))
    update.chosen_option = null
  }
  if (typeof body.status === 'string') {
    if (!['archived', 'draft'].includes(body.status) || cur.kind === 'saved') return bad(msg('That status cannot be set here.'))
    // Taking a plan out of the archive: back to where it was.
    update.status = body.status === 'draft' && cur.status === 'archived' ? 'draft' : body.status
  }
  // Its days were taken from a saved plan ("Saved plans that fit"): remember
  // which, and count the use. The days themselves come with the next save.
  let usedSaved: { id: string; times_used: number } | null = null
  if (typeof body.used_saved_id === 'string' && cur.kind === 'plan') {
    const { data: sp } = await g.db.from('trip_plans').select('id, times_used').eq('tenant_id', g.tenantId).eq('kind', 'saved').eq('id', body.used_saved_id).maybeSingle()
    if (!sp) return bad(msg('That saved plan is not there any more.'), 404)
    usedSaved = sp as { id: string; times_used: number }
    update.from_saved_id = usedSaved.id
  }
  if (typeof update.client_id === 'string') {
    const client = await ownClient(g.db, g.tenantId, update.client_id)
    if (!client) return bad(msg('That client is not one of yours.'))
    if (!('client_name' in body)) update.client_name = client.full_name
  }

  const { data, error: upErr } = await g.db.from('trip_plans').update(update).eq('tenant_id', g.tenantId).eq('id', id).select(PLAN_COLS).single()
  if (upErr) {
    console.error('PATCH trip-plans:', upErr)
    return bad(msg('Could not save the plan'), 500)
  }
  if (usedSaved) {
    await g.db.from('trip_plans').update({ times_used: (usedSaved.times_used ?? 0) + 1 }).eq('tenant_id', g.tenantId).eq('id', usedSaved.id)
  }
  return NextResponse.json({ success: true, data })
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const g = await gate(true)
  if (!g.ok) return g.res
  const { id } = await params
  const { data, error } = await g.db.from('trip_plans').delete().eq('tenant_id', g.tenantId).eq('id', id).select('id')
  if (error) return bad(msg('Could not delete the plan'), 500)
  if (!data?.length) return bad(msg('This plan is not there any more.'), 404)
  return NextResponse.json({ success: true })
}
