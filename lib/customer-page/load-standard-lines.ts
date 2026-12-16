// The company's always / never included lines that are true of a trip, for the
// quote PDF (server only). The quote page reads them with its other data.

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadTripRows } from '@/lib/trip-page/load'
import { NO_STANDARD_ITEMS, readStandardLines, standardItems, type StandardItems } from './standard-lines'

export async function loadStandardItems(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<StandardItems> {
  try {
    const { data } = await db.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
    const lines = readStandardLines((data as { customer_page?: unknown } | null)?.customer_page)
    if (!lines.included.length && !lines.notIncluded.length) return NO_STANDARD_ITEMS
    const nested = quote.itineraries as { id?: unknown } | null | undefined
    const id = typeof quote.itinerary_id === 'string' ? quote.itinerary_id : typeof nested?.id === 'string' ? nested.id : null
    const services = id ? (await loadTripRows(db, id)).services : []
    return standardItems(lines, services.map(s => s.type))
  } catch (e) {
    console.error('Quote PDF, the company\'s included lines:', e instanceof Error ? e.message : e)
    return NO_STANDARD_ITEMS
  }
}
