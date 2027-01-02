// ============================================
// An itinerary in the customer's language (server)
// ============================================
// As for quotes and trip plans: each sentence is translated once per company,
// read and approved by staff, and kept by its text. The share page, the PDF
// and the messages go out in the customer's language only when every sentence is approved;
// until then the customer gets all of it in English.

import type { SupabaseClient } from '@supabase/supabase-js'
import { contractLanguage, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'
import { itineraryWords } from '@/lib/customer-language/itinerary-words'
import { LANGUAGE_INFO } from '@/lib/customer-language/languages'
import { normalizeSource } from '@/lib/customer-language/source-hash'
import { allApproved, translationItems, type TranslationItem } from '@/lib/customer-language/translations'
import { contractDepositPercent, contractSettingsFromTenant, paymentTermsText } from '@/lib/contract-payment'
import { loadPropertyNameRule, pdfNameMask } from '@/lib/customer-page/property-names'
import { readStandardLines, standardItems } from '@/lib/customer-page/standard-lines'
import type { ClientItinerary } from '@/lib/itinerary-share'
import type { RoadTimeRow } from '@/lib/maps/road-times'
import { loadTripPins } from '@/lib/maps/trip-pins'
import { propertyFromService } from './overnight-property'
import { ownHotelsNote, readOwnHotels } from '@/lib/quotes/own-hotels'
import { clientTrip } from './client-trip'
import { cleanServiceName, roadPlace, withoutDayPrefix, type TripWording } from './wording'

type Row = Record<string, unknown>

/** Each text once; numbers, airport codes and our own fixed phrases need no translation. */
function sentences(texts: Array<string | null | undefined>): string[] {
  const fixed = itineraryWords('es')  // its keys: the English phrases
  return [...new Set(texts.map(s => normalizeSource(s ?? '')))]
    .filter(s => /\p{L}/u.test(s) && !/^\p{Lu}{2,3}$/u.test(s) && !(s in fixed))
}

/** What the share page prints of the trip's own text. A hotel's or ship's name stays as it is. */
export function shareTexts(it: ClientItinerary, pins: ReadonlyArray<{ kind: string; name: string }>): string[] {
  const tier = it.tier ? it.tier.charAt(0).toUpperCase() + it.tier.slice(1) : null
  return sentences([
    it.tripName, tier,
    ...it.days.flatMap(d => [
      withoutDayPrefix(d.title), d.city, d.overnightCity, roadPlace(d.roadLine), ...(d.description ?? '').split('\n'),
      ...d.attractions, d.flightFrom, d.flightTo,
    ]),
    ...pins.filter(p => p.kind === 'site').map(p => p.name),
  ])
}

/** What the page's days and road lines are made of (lib/itinerary-share, lib/maps/day-drives). */
const DAY_COLUMNS = 'id, day_number, date, title, description, city, overnight_city, attractions, flight_from, flight_to, intercity, transport_type, is_cruise_day, day_type'

interface TripTexts { sources: string[]; paymentTerms: string }

/** Every sentence of the trip's page and PDF. `breakdown`: the PDF lists the services too. */
async function tripTexts(db: SupabaseClient, tenantId: string, itineraryId: string, breakdown: boolean, language: ContractLanguage): Promise<TripTexts> {
  const [trip, dayRows, roads, tenant, nameRule, pins] = await Promise.all([
    db.from('itineraries').select('trip_name, tier, own_hotels').eq('tenant_id', tenantId).eq('id', itineraryId).maybeSingle(),
    db.from('itinerary_days').select(DAY_COLUMNS).eq('itinerary_id', itineraryId),
    db.from('road_times').select('city_a, city_b, km, minutes').eq('tenant_id', tenantId),
    db.from('tenants').select('customer_page, operating_country, contract_governing_law, deposit_percent').eq('id', tenantId).maybeSingle(),
    loadPropertyNameRule(db as never, tenantId, { itineraryId }),
    loadTripPins(db, tenantId, itineraryId).catch(() => []),
  ])
  if (trip.error || dayRows.error || tenant.error || !trip.data) throw new Error('Could not read the trip')
  const days = (dayRows.data ?? []) as Row[]
  const services = days.length
    ? await db.from('itinerary_services')
      .select('id, itinerary_day_id, service_type, service_name, supplier_name, description, rate_table, rate_id')
      .in('itinerary_day_id', days.map(d => d.id as string))
    : { data: [], error: null }
  if (services.error) throw new Error('Could not read the trip')
  const lines = (services.data ?? []) as Array<Row & { id: string; itinerary_day_id: string; service_type: string | null; service_name: string | null }>
  const view = clientTrip({
    itinerary: trip.data as Row, days, nameRule,
    stayLines: lines.filter(l => ['accommodation', 'hotel', 'cruise'].includes(l.service_type ?? '')),
    ticketLines: lines, roadRows: (roads.data ?? []) as RoadTimeRow[],
  })
  const standard = standardItems(readStandardLines((tenant.data as Row | null)?.customer_page), lines.map(l => l.service_type))
  const mask = pdfNameMask(null, [], lines as never, nameRule)
  const settings = contractSettingsFromTenant(tenant.data as never)
  return {
    sources: [...new Set([
      ...shareTexts(view, pins),
      ...sentences([
        ownHotelsNote(readOwnHotels((trip.data as Row).own_hotels)),
        ...[...standard.included, ...standard.notIncluded].flatMap(c => [c.heading, c.text]),
        ...(breakdown ? lines.flatMap(l => {
          const name = cleanServiceName(mask?.services[l.id]?.service_name ?? l.service_name ?? '', l.service_type ?? '')
          // A line that is only the hotel's or ship's name stays as it is.
          return name === propertyFromService(l as never)?.name ? [] : [name]
        }) : []),
      ]),
    ])],
    paymentTerms: paymentTermsText(contractDepositPercent(settings), settings, language),
  }
}

export interface ItineraryLanguage {
  /** The customer's language; the itinerary is written in English or one of the contract's languages. */
  language: ContractLanguage
  items: TranslationItem[]
  ready: boolean
  /** For the page, the PDF and the messages; null = English. */
  wording: TripWording | null
}

const ENGLISH: ItineraryLanguage = { language: 'en', items: [], ready: true, wording: null }

function wordingOf(language: Exclude<ContractLanguage, 'en'>, items: TranslationItem[], paymentTerms?: string): TripWording {
  return {
    language, locale: LANGUAGE_INFO[language].locale, words: itineraryWords(language),
    texts: Object.fromEntries(items.map(i => [normalizeSource(i.source), i.text ?? i.source])),
    ...(paymentTerms ? { paymentTerms } : {}),
  }
}

/** The language of a trip's documents: its quote's, else its client's. */
export const itineraryLanguageOf = async (db: SupabaseClient, tenantId: string, itineraryId: string) =>
  contractLanguage(await documentLanguage(db, tenantId, { itineraryId }))

/** Where the whole trip stands: its sentences, and the wording once all are approved. Throws when it cannot be read. */
export async function itineraryLanguage(db: SupabaseClient, tenantId: string, itineraryId: string, breakdown: boolean): Promise<ItineraryLanguage> {
  const language = await itineraryLanguageOf(db, tenantId, itineraryId)
  if (language === 'en') return ENGLISH
  const { sources, paymentTerms } = await tripTexts(db, tenantId, itineraryId, breakdown, language)
  const items = await translationItems(db, tenantId, language, sources)
  const ready = allApproved(items)
  return { language, items, ready, wording: ready ? wordingOf(language, items, paymentTerms) : null }
}

/** The share page's wording, or null for English. Never throws: a page that cannot be translated is shown in English. */
export async function sharePageWording(db: SupabaseClient, tenantId: string, itineraryId: string, sources: () => string[]): Promise<TripWording | null> {
  try {
    const language = await itineraryLanguageOf(db, tenantId, itineraryId)
    if (language === 'en') return null
    const items = await translationItems(db, tenantId, language, sources())
    return allApproved(items) ? wordingOf(language, items) : null
  } catch (e) {
    console.error('Share page: the translations could not be read; English is shown:', e instanceof Error ? e.message : e)
    return null
  }
}

/** The wording for a message sent with the trip; null (English) on any doubt. */
export const messageWording = (db: SupabaseClient, tenantId: string, itineraryId: string, breakdown = false): Promise<TripWording | null> =>
  itineraryLanguage(db, tenantId, itineraryId, breakdown).then(r => r.wording, () => null)
