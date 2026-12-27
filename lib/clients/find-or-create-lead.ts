// ============================================
// Who is this? One rule for every door a lead comes in by
// ============================================
// WhatsApp, the website form, the concierge, email and the pricing grid all
// ask here, and the answer is the database's (client_matches, migration 555):
// email in any case, phone and WhatsApp as digits, only within the company.
// The company is always passed explicitly, because most callers use the
// service connection, which bypasses RLS.

import type { SupabaseClient } from '@supabase/supabase-js'

export interface LeadMatch {
  email?: string | null
  phone?: string | null
}

export interface FoundClient {
  id: string
  full_name: string | null
}

type Db = Pick<SupabaseClient, 'rpc'>

/** The company's client with this email or number (the best match when there are several), or null. Throws when it cannot be read: "unknown" would file them twice. */
export async function findClient(db: Db, tenantId: string, match: LeadMatch): Promise<FoundClient | null> {
  if (!match.email?.trim() && !match.phone?.trim()) return null
  const { data, error } = await db.rpc('client_matches', {
    p_tenant_id: tenantId, p_email: match.email ?? '', p_phone: match.phone ?? '',
  })
  if (error) throw new Error(`client lookup: ${error.message}`)
  return ((data ?? []) as FoundClient[])[0] ?? null
}

/** That client, else a new one from `newClient`. Two calls at once get the same client. Null when the new row could not be written. */
export async function findOrCreateClient(
  db: Db,
  tenantId: string,
  match: LeadMatch,
  newClient: Record<string, unknown>,
  logPrefix = '[lead]',
): Promise<(FoundClient & { created: boolean }) | null> {
  const { data, error } = await db.rpc('find_or_create_client', {
    p_tenant_id: tenantId, p_email: match.email ?? '', p_phone: match.phone ?? '', p_new: newClient as never,
  })
  const row = ((data ?? []) as Array<FoundClient & { created: boolean }>)[0]
  if (error || !row) {
    console.error(`${logPrefix} client insert failed:`, error?.message ?? 'no row')
    return null
  }
  return row
}

/** The client's id, or null when the new row could not be written. */
export async function findOrCreateLead(
  db: Db, tenantId: string, match: LeadMatch, newClient: Record<string, unknown>, logPrefix?: string,
): Promise<string | null> {
  return (await findOrCreateClient(db, tenantId, match, newClient, logPrefix))?.id ?? null
}
