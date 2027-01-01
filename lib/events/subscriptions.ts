// ============================================
// Webhook subscriptions — what Settings › Webhooks may do
// ============================================
// Admin-only (owner/admin). The tables are closed to the browser (migration
// 478), so the routes use the service role and ALWAYS filter by the caller's
// own tenant — the tenant never comes from the request. Secrets leave the
// server exactly once: in the answer to "create" and to "rotate".

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { isEventType, type EventType } from './catalogue'
import { checkWebhookUrl } from './url-safety'
import { eventsKeyConfigured } from './secrets'

export const MAX_SUBSCRIPTIONS_PER_COMPANY = 10

/** What the browser may see of a subscription: never a secret. */
export const SUBSCRIPTION_COLS =
  'id, url, description, event_types, status, consecutive_failures, failing_since, last_success_at, last_failure_at, disabled_reason, previous_secret_expires_at, created_at, updated_at'

export const DELIVERY_COLS =
  'id, event_id, status, attempts, next_attempt_at, last_http_status, last_error, last_duration_ms, delivered_at, created_at, outbound_event_log(event_type, occurred_at)'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
}

export type AdminContext = { tenantId: string; userId: string; db: Db }

/** The signed-in admin's company and a service-role client, or the response to send. */
export async function webhookAdmin(): Promise<AdminContext | NextResponse> {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  return { tenantId: auth.tenant_id, userId: auth.user.id, db: createAdminClient() as never as Db }
}

export function notConfigured(): NextResponse | null {
  if (eventsKeyConfigured()) return null
  return NextResponse.json(
    { success: false, error: msg('Webhooks are not set up on this server yet (EVENTS_SECRET_KEY is missing). Ask your Autoura administrator.') },
    { status: 503 },
  )
}

export type SubscriptionInput = { url?: string; description?: string | null; event_types?: EventType[] }

/** Validates a create (all required) or an update (any subset). */
export function validateSubscriptionInput(body: unknown, mode: 'create' | 'update'):
  { ok: true; value: SubscriptionInput } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null) return { ok: false, error: msg('Send a JSON object.') }
  const b = body as Record<string, unknown>
  const out: SubscriptionInput = {}

  if (mode === 'create' || b.url !== undefined) {
    const u = checkWebhookUrl(b.url)
    if (!u.ok) return { ok: false, error: u.error }
    out.url = u.url.toString()
  }
  if (b.description !== undefined) {
    if (b.description !== null && typeof b.description !== 'string') return { ok: false, error: msg('The description must be text.') }
    const d = typeof b.description === 'string' ? b.description.trim() : ''
    if (d.length > 200) return { ok: false, error: msg('Keep the description under 200 characters.') }
    out.description = d || null
  }
  if (mode === 'create' || b.event_types !== undefined) {
    if (!Array.isArray(b.event_types) || b.event_types.length === 0) return { ok: false, error: msg('Choose at least one event.') }
    const unknown = b.event_types.filter(t => !isEventType(t))
    if (unknown.length) return { ok: false, error: `Unknown event: ${unknown.map(String).join(', ')}` }
    out.event_types = [...new Set(b.event_types as EventType[])]
  }
  return { ok: true, value: out }
}

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
