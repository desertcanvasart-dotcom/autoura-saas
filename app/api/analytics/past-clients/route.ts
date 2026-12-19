import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { readWrittenTo } from '@/lib/past-clients-results-read'
import { summarisePastClients } from '@/lib/past-clients-results'

// GET /api/analytics/past-clients?range=7d|30d|90d|1y: of the past clients
// written to in the period, how many answered, sent a request, booked or
// asked not to be written to again (docs/plans/PAST-CLIENT-AGENT.md, stage C).

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const now = new Date()
  const from = new Date(now.getTime() - (RANGE_DAYS[request.nextUrl.searchParams.get('range') ?? ''] ?? 30) * 864e5)
  try {
    const list = await readWrittenTo(createAdminClient(), auth.tenant_id, from)
    return NextResponse.json({ success: true, data: summarisePastClients(list, now.getTime()) })
  } catch (e) {
    console.error('Past-client report failed:', e instanceof Error ? e.message : e)
    return NextResponse.json({ success: false, error: 'Could not load the past-client report' }, { status: 500 })
  }
}
