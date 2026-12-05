// ============================================
// Load a company's customer-page look (server only)
// ============================================
// Reads the company row and its Publish site brand, then resolveCustomerLook
// decides. Explicit columns: the tenants row also carries billing and keys.

import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveCustomerLook, type CustomerLook } from './look'

export const LOOK_TENANT_COLUMNS =
  'company_name, logo_url, primary_color, secondary_color, contact_email, company_phone, company_website, customer_page'

export async function loadCustomerLook(db: SupabaseClient, tenantId: string): Promise<CustomerLook> {
  const [{ data: tenant }, { data: site }] = await Promise.all([
    db.from('tenants').select(LOOK_TENANT_COLUMNS).eq('id', tenantId).maybeSingle(),
    db.from('publish_sites').select('brand').eq('tenant_id', tenantId).maybeSingle(),
  ])
  return resolveCustomerLook({
    tenant: (tenant ?? null) as Record<string, unknown> | null,
    publishBrand: (site as { brand?: unknown } | null)?.brand,
  })
}
