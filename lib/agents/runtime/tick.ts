// ============================================
// Waking agents (docs/integrations/RUNNING-AGENTS.md, stage B, decisions 1 and 4)
// ============================================
// Rides the events worker's tick (/api/cron/events-tick), like the approvals
// bell, at most every TICK_EVERY_MS. An agent is woken for:
//   * task.assigned: an open task of its with no run by it yet;
//   * follow_up: an open task whose last run ended a day ago, or sooner once
//     a proposal made for the task has been decided;
//   * follow_up, for a trip check or an enquiry (lib/trip-check/tasks,
//     lib/enquiries/tasks): when their job finds something new
//     (tasks.woken_at), else every three days;
//   * supplier.replied: a supplier answered a rate request this agent
//     proposed, since its last run began (docs/plans/AGENT-RATE-REQUESTS.md).
// Not for any other incoming message (decision 4). A task handed back (needs_person)
// waits for a person, who can still press Run now. Runs are capped at
// MAX_CONCURRENT_RUNS at a time; each run's own limits are in startRun.

import { startRun, STALE_RUN_MINUTES, type RunTrigger, type StartedRun } from './run'

export const TICK_EVERY_MS = 15_000
export const MAX_CONCURRENT_RUNS = 3
export const FOLLOW_UP_HOURS = 24
/** A trip check, an enquiry or a past client waits on other people: daily runs would only repeat "still waiting". */
export const TRIP_CHECK_FOLLOW_UP_HOURS = 72
/** Tasks tried per tick, so a refused one (say, a daily limit) can't make a tick slow. */
export const MAX_TRIES_PER_TICK = 5

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

export interface LastRun { status: string; started_at: string; ended_at: string | null }

/** Why to wake the agent for this open task now, or null. */
export function wakeReason(last: LastRun | null, lastDecisionAt: string | null, now: Date, lastReplyAt: string | null = null, trip: { wokenAt: string | null } | null = null): RunTrigger | null {
  if (!last) return 'task.assigned'
  if (last.status === 'running') return null
  const ended = Date.parse(last.ended_at ?? last.started_at)
  // Since it began: an answer that came in during the run may not have been read.
  if (lastReplyAt && Date.parse(lastReplyAt) > Date.parse(last.started_at)) return 'supplier.replied'
  if (lastDecisionAt && Date.parse(lastDecisionAt) > ended) return 'follow_up'
  if (trip?.wokenAt && Date.parse(trip.wokenAt) > ended) return 'follow_up'
  if (now.getTime() - ended >= (trip ? TRIP_CHECK_FOLLOW_UP_HOURS : FOLLOW_UP_HOURS) * 3_600_000) return 'follow_up'
  return null
}

let lastTick = 0
/** For tests. */
export function __resetAgentsTick(): void { lastTick = 0 }

interface OpenTask { id: string; tenant_id: string; assigned_agent_id: string | null; seat_id: string | null; due_date: string | null; created_at: string; service_type?: string | null; woken_at?: string | null }

const OPEN = ['todo', 'in_progress']
const TASK_COLS = 'id, tenant_id, assigned_agent_id, seat_id, due_date, created_at, service_type, woken_at'

export async function agentsTick(db: Db, opts: { now?: Date; force?: boolean } = {}): Promise<{ started: StartedRun[]; skipped?: string }> {
  const now = opts.now ?? new Date()
  if (!opts.force && now.getTime() - lastTick < TICK_EVERY_MS) return { started: [], skipped: 'throttled' }
  lastTick = now.getTime()

  const { data: tenants } = await db.from('tenants').select('id').eq('agent_runs_enabled', true).eq('agents_enabled', true)
  const tenantIds = ((tenants ?? []) as Array<{ id: string }>).map(t => t.id)
  if (!tenantIds.length) return { started: [], skipped: 'no company runs agents' }

  const fresh = new Date(now.getTime() - STALE_RUN_MINUTES * 60_000).toISOString()
  const { count: running } = await db.from('agent_task_runs').select('id', { count: 'exact', head: true })
    .in('tenant_id', tenantIds).eq('status', 'running').gte('started_at', fresh)
  let slots = MAX_CONCURRENT_RUNS - (running ?? 0)
  if (slots <= 0) return { started: [], skipped: 'busy' }

  const { data: agents } = await db.from('agents').select('id').in('tenant_id', tenantIds).eq('runs_in_autoura', true).eq('status', 'active')
  const agentIds = ((agents ?? []) as Array<{ id: string }>).map(a => a.id)
  if (!agentIds.length) return { started: [], skipped: 'no agent runs in Autoura' }

  const { data: seats } = await db.from('seats').select('id, holder_agent_id').in('holder_agent_id', agentIds)
  const seatAgent = new Map(((seats ?? []) as Array<{ id: string; holder_agent_id: string }>).map(s => [s.id, s.holder_agent_id]))

  const open = () => db.from('tasks').select(TASK_COLS).in('tenant_id', tenantIds).in('status', OPEN)
    .eq('needs_person', false).or('archived.is.null,archived.eq.false')
  const { data: direct } = await open().in('assigned_agent_id', agentIds).limit(100)
  const { data: viaSeat } = seatAgent.size
    ? await open().in('seat_id', [...seatAgent.keys()]).is('assigned_to', null).is('assigned_agent_id', null).limit(100)
    : { data: [] }
  const tasks = [...((direct ?? []) as OpenTask[]), ...((viaSeat ?? []) as OpenTask[])]
  if (!tasks.length) return { started: [] }
  const agentOf = (t: OpenTask) => t.assigned_agent_id ?? (t.seat_id ? seatAgent.get(t.seat_id) ?? null : null)

  const ids = tasks.map(t => t.id)
  const { data: runs } = await db.from('agent_task_runs').select('task_id, agent_id, status, started_at, ended_at')
    .in('task_id', ids).order('started_at', { ascending: false })
  const lastRun = new Map<string, LastRun>()
  for (const r of (runs ?? []) as Array<LastRun & { task_id: string; agent_id: string }>) {
    const t = tasks.find(x => x.id === r.task_id)
    if (t && agentOf(t) === r.agent_id && !lastRun.has(r.task_id)) lastRun.set(r.task_id, r)
  }
  const { data: decided } = await db.from('action_intents').select('task_id, decided_at').in('task_id', ids).not('decided_at', 'is', null)
  const lastDecision = new Map<string, string>()
  for (const d of (decided ?? []) as Array<{ task_id: string; decided_at: string }>) {
    const prev = lastDecision.get(d.task_id)
    if (!prev || d.decided_at > prev) lastDecision.set(d.task_id, d.decided_at)
  }

  const { data: answered } = await db.from('rate_requests').select('task_id, agent_id, last_reply_at').in('task_id', ids).not('agent_id', 'is', null).not('last_reply_at', 'is', null)
  const lastReply = new Map<string, string>()
  for (const a of (answered ?? []) as Array<{ task_id: string; agent_id: string; last_reply_at: string }>) {
    const t = tasks.find(x => x.id === a.task_id)
    if (!t || agentOf(t) !== a.agent_id) continue
    const prev = lastReply.get(a.task_id)
    if (!prev || a.last_reply_at > prev) lastReply.set(a.task_id, a.last_reply_at)
  }

  // Due first, then oldest.
  const due = tasks
    .map(t => ({ t, why: wakeReason(lastRun.get(t.id) ?? null, lastDecision.get(t.id) ?? null, now, lastReply.get(t.id) ?? null,
      t.service_type === 'trip_check' || t.service_type === 'enquiry' || t.service_type === 'past_client' ? { wokenAt: t.woken_at ?? null } : null) }))
    .filter((x): x is { t: OpenTask; why: RunTrigger } => x.why !== null)
    .sort((a, b) => (a.t.due_date ?? '9999').localeCompare(b.t.due_date ?? '9999') || a.t.created_at.localeCompare(b.t.created_at))

  const started: StartedRun[] = []
  for (const { t, why } of due.slice(0, MAX_TRIES_PER_TICK)) {
    if (slots <= 0) break
    const r = await startRun(db, { tenantId: t.tenant_id, taskId: t.id, trigger: why, startedBy: null, now })
    if (r.ok) { started.push(r); slots-- }
  }
  return { started }
}
