import { NextRequest, NextResponse } from 'next/server'
import { salesContext, fail } from '@/lib/sales/server'
import { casesSince } from '@/lib/sales/read'
import { summariseSales } from '@/lib/sales/funnel'

// GET /api/analytics/sales?range=7d|30d|90d|1y: how far requests get, and why
// they are lost. Only where the sales board is on (403 otherwise).

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const read = await casesSince(auth.supabase, auth.tenant_id, card, request.nextUrl.searchParams.get('range'))
  if (read.error !== null) {
    console.error('Sales report failed:', read.error)
    return fail('Could not load the sales report', 500)
  }
  return NextResponse.json({
    success: true,
    data: { ...summariseSales(read.cases, read.from, card.today), since: read.since },
  })
}
