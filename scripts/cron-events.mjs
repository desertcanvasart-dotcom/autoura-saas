#!/usr/bin/env node
/**
 * Outbound events backup — every 5 minutes.
 *
 * Calls GET /api/cron/events, which runs one events cycle itself (so webhooks
 * are at most 5 minutes late if the always-on worker is down), prunes events
 * older than 30 days, and alerts the platform once when the worker stopped.
 *
 * Exits 1 when the run reports a failure, so Railway records a bad run as bad.
 *
 * DEPLOY (Railway) — .railway/railway.ts, service "cron:events":
 *   Start command:  npm run cron:events
 *   Schedule:       every 5 minutes (Railway's shortest)
 *   Env:            CRON_TARGET_URL (the site), CRON_SECRET (= the web service's)
 */

const base = process.env.CRON_TARGET_URL || process.env.NEXT_PUBLIC_APP_URL
const secret = process.env.CRON_SECRET

if (!base) {
  console.error('[events] No CRON_TARGET_URL or NEXT_PUBLIC_APP_URL set — nothing to call.')
  process.exit(1)
}
if (!secret) {
  console.error('[events] CRON_SECRET is not set. The endpoint fails closed, so this run would be rejected.')
  process.exit(1)
}

try {
  const res = await fetch(`${base.replace(/\/$/, '')}/api/cron/events`, { headers: { authorization: `Bearer ${secret}` } })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error(`[events] HTTP ${res.status}: ${body.error || 'no reason given'}`)
    process.exit(1)
  }
  console.log(`[events] ${body.summary || 'no summary'}`)
  if (body.success === false) {
    for (const e of body.errors || []) console.error(`[events]   ${e}`)
    process.exit(1)
  }
  process.exit(0)
} catch (err) {
  console.error(`[events] ${err instanceof Error ? err.message : err}`)
  process.exit(1)
}
