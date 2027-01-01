// ============================================
// Settings › Seats — the server side
// ============================================
// Owner/admin only, and only where My Company is switched on
// (tenants.my_company_enabled). Seats are closed to browser writes (489), so
// these routes use the service role and ALWAYS filter by the caller's company.

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { assigneeColumns, type Holder } from './seats'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

export type SeatAdmin = { tenantId: string; userId: string; db: Db; enabled: boolean }

export async function seatAdmin(): Promise<SeatAdmin | NextResponse> {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const db = createAdminClient() as never as Db
  const { data } = await db.from('tenants').select('my_company_enabled').eq('id', auth.tenant_id).maybeSingle()
  return { tenantId: auth.tenant_id, userId: auth.user.id, db, enabled: Boolean(data?.my_company_enabled) }
}

export function notEnabled(): NextResponse {
  return NextResponse.json(
    { success: false, error: msg('My Company is not switched on for your company yet. Ask your Autoura administrator.') },
    { status: 403 },
  )
}

export function bad(error: string, status = 400): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

/** A holder must be an active person or an active agent of the company. */
export async function checkHolder(ctx: SeatAdmin, holder: Holder): Promise<string | null> {
  if (holder.kind === 'vacant') return null
  if (holder.kind === 'person') {
    const { data } = await ctx.db.from('team_members').select('id').eq('id', holder.id).eq('tenant_id', ctx.tenantId).eq('is_active', true).maybeSingle()
    return data ? null : msg('Choose an active person from your Staff directory.')
  }
  const { data } = await ctx.db.from('agents').select('id').eq('id', holder.id).eq('tenant_id', ctx.tenantId).eq('status', 'active').maybeSingle()
  return data ? null : msg('Choose one of your active AI agents.')
}

/** The department must be the company's own. */
export async function checkDepartment(ctx: SeatAdmin, departmentId: string): Promise<string | null> {
  const { data } = await ctx.db.from('departments').select('id').eq('id', departmentId).eq('tenant_id', ctx.tenantId).maybeSingle()
  return data ? null : msg('Choose one of your departments.')
}

/** Only one seat per department takes its generated tasks: the others stop. */
export async function releaseGenerated(ctx: SeatAdmin, departmentId: string, exceptId: string | null): Promise<string | null> {
  let q = ctx.db.from('seats').update({ takes_generated: false }).eq('tenant_id', ctx.tenantId).eq('department_id', departmentId).eq('takes_generated', true)
  if (exceptId) q = q.neq('id', exceptId)
  const { error } = await q
  return error ? error.message : null
}

/** One seat per company gets the trip checks, one follows up enquiries, one writes to past clients: the others stop. */
export async function releaseOthers(ctx: SeatAdmin, what: 'takes_trip_checks' | 'takes_enquiries' | 'takes_past_clients', exceptId: string): Promise<string | null> {
  const { error } = await ctx.db.from('seats').update({ [what]: false } as { takes_trip_checks?: boolean; takes_enquiries?: boolean; takes_past_clients?: boolean }).eq('tenant_id', ctx.tenantId).eq(what, true).neq('id', exceptId)
  return error ? error.message : null
}

export const OPEN_STATUSES = ['todo', 'in_progress']

/**
 * A seat changed hands: its open tasks that the previous holder had, or that
 * nobody had, go to the new holder. Done and cancelled ones keep who did them.
 */
export async function moveOpenTasks(ctx: SeatAdmin, seatId: string, from: Holder, to: Holder): Promise<{ moved: number } | { error: string }> {
  let q = ctx.db.from('tasks').update({ ...assigneeColumns(to), updated_at: new Date().toISOString() })
    .eq('tenant_id', ctx.tenantId).eq('seat_id', seatId).in('status', OPEN_STATUSES).or('archived.is.null,archived.eq.false')
  const nobody = 'and(assigned_to.is.null,assigned_agent_id.is.null)'
  q = from.kind === 'person' ? q.or(`assigned_to.eq.${from.id},${nobody}`)
    : from.kind === 'agent' ? q.or(`assigned_agent_id.eq.${from.id},${nobody}`)
      : q.is('assigned_to', null).is('assigned_agent_id', null)
  const { data, error } = await q.select('id')
  if (error) return { error: error.message }
  return { moved: (data ?? []).length }
}
