// ============================================
// Hotel and cruise names, or only their category, for the customer
// ============================================
// docs/plans/HOTEL-CATEGORIES.md. At quoting time the agency may not get the
// exact hotel or ship it priced, so until the deposit is paid a customer sees
// the category ("4-star hotel", "5-star Nile cruise"), never the name. From
// the first payment on the booking, the names.
//
// ONE rule for every place a customer sees the trip (share page, quote page,
// quote PDF, itinerary PDF, map, Copilot drafts): each asks loadPropertyNameRule
// and passes the result here. None decides on its own.
//
// The team always sees the names: nothing here touches stored text; the
// category is written in as the text is shown.

import type { SupabaseClient } from '@supabase/supabase-js'
import { propertyMentions, type NightProperty } from '@/lib/pricing/night-text'
import { propertyFromService, type ServiceLike } from '@/lib/itineraries/overnight-property'

// ── The wording ─────────────────────────────────────────────────────────────

/** The rates hold a tier, not stars: the owner's mapping (2026-12-12). */
const TIER_STARS: Record<string, string> = {
  budget: '3-star',
  standard: '4-star',
  deluxe: '5-star',
  luxury: '5-star luxury',
}

/** "4-star", or null for a tier the mapping does not know. */
export function tierStars(tier: string | null | undefined): string | null {
  return TIER_STARS[String(tier ?? '').trim().toLowerCase()] ?? null
}

export type PropertyKind = 'hotel' | 'cruise' | 'ship'

/** "4-star hotel", "5-star luxury Nile cruise"; "hotel" / "Nile cruise" with no known tier. */
export function propertyCategory(kind: PropertyKind, tier: string | null | undefined): string {
  const stars = tierStars(tier)
  const noun = kind === 'hotel' ? 'hotel' : 'Nile cruise'
  return stars ? `${stars} ${noun}` : noun
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// ── The rule ────────────────────────────────────────────────────────────────

export interface PropertyNameRule {
  /** true: the customer sees categories only. */
  hide: boolean
  /** Every hotel and ship in the company's rates, with its tier: finds names in text. */
  catalog: NightProperty[]
  /** The rate rows this trip is priced at: their tier wins for a name they share. */
  pricedIds: ReadonlySet<string>
  /** The trip's own tier, for a night whose rate is unknown. */
  tripTier: string | null
}

/** Names shown: the rule for a company that has not switched this on. */
export const SHOW_NAMES: PropertyNameRule = { hide: false, catalog: [], pricedIds: new Set(), tripTier: null }

/**
 * Does the customer see the names? Only the company's setting can hide them;
 * the deposit, or the sender's "show hotel names on this quote", shows them.
 */
export function namesShown(input: { settingOn: boolean; showOnThisTrip: boolean; depositPaid: boolean }): boolean {
  return !input.settingOn || input.showOnThisTrip || input.depositPaid
}

/** Booking statuses that mean the deposit is in (migration 388 sets them from the money). */
const PAID_STATUSES = new Set(['confirmed', 'paid_full', 'completed'])

/** A booking row says the deposit is paid: money recorded, or a paid status. */
export function bookingDepositPaid(b: { status?: string | null; total_paid?: number | string | null }): boolean {
  if (String(b.status ?? '') === 'cancelled') return false
  return Number(b.total_paid ?? 0) > 0 || PAID_STATUSES.has(String(b.status ?? ''))
}

/** The company's setting, from tenants.customer_page (Settings → Customer pages). */
export function settingOn(customerPage: unknown): boolean {
  return !!customerPage && typeof customerPage === 'object' &&
    (customerPage as { hotelNamesAfterDeposit?: unknown }).hotelNamesAfterDeposit === true
}

type Db = SupabaseClient

/**
 * The rule for one trip. Never throws. When a read fails the names are
 * hidden for a company that has the setting on (a name must not leak because
 * a read failed); a company without the setting always sees names.
 */
export async function loadPropertyNameRule(
  admin: Db,
  tenantId: string,
  trip: { itineraryId: string | null; quoteId?: string | null },
): Promise<PropertyNameRule> {
  let on: boolean
  try {
    const { data, error } = await admin.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
    if (error) throw error
    on = settingOn((data as { customer_page?: unknown } | null)?.customer_page)
  } catch {
    // Cannot tell: hide. The category is true either way.
    on = true
  }
  if (!on) return SHOW_NAMES

  const [paid, trip_, catalog, priced] = await Promise.all([
    depositPaid(admin, tenantId, trip.itineraryId, trip.quoteId ?? null),
    tripSettings(admin, tenantId, trip.itineraryId),
    loadCatalog(admin, tenantId),
    pricedRateIds(admin, trip.itineraryId),
  ])
  if (namesShown({ settingOn: true, showOnThisTrip: trip_.showNames, depositPaid: paid })) return SHOW_NAMES
  return { hide: true, catalog, pricedIds: priced, tripTier: trip_.tier }
}

async function depositPaid(admin: Db, tenantId: string, itineraryId: string | null, quoteId: string | null): Promise<boolean> {
  const or = [itineraryId ? `itinerary_id.eq.${itineraryId}` : null, quoteId ? `quote_id.eq.${quoteId}` : null].filter(Boolean).join(',')
  if (!or) return false
  try {
    const { data, error } = await admin.from('bookings').select('status, total_paid').eq('tenant_id', tenantId).or(or)
    if (error) return false
    return ((data ?? []) as Array<{ status: string | null; total_paid: number | null }>).some(bookingDepositPaid)
  } catch {
    return false
  }
}

/** The trip's tier and the sender's "show hotel names" (itineraries.show_property_names, migration 525). */
async function tripSettings(admin: Db, tenantId: string, itineraryId: string | null): Promise<{ tier: string | null; showNames: boolean }> {
  if (!itineraryId) return { tier: null, showNames: false }
  const tier = await admin.from('itineraries').select('tier').eq('id', itineraryId).eq('tenant_id', tenantId).maybeSingle()
    .then(r => ((r.data as { tier?: string | null } | null)?.tier ?? null), () => null)
  // Read on its own: before migration 525 is applied the column does not
  // exist, and that must read as "not chosen", not break the page.
  const showNames = await admin.from('itineraries').select('show_property_names').eq('id', itineraryId).eq('tenant_id', tenantId).maybeSingle()
    .then(r => !r.error && (r.data as { show_property_names?: boolean } | null)?.show_property_names === true, () => false)
  return { tier, showNames }
}

async function loadCatalog(admin: Db, tenantId: string): Promise<NightProperty[]> {
  try {
    const [hotels, ships] = await Promise.all([
      admin.from('accommodation_rates').select('id, property_name, hotel_name, tier').eq('tenant_id', tenantId),
      admin.from('nile_cruises').select('id, ship_name, tier').eq('tenant_id', tenantId),
    ])
    const out: NightProperty[] = []
    for (const r of (hotels.data ?? []) as Array<{ id: string; property_name?: string | null; hotel_name?: string | null; tier?: string | null }>) {
      const name = String(r.property_name || r.hotel_name || '').trim()
      if (name) out.push({ id: String(r.id), name, kind: 'hotel', tier: r.tier ?? null })
    }
    for (const r of (ships.data ?? []) as Array<{ id: string; ship_name?: string | null; tier?: string | null }>) {
      const name = String(r.ship_name || '').trim()
      if (name) out.push({ id: String(r.id), name, kind: 'ship', tier: r.tier ?? null })
    }
    return out
  } catch {
    return []
  }
}

async function pricedRateIds(admin: Db, itineraryId: string | null): Promise<Set<string>> {
  if (!itineraryId) return new Set()
  try {
    const { data: days } = await admin.from('itinerary_days').select('id').eq('itinerary_id', itineraryId)
    const ids = (days ?? []).map((d: { id: string }) => d.id)
    if (!ids.length) return new Set()
    const { data } = await admin.from('itinerary_services').select('rate_table, rate_id').in('itinerary_day_id', ids)
    return new Set(((data ?? []) as Array<{ rate_table: string | null; rate_id: string | null }>)
      .filter(r => r.rate_id && (r.rate_table === 'accommodation_rates' || r.rate_table === 'nile_cruises'))
      .map(r => String(r.rate_id)))
  } catch {
    return new Set()
  }
}

// ── Applying it ─────────────────────────────────────────────────────────────

/** The tier of a property: the row this trip is priced at, else any row of that name, else the trip's. */
function tierOf(rule: PropertyNameRule, ids: readonly string[]): string | null {
  const rows = rule.catalog.filter(p => ids.includes(p.id))
  const priced = rows.find(p => rule.pricedIds.has(p.id) && p.tier)
  return priced?.tier ?? rows.find(p => p.tier)?.tier ?? rule.tripTier
}

const ARTICLE_BEFORE = /\b(the|a|an|your|our)\s+$/i

/**
 * The text with every hotel and ship of the rates it names written as
 * "your 4-star hotel" / "your 5-star Nile cruise". As is when names are shown.
 */
export function hideNamesInText(text: string, rule: PropertyNameRule): string
export function hideNamesInText(text: string | null, rule: PropertyNameRule): string | null
export function hideNamesInText(text: string | null, rule: PropertyNameRule): string | null {
  if (!rule.hide || !text) return text
  const mentions = propertyMentions(text, rule.catalog)
  if (!mentions.length) return text
  let out = ''
  let at = 0
  for (const m of mentions) {
    let before = text.slice(at, m.start)
    const article = before.match(ARTICLE_BEFORE)
    if (article) before = before.slice(0, before.length - article[0].length)
    const lead = (out + before).replace(/\s+$/, '')
    const sentenceStart = lead === '' || /[.!?:\n]$/.test(lead) || (!!article && /^[A-Z]/.test(article[1]))
    const phrase = `your ${propertyCategory(m.kind === 'ship' ? 'ship' : 'hotel', tierOf(rule, m.ids))}`
    out += before + (sentenceStart ? capital(phrase) : phrase)
    at = m.end
  }
  return out + text.slice(at)
}

/** A service line with its rate pin (migration 353), as the night's line is read. */
export type PinnedServiceLike = ServiceLike & { rate_table?: string | null; rate_id?: string | null }

/**
 * The night's hotel or ship as the customer may see it: its name, or
 * "4-star hotel" / "5-star Nile cruise". Null when the lines name none.
 */
export function customerOvernight(lines: readonly PinnedServiceLike[] | null | undefined, rule: PropertyNameRule): { name: string; kind: 'hotel' | 'cruise' } | null {
  for (const line of lines ?? []) {
    const property = propertyFromService(line)
    if (!property) continue
    if (!rule.hide) return property
    const pinned = line.rate_id && (line.rate_table === 'accommodation_rates' || line.rate_table === 'nile_cruises') ? [String(line.rate_id)] : []
    const byName = propertyMentions(property.name, rule.catalog).flatMap(m => m.ids)
    const tier = tierOf(rule, pinned.length && rule.catalog.some(p => p.id === pinned[0]) ? pinned : byName)
    return { name: capital(propertyCategory(property.kind, tier)), kind: property.kind }
  }
  return null
}

/** The share page's trip with each hotel and ship written as its category (the night's own line is resolved by customerOvernight). */
export function hideNamesInClientItinerary<T extends {
  tripName: string
  days: Array<{ title: string | null; description: string | null; city: string | null; overnightCity: string | null; hotelName: string | null; attractions: string[] }>
}>(it: T, rule: PropertyNameRule): T {
  if (!rule.hide) return it
  const h = (s: string | null) => hideNamesInText(s, rule)
  return {
    ...it,
    tripName: hideNamesInText(it.tripName, rule),
    days: it.days.map(d => ({
      ...d,
      title: h(d.title),
      description: h(d.description),
      city: h(d.city),
      overnightCity: h(d.overnightCity),
      // The old column nothing fills: never a name while names are hidden.
      hotelName: null,
      attractions: d.attractions.map(a => hideNamesInText(a, rule)),
    })),
  }
}

// ── Copilot drafts ──────────────────────────────────────────────────────────

/** The rule as a prompt line for the AI's reply drafts (owner 2026-12-12: Copilot uses categories too). */
export const COPILOT_CATEGORIES_LINE = [
  'HOTEL AND NILE CRUISE NAMES',
  'This customer has not paid a deposit yet. Never name a specific hotel or Nile cruise ship, even one in the knowledge or past replies above. Say its category instead: "a 4-star hotel in Cairo", "a 5-star Nile cruise".',
  'Stars by level: budget = 3-star, standard = 4-star, deluxe = 5-star, luxury = 5-star luxury.',
  'If they ask which hotel, say the exact hotels are confirmed with the booking, once the deposit is paid.',
].join('\n')

/**
 * The Copilot's line for this customer, or '' when it may name hotels: the
 * company has not switched categories on, or the customer has a booking with
 * its deposit paid. Never throws; a failed read gives the line (categories
 * are always true).
 */
export async function copilotCategoriesLine(admin: Db, tenantId: string, clientId: string | null | undefined): Promise<string> {
  try {
    const { data, error } = await admin.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
    if (!error && !settingOn((data as { customer_page?: unknown } | null)?.customer_page)) return ''
  } catch { /* cannot tell: the line */ }
  if (clientId) {
    try {
      const { data, error } = await admin.from('bookings').select('status, total_paid').eq('tenant_id', tenantId).eq('client_id', clientId)
      if (!error && ((data ?? []) as Array<{ status: string | null; total_paid: number | null }>).some(bookingDepositPaid)) return ''
    } catch { /* the line */ }
  }
  return COPILOT_CATEGORIES_LINE
}

// ── Names the rates do not know ─────────────────────────────────────────────

// "Sunrise Bay Hotel", "Hotel Cecil", "MS Nile Star": a capitalised name next
// to a hotel or ship word. A warning for the sender, not a filter.
const CAP = "[A-Z][\\p{L}'’&-]*"
const NAME_THEN_WORD = new RegExp(`\\b((?:${CAP}\\s+){1,4}(?:Hotel|Resort|Lodge|Inn|Suites|Camp))\\b`, 'gu')
const WORD_THEN_NAME = new RegExp(`\\b((?:Hotel|Resort)\\s+(?:${CAP})(?:\\s+${CAP}){0,3})`, 'gu')
const SHIP = new RegExp(`\\b((?:MS|M/S|MV|M\\.S\\.)\\s+${CAP}(?:\\s+${CAP}){0,3})`, 'gu')

/**
 * What still looks like a hotel or ship name in text that has had the rates'
 * names taken out (hideNamesInText first): one the rates do not know, typed
 * by hand. The send dialog lists these so the sender can check the text.
 */
export function possiblePropertyNames(text: string | null | undefined): string[] {
  const t = String(text ?? '')
  if (!t.trim()) return []
  const out: string[] = []
  for (const re of [NAME_THEN_WORD, WORD_THEN_NAME, SHIP]) {
    for (const m of t.matchAll(re)) {
      const name = m[1].trim()
      // "The Hotel", "Your Hotel", "Our Lodge": no name.
      if (/^(the|your|our|a|an|this|that|each|every|same|cairo|luxor|aswan|giza)\s+\S+$/i.test(name)) continue
      if (!out.some(o => o.includes(name) || name.includes(o))) out.push(name)
    }
  }
  return out
}

/** The days whose shown text still names a hotel or ship the rates do not know. */
export function unknownPropertyNames(
  days: ReadonlyArray<{ day_number?: unknown; title?: unknown; description?: unknown }>,
  rule: PropertyNameRule,
): Array<{ dayNumber: number; names: string[] }> {
  if (!rule.hide) return []
  const out: Array<{ dayNumber: number; names: string[] }> = []
  for (const d of days) {
    const shown = [d.title, d.description].map(v => hideNamesInText(typeof v === 'string' ? v : null, rule) ?? '').join('\n')
    const names = possiblePropertyNames(shown)
    if (names.length) out.push({ dayNumber: Number(d.day_number) || 0, names })
  }
  return out.sort((a, b) => a.dayNumber - b.dayNumber)
}

/** The rule for the team's screens: the same as the customer's, plus whether each part is set. */
export async function loadPropertyNameStatus(admin: Db, tenantId: string, itineraryId: string): Promise<{
  settingOn: boolean; showNames: boolean; depositPaid: boolean; rule: PropertyNameRule
}> {
  const { data } = await admin.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
  const on = settingOn((data as { customer_page?: unknown } | null)?.customer_page)
  const [paid, trip] = await Promise.all([depositPaid(admin, tenantId, itineraryId, null), tripSettings(admin, tenantId, itineraryId)])
  const rule = await loadPropertyNameRule(admin, tenantId, { itineraryId })
  return { settingOn: on, showNames: trip.showNames, depositPaid: paid, rule }
}

// ── The itinerary PDF ───────────────────────────────────────────────────────
// Drawn in the browser, so the categories are worked out here (on the
// server) and only the words travel: the name finder stays out of the
// browser's bundle.

export interface PdfNameMask {
  tripName: string | null
  /** By itinerary_days.id. */
  days: Record<string, { title: string | null; description: string | null; overnight_city: string | null }>
  /** By itinerary_services.id: a night's line as its category in both names. */
  services: Record<string, { service_name: string | null; supplier_name: string | null }>
}

type PdfServiceRow = PinnedServiceLike & { id: string }

/** What the itinerary PDF prints in place of names; null when names are shown. */
export function pdfNameMask(
  tripName: string | null,
  days: ReadonlyArray<{ id: string; title: string | null; description: string | null; overnight_city: string | null }>,
  services: readonly PdfServiceRow[],
  rule: PropertyNameRule,
): PdfNameMask | null {
  if (!rule.hide) return null
  const h = (s: string | null) => hideNamesInText(s, rule)
  const mask: PdfNameMask = { tripName: h(tripName), days: {}, services: {} }
  for (const d of days) mask.days[d.id] = { title: h(d.title), description: h(d.description), overnight_city: h(d.overnight_city) }
  for (const s of services) {
    if (propertyFromService(s)) {
      // Both names: the overview reads the supplier name first, the breakdown the service name.
      const category = customerOvernight([s], rule)?.name ?? 'Hotel'
      mask.services[s.id] = { service_name: category, supplier_name: category }
    } else {
      mask.services[s.id] = { service_name: h(s.service_name ?? null), supplier_name: h(s.supplier_name ?? null) }
    }
  }
  return mask
}
