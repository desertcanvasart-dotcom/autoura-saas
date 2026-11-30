// ============================================
// Outbound events — one worker cycle
// ============================================
// Run by the always-on worker every couple of seconds (/api/cron/events-tick)
// and by the 5-minute backup cron (/api/cron/events):
//   1. BUILD: claim queued rows, build each payload from the catalogue (the
//      only dispatch path), check it against the type's schema, and fan it out
//      to the company's subscriptions. A row that cannot be built is set aside
//      with the reason — a broken contract, not a transient fault.
//   2. DELIVER: claim due deliveries of active subscriptions, sign, POST, and
//      record the outcome; retry on the schedule in policy.ts, give up after
//      MAX_ATTEMPTS, and switch a receiver off when it keeps failing (with one
//      alert to the company's admins).

import { EVENT_CATALOGUE, isEventType, type QueuedEvent } from './catalogue'
import { buildEnvelope } from './payload'
import { eventHeaders } from './signing'
import { openSecret, eventsKeyConfigured } from './secrets'
import { nextAttempt, shouldDisable } from './policy'
import type { Sender } from './deliver'
import type { ClaimedDelivery, EventsStore } from './store'

export const BUILD_BATCH = 200
export const DELIVERY_BATCH = 50
export const DELIVERY_CONCURRENCY = 8

export interface DisabledAlert {
  tenantId: string
  subscriptionId: string
  url: string
  reason: string
}

export interface CycleReport {
  success: boolean
  built: number
  setAside: number
  deliveries: number
  delivered: number
  failed: number
  dead: number
  disabled: number
  /** A full batch was taken: the caller should run again straight away. */
  more: boolean
  errors: string[]
  summary: string
}

export async function runEventsCycle(deps: {
  store: EventsStore
  send: Sender
  alertDisabled: (a: DisabledAlert) => Promise<void>
  now?: () => Date
}): Promise<CycleReport> {
  const now = deps.now ?? (() => new Date())
  const r: CycleReport = { success: true, built: 0, setAside: 0, deliveries: 0, delivered: 0, failed: 0, dead: 0, disabled: 0, more: false, errors: [], summary: '' }

  // ---------- 1. build ----------
  const queued = await deps.store.claimUnbuilt(BUILD_BATCH)
  for (const row of queued) {
    const problem = await buildOne(deps.store, row).catch(e => (e instanceof Error ? e.message : String(e)))
    if (problem) {
      // Reading the entity failed (a transient database error) → leave it
      // for the lease to expire; anything else → set aside.
      if (problem.startsWith('retry:')) {
        r.errors.push(problem.slice(6))
        r.success = false
      } else {
        await deps.store.setBuildError(row.id, problem)
        r.setAside++
      }
    } else {
      r.built++
    }
  }

  // ---------- 2. deliver ----------
  let claimed: ClaimedDelivery[] = []
  if (!eventsKeyConfigured()) {
    r.errors.push('EVENTS_SECRET_KEY is not set: nothing can be signed, so nothing was delivered')
    r.success = false
  } else {
    claimed = await deps.store.claimDeliveries(DELIVERY_BATCH)
    r.deliveries = claimed.length
    const disabledNow = new Set<string>()
    let next = 0
    const workers = Array.from({ length: Math.min(DELIVERY_CONCURRENCY, claimed.length) }, async () => {
      while (next < claimed.length) {
        const d = claimed[next++]
        try {
          const outcome = await deliverOne(deps, d, now())
          if (outcome.ok) r.delivered++
          else if (outcome.dead) r.dead++
          else r.failed++
          const counters = outcome.counters
          if (!outcome.ok && counters && !disabledNow.has(counters.subscription_id)) {
            const reason = shouldDisable(counters.consecutive_failures, counters.failing_since, now())
            if (reason) {
              disabledNow.add(counters.subscription_id)
              const sub = await deps.store.disableSubscription(counters.subscription_id, reason)
              if (sub) {
                r.disabled++
                await deps.alertDisabled({ tenantId: sub.tenant_id, subscriptionId: counters.subscription_id, url: sub.url, reason })
                  .catch(e => r.errors.push(`alert: ${e instanceof Error ? e.message : String(e)}`))
              }
            }
          }
        } catch (e) {
          // Recording the outcome failed: the lease expires and it is retried.
          r.errors.push(`delivery ${d.delivery_id}: ${e instanceof Error ? e.message : String(e)}`)
          r.success = false
        }
      }
    })
    await Promise.all(workers)
  }

  r.more = queued.length === BUILD_BATCH || claimed.length === DELIVERY_BATCH
  r.summary = `built ${r.built}, set aside ${r.setAside}; delivered ${r.delivered}/${r.deliveries}, failed ${r.failed}, dead ${r.dead}, disabled ${r.disabled}`
  return r
}

/** null when built and fanned out; otherwise why not ("retry:" = transient). */
async function buildOne(store: EventsStore, row: QueuedEvent): Promise<string | null> {
  if (!isEventType(row.event_type)) return `unknown event type: ${row.event_type}`
  const def = EVENT_CATALOGUE[row.event_type]
  if (!(def.tables as readonly string[]).includes(row.entity_table)) {
    return `${row.event_type} cannot come from ${row.entity_table}`
  }
  let data: Record<string, unknown>
  try {
    data = await def.build(row, store.read)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return msg.startsWith('reading ') ? `retry:${msg}` : msg
  }
  const parsed = def.data.safeParse(data)
  if (!parsed.success) return `payload does not match ${row.event_type} v${def.schemaVersion}: ${parsed.error.issues.map(i => `${i.path.join('.')} ${i.message}`).join('; ')}`
  await store.fanOut(row.id, buildEnvelope(row, def.schemaVersion, parsed.data), def.schemaVersion)
  return null
}

async function deliverOne(
  deps: { store: EventsStore; send: Sender },
  d: ClaimedDelivery,
  now: Date,
) {
  const secrets = [openSecret(d.secret_ciphertext)]
  if (d.previous_secret_ciphertext && d.previous_secret_expires_at && new Date(d.previous_secret_expires_at) > now) {
    secrets.push(openSecret(d.previous_secret_ciphertext))
  }
  const body = JSON.stringify(d.payload)
  const headers = eventHeaders({
    secrets, rawBody: body, eventId: String(d.payload.id ?? `evt_${d.event_id}`),
    eventType: d.event_type, schemaVersion: d.schema_version, deliveryId: d.delivery_id,
  })
  const result = await deps.send(d.url, headers, body)
  const attempts = d.attempts + 1
  const next = result.ok ? null : nextAttempt(attempts, now)
  const dead = !!next && next.dead
  const counters = await deps.store.finishDelivery({
    deliveryId: d.delivery_id, ok: result.ok, httpStatus: result.httpStatus, error: result.error,
    durationMs: result.durationMs, nextAttemptAt: next && !next.dead ? next.at : null, dead,
  })
  return { ok: result.ok, dead, counters }
}
