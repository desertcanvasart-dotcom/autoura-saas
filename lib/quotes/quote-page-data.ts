// ============================================
// Everything the quote web page shows, read on the server
// ============================================
// Service role, explicit columns, and only projections leave this file:
// toClientQuote (lib/quotes/quote-link.ts) and toClientItinerary
// (lib/itinerary-share.ts). The quote row's cost base, margin, season figures
// and internal notes are not even selected.

import type { SupabaseClient } from '@supabase/supabase-js'
import { toClientItinerary, type ClientDay } from '@/lib/itinerary-share'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import type { CustomerLook } from '@/lib/customer-page/look'
import {
  isValidQuoteToken, linkIsLive, quotePageState, toClientQuote, QUOTE_LINK_COLUMNS,
  type ClientQuote, type QuoteLinkRow, type QuotePageState,
} from './quote-link'

/** The quote columns the page reads — and the price fingerprint needs. */
export const QUOTE_PAGE_COLUMNS =
  'id, tenant_id, quote_number, num_travelers, tier, selling_price, price_per_person, currency, valid_until, client_notes, cost_breakdown, status, itinerary_id, clients ( full_name ), itineraries ( trip_name, start_date, end_date, total_days )'

export interface QuotePageData {
  link: QuoteLinkRow
  look: CustomerLook
  quote: ClientQuote
  state: QuotePageState
  days: ClientDay[]
  heroImageUrl: string | null
}

export async function loadQuoteLink(admin: SupabaseClient, token: string, now: Date): Promise<QuoteLinkRow | null> {
  if (!isValidQuoteToken(token)) return null
  const { data } = await admin.from('quote_links').select(QUOTE_LINK_COLUMNS).eq('token', token).maybeSingle()
  const link = data as QuoteLinkRow | null
  return link && linkIsLive(link, now) ? link : null
}

export async function loadQuoteRow(admin: SupabaseClient, link: QuoteLinkRow): Promise<Record<string, unknown> | null> {
  const { data } = await admin
    .from('b2c_quotes')
    .select(QUOTE_PAGE_COLUMNS)
    .eq('id', link.quote_id)
    .eq('tenant_id', link.tenant_id)
    .maybeSingle()
  return (data ?? null) as Record<string, unknown> | null
}

export async function loadQuotePage(admin: SupabaseClient, token: string, now = new Date()): Promise<QuotePageData | null> {
  const link = await loadQuoteLink(admin, token, now)
  if (!link) return null
  const row = await loadQuoteRow(admin, link)
  if (!row) return null

  const itineraryId = typeof row.itinerary_id === 'string' ? row.itinerary_id : null
  const quote = toClientQuote(row)
  const [look, daysResult, tourResult] = await Promise.all([
    loadCustomerLook(admin, link.tenant_id),
    itineraryId
      ? admin
          .from('itinerary_days')
          .select('day_number, date, title, description, city, overnight_city, attractions, lunch_included, dinner_included, hotel_included, is_arrival, is_departure, is_free_day, is_cruise_day, flight_from, flight_to')
          .eq('itinerary_id', itineraryId)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    // The tour's own photo, when the trip is one of the company's tours by name.
    admin
      .from('tour_templates')
      .select('image_url, gallery_urls')
      .eq('tenant_id', link.tenant_id)
      .ilike('template_name', quote.tripName.replace(/[%_\\]/g, ''))
      .limit(1)
      .maybeSingle(),
  ])

  const days = toClientItinerary({}, (daysResult.data ?? []) as Array<Record<string, unknown>>).days
  const tour = tourResult.data as { image_url?: unknown; gallery_urls?: unknown } | null
  const tourPhoto = [tour?.image_url, ...(Array.isArray(tour?.gallery_urls) ? tour.gallery_urls : [])]
    .find((u): u is string => typeof u === 'string' && u.startsWith('https://')) ?? null

  return {
    link,
    look,
    quote,
    state: quotePageState(link, row, now),
    days,
    heroImageUrl: tourPhoto ?? look.heroImageUrl,
  }
}
