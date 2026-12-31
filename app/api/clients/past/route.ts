import { NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { cairoToday, loadPastClients } from '@/lib/past-clients-server'
import { msg } from '@/lib/i18n/core'

// ============================================
// GET /api/clients/past — who to write to again for a new trip
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md, stage A: those due now, and those due in
// the coming months, each with why (their trip, or an enquiry lost for timing).

export const dynamic = 'force-dynamic'

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const closed = messagesDenied(auth.role)
  if (closed) return closed
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  try {
    const today = cairoToday()
    const list = await loadPastClients(adminDb(), tenant_id, today)
    return NextResponse.json({ success: true, data: { today, clients: list } })
  } catch (e) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : msg('Could not read past clients') }, { status: 500 })
  }
}
