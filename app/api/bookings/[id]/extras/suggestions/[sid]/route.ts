// ============================================
// PATCH /api/bookings/[id]/extras/suggestions/[sid]  { action: 'accept' | 'dismiss' }
// ============================================
// accept   the customer said yes to an offer already on the booking: mark that
//          offer accepted. No money moves; Confirm is still a separate step.
// dismiss  not an extra, or dealt with another way.
// Adding a NEW extra from a suggestion goes through POST …/extras.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { extrasAdmin } from '@/lib/booking-extras-db'
import { roleDenied } from '@/lib/api-role-gate'
import { closeSuggestion, reopenSuggestion } from '@/lib/extras-chat/suggestions'

export const dynamic = 'force-dynamic'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string; sid: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id, sid } = await params
  const body = await request.json().catch(() => ({}))
  if (body?.action !== 'accept' && body?.action !== 'dismiss') {
    return NextResponse.json({ error: msg('Unknown action') }, { status: 400 })
  }
  const db = extrasAdmin()
  const tenantId = auth.tenant_id

  const { data: row } = await db.from('booking_extra_suggestions').select('id, extra_id, channel, conversation_id, words')
    .eq('id', sid).eq('booking_id', id).eq('tenant_id', tenantId).eq('status', 'open').maybeSingle()
  const gone = NextResponse.json({ error: msg('Someone has already dealt with this one.') }, { status: 409 })
  if (!row) return gone
  if (body.action === 'accept' && !row.extra_id) {
    return NextResponse.json({ error: msg('Add this extra to the booking first.') }, { status: 400 })
  }

  try {
    const mine = await closeSuggestion(db, {
      id: sid, tenantId, bookingId: id, userId: auth.user.id, as: body.action === 'accept' ? 'added' : 'dismissed',
    })
    if (!mine) return gone
    if (body.action === 'accept') {
      // Only from 'offered': the one state a customer can say yes to.
      const { data: saved, error } = await db.from('booking_extras')
        .update({
          status: 'accepted', updated_at: new Date().toISOString(),
          from_chat: { channel: row.channel, conversation_id: row.conversation_id, words: row.words },
        })
        .eq('id', row.extra_id).eq('booking_id', id).eq('tenant_id', tenantId).eq('status', 'offered').select('id')
      if (error) {
        await reopenSuggestion(db, sid, tenantId)
        throw new Error(error.message)
      }
      if (!saved?.length) return NextResponse.json({ error: msg('That offer has already been answered.') }, { status: 409 })
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('extra suggestion:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: msg('That did not work.') }, { status: 500 })
  }
}
