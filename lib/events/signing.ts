// ============================================
// Signing an outbound event
// ============================================
// The same envelope Autoura's inbound webhooks verify (lib/concierge-webhook-
// auth.ts), so anyone who built against those already knows it:
//
//   X-Autoura-Signature: t=<unix>,v1=<hex>[,v1=<hex>]
//   X-Autoura-Timestamp: <unix>
//   signed content:      `${t}.${rawBody}`, HMAC-SHA256, lowercase hex
//
// During a secret rotation the header carries one v1 per secret (new first);
// a receiver accepts the request when ANY v1 matches the secret it holds.

import { signConciergePayload, SIGNATURE_HEADER, TIMESTAMP_HEADER, REQUEST_ID_HEADER } from '@/lib/concierge-webhook-auth'

export const EVENT_HEADER = 'x-autoura-event'
export const SCHEMA_VERSION_HEADER = 'x-autoura-schema-version'
export const DELIVERY_HEADER = 'x-autoura-delivery'
export const USER_AGENT = 'Autoura-Webhooks/1.0'

export function signatureHeader(secrets: string[], timestamp: number, rawBody: string): string {
  return [`t=${timestamp}`, ...secrets.map(s => `v1=${signConciergePayload(s, timestamp, rawBody)}`)].join(',')
}

export function eventHeaders(input: {
  secrets: string[]
  rawBody: string
  eventId: string
  eventType: string
  schemaVersion: number
  deliveryId: number | string
  timestamp?: number
}): Record<string, string> {
  const t = input.timestamp ?? Math.floor(Date.now() / 1000)
  return {
    'content-type': 'application/json',
    'user-agent': USER_AGENT,
    [SIGNATURE_HEADER]: signatureHeader(input.secrets, t, input.rawBody),
    [TIMESTAMP_HEADER]: String(t),
    [REQUEST_ID_HEADER]: input.eventId,
    [EVENT_HEADER]: input.eventType,
    [SCHEMA_VERSION_HEADER]: String(input.schemaVersion),
    [DELIVERY_HEADER]: String(input.deliveryId),
  }
}
