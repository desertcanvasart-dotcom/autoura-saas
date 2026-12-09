// ============================================
// The signed-in traveller and their company — server only (migration 520)
// ============================================
// A traveller's session belongs to one company and one cookie
// (lib/traveller-accounts.ts travellerCookieName). Everything here uses the
// service role; travellers never touch Supabase auth.

import type { SupabaseClient } from '@supabase/supabase-js'
import { hashSessionToken, isSessionLive, travellerAccountsOn, type Identity } from '@/lib/traveller-accounts'
import { tripHost } from '@/lib/customer-page/hosts'
import { pageAllowedHere, requestHost } from '@/lib/customer-page/host-check'

export interface TravellerSession { accountId: string; sessionId: string; tenantId: string; identity: Identity }

export async function travellerFromToken(db: SupabaseClient, tenantId: string, token: string | undefined | null): Promise<TravellerSession | null> {
  if (!token || token.length < 32 || token.length > 128) return null
  const { data: session } = await db.from('traveller_sessions')
    .select('id, account_id, tenant_id, expires_at, revoked_at').eq('token_hash', hashSessionToken(token)).maybeSingle()
  if (!session || session.tenant_id !== tenantId || !isSessionLive(session, new Date())) return null
  const { data: account } = await db.from('traveller_accounts')
    .select('id, tenant_id, identity_kind, identity, disabled_at').eq('id', session.account_id).maybeSingle()
  if (!account || account.disabled_at || account.tenant_id !== tenantId) return null
  void db.from('traveller_sessions').update({ last_seen_at: new Date().toISOString() }).eq('id', session.id)
    .then(({ error }) => { if (error) console.error('[traveller session] seen:', error.message) })
  return {
    accountId: account.id as string, sessionId: session.id as string, tenantId,
    identity: { kind: account.identity_kind as Identity['kind'], value: account.identity as string },
  }
}

export interface TravellerCompany { id: string; name: string; customerPage: unknown; onTripAddress: boolean }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The company whose My trips this is, only when its switch is on and the
 * page is opened where it may be: by its id on the app's own address or on
 * its own trip address, or (no id) by the trip address itself.
 */
export async function travellerCompany(db: SupabaseClient, companyId: string | null): Promise<TravellerCompany | null> {
  const host = tripHost(await requestHost())
  type CompanyRow = { id: string; company_name: string; customer_page: unknown }
  let row: CompanyRow | null = null
  if (companyId) {
    if (!UUID.test(companyId)) return null
    const { data } = await db.from('tenants').select('id, company_name, customer_page').eq('id', companyId).maybeSingle()
    row = data as CompanyRow | null
  } else if (host) {
    const { data } = await db.from('tenants').select('id, company_name, customer_page').eq('customer_page->>pageHost', host).limit(2)
    row = data && data.length === 1 ? (data[0] as CompanyRow) : null
  }
  if (!row || !travellerAccountsOn(row.customer_page)) return null
  if (!(await pageAllowedHere(db, row.id))) return null
  return { id: row.id, name: row.company_name, customerPage: row.customer_page, onTripAddress: !!host }
}
