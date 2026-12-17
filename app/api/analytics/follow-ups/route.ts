import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { salesContext, fail } from '@/lib/sales/server'
import { casesSince } from '@/lib/sales/read'
import { readTalks } from '@/lib/sales/follow-ups-read'
import { customersToWrite, summariseFollowUps } from '@/lib/sales/follow-ups'

// GET /api/analytics/follow-ups?range=7d|30d|90d|1y: of the customers who went
// silent, how many answered or booked, with and without a follow-up. Also
// names those to write to. Where the sales board is on (403 otherwise).

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const read = await casesSince(auth.supabase, auth.tenant_id, card, request.nextUrl.searchParams.get('range'))
  try {
    if (read.error !== null) throw new Error(read.error)
    const cases = read.cases.filter(c => c.closed_as !== 'not_enquiry')
    const talks = await readTalks(createAdminClient(), auth.tenant_id, cases)
    return NextResponse.json({ success: true, data: { ...summariseFollowUps(talks, read.from, card.now), toWrite: customersToWrite(cases, talks, read.from, card.now), since: read.since } })
  } catch (e) {
    console.error('Follow-up report failed:', e instanceof Error ? e.message : e)
    return fail('Could not load the follow-up report', 500)
  }
}
