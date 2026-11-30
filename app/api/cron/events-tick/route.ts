import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { supabaseEventsStore } from '@/lib/events/store'
import { runEventsCycle } from '@/lib/events/worker'
import { httpsSender } from '@/lib/events/deliver'
import { alertSubscriptionDisabled } from '@/lib/events/alerts'

// ============================================
// Outbound events — one tick of the always-on worker
// ============================================
// Called every couple of seconds by the "events-worker" service
// (scripts/events-worker.mjs; docs/integrations/PLAN.md D1), so a webhook goes
// out within seconds of the change. One cycle: build queued events, deliver
// due ones (lib/events/worker.ts). Answers `more: true` when a batch was full,
// and the worker calls again at once. Beats the heartbeat the 5-minute backup
// (/api/cron/events) watches. Not recorded in job_runs: at this rate it would
// be ~40,000 rows a day; the heartbeat says whether it is alive.

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const store = supabaseEventsStore(createAdminClient() as never)
    const report = await runEventsCycle({ store, send: httpsSender, alertDisabled: alertSubscriptionDisabled })
    await store.beat(report.summary).catch(() => {})
    return NextResponse.json(report)
  } catch (e) {
    return NextResponse.json(
      { success: false, more: false, error: `Events tick could not run: ${e instanceof Error ? e.message : String(e)}` },
      { status: 500 },
    )
  }
}
