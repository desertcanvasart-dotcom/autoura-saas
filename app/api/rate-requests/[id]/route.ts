import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'

// PATCH /api/rate-requests/[id] — a person marks a rate request by hand:
// Answered (they replied by phone or WhatsApp), Declined, or Cancelled.
// { rates_saved: true } notes that prices from a reply were checked and saved
// into the rates (the rate sheet reader says so once it has saved some).

const ALLOWED = ['answered', 'declined', 'cancelled'] as const

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id, role } = auth as typeof auth & { role?: string }
  if (!tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const status = ALLOWED.find(s => s === body.status)
  const ratesSaved = body.rates_saved === true && body.status === undefined
  if (!status && !ratesSaved) return NextResponse.json({ success: false, error: 'Status must be answered, declined or cancelled' }, { status: 400 })

  const db = adminDb()
  const now = new Date().toISOString()
  const { data, error } = await db.from('rate_requests')
    .update(ratesSaved ? { rates_saved_at: now, updated_at: now } : { status, updated_at: now, ...(status === 'answered' ? { answered_at: now } : {}) })
    .eq('id', id).eq('tenant_id', tenant_id)
    .select('id, status').maybeSingle()
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ success: false, error: 'Rate request not found' }, { status: 404 })
  return NextResponse.json({ success: true, data })
}
