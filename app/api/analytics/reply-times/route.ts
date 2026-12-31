import { NextRequest, NextResponse } from 'next/server'
import { isViewer, pageReader } from '@/lib/viewer-reads'
import { requireAuth } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { summariseReplies, type ReplyRow } from '@/lib/reports/reply-times'

// GET /api/analytics/reply-times?range=7d|30d|90d|1y — how fast new leads are
// answered, by source and week, and who is still waiting (migration 506).

const DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }
const WAITING_SHOWN = 200

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  const { tenant_id } = auth
  // A viewer's own login reads no chats (571): the figures come by the server's
  // key, and the list of customers waiting stays with staff.
  const supabase = pageReader(auth)
  const now = new Date()
  const from = new Date(now.getTime() - (DAYS[request.nextUrl.searchParams.get('range') ?? ''] ?? 30) * 864e5)

  const { data, error } = await fetchAllPages<ReplyRow, { message: string }>((a, b) =>
    supabase
      .rpc('lead_reply_times', { p_tenant_id: tenant_id, p_from: from.toISOString() })
      .order('client_id')
      .range(a, b))
  if (error) {
    console.error('Reply times failed:', error.message)
    return NextResponse.json({ success: false, error: 'Could not load reply times' }, { status: 500 })
  }

  const summary = summariseReplies(data, from, now)
  return NextResponse.json({ success: true, data: { ...summary, waiting: isViewer(auth.role) ? [] : summary.waiting.slice(0, WAITING_SHOWN) } })
}
