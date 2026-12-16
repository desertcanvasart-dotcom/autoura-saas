import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { adminDb } from '@/lib/supabase-server'
import { markNoReplies } from '@/lib/rate-requests/send'

// ============================================
// Rate requests past their reply time (docs/plans/AGENT-RATE-REQUESTS.md)
// ============================================
// Every 5 minutes, from the mail-alerts cron service (scripts/cron-mail-
// alerts.mjs). A rate request still unanswered at its reply time becomes
// No reply and rings the bell of whoever sent it, once. Nothing is ever sent
// to a supplier from here: a reminder is a person's click.

const CRON_SECRET = process.env.CRON_SECRET

export async function GET(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const result = await markNoReplies(adminDb())
  return NextResponse.json({ success: result.failures.length === 0, ...result })
}
