// ============================================
// GET /api/bookings/for-chat — the trip a conversation is about
// ============================================
// ?whatsapp=<whatsapp conversation id> | ?client=<client id> | ?email=<address> | ?phone=<number>
// The customer's bookings still ahead, each with how many extras noticed in
// their messages wait for someone (lib/extras-chat).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { requireAuth } from '@/lib/supabase-server'
import { extrasAdmin } from '@/lib/booking-extras-db'
import { tenantToday } from '@/lib/tenant-today'
import { chatBookings, type ChatCustomer } from '@/lib/extras-chat/bookings'
import { openSuggestions } from '@/lib/extras-chat/suggestions'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const closed = messagesDenied(auth.role)
  if (closed) return closed
  const tenantId = auth.tenant_id
  const db = extrasAdmin()
  const q = request.nextUrl.searchParams

  const who: ChatCustomer = { email: q.get('email'), phone: q.get('phone') }
  const client = q.get('client')
  if (client && UUID.test(client)) who.clientId = client
  const chat = q.get('whatsapp')
  if (chat) {
    if (!UUID.test(chat)) return NextResponse.json({ bookings: [] })
    const { data: conv } = await db.from('whatsapp_conversations').select('client_id, phone_number')
      .eq('id', chat).eq('tenant_id', tenantId).maybeSingle()
    if (!conv) return NextResponse.json({ bookings: [] })
    who.clientId = conv.client_id
    who.phone = conv.phone_number
  }

  try {
    const bookings = await chatBookings(db, tenantId, who, await tenantToday(db as never, tenantId))
    const waiting = await openSuggestions(db, tenantId, bookings.map(b => b.id))
    return NextResponse.json({
      bookings: bookings.map(({ id, booking_number, trip_name, start_date }) => ({
        id, booking_number, trip_name, start_date, waiting: waiting.filter(s => s.booking_id === id).length,
      })),
    })
  } catch (err) {
    console.error('bookings for chat failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: msg('Could not look for a booking') }, { status: 500 })
  }
}
