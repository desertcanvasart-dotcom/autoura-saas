import { NextRequest, NextResponse, after } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { supabaseEventsStore } from '@/lib/events/store'
import { runEventsCycle } from '@/lib/events/worker'
import { httpsSender } from '@/lib/events/deliver'
import { alertSubscriptionDisabled } from '@/lib/events/alerts'
import { approvalsTick } from '@/lib/approvals/tick'
import { agentsTick } from '@/lib/agents/runtime/tick'
import { executeRun } from '@/lib/agents/runtime/run'
import { claimReadings, processReading } from '@/lib/request-card/server'
import { sendAwayReplies } from '@/lib/website-chat/server'
import { ringHandBack } from '@/lib/agents/runtime/bell'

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
    const admin = createAdminClient()
    const store = supabaseEventsStore(admin as never)
    const report = await runEventsCycle({ store, send: httpsSender, alertDisabled: alertSubscriptionDisabled })
    await store.beat(report.summary).catch(() => {})
    // The approval queue rides the same tick: the bell within seconds, and
    // proposals nobody answered in 7 days expire (lib/approvals/tick.ts).
    // Its failure never stops the events.
    const approvals = await approvalsTick(admin).catch(e => ({ error: e instanceof Error ? e.message : String(e) }))
    // Agents Autoura runs wake here too (docs/integrations/RUNNING-AGENTS.md,
    // stage B). A run takes minutes, so it works after this answer; the tick
    // only starts it.
    const agents = await agentsTick(admin as never).catch(e => ({ started: [], error: e instanceof Error ? e.message : String(e) }))
    if (agents.started.length) {
      after(() => Promise.all(agents.started.map(s => executeRun(admin as never, s, { onHandBack: (st, reason) => ringHandBack(admin as never, st, reason).then(() => {}) }))))
    }
    // Chats quiet for a minute are read into their request card
    // (lib/request-card, migration 560), after this answer too.
    const toRead = await claimReadings(admin as never).catch(e => { console.error('request cards:', e instanceof Error ? e.message : e); return [] })
    if (toRead.length) after(() => Promise.all(toRead.map(r => processReading(admin as never, r))))
    // An answer in the website chat to somebody who then left the page
    // (lib/website-chat, migration 565).
    after(() => sendAwayReplies(admin as never, null).then(() => {}, e => console.error('website chat:', e instanceof Error ? e.message : e)))
    return NextResponse.json({ ...report, reading: toRead.length, approvals, agents: { started: agents.started.length, ...('error' in agents ? { error: agents.error } : {}) } })
  } catch (e) {
    return NextResponse.json(
      { success: false, more: false, error: `Events tick could not run: ${e instanceof Error ? e.message : String(e)}` },
      { status: 500 },
    )
  }
}
