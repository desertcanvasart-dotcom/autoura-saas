import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { costsDenied, roleDenied } from '@/lib/api-role-gate'
import { loadRooming } from '@/lib/rooming-server'
import { isRoomKind } from '@/lib/rooming'

// ============================================
// /api/bookings/[id]/rooming — the booking's rooms and rooming lists
// ============================================
// docs/plans/ROOMING-LISTS.md.
// GET   the travellers with their rooms, and each hotel and cruise stay with
//       its address, when its list was sent and whether it changed since.
// PATCH { rooms: [{ id, room_no, room_kind }] } saves who sleeps where (a
//       traveller with room_no null is taken out of every room).

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const hidden = costsDenied(auth.role)
  if (hidden) return hidden
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const { id } = await params
  const data = await loadRooming(adminDb(), tenant_id, id)
  if (!data) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
  return NextResponse.json({ success: true, data })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const list: unknown[] = Array.isArray(body.rooms) ? body.rooms.slice(0, 501) : []
  if (!list.length || list.length > 500) return NextResponse.json({ success: false, error: msg('Send the travellers\' rooms') }, { status: 400 })

  const db = adminDb()
  const { data: people } = await db.from('booking_passengers').select('id').eq('booking_id', id).eq('tenant_id', tenant_id)
  const mine = new Set((people ?? []).map(p => p.id as string))
  const updates: Array<{ id: string; room_no: number | null; room_kind: string | null }> = []
  for (const raw of list) {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const pid = typeof r.id === 'string' ? r.id : ''
    if (!mine.has(pid)) return NextResponse.json({ success: false, error: msg('A traveller is not on this booking: reload') }, { status: 409 })
    const no = r.room_no === null ? null : Number(r.room_no)
    if (no !== null && !(Number.isInteger(no) && no >= 1 && no <= 500)) return NextResponse.json({ success: false, error: msg('A room number is not valid') }, { status: 400 })
    if (r.room_kind != null && !isRoomKind(r.room_kind)) return NextResponse.json({ success: false, error: msg('A room type is not valid') }, { status: 400 })
    updates.push({ id: pid, room_no: no, room_kind: no === null ? null : ((r.room_kind as string | null) ?? null) })
  }
  const now = new Date().toISOString()
  for (const u of updates) {
    const { error } = await db.from('booking_passengers').update({ room_no: u.room_no, room_kind: u.room_kind, updated_at: now })
      .eq('id', u.id).eq('booking_id', id).eq('tenant_id', tenant_id)
    if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
  const data = await loadRooming(db, tenant_id, id)
  return NextResponse.json({ success: true, data })
}
