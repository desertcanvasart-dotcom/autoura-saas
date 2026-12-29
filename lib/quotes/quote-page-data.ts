// ============================================
// Everything the quote web page shows, read on the server
// ============================================
// Service role, explicit columns, and only projections leave this file:
// toClientQuote (lib/quotes/quote-link.ts) and toClientItinerary
// (lib/itinerary-share.ts). The quote row's cost base, margin, season figures
// and internal notes are not even selected.

import { balanceRule, depositPayLink, type BalanceRule } from './deposit-pay'
import { daySitePhotos, type DaySitePhoto, type SitePhotoRow } from '@/lib/maps/site-photos'
import type { SupabaseClient } from '@supabase/supabase-js'
import { toClientItinerary, type ClientDay } from '@/lib/itinerary-share'
import { dayDrives, documentDriveLine, ticketLine, type DriveDay } from '@/lib/maps/day-drives'
import { cityLocator, tripRoute, type MapCity, type MapDay, type MapPin } from '@/lib/maps/route'
import { dayTickets } from '@/lib/maps/travel'
import { loadTripPins } from '@/lib/maps/trip-pins'
import { loadPropertyNameRule, hideNamesInText, SHOW_NAMES, type PropertyNameRule } from '@/lib/customer-page/property-names'
import { readStandardLines, standardItems, type StandardItems } from '@/lib/customer-page/standard-lines'
import type { RoadTimeRow } from '@/lib/maps/road-times'
import type { StoryService } from '@/lib/trip-page/story'
import { loadTripRows, type TripRows } from '@/lib/trip-page/load'
import { quoteLinkOpens } from '@/lib/trip-page/one-link'
import type { NarrativeBundle } from '@/lib/publish/narrative'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import type { CustomerLook } from '@/lib/customer-page/look'
import { readOwnHotels, type OwnHotelNight } from './own-hotels'
import { mainTripName, readVariantChoices, variantGuideNote, variantNightsNote, variantNotes } from './variant-choices'
import { otherVersionAccepted } from './quote-variants'
import { missingStay } from './quote-prices'
import { loadVersionSwitch, NO_SWITCH, type VersionSwitch } from './version-switch'
import {
  isValidQuoteToken, quotePageState, toClientQuote, QUOTE_LINK_COLUMNS,
  type ClientQuote, type QuoteLinkRow, type QuotePageState,
} from './quote-link'

/** The quote columns the page reads — and the price fingerprint needs. */
export const QUOTE_PAGE_COLUMNS =
  'id, tenant_id, quote_number, customer_language, num_travelers, tier, selling_price, price_per_person, child_prices, sale, currency, valid_until, client_notes, cost_breakdown, status, itinerary_id, variant_choices, deposit_pay_link, clients ( full_name ), itineraries ( trip_name, start_date, end_date, total_days )'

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
  /** The company's own lines for every trip (Settings → Customer pages). */
  standard: StandardItems
  /** The nights the customer books themselves (514); [] for every other trip. */
  ownHotels: OwnHotelNight[]
  /** What else this version leaves out. */
  leftOut: Array<{ heading: string; text: string }>
  /** The days its guide does not speak the version's language. */
  guideNote: string | null
  /** The nights not at the level the version is named after. */
  nightsNote: string | null
  /** Closed because they accepted the same trip's other version, with or without hotels. */
  otherChosen: boolean
  /** The trip's other versions they were sent, to switch between (stage 3). */
  versions: VersionSwitch
  language: string | null
  /** The trip the quote prices: its chat thread (lib/trips/trip-thread). */
  itineraryId: string | null
  /** The approved written story (migration 499), checked against the facts on the page. */
  writing: NarrativeBundle | null
  /** The deposit the company asks to confirm, when it has set one (Settings → Company). */
  deposit: QuoteDeposit | null
  /** After Accept (migration 548): the link to pay the deposit — this quote's, else the company's — and when the rest is paid. */
  pay: { link: string | null; balance: BalanceRule }
  /** Each day's site photos, by day number (migration 503): the company's own photos of the sites the day's tickets name. */
  sitePhotos: Record<number, DaySitePhoto[]>
  /** The route map; null for a trip that stays in one place. */
  map: QuoteMap | null
  /** The language the customer reads the quote in (migration 522); 'en' unless set. */
  customerLanguage: string
  /** Hotel and ship names, or only their category until the deposit (lib/customer-page/property-names). */
  nameRule: PropertyNameRule
}

/** Sites only: this page does not name the hotels (#907), so it does not pin them. */
export interface QuoteMap { days: MapDay[]; cities: MapCity[]; pins: MapPin[] }

/** The trip's map, with only what it draws from; a city the trip never visits is left out. */
export function quoteMap(
  dayRows: Array<Record<string, unknown>>, serviceRows: Array<Record<string, unknown>>, cities: MapCity[], pins: MapPin[],
  nameRule: PropertyNameRule = SHOW_NAMES,
): QuoteMap | null {
  const text = (v: unknown) => typeof v === 'string' ? v : null
  const days = dayRows.map((d): MapDay => ({
    day_number: Number(d.day_number), title: hideNamesInText(text(d.title), nameRule), city: text(d.city), overnight_city: hideNamesInText(text(d.overnight_city), nameRule),
    is_cruise_day: d.is_cruise_day === true, day_type: text(d.day_type), intercity: text(d.intercity), transport_type: text(d.transport_type),
    tickets: dayTickets(serviceRows.filter(r => r.itinerary_day_id === d.id)
      .map(r => ({ service_type: text(r.service_type), service_name: text(r.service_name) }))),
  }))
  if (tripRoute(days, cityLocator(cities)).stops.length < 2) return null
  const named = new Set(days.flatMap(d => [d.city, d.overnight_city, ...(d.tickets ?? []).flatMap(t => [t.from, t.to])])
    .map(n => (n ?? '').trim().toLowerCase()).filter(Boolean))
  return {
    days,
    cities: cities.filter(c => [c.name, ...(c.aliases ?? [])].some(n => named.has(String(n).trim().toLowerCase()))),
    pins: pins.filter(p => p.kind === 'site'),
  }
}

export interface QuoteDeposit {
  /** The deposit %, or null: a deposit "as agreed" with the travel advisor (a package, when only day tours have a set %). */
  percent: number | null
  /** The deposit on this quote's total, rounded to the cent; null without a total or a %. */
  amount: number | null
}

const pctOf = (raw: unknown): number | null => {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 && n < 100 ? n : null
}

/**
 * The deposit line, from the company's own settings only — never the booking
 * default it never chose. A day tour takes the day-tour deposit (505), else
 * the company deposit; anything else the company deposit. A company that set
 * only a day-tour deposit agrees a package's deposit case by case: the line
 * says so, with no figure.
 */
export function quoteDeposit(
  tenant: { deposit_percent?: unknown; day_tour_deposit_percent?: unknown } | null,
  total: number | null,
  dayTour = false,
): QuoteDeposit | null {
  const company = pctOf(tenant?.deposit_percent)
  const dayPct = pctOf(tenant?.day_tour_deposit_percent)
  const percent = dayTour ? (dayPct ?? company) : company
  if (percent == null) return dayPct != null ? { percent: null, amount: null } : null
  const amount = total != null && Number.isFinite(total) && total > 0 ? Math.round(total * percent) / 100 : null
  return { percent, amount }
}

export { gridKind, toStoryService } from '@/lib/trip-page/load'

const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map(x => x.trim()) : []

export async function loadQuoteLink(admin: SupabaseClient, token: string, now: Date): Promise<QuoteLinkRow | null> {
  if (!isValidQuoteToken(token)) return null
  const { data } = await admin.from('quote_links').select(QUOTE_LINK_COLUMNS).eq('token', token).maybeSingle()
  const link = data as QuoteLinkRow | null
  // Within its own dates, or once booked until the trip page closes (lib/trip-page/one-link).
  return link && (await quoteLinkOpens(admin, link, now)) ? link : null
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
  return link ? loadQuotePageFor(admin, link, now) : null
}

/** The page's data for a link — or, for the office's own screens, a quote with no link sent yet. */
export async function loadQuotePageFor(admin: SupabaseClient, link: QuoteLinkRow, now = new Date()): Promise<QuotePageData | null> {
  const row = await loadQuoteRow(admin, link)
  if (!row) return null

  const itineraryId = typeof row.itinerary_id === 'string' ? row.itinerary_id : null
  const quote = toClientQuote(row)
  const [look, daysResult, tourResult, itinResult, roadResult, writingResult, tenantResult, photosResult, citiesResult, pins, nameRule] = await Promise.all([
    loadCustomerLook(admin, link.tenant_id),
    itineraryId ? loadTripRows(admin, itineraryId) : Promise.resolve({ dayRows: [], serviceRows: [], services: [] } as TripRows),
    // The tour's own photo, when the trip is one of the company's tours by name.
    admin
      .from('tour_templates')
      .select('image_url, gallery_urls')
      .eq('tenant_id', link.tenant_id)
      .ilike('template_name', mainTripName(quote.tripName, readVariantChoices(row.variant_choices)).replace(/[%_\\]/g, ''))
      .limit(1)
      .maybeSingle(),
    itineraryId
      ? admin.from('itineraries').select('inclusions, exclusions, language, package_type, own_hotels').eq('id', itineraryId).eq('tenant_id', link.tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.from('road_times').select('city_a, city_b, km, minutes').eq('tenant_id', link.tenant_id),
    itineraryId
      ? admin.from('trip_page_writing').select('approved').eq('itinerary_id', itineraryId).eq('tenant_id', link.tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin.from('tenants').select('deposit_percent, day_tour_deposit_percent, customer_page, balance_due, balance_days_before, deposit_pay_link').eq('id', link.tenant_id).maybeSingle(),
    admin.from('site_photos').select('match_key, name, city, image_url').eq('tenant_id', link.tenant_id),
    admin.from('destination_cities').select('name, aliases, lat, lng').eq('is_active', true).not('lat', 'is', null),
    itineraryId ? loadTripPins(admin, link.tenant_id, itineraryId).catch(() => []) : Promise.resolve([] as MapPin[]),
    loadPropertyNameRule(admin, link.tenant_id, { itineraryId, quoteId: link.quote_id }),
  ])

  const { dayRows, serviceRows, services } = daysResult
  // "About 3h30 by road from Luxor", as the itinerary page shows it.
  const ticketDays = new Set(serviceRows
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

  const asSent = quotePageState(link, row, now)
  const state = asSent === 'open' && !link.hide_price && (await missingStay(admin, link.tenant_id, row)).missing ? 'unpriced' : asSent
  const guideNote = variantGuideNote(row.variant_choices)
  // Extra: without it, the page is the one quote it always was. A link without the price has no versions to price.
  const versions = link.hide_price ? NO_SWITCH : await loadVersionSwitch(admin, link.tenant_id, link.quote_id, now).catch(e => {
    console.error('Quote page, other versions:', (e as Error).message)
    return NO_SWITCH
  })
  const nightsNote = variantNightsNote(row.variant_choices)
  return {
    link,
    look,
    // A trip named after its hotel ("3 nights at …") names it too.
    quote: nameRule.hide ? { ...quote, tripName: hideNamesInText(quote.tripName, nameRule) } : quote,
    state,
    ownHotels: readOwnHotels(itin?.own_hotels),
    leftOut: variantNotes(row.variant_choices).filter(n => n.text !== guideNote && n.text !== nightsNote),
    guideNote,
    nightsNote,
    otherChosen: row.status === 'expired' && state === 'expired' && await otherVersionAccepted(admin, link.tenant_id, link.quote_id),
    versions,
    days,
    heroImageUrl: tourPhoto ?? look.heroImageUrl,
    services,
    inclusions: strList(itin?.inclusions),
    exclusions: strList(itin?.exclusions),
    standard: standardItems(readStandardLines((tenantResult.data as { customer_page?: unknown } | null)?.customer_page), services.map(s => s.type)),
    language: typeof itin?.language === 'string' && itin.language.trim() ? itin.language.trim() : null,
    itineraryId,
    writing: ((writingResult.data as { approved?: unknown } | null)?.approved ?? null) as NarrativeBundle | null,
    deposit: quoteDeposit(tenantResult.data as { deposit_percent?: unknown; day_tour_deposit_percent?: unknown } | null, quote.totalPrice, itin?.package_type === 'day-trips'),
    pay: {
      link: depositPayLink((row as { deposit_pay_link?: unknown }).deposit_pay_link, (tenantResult.data as { deposit_pay_link?: unknown } | null)?.deposit_pay_link),
      balance: balanceRule(tenantResult.data as { balance_due?: unknown; balance_days_before?: unknown } | null),
    },
    map: quoteMap(dayRows, serviceRows, (citiesResult.data ?? []) as MapCity[], pins, nameRule),
    customerLanguage: typeof row.customer_language === 'string' ? row.customer_language : 'en',
    sitePhotos: Object.fromEntries(daySitePhotos(
      services,
      n => { const d = dayRows.find(r => Number(r.day_number) === n); return typeof d?.city === 'string' ? d.city : null },
      (photosResult.data ?? []) as SitePhotoRow[],
    )),
    nameRule,
  }
}
