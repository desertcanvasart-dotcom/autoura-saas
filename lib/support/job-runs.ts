// ============================================
// Recording that a scheduled job ran
// ============================================
// S3 of docs/plans/self-hosted-support.md (read its correction header). The
// scheduler lives outside the app, so the only way to answer "have the jobs
// ever run here?" is for the jobs themselves to say so.
//
// FAIL-OPEN, ALWAYS. Losing a bookkeeping row must never fail the work it was
// describing — a support feature that breaks exchange-rate refreshes would be
// worse than no support feature. Every write here is wrapped and swallowed,
// matching the fail-open telemetry convention in lib/usage-limits.ts.

import { redactText, STALE_AFTER_HOURS, staleAfterHours } from '@/lib/support/bundle'

/** The vocabulary, owned by job-names.mjs so the scheduler, the bundle and the
 *  doctor script cannot drift apart. Every scheduled job appears exactly once. */
import { JOB_NAMES as NAMES } from './job-names.mjs'
export const JOB_NAMES: readonly string[] = NAMES
export type JobName =
  | 'exchange-rates'
  | 'agent-memory'
  | 'reminders'
  | 'task-reminders'
  | 'purge-traveller-documents'
  | 'purge-closed-companies'
  | 'gmail-sync'
  | 'mail-alerts'
  | 'scheduled-send'
  | 'publish-sync'
  | 'service-booking-deadlines'
  | 'service-booking-done'
  | 'client-day-reminders'
  | 'trip-check'
  | 'network-paper-reminders'
  | 'sales-cases-check'
  | 'events'

export { STALE_AFTER_HOURS }

/** Rows older than this are removed as each job runs. The table answers "when
 *  did this last run?" and nothing else; a year of history serves no reader. */
const KEEP_DAYS = 30

type DbClient = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

export interface JobRunSummary {
  name: string
  lastRun: string | null
  lastOutcome: string | null
}

/**
 * Run the job's work, recording that it happened.
 *
 * The row is written BEFORE the work and completed after, so a process killed
 * mid-run leaves `started_at` with no `finished_at` — which reads correctly as
 * "it began and never reported back" rather than as "it never ran".
 */
export async function recordJobRun<T>(
  db: DbClient,
  name: JobName,
  work: () => Promise<T>
): Promise<T> {
  let runId: string | null = null
  try {
    const { data } = await db
      .from('job_runs')
      .insert({ job_name: name, started_at: new Date().toISOString() })
      .select('id')
      .single()
    runId = (data?.id as string) ?? null
  } catch {
    // The table may not exist yet (migration 307 unapplied). The job still runs.
  }

  const finish = async (outcome: 'ok' | 'failed', detail?: unknown) => {
    if (!runId) return
    try {
      await db
        .from('job_runs')
        .update({
          finished_at: new Date().toISOString(),
          outcome,
          // Already redacted, and short: this table is read into a file the
          // customer sends us.
          detail: detail == null ? null : redactText(detail).slice(0, 300),
        })
        .eq('id', runId)
      await db
        .from('job_runs')
        .delete()
        .eq('job_name', name)
        .lt('started_at', new Date(Date.now() - KEEP_DAYS * 86400000).toISOString())
    } catch {
      // Bookkeeping only. Never let it change what the caller sees.
    }
  }

  try {
    const result = await work()
    await finish('ok')
    return result
  } catch (err) {
    await finish('failed', err instanceof Error ? err.message : err)
    throw err
  }
}

/**
 * The latest run of every known job, for the support bundle.
 *
 * A job that has never run appears with nulls rather than being left out —
 * "never ran" is the finding, and a missing row would hide it.
 */
export async function latestJobRuns(db: DbClient): Promise<JobRunSummary[]> {
  const latest = new Map<string, { lastRun: string | null; lastOutcome: string | null }>()
  try {
    const { data } = await db
      .from('job_runs')
      .select('job_name, started_at, outcome')
      .order('started_at', { ascending: false })
      .limit(200)
    for (const row of data ?? []) {
      if (latest.has(row.job_name)) continue
      latest.set(row.job_name, { lastRun: row.started_at, lastOutcome: row.outcome ?? 'unfinished' })
    }
  } catch {
    // No table, no rows — every job reports as never run, which is true enough
    // for the reader: nothing here has recorded a run.
  }

  return JOB_NAMES.map(name => ({
    name,
    lastRun: latest.get(name)?.lastRun ?? null,
    lastOutcome: latest.get(name)?.lastOutcome ?? null,
  }))
}

/** Has this job gone quiet? Null lastRun is "never", handled separately.
 *  With a job name, that job's own limit (staleAfterHours); without, 48h. */
export function isStale(lastRun: string | null, now: Date = new Date(), name?: string): boolean {
  if (!lastRun) return false
  const then = Date.parse(lastRun)
  if (!Number.isFinite(then)) return false
  return now.getTime() - then > (name ? staleAfterHours(name) : STALE_AFTER_HOURS) * 3600000
}

/**
 * Wrap a cron route handler so that running it is recorded.
 *
 * One line per route, and the handler's body is untouched — which matters
 * because these jobs are the ones nobody notices when they stop, and a
 * refactor is exactly how that starts.
 *
 * The outcome comes from the RESPONSE STATUS, not from whether the handler
 * threw: these routes report failure as a 500 body rather than by throwing, and
 * a run that answered 500 is a failed run.
 *
 * An unauthenticated probe (401) is not a run and leaves nothing behind — the
 * start row is removed again. A run that never answers at all keeps its
 * start row with no finish, which reads correctly as "began, never reported".
 */
export function withJobRun<A extends unknown[]>(
  name: JobName,
  getDb: () => DbClient,
  handler: (...args: A) => Promise<Response>
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    let runId: string | null = null
    const db = safeDb(getDb)
    if (db) {
      try {
        const { data } = await db
          .from('job_runs')
          .insert({ job_name: name, started_at: new Date().toISOString() })
          .select('id')
          .single()
        runId = (data?.id as string) ?? null
      } catch {
        // Table absent (migration 307 unapplied), or the database is down. The
        // job must still run — that is the whole fail-open rule.
      }
    }

    try {
      const response = await handler(...args)
      if (db && runId) {
        if (response.status === 401) {
          // Somebody probed the endpoint. Not a run.
          await db.from('job_runs').delete().eq('id', runId).then(undefined, () => {})
        } else {
          // A 200 can still describe a bad run: the sweeps answer
          // { success: false, ... } when some of their work failed. Read it —
          // otherwise a run that synced 0 of 5 mailboxes is recorded as "ok"
          // (it was, 2026-09-24). A body that isn't JSON counts by its status.
          // Read on a non-2xx too: a 500 carries its error in the body, and
          // recording only "HTTP 500" left the reminders sweep failing for
          // three nights with nothing to say why (2026-10-03..05).
          const bodyFailure = await reportedFailure(response)
          await finishRun(
            db, runId,
            response.ok && !bodyFailure ? 'ok' : 'failed',
            // A good run may say what it did (`summary`) — so "0 new" and
            // "did nothing" can be told apart in the log.
            !response.ok
              ? `HTTP ${response.status}${bodyFailure ? `: ${bodyFailure}` : ''}`
              : bodyFailure ?? await reportedSummary(response),
          )
          await pruneOldRuns(db, name)
          if (name !== 'publish-sync') await watchPublishSync(db)
        }
      }
      return response
    } catch (err) {
      if (db && runId) {
        await finishRun(db, runId, 'failed', err instanceof Error ? err.message : err)
      }
      throw err
    }
  }
}

/** The failure a JSON body reports about its own run, or null. Never throws. */
async function reportedFailure(response: Response): Promise<string | null> {
  try {
    const body = await response.clone().json()
    if (body && typeof body === 'object' && body.success === false) {
      return typeof body.error === 'string' && body.error
        ? body.error
        : `reported failure${typeof body.failed === 'number' ? ` (${body.failed} failed)` : ''}`
    }
  } catch {
    // Not JSON: the status decides.
  }
  return null
}

/** A run's own one-line account of itself, when its body gives one. */
async function reportedSummary(response: Response): Promise<string | null> {
  try {
    const body = await response.clone().json()
    return body && typeof body.summary === 'string' && body.summary ? body.summary : null
  } catch {
    return null
  }
}

function safeDb(getDb: () => DbClient): DbClient | null {
  try {
    return getDb()
  } catch {
    // A lazily-built admin client throws when the env is not configured.
    return null
  }
}

async function finishRun(db: DbClient, runId: string, outcome: 'ok' | 'failed', detail: unknown) {
  try {
    await db
      .from('job_runs')
      .update({
        finished_at: new Date().toISOString(),
        outcome,
        // Already redacted, and short: this table is read into a file the
        // customer sends us.
        detail: detail == null ? null : redactText(detail).slice(0, 300),
      })
      .eq('id', runId)
  } catch {
    // Bookkeeping only. Never let it change what the caller sees.
  }
}

/**
 * Every other job checks that the Publish sync worker is still running — a
 * stopped worker cannot report itself (lib/publish/sync/watchdog.ts). Loaded
 * lazily so jobs that never meet Publish carry none of it; fail-open like
 * everything else here.
 */
async function watchPublishSync(db: DbClient) {
  try {
    const [{ watchPublishWorker }, { supabaseSyncStore }, { sendSyncAlert }] = await Promise.all([
      import('@/lib/publish/sync/watchdog'),
      import('@/lib/publish/sync/store'),
      import('@/lib/publish/sync/alerts'),
    ])
    await watchPublishWorker({ store: supabaseSyncStore(db), alert: sendSyncAlert })
  } catch {
    // No Publish tables yet, or the database is down: not this job's problem.
  }
}

async function pruneOldRuns(db: DbClient, name: JobName) {
  try {
    await db
      .from('job_runs')
      .delete()
      .eq('job_name', name)
      .lt('started_at', new Date(Date.now() - KEEP_DAYS * 86400000).toISOString())
  } catch {
    // Nothing here is worth failing a job over.
  }
}
