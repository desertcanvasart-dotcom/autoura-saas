// Settings › Seats: the company's departments with their seats, the people and
// agents who can hold one, and each seat's open tasks; add a seat.
// lib/seats; docs/integrations/SEATS-AND-TASKS.md (stage A).
import { NextResponse } from 'next/server'
import { seatAdmin, notEnabled, bad, checkHolder, checkDepartment, releaseGenerated, OPEN_STATUSES } from '@/lib/seats/admin'
import { AGENT_EMAIL_DOMAIN } from '@/lib/agents/admin'
import { SEAT_COLS, validateSeat, holderColumns, seatWriteError } from '@/lib/seats/seats'

export const dynamic = 'force-dynamic'

export async function GET() {
  const ctx = await seatAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return NextResponse.json({ success: true, data: { enabled: false } })

  const [departments, seats, people, agents] = await Promise.all([
    ctx.db.from('departments').select('id, name, is_active').eq('tenant_id', ctx.tenantId).order('name'),
    ctx.db.from('seats').select(SEAT_COLS).eq('tenant_id', ctx.tenantId).order('sort_order').order('created_at'),
    // AI agents are listed as agents, never as people (migration 494).
    ctx.db.from('team_members').select('id, name, is_active, department_id').eq('tenant_id', ctx.tenantId).or(`email.is.null,email.not.ilike.*@${AGENT_EMAIL_DOMAIN}`).order('name'),
    ctx.db.from('agents').select('id, name, status').eq('tenant_id', ctx.tenantId).neq('status', 'removed').order('name'),
  ])
  const failed = [departments, seats, people, agents].find(r => r.error)
  if (failed) return bad(failed.error.message, 500)

  const seatIds = ((seats.data ?? []) as Array<{ id: string }>).map(s => s.id)
  const open = new Map<string, number>()
  if (seatIds.length) {
    const { data, error } = await ctx.db.from('tasks').select('seat_id')
      .eq('tenant_id', ctx.tenantId).in('seat_id', seatIds).in('status', OPEN_STATUSES).or('archived.is.null,archived.eq.false')
    if (error) return bad(error.message, 500)
    for (const t of (data ?? []) as Array<{ seat_id: string }>) open.set(t.seat_id, (open.get(t.seat_id) ?? 0) + 1)
  }

  return NextResponse.json({
    success: true,
    data: {
      enabled: true,
      departments: departments.data ?? [],
      seats: ((seats.data ?? []) as Array<{ id: string }>).map(s => ({ ...s, open_tasks: open.get(s.id) ?? 0 })),
      people: people.data ?? [],
      agents: agents.data ?? [],
    },
  })
}

export async function POST(req: Request) {
  const ctx = await seatAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const v = validateSeat(await req.json().catch(() => null), true)
  if (!v.ok) return bad(v.error)
  const seat = v.value
  const deptError = await checkDepartment(ctx, seat.department_id!)
  if (deptError) return bad(deptError)
  if (seat.holder) {
    const holderError = await checkHolder(ctx, seat.holder)
    if (holderError) return bad(holderError)
  }
  if (seat.backup_member_id) {
    const e = await checkHolder(ctx, { kind: 'person', id: seat.backup_member_id })
    if (e) return bad(e)
  }
  if (seat.takes_generated) {
    const e = await releaseGenerated(ctx, seat.department_id!, null)
    if (e) return bad(e, 500)
  }
  const { data, error } = await ctx.db.from('seats').insert({
    tenant_id: ctx.tenantId,
    department_id: seat.department_id,
    name: seat.name,
    description: seat.description ?? null,
    ...holderColumns(seat.holder ?? { kind: 'vacant' }),
    backup_member_id: seat.backup_member_id ?? null,
    takes_generated: seat.takes_generated ?? false,
    sort_order: seat.sort_order ?? 0,
    created_by: ctx.userId,
  }).select(SEAT_COLS).single()
  if (error) return bad(seatWriteError(error.message), error.code === '23505' ? 409 : 400)
  return NextResponse.json({ success: true, data: { seat: { ...data, open_tasks: 0 } } }, { status: 201 })
}
