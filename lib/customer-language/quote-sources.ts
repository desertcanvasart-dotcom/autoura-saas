// ============================================
// Every sentence a customer reads on a quote: its PDF and its web page
// ============================================
// What the sender approves (the Customer language card) and what sending
// waits for: one list, so a quote is "ready" only when both read in the
// language.

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPdfStory } from '@/lib/trip-page/pdf-story'
import { loadQuotePageFor } from '@/lib/quotes/quote-page-data'
import { QUOTE_LINK_COLUMNS, type QuoteLinkRow } from '@/lib/quotes/quote-link'
import { loadStandardItems } from '@/lib/customer-page/load-standard-lines'
import { pdfSources, pdfText, type PdfQuoteLike } from './pdf-text'
import { allPageSources } from './page-text'

/** The quote's newest link, or one standing in for it before the first send: the page's text does not depend on it. */
async function linkFor(db: SupabaseClient, tenantId: string, quoteId: string): Promise<QuoteLinkRow> {
  const { data } = await db.from('quote_links').select(QUOTE_LINK_COLUMNS)
    .eq('tenant_id', tenantId).eq('quote_id', quoteId).order('created_at', { ascending: false }).limit(1).maybeSingle()
  return (data as QuoteLinkRow | null) ?? {
    id: '', tenant_id: tenantId, quote_id: quoteId, price_fingerprint: null, token: '', expires_at: '9999-12-31T00:00:00Z',
    revoked_at: null, view_count: 0, first_viewed_at: null, last_viewed_at: null, accepted_at: null, accepted_name: null,
    declined_at: null, decline_reason: null, created_at: new Date().toISOString(), hide_price: false,
  }
}

export async function quoteSources(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<string[]> {
  const [story, standard] = await Promise.all([loadPdfStory(db, tenantId, quote), loadStandardItems(db, tenantId, quote)])
  const out = pdfSources(pdfText(quote as unknown as PdfQuoteLike, story, standard))
  const page = await loadQuotePageFor(db, await linkFor(db, tenantId, String(quote.id)))
  for (const s of page ? allPageSources(page) : []) if (!out.includes(s)) out.push(s)
  return out
}
