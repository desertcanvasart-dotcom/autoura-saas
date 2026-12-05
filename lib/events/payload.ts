// ============================================
// The envelope every outbound event is sent in
// ============================================
//   {
//     "id": "evt_123456",            receivers skip ids they have already seen
//     "type": "quote.accepted",
//     "schema_version": 1,           changes only for a breaking change
//     "company_id": "…",
//     "occurred_at": "…",            when it happened in Autoura
//     "sequence": 123456,            global and increasing; gaps are normal
//     "data": { …ids and status only… }
//   }

import type { QueuedEvent } from './catalogue'

export function buildEnvelope(e: QueuedEvent, schemaVersion: number, data: Record<string, unknown>): Record<string, unknown> {
  return {
    id: `evt_${e.id}`,
    type: e.event_type,
    schema_version: schemaVersion,
    company_id: e.company_id,
    occurred_at: new Date(e.occurred_at).toISOString(),
    sequence: Number(e.id),
    data,
  }
}

/** The body of "Send test event": real envelope, no real record. */
export function testEnvelope(companyId: string, now: Date): Record<string, unknown> {
  return {
    id: `evt_test_${now.getTime()}`,
    type: 'webhook.test',
    schema_version: 1,
    company_id: companyId,
    occurred_at: now.toISOString(),
    sequence: 0,
    data: { message: 'Test event from Autoura. Verify the signature, then answer 2xx.' },
  }
}
