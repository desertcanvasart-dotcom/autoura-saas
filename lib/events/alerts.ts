// ============================================
// Outbound events — telling people when something is wrong
// ============================================
//   * a receiver kept failing and was switched off → the company's admins,
//     once (the bell, deduped per subscription), with what to do;
//   * the always-on worker stopped beating → the platform's super admins,
//     once per stop (events_worker_heartbeat.alerted_at), by email.

import { notifyTeam } from '@/lib/notifications'
import { sendSystemEmail } from '@/lib/email'
import type { DisabledAlert } from './worker'

export async function alertSubscriptionDisabled(a: DisabledAlert): Promise<void> {
  let host = a.url
  try { host = new URL(a.url).host } catch { /* keep the raw URL */ }
  await notifyTeam({
    tenant_id: a.tenantId,
    dedupe_key: `webhook-disabled:${a.subscriptionId}`,
    type: 'webhook_disabled',
    title: 'A webhook was switched off',
    message: `Events to ${host} stopped: ${a.reason}. Fix the receiver, then turn it back on in Settings › Webhooks — waiting events are sent then.`,
    link: '/settings/webhooks',
    roles: ['owner', 'admin'],
  })
}

/** How long the worker may be silent before the backup cron says so. */
export const WORKER_STALE_SECONDS = 120

export function workerStale(beatAt: string | null, now: Date): boolean {
  return !beatAt || now.getTime() - new Date(beatAt).getTime() > WORKER_STALE_SECONDS * 1000
}

export async function alertWorkerStopped(beatAt: string | null): Promise<void> {
  const text = beatAt
    ? `The outbound events worker has not run since ${beatAt}. The 5-minute backup cron is delivering in the meantime, so webhooks are up to 5 minutes late. Check the "events-worker" service on Railway.`
    : 'The outbound events worker has never run. The 5-minute backup cron is delivering in the meantime. Check the "events-worker" service on Railway.'
  const jobs: Array<Promise<unknown>> = []
  const webhook = process.env.ALERT_WEBHOOK_URL
  if (webhook) {
    jobs.push(fetch(webhook, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, content: text }), signal: AbortSignal.timeout(5000),
    }))
  }
  for (const to of (process.env.SUPER_ADMIN_EMAILS || '').split(',').map(e => e.trim()).filter(Boolean)) {
    jobs.push(sendSystemEmail({ to, subject: 'Autoura: events worker stopped', html: `<p>${text}</p>` }))
  }
  await Promise.allSettled(jobs)
}
