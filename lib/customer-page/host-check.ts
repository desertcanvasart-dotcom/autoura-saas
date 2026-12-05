// ============================================
// Trip address checks that need the database (server only)
// ============================================
// lib/customer-page/hosts.ts has the rules; these read the company's stored
// address (tenants.customer_page.pageHost).

import { headers } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { customerLinkBase, pageAllowedOnHost, tripHost } from './hosts'

async function storedLook(db: SupabaseClient, tenantId: string): Promise<unknown> {
  const { data } = await db.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
  return (data as { customer_page?: unknown } | null)?.customer_page ?? null
}

/** The host the customer typed: Railway's proxy passes it as x-forwarded-host. */
export async function requestHost(): Promise<string | null> {
  try {
    const h = await headers()
    return h.get('x-forwarded-host') ?? h.get('host')
  } catch {
    return null // outside a request (tests, build): no trip address
  }
}

/** False when this page is opened on another company's trip address. */
export async function pageAllowedHere(db: SupabaseClient, tenantId: string): Promise<boolean> {
  const host = await requestHost()
  if (!tripHost(host)) return true
  return pageAllowedOnHost(host, await storedLook(db, tenantId))
}

/** The base for links sent to this company's customers. */
export async function customerLinkBaseFor(db: SupabaseClient, tenantId: string, appBase: string): Promise<string> {
  return customerLinkBase(await storedLook(db, tenantId), appBase)
}
