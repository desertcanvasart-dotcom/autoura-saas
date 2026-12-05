// ============================================
// Outbound events — where the worker reads and writes
// ============================================
// The worker talks to the database only through this interface: the claim,
// fan-out and finish steps are SQL functions in migration 478 (they lock rows
// with FOR UPDATE SKIP LOCKED, which PostgREST cannot express), everything
// else is plain table access. Tests run the worker against a fake store and
// the SQL functions against PGlite.

import type { QueuedEvent, RowReader } from './catalogue'

export interface ClaimedDelivery {
  delivery_id: number
  event_id: number
  subscription_id: string
  tenant_id: string
  attempts: number
  event_type: string
  schema_version: number
  payload: Record<string, unknown>
  url: string
  secret_ciphertext: string
  previous_secret_ciphertext: string | null
  previous_secret_expires_at: string | null
}

export interface FinishInput {
  deliveryId: number
  ok: boolean
  httpStatus: number | null
  error: string | null
  durationMs: number
  nextAttemptAt: Date | null
  dead: boolean
}

export interface SubscriptionCounters {
  subscription_id: string
  consecutive_failures: number
  failing_since: string | null
}

export interface EventsStore {
  claimUnbuilt(limit: number): Promise<QueuedEvent[]>
  read: RowReader
  /** Stores the payload and creates the deliveries; returns how many. */
  fanOut(eventId: number, payload: Record<string, unknown>, schemaVersion: number): Promise<number>
  setBuildError(eventId: number, error: string): Promise<void>
  claimDeliveries(limit: number): Promise<ClaimedDelivery[]>
  finishDelivery(input: FinishInput): Promise<SubscriptionCounters | null>
  /** Switches an ACTIVE subscription off; null when it was not active (already handled). */
  disableSubscription(id: string, reason: string): Promise<{ tenant_id: string; url: string } | null>
  beat(summary: string): Promise<void>
  prune(keepDays: number): Promise<number>
}

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any
}

/** The tables a builder may read, and nothing else (defence in depth). */
export const READABLE_TABLES: ReadonlySet<string> = new Set([
  'clients', 'b2c_quotes', 'b2b_quotes', 'bookings', 'payments', 'booking_payments', 'invoice_payments', 'invoices', 'itinerary_shares',
  // 485
  'whatsapp_messages', 'email_messages', 'unified_conversations', 'whatsapp_conversations', 'service_booking_events',
  'booking_supplier_status', 'expenses', 'supplier_documents',
  // 488
  'action_intents',
  // 490
  'tasks',
])
const ROW_KEYS = new Set(['id', 'whatsapp_conversation_id'])

/** Supabase (service role) implementation. Every call checks its error. */
export function supabaseEventsStore(db: Db): EventsStore {
  const check = (what: string, error: { message: string } | null) => {
    if (error) throw new Error(`${what}: ${error.message}`)
  }
  return {
    async claimUnbuilt(limit) {
      const { data, error } = await db.rpc('events_claim_unbuilt', { p_limit: limit, p_lease_seconds: 60 })
      check('claiming events to build', error)
      return (data ?? []) as QueuedEvent[]
    },
    async read(table, id, columns, key = 'id') {
      if (!READABLE_TABLES.has(table)) throw new Error(`events may not read ${table}`)
      if (!ROW_KEYS.has(key)) throw new Error(`events may not look ${table} up by ${key}`)
      const { data, error } = await db.from(table).select(columns.join(', ')).eq(key, id).limit(1)
      check(`reading ${table}`, error)
      return ((data as Record<string, unknown>[] | null)?.[0] ?? null)
    },
    async fanOut(eventId, payload, schemaVersion) {
      const { data, error } = await db.rpc('events_fan_out', { p_event_id: eventId, p_payload: payload, p_schema_version: schemaVersion })
      check('fanning out an event', error)
      return Number(data ?? 0)
    },
    async setBuildError(eventId, reason) {
      const { error } = await db.rpc('events_set_build_error', { p_event_id: eventId, p_error: reason })
      check('setting an event aside', error)
    },
    async claimDeliveries(limit) {
      const { data, error } = await db.rpc('events_claim_deliveries', { p_limit: limit, p_lease_seconds: 60 })
      check('claiming deliveries', error)
      return (data ?? []) as ClaimedDelivery[]
    },
    async finishDelivery(i) {
      const { data, error } = await db.rpc('events_finish_delivery', {
        p_delivery_id: i.deliveryId, p_ok: i.ok, p_http_status: i.httpStatus, p_error: i.error,
        p_duration_ms: i.durationMs, p_next_attempt_at: i.nextAttemptAt?.toISOString() ?? null, p_dead: i.dead,
      })
      check('recording a delivery', error)
      return ((data ?? []) as SubscriptionCounters[])[0] ?? null
    },
    async disableSubscription(id, reason) {
      const { data, error } = await db.from('event_subscriptions')
        .update({ status: 'disabled_failing', disabled_reason: reason, updated_at: new Date().toISOString() })
        .eq('id', id).eq('status', 'active').select('tenant_id, url').maybeSingle()
      check('disabling a failing webhook', error)
      return (data ?? null) as { tenant_id: string; url: string } | null
    },
    async beat(summary) {
      const { error } = await db.from('events_worker_heartbeat')
        .upsert({ id: 1, beat_at: new Date().toISOString(), last_summary: summary.slice(0, 500), alerted_at: null }, { onConflict: 'id' })
      check('recording the worker heartbeat', error)
    },
    async prune(keepDays) {
      const { data, error } = await db.rpc('events_prune', { p_keep_days: keepDays })
      check('pruning old events', error)
      return Number(data ?? 0)
    },
  }
}
