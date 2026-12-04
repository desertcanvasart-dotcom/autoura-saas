// ============================================
// Everything the quote web page shows, read on the server
// ============================================
// Service role, explicit columns, and only projections leave this file:
// toClientQuote (lib/quotes/quote-link.ts) and toClientItinerary
// (lib/itinerary-share.ts). The quote row's cost base, margin, season figures
// and internal notes are not even selected.

import type { SupabaseClient } from '@supabase/supabase-js'
import { toClientItinerary, type ClientDay } from '@/lib/itinerary-share'
import { dayDrives, documentDriveLine, ticketLine, type DriveDay } from '@/lib/maps/day-drives'
import type { RoadTimeRow } from '@/lib/maps/road-times'
import type { StoryService } from '@/lib/trip-page/story'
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
  /** The trip's priced lines, reduced to type + place name (lib/trip-page/story). */
  services: StoryService[]
  /** Itinerary-level lists the office typed, when it did. */
  inclusions: string[]
  exclusions: string[]
  language: string | null
  /** The trip the quote prices: its chat thread (lib/trips/trip-thread). */
  itineraryId: string | null
}

/** The pricing grid tags its lines "[pricing-grid:entrance_fees] …": the tag
 *  classifies a line; the rest of the description never leaves the server. */
export function gridKind(description: unknown): string | null {
  const m = typeof description === 'string' ? description.match(/\[pricing-grid:([a-z_]+)\]/i) : null
  return m ? m[1].toLowerCase() : null
}

/** A service line as the trip page may use it. Hotel and supplier lines keep
 *  only their type: their names are not shown (owner decision 5, #907). */
export function toStoryService(row: Record<string, unknown>, dayNumber: number): StoryService | null {
  const type = typeof row.service_type === 'string' ? row.service_type : ''
  if (!type) return null
  const hidden = ['accommodation', 'hotel', 'cruise', 'tip', 'tipping'].includes(type.toLowerCase())
  const name = !hidden && typeof row.service_name === 'string' ? row.service_name.slice(0, 160) : ''
  return { dayNumber, type, name, kind: gridKind(row.description) }
}

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map(x => x.trim()) : []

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
  const [look, daysResult, tourResult, itinResult, roadResult] = await Promise.all([
    loadCustomerLook(admin, link.tenant_id),
    itineraryId
      ? admin
          .from('itinerary_days')
          .select('id, day_number, date, title, description, city, overnight_city, intercity, transport_type, attractions, lunch_included, dinner_included, hotel_included, is_arrival, is_departure, is_free_day, is_cruise_day, flight_from, flight_to')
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
    itineraryId
      ? admin.from('itineraries').select('inclusions, exclusions, language').eq('id', itineraryId).eq('tenant_id', link.tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.from('road_times').select('city_a, city_b, km, minutes').eq('tenant_id', link.tenant_id),
  ])

  // The trip's priced lines, by its days (itinerary_services.itinerary_id is
  // not always set). Explicit columns: these rows carry costs and suppliers,
  // which never reach this process's result.
  const dayRows = (daysResult.data ?? []) as Array<Record<string, unknown>>
  const dayNumberById = new Map(dayRows.map(d => [String(d.id), Number(d.day_number)]))
  const { data: serviceRows } = dayNumberById.size
    ? await admin
        .from('itinerary_services')
        .select('itinerary_day_id, service_type, service_name, description')
        .in('itinerary_day_id', [...dayNumberById.keys()])
    : { data: [] as Array<Record<string, unknown>> }
  const services = ((serviceRows ?? []) as Array<Record<string, unknown>>)
    .map(r => toStoryService(r, dayNumberById.get(String(r.itinerary_day_id)) ?? 0))
    .filter((x): x is StoryService => !!x && x.dayNumber > 0)

  // "About 3h30 by road from Luxor", as the itinerary page shows it.
  const ticketDays = new Set(((serviceRows ?? []) as Array<Record<string, unknown>>)
    .filter(r => ticketLine(r.service_type as string)).map(r => String(r.itinerary_day_id)))
  const roadLines = new Map<number, string>()
  const driveDays = dayRows.map(d => ({ ...d, ticket: ticketDays.has(String(d.id)) })) as unknown as DriveDay[]
  for (const drive of dayDrives(driveDays, (roadResult.data ?? []) as RoadTimeRow[])) {
    const line = documentDriveLine(drive)
    if (line) roadLines.set(drive.day_number, line)
  }

  const days = toClientItinerary({}, dayRows.map(d => ({ ...d, road_line: roadLines.get(Number(d.day_number)) ?? null }))).days
  const itin = (itinResult.data ?? null) as Record<string, unknown> | null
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
    services,
    inclusions: strList(itin?.inclusions),
    exclusions: strList(itin?.exclusions),
    language: typeof itin?.language === 'string' && itin.language.trim() ? itin.language.trim() : null,
    itineraryId,
  }
}
