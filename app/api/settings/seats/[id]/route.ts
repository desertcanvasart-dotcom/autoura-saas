// Settings › Seats: change a seat (name, department, holder, generated tasks,
// order) or remove it. Changing the holder moves the seat's open tasks to the
// new holder unless `move_open_tasks: false`. Removing a seat keeps its tasks.
import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { seatAdmin, notEnabled, bad, checkHolder, checkDepartment, releaseGenerated, releaseOthers, moveOpenTasks } from '@/lib/seats/admin'
import { createNotification } from '@/lib/notifications'
import { SEAT_COLS, validateSeat, holderColumns, holderOf, sameHolder, seatWriteError, type SeatRow } from '@/lib/seats/seats'

export const dynamic = 'force-dynamic'

async function loadSeat(ctx: Exclude<Awaited<ReturnType<typeof seatAdmin>>, NextResponse>, id: string): Promise<SeatRow | null> {
  const { data } = await ctx.db.from('seats').select(SEAT_COLS).eq('id', id).eq('tenant_id', ctx.tenantId).maybeSingle()
  return (data as SeatRow | null) ?? null
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await seatAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const { id } = await params
  const current = await loadSeat(ctx, id)
  if (!current) return bad(msg('Seat not found.'), 404)

  const body = await req.json().catch(() => null)
  const v = validateSeat(body, false)
  if (!v.ok) return bad(v.error)
  const change = v.value
  const departmentId = change.department_id ?? current.department_id
  if (change.department_id && change.department_id !== current.department_id) {
    const e = await checkDepartment(ctx, change.department_id)
    if (e) return bad(e)
  }
  const before = holderOf(current)
  const after = change.holder ?? before
  const holderChanged = !sameHolder(before, after)
  if (holderChanged) {
    const e = await checkHolder(ctx, after)
    if (e) return bad(e)
  }
  const takesGenerated = change.takes_generated ?? current.takes_generated
  if (takesGenerated && (change.takes_generated || departmentId !== current.department_id)) {
    const e = await releaseGenerated(ctx, departmentId, id)
    if (e) return bad(e, 500)
  }

  for (const what of ['takes_trip_checks', 'takes_enquiries', 'takes_past_clients'] as const) {
    if (!change[what]) continue
    const e = await releaseOthers(ctx, what, id)
    if (e) return bad(e, 500)
  }

  if (change.backup_member_id) {
    const e = await checkHolder(ctx, { kind: 'person', id: change.backup_member_id })
    if (e) return bad(e)
  }

  const fields: Record<string, unknown> = {}
  if (change.name !== undefined) fields.name = change.name
  if (change.description !== undefined) fields.description = change.description
  if (change.department_id !== undefined) fields.department_id = change.department_id
  if (change.takes_generated !== undefined) fields.takes_generated = change.takes_generated
  if (change.takes_trip_checks !== undefined) fields.takes_trip_checks = change.takes_trip_checks
  if (change.takes_enquiries !== undefined) fields.takes_enquiries = change.takes_enquiries
  if (change.takes_past_clients !== undefined) fields.takes_past_clients = change.takes_past_clients
  if (change.sort_order !== undefined) fields.sort_order = change.sort_order
  if (change.backup_member_id !== undefined) fields.backup_member_id = change.backup_member_id
  if (holderChanged) Object.assign(fields, holderColumns(after))
  if (Object.keys(fields).length === 0) return NextResponse.json({ success: true, data: { seat: current, moved: 0 } })

  const { data, error } = await ctx.db.from('seats').update(fields).eq('id', id).eq('tenant_id', ctx.tenantId).select(SEAT_COLS).single()
  if (error) return bad(seatWriteError(error.message), error.code === '23505' ? 409 : 400)

  let moved = 0
  const move = (body as { move_open_tasks?: unknown } | null)?.move_open_tasks !== false
  if (holderChanged && move) {
    const r = await moveOpenTasks(ctx, id, before, after)
    // The seat changed; a failed move is said, not undone.
    if ('error' in r) return NextResponse.json({ success: true, data: { seat: data, moved: 0, move_error: r.error } })
    moved = r.moved
    // The new holder, if a person, hears once about the tasks that came with the seat.
    if (moved > 0 && after.kind === 'person') {
      const seatName = (data as { name?: string } | null)?.name ?? 'a seat'
      try {
        await createNotification({
          team_member_id: after.id,
          type: 'task_assigned',
          title: `${moved} open task${moved === 1 ? '' : 's'} from ${seatName}`,
          message: `You now hold the seat ${seatName}; its ${moved} open task${moved === 1 ? ' is' : 's are'} yours.`,
          link: '/tasks',
        })
      } catch (err) {
        console.error('[seats] notify new holder failed:', err)
      }
    }
  }
  return NextResponse.json({ success: true, data: { seat: data, moved } })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await seatAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const { id } = await params
  const { data, error } = await ctx.db.from('seats').delete().eq('id', id).eq('tenant_id', ctx.tenantId).select('id')
  if (error) return bad(error.message, 500)
  if (!data?.length) return bad(msg('Seat not found.'), 404)
  return NextResponse.json({ success: true })
}
