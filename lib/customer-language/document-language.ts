// ============================================
// The language a customer's invoice or receipt is written in
// ============================================
// The quote of this trip, else the client's latest quote or their card
// (./reply-language.ts). English when nothing says otherwise, or on any doubt.

import type { SupabaseClient } from '@supabase/supabase-js'
import { isCustomerLanguage, type CustomerLanguage } from './languages'
import { customerReplyLanguage } from './reply-language'
import { fetchPack } from './packs'

export async function documentLanguage(
  db: SupabaseClient,
  tenantId: string | null | undefined,
  of: { clientId?: string | null; itineraryId?: string | null; invoiceId?: string | null },
): Promise<CustomerLanguage> {
  if (!tenantId) return 'en'
  try {
    let { clientId, itineraryId } = of
    if (of.invoiceId && !clientId && !itineraryId) {
      const { data } = await db.from('invoices').select('client_id, itinerary_id')
        .eq('tenant_id', tenantId).eq('id', of.invoiceId).maybeSingle()
      const row = data as { client_id?: string | null; itinerary_id?: string | null } | null
      clientId = row?.client_id
      itineraryId = row?.itinerary_id
    }
    if (itineraryId) {
      const { data: quote } = await db.from('b2c_quotes').select('customer_language')
        .eq('tenant_id', tenantId).eq('itinerary_id', itineraryId)
        .order('created_at', { ascending: false }).limit(1).maybeSingle()
      const chosen = (quote as { customer_language?: unknown } | null)?.customer_language
      if (isCustomerLanguage(chosen) && chosen !== 'en') return chosen
      if (!clientId) {
        const { data: trip } = await db.from('itineraries').select('client_id')
          .eq('tenant_id', tenantId).eq('id', itineraryId).maybeSingle()
        clientId = (trip as { client_id?: string | null } | null)?.client_id
      }
    }
    return (await customerReplyLanguage(db, tenantId, clientId)) ?? 'en'
  } catch {
    return 'en'
  }
}

/** For a screen: the language, with its wording fetched and ready. */
export async function loadDocumentLanguage(...of: Parameters<typeof documentLanguage>): Promise<CustomerLanguage> {
  const language = await documentLanguage(...of)
  await fetchPack(language)
  return language
}
