#!/usr/bin/env node
/**
 * The always-on outbound events worker (docs/integrations/PLAN.md, D1).
 *
 * Calls POST /api/cron/events-tick in a loop: straight away again while the
 * tick says `more`, otherwise every TICK_MS. Each tick builds queued events and
 * delivers due webhooks (lib/events/worker.ts), so a webhook goes out within a
 * few seconds of the change. If this service stops, the 5-minute backup
 * (cron:events → /api/cron/events) keeps delivering and alerts once.
 *
 * DEPLOY (Railway) — .railway/railway.ts, service "events-worker":
 *   Start command:  npm run events:worker
 *   Restart:        ALWAYS (no cron schedule — it runs forever)
 *   Env:            CRON_TARGET_URL (the web service, private network is fine),
 *                   CRON_SECRET (= the web service's)
 */

const base = process.env.CRON_TARGET_URL || process.env.NEXT_PUBLIC_APP_URL
const secret = process.env.CRON_SECRET
const TICK_MS = Number(process.env.EVENTS_TICK_MS) || 2000
const MAX_BACKOFF_MS = 30_000

if (!base || !secret) {
  console.error('[events-worker] CRON_TARGET_URL (or NEXT_PUBLIC_APP_URL) and CRON_SECRET are required.')
  process.exit(1)
}

const url = `${base.replace(/\/$/, '')}/api/cron/events-tick`
let stopping = false
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    stopping = true
    console.log(`[events-worker] ${sig}: finishing the current tick, then exiting`)
  })
}

const sleep = ms => new Promise(r => setTimeout(r, ms))
let backoff = 0
let quietTicks = 0

console.log(`[events-worker] started; ticking ${url} every ${TICK_MS}ms`)
while (!stopping) {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(90_000),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.error || 'no reason given'}`)
    backoff = 0
    const busy = (body.built || 0) + (body.deliveries || 0) + (body.setAside || 0) > 0
    if (busy || (body.errors || []).length) {
      console.log(`[events-worker] ${body.summary}${(body.errors || []).length ? ` — errors: ${body.errors.join(' | ')}` : ''}`)
      quietTicks = 0
    } else if (++quietTicks % 1800 === 0) {
      console.log('[events-worker] alive, nothing to do') // about once an hour at 2s
    }
    if (!body.more) await sleep(TICK_MS)
  } catch (err) {
    backoff = Math.min(MAX_BACKOFF_MS, backoff ? backoff * 2 : 1000)
    console.error(`[events-worker] tick failed (${err instanceof Error ? err.message : err}); retrying in ${backoff}ms`)
    await sleep(backoff)
  }
}
process.exit(0)
