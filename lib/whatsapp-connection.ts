// ============================================================================
// A company's own WhatsApp connection on Meta — server only
// ============================================================================
// docs/plans/CONNECT-WHATSAPP.md, migration 552. A company that connected
// itself has its own WhatsApp account and its own access token. This file is
// the ONE place that says whether a company, or a number, has such a
// connection; sending, receiving, media, templates and the status page ask it.
//
// No connection → null, and the caller goes on as before (Twilio, or the
// platform's own Meta account). A connection is never mixed with that: when
// it does not work the send fails with a reason. It does not use the
// platform's token or the shared number instead, because the customer would
// hear from another company's number (the white-label rule).
//
// A failed lookup THROWS: "could not check" is not "has none".

import { openToken } from '@/lib/token-crypto'
import { toWhatsAppE164 } from '@/lib/whatsapp-tenant'

export interface WhatsAppConnection {
  tenantId: string
  state: 'active' | 'needs_attention'
  wabaId: string
  phoneNumberId: string
  /** E.164. */
  number: string
  /** As stored; connectionToken opens it. */
  sealedToken: string
}

const COLUMNS = 'tenant_id, state, waba_id, phone_number_id, number, access_token_sealed'

/** The row as a connection; null for none, or a sign-up that is not finished. */
function toConnection(row: unknown): WhatsAppConnection | null {
  const r = row as Record<string, unknown> | null
  if (!r || (r.state !== 'active' && r.state !== 'needs_attention')) return null
  const number = toWhatsAppE164(r.number)
  if (!r.tenant_id || !r.waba_id || !r.phone_number_id || !number) return null
  return {
    tenantId: String(r.tenant_id),
    state: r.state,
    wabaId: String(r.waba_id),
    phoneNumberId: String(r.phone_number_id),
    number,
    sealedToken: String(r.access_token_sealed ?? ''),
  }
}

async function find(column: 'tenant_id' | 'number', value: string): Promise<WhatsAppConnection | null> {
  const { createAdminClient } = await import('@/lib/supabase-server')
  const { data, error } = await createAdminClient()
    .from('whatsapp_connections').select(COLUMNS).eq(column, value).maybeSingle()
  if (error) {
    // Code deployed ahead of migration 552: no table, so no company has one.
    if (error.code === '42P01' || error.code === 'PGRST205') return null
    throw new Error(`WhatsApp connection lookup: ${error.message}`)
  }
  return toConnection(data)
}

/** The company's own connection, or null when it has none. */
export async function connectionForTenant(tenantId: string | null | undefined): Promise<WhatsAppConnection | null> {
  return tenantId ? find('tenant_id', tenantId) : null
}

/** The connection this number belongs to, or null when no company connected it. */
export async function connectionForNumber(number: unknown): Promise<WhatsAppConnection | null> {
  const e164 = toWhatsAppE164(number)
  return e164 ? find('number', e164) : null
}

/** What the person whose send or template failed is told. */
export const RECONNECT_MESSAGE =
  'Your company’s WhatsApp connection is not working. An admin can fix it in Settings → WhatsApp.'

/** The token to call Meta with. Throws the message above when the connection cannot be used. */
export function connectionToken(connection: WhatsAppConnection): string {
  if (connection.state !== 'active') throw new Error(RECONNECT_MESSAGE)
  try {
    const token = openToken(connection.sealedToken)
    if (token) return token
  } catch (error) {
    // The reason is ours to fix (a lost key), not the sender's. It names no secret.
    console.error('WhatsApp connection token unreadable:', (error as Error).message)
  }
  throw new Error(RECONNECT_MESSAGE)
}
