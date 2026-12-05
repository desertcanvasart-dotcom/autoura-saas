import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { withJobRun } from '@/lib/support/job-runs'
import { supabaseEventsStore } from '@/lib/events/store'
import { runEventsCycle } from '@/lib/events/worker'
import { httpsSender } from '@/lib/events/deliver'
import { alertSubscriptionDisabled, alertWorkerStopped, workerStale } from '@/lib/events/alerts'
import { KEEP_EVENTS_DAYS } from '@/lib/events/policy'

// ============================================
// Outbound events — the 5-minute backup
// ============================================
// The always-on worker (/api/cron/events-tick) normally does everything. This
// run is the safety net: it does one cycle itself (so webhooks are at most 5
// minutes late if the worker is down), prunes events past the retention
// period, and alerts the platform once when the worker has stopped beating.
// Answers { success: false } on any failure so job_runs records it.

export const dynamic = 'force-dynamic'
export const maxDuration = 120

async function getHandler(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    const db = createAdminClient() as never as {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      from: (t: string) => any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rpc: (f: string, a?: Record<string, unknown>) => any
    }
    const store = supabaseEventsStore(db)

    // Is the worker alive? Read before this run beats nothing (it does not).
    const { data: beat, error: beatError } = await db.from('events_worker_heartbeat')
      .select('beat_at, alerted_at').eq('id', 1).maybeSingle()
    if (beatError) throw new Error(`reading the worker heartbeat: ${beatError.message}`)
    const stale = workerStale(beat?.beat_at ?? null, new Date())
    let workerAlerted = false
    if (stale && !beat?.alerted_at) {
      await alertWorkerStopped(beat?.beat_at ?? null)
      const { error } = await db.from('events_worker_heartbeat')
        .upsert({ id: 1, beat_at: beat?.beat_at ?? null, alerted_at: new Date().toISOString() }, { onConflict: 'id' })
      if (error) throw new Error(`recording the worker alert: ${error.message}`)
      workerAlerted = true
    }

    const report = await runEventsCycle({ store, send: httpsSender, alertDisabled: alertSubscriptionDisabled })
    const pruned = await store.prune(KEEP_EVENTS_DAYS)
    // AI agents' call log (479) is kept 90 days. A failure here is reported,
    // never allowed to fail the events run.
    const { data: agentPruned, error: agentPruneError } = await db.rpc('agent_prune_activity', { p_keep_days: 90 })
    if (agentPruneError) console.error('[events] agent activity prune failed:', agentPruneError.message)
    return NextResponse.json({
      ...report,
      success: report.success,
      pruned,
      worker: stale ? (workerAlerted ? 'stopped (alerted)' : 'stopped') : 'alive',
      agent_activity_pruned: agentPruneError ? null : agentPruned,
      summary: `${report.summary}; pruned ${pruned}; worker ${stale ? 'STOPPED' : 'alive'}`,
    })
  } catch (e) {
    return NextResponse.json(
      { success: false, error: `Events backup run failed: ${e instanceof Error ? e.message : String(e)}` },
      { status: 500 },
    )
  }
}

export const GET = withJobRun('events', () => createAdminClient(), getHandler)
