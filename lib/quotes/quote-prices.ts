// ============================================
// Does everything in this quote have a price?
// ============================================
// A partner's quote keeps its own lines (services_snapshot). A client quote
// has none: its lines are the trip's, and every check that read the snapshot
// passed, so a quote whose ship had no price for the date was sent at the
// price of the water. This reads the right place for each.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { missingStayPrices, quoteCompleteness, type QuoteCompleteness } from '@/lib/pricing/quote-completeness'

export type QuotePrices = { ok: true; completeness: QuoteCompleteness } | { ok: false; status: number; error: string }

export async function loadQuotePrices(
  db: SupabaseClient, tenantId: string, type: 'b2c' | 'b2b', quote: { itinerary_id?: unknown; services_snapshot?: unknown },
): Promise<QuotePrices> {
  if (type === 'b2b' || typeof quote.itinerary_id !== 'string') {
    return { ok: true, completeness: quoteCompleteness(quote.services_snapshot) }
  }
  const lines = await loadItineraryCompleteness(db, quote.itinerary_id, tenantId)
  return lines.ok ? { ok: true, completeness: lines.completeness } : { ok: false, status: lines.status, error: msg("Could not check this quote's prices. Try again.") }
}

/**
 * Which hotels or ships of a client quote have no price, for the customer's
 * page; null when none. A failed read is not an answer: `unread`, and Accept
 * refuses it while the page still opens.
 */
export async function missingStay(db: SupabaseClient, tenantId: string, quote: { itinerary_id?: unknown }): Promise<{ missing: string | null; unread: boolean }> {
  const prices = await loadQuotePrices(db, tenantId, 'b2c', quote)
  return prices.ok ? { missing: missingStayPrices(prices.completeness.gaps), unread: false } : { missing: null, unread: true }
}
