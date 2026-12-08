// ============================================
// The client quote a trip's link and WhatsApp send
// ============================================

import type { SupabaseClient } from '@supabase/supabase-js'

export interface TripQuote extends Record<string, unknown> {
  id: string
  quote_number: string
  status: string | null
  valid_until: string | null
  selling_price: number | string | null
  currency: string | null
}

/** The trip's latest client quote, one the client has not turned down; null when it has none. Throws when it cannot be read. */
export async function latestClientQuote(admin: SupabaseClient, tenantId: string, itineraryId: string): Promise<TripQuote | null> {
  const { data, error } = await admin
    .from('b2c_quotes')
    .select('id, quote_number, status, selling_price, price_per_person, child_prices, currency, num_travelers, tier, valid_until')
    .eq('tenant_id', tenantId)
    .eq('itinerary_id', itineraryId)
    .not('status', 'in', '(rejected,expired)')
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw new Error(error.message)
  return (data?.[0] ?? null) as TripQuote | null
}
