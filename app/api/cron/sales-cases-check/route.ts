import { bearerMatches } from '@/lib/support/probe-auth'
// ============================================
// /api/cron/sales-cases-check: every lead has a sales case
// ============================================
// The database opens cases as leads, quotes and bookings are saved, and a
// fault there only warns, so it can never stop a booking (migration 507). This
// opens any that are missing and says how many: anything but 0 means a trigger
// failed that day, and the database log has the warning.
//
// Bearer-auth like the other crons (CRON_SECRET); invoked daily by
// scripts/cron-reminders.mjs.

import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { withJobRun } from '@/lib/support/job-runs'

export const dynamic = 'force-dynamic'

async function getHandler(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { data, error } = await createAdminClient().rpc('fill_sales_cases', {})
  if (error) {
    console.error('[sales-cases-check]', error)
    return NextResponse.json({ success: false, failures: [error.message] }, { status: 500 })
  }
  const missing = data ?? 0
  if (missing > 0) console.error(`[sales-cases-check] ${missing} lead(s), quote(s) or booking(s) had no sales case; opened now`)
  return NextResponse.json({ success: true, message: `Sales cases that were missing: ${missing}`, missing, failures: [] })
}

export const GET = withJobRun('sales-cases-check', () => createAdminClient(), getHandler)
