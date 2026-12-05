// ============================================
// Recording an event that is not a row change
// ============================================
// Most events come from migration 478's triggers. The few that are not a
// change to a stored row (a customer opening a shared trip) are recorded by
// the route where they happen, through this one helper, into the same queue
// and under the same switches (no subscription → nothing; suppress flag →
// nothing). Best-effort: an event that cannot be queued must never break the
// page or request that caused it.

import { EVENT_CATALOGUE, type EventType } from './catalogue'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc: (fn: string, args?: Record<string, unknown>) => any
}

type CodeEventType = { [K in EventType]: (typeof EVENT_CATALOGUE)[K]['source'] extends 'code' ? K : never }[EventType]

export async function recordEvent(db: Db, input: {
  companyId: string
  type: CodeEventType
  entityTable: string
  entityId: string
}): Promise<void> {
  try {
    const { error } = await db.rpc('events_record_code_event', {
      p_company: input.companyId, p_type: input.type, p_entity_table: input.entityTable, p_entity_id: input.entityId,
    })
    if (error) console.warn(`[events] could not record ${input.type}: ${error.message}`)
  } catch (e) {
    console.warn(`[events] could not record ${input.type}: ${e instanceof Error ? e.message : String(e)}`)
  }
}

/** Throttle for itinerary.viewed: at most one event per share per hour. */
export const VIEW_EVENT_EVERY_MS = 60 * 60 * 1000

export function viewIsNewVisit(lastViewedAt: string | null | undefined, now: Date): boolean {
  if (!lastViewedAt) return true
  const t = new Date(lastViewedAt).getTime()
  return !Number.isFinite(t) || now.getTime() - t >= VIEW_EVENT_EVERY_MS
}
