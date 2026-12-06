import { NextRequest, NextResponse } from 'next/server'
import { salesContext, fail } from '@/lib/sales/server'
import { readCases } from '@/lib/sales/read'
import { summariseSales } from '@/lib/sales/funnel'

// GET /api/analytics/sales?range=7d|30d|90d|1y: how far requests get, and why
// they are lost. Only where the sales board is on (403 otherwise).

const DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }
const FILLED_DAYS = 60

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const db = auth.supabase
  const wanted = new Date(card.now.getTime() - (DAYS[request.nextUrl.searchParams.get('range') ?? ''] ?? 30) * 864e5)

  const [first, ...lists] = await Promise.all([
    db.from('sales_cases').select('created_at').eq('tenant_id', auth.tenant_id).order('created_at').limit(1).maybeSingle(),
    readCases(db, auth.tenant_id, 'open', card.today),
    readCases(db, auth.tenant_id, 'completed', card.today),
    readCases(db, auth.tenant_id, 'closed', card.today),
  ])
  const error = first.error ?? lists.find(l => l.error)?.error
  if (error) {
    console.error('Sales report failed:', error.message)
    return fail('Could not load the sales report', 500)
  }
  // The board began with 60 days of requests. Of older ones it only has those
  // with a live quote or booking, which would make the past look too good.
  const complete = first.data ? new Date(new Date(first.data.created_at).getTime() - FILLED_DAYS * 864e5) : wanted
  const from = complete > wanted ? complete : wanted
  return NextResponse.json({
    success: true,
    data: { ...summariseSales(lists.flatMap(l => l.data), from, card.today), since: complete > wanted ? from.toISOString() : null },
  })
}
