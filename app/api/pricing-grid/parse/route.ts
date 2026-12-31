import { billTo } from '@/lib/ai/usage'
import { perMealEntries } from '@/lib/meals/meal-rate-meals'
import { operatingCountryOf, regionTravelPhrase, isEgypt } from '@/lib/tenant-region'
// ============================================
// POST /api/pricing-grid/parse
// AI-powered text-to-grid parser
// The request is read first, on its own (lib/ai/request-reading), then
// priced: structured parse → generative fallback
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { loadVocabularyForTenant } from '@/lib/vocabulary-server'
import { labelFor } from '@/lib/vocabulary'
import { airportChoice, packageSold, sellsCruise } from '@/lib/package-types'
import { airportRoute } from '@/lib/rates/airport-route'
import { airportAsked, READING_PROMPT, readingForPrompt, toReading } from '@/lib/ai/request-reading'
import { packageRules } from '@/lib/ai/package-prompt-rules'
import { gridHotelRate } from '@/lib/rates/grid-hotel-rate'
import { hotelsMentioned, namedHotelFor } from '@/lib/pricing/hotel-mentions'
import { msg } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'
import { hotelGapNotes } from '@/lib/pricing/hotel-gaps'
import { cruisePicksAgainstTier } from '@/lib/pricing/night-text'
import { gridCruiseRate } from '@/lib/rates/grid-cruise-rate'
import { isLayoverRoute, plainTransferFor, LAYOVER_TEXT } from '@/lib/rates/layover-route'
import { airportBeforeRoad, type RoadRow } from '@/lib/rates/road-from-airport'
import { createMessageWithRetry, getUserFriendlyError, isAiServiceError, replyText } from '@/lib/ai/anthropic-client'
import { CLAUDE_MODEL } from '@/lib/ai/models'
import { lessonsPrompt, planLessons } from '@/lib/trip-plans/lessons'
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js'
import { normalizeRateRows } from '@/lib/rates/rate-currency'
import { resolveTransportSuppliers, type TransportSupplierRow } from '@/lib/pricing/transport-suppliers'
import { onRequestIn } from '@/lib/pricing/people-prices'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { costsDenied } from '@/lib/api-role-gate'
import { clientMetadata, loadOwnAddresses, type OwnAddresses } from '@/lib/email/own-address'
import { aiBudgetDenied, aiInputTooLong } from '@/lib/ai-guard'

// Lazy-initialized clients
let _supabaseAdmin: ReturnType<typeof createSupabaseAdmin> | null = null
function getSupabaseAdmin() {
  if (!_supabaseAdmin) {
    _supabaseAdmin = createSupabaseAdmin(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }
  return _supabaseAdmin
}

// ============================================
// EGYPT TRAVEL GLOSSARY (abbreviations)
// ============================================
const EGYPT_GLOSSARY = `
CITY CODES: CAI=Cairo, ALX=Alexandria, ASW=Aswan, LXR=Luxor, HRG=Hurghada, SSH=Sharm El Sheikh, RMF=Marsa Alam, ABS=Abu Simbel, GZA=Giza, KOM=Kom Ombo, EDFU=Edfu, ESN=Esna, SAQ=Saqqara, MEM=Memphis, FAY=Fayoum, SIW=Siwa
AIRLINE CODES: MS=EgyptAir, BA=British Airways, TK=Turkish Airlines
ACCOMMODATION: BB=Bed & Breakfast, HB=Half Board, FB=Full Board, AI=All Inclusive, RO=Room Only, OV=Overnight
MEAL PLANS: L=Lunch, D=Dinner, B=Breakfast
TRANSPORT: APT=Airport, TRF=Transfer, SIC=Seat-in-Coach, PVT=Private
ACTIVITIES: S&L=Sound & Light show, VoK=Valley of the Kings, VoQ=Valley of the Queens
CRUISE: EMB=Embarkation, DIS=Disembarkation, FB=Full Board onboard
`

// ============================================
// Helper: Fetch all rates for AI context
// ============================================
const HOTEL_COLUMNS = 'id, hotel_name, property_name, city, room_type, tier, board_basis, star_rating, seasons, ppd_eur, ppd_non_eur, single_supplement_eur, single_supplement_non_eur, pp_double_eur, pp_double_non_eur, single_supp_eur, single_supp_non_eur, rate_low_season_dbl, rate_high_season_dbl, rate_currency'

/** A hotel row's name, from whichever column family wrote it. */
const hotelNameOf = (r: { property_name?: string | null; hotel_name?: string | null }) =>
  String(r.property_name || r.hotel_name || '').trim()

async function fetchAllRates(tenantId: string) {
  const admin = getSupabaseAdmin()

  const [
    transportRes, guideRes, airportRes, hotelStaffRes, tippingRes,
    activityRes, accommodationRes, entranceRes, flightRes, mealRes,
    cruiseRes, sleepingTrainRes,
  ] = await Promise.all([
    admin.from('transportation_rates').select('id, route_name, service_type, vehicle_type, origin_city, destination_city, city, base_rate_eur, capacity_min, capacity_max, rate_currency, supplier_id, is_preferred').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('guide_rates').select('id, guide_type, guide_language, other_languages, city, other_cities, full_day_rate, half_day_rate, base_rate_eur, rate_currency').eq('tenant_id', tenantId),
    admin.from('airport_staff_rates').select('id, service_type, airport_code, direction, rate_eur, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('hotel_staff_rates').select('id, service_type, hotel_category, rate_eur, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('tipping_rates').select('id, role_type, context, rate_unit, rate_eur, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('activity_rates').select('id, activity_name, activity_category, city, base_rate_eur, base_rate_non_eur, rate_currency').eq('tenant_id', tenantId),
    // Every tier, active only: a hotel the text NAMES is that hotel whatever
    // tier it is saved under (lib/pricing/hotel-mentions); the prompt still
    // steers an unnamed pick to the selected tier. Both column families —
    // the Rates → Hotels form writes property_name and periods/ppd_eur, the
    // importer hotel_name and pp_double_eur; reading only the importer's left
    // every form-added hotel nameless and at 0 in the AI's list.
    admin.from('accommodation_rates').select(HOTEL_COLUMNS).eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('entrance_fees').select('id, attraction_name, city, eur_rate, non_eur_rate, category, rate_currency').eq('tenant_id', tenantId),
    admin.from('flight_rates').select('id, route_from, route_to, route_name, airline, base_rate_eur, base_rate_non_eur, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('meal_rates').select('id, restaurant_name, meal_type, other_meal_types, city, base_rate_eur, base_rate_non_eur, rate_currency').eq('tenant_id', tenantId),
    // Every tier, as the grid's own cruise search (#919): a ship the text
    // NAMES is that ship whatever tier it is saved under (M/S A SARA is
    // Budget); the prompt steers an unnamed pick to the selected tier.
    admin.from('nile_cruises').select('id, ship_name, cabin_type, tier, route_name, embark_city, disembark_city, ppd_eur, ppd_non_eur, single_supplement_eur, single_supplement_non_eur, rate_double_eur, rate_low_double_eur, rate_low_double_non_eur, seasons, duration_nights, meals_included, sightseeing_included, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
    admin.from('sleeping_train_rates').select('id, origin_city, destination_city, cabin_type, rate_oneway_eur, operator_name, rate_currency').eq('tenant_id', tenantId).eq('is_active', true),
  ])

  // Guide rows store the language KEY (346); the AI reads the agency's word.
  const guideLanguages = await loadVocabularyForTenant(admin as Parameters<typeof loadVocabularyForTenant>[0], tenantId, 'guide_language')
  const vehicleTypes = await loadVocabularyForTenant(admin as Parameters<typeof loadVocabularyForTenant>[0], tenantId, 'vehicle_type')
  const airlines = await loadVocabularyForTenant(admin as Parameters<typeof loadVocabularyForTenant>[0], tenantId, 'airline')
  const directions = await loadVocabularyForTenant(admin as Parameters<typeof loadVocabularyForTenant>[0], tenantId, 'airport_direction')
  const airportRows = (airportRes.data || []).map((r: { direction?: string | null }) => ({ ...r, direction: r.direction ? labelFor(directions, r.direction) : r.direction }))
  const flightRows = (flightRes.data || []).map((r: { airline?: string | null }) => ({ ...r, airline: r.airline ? labelFor(airlines, r.airline) : r.airline }))
  // One guide price may cover several languages and cities (463): the AI reads them all.
  const guideRows = (guideRes.data || []).map((r: { guide_language?: string | null; other_languages?: string[] | null; city?: string | null; other_cities?: string[] | null }) => ({
    ...r,
    guide_language: [r.guide_language, ...(r.other_languages ?? [])].filter(Boolean).map(l => labelFor(guideLanguages, l as string)).join(' / ') || r.guide_language,
    city: [r.city, ...(r.other_cities ?? [])].filter(Boolean).join(' / ') || r.city,
  }))

  // Per-rate currency: a row priced in a contract currency (EGP, USD, JPY)
  // is converted into the tenant's run currency on a copy at this fetch
  // boundary -- the same treatment /api/pricing-grid/rates gives the
  // dropdown rows. Without it an AI-prefilled slot would carry the raw
  // number, and "600" in EGP would price as 600 in the run currency.
  const runCurrency = await getTenantRunCurrency(admin, tenantId)
  const norm = (table: string, rows: unknown) =>
    normalizeRateRows(admin, table, (rows || []) as Record<string, unknown>[], runCurrency, tenantId)

  const [
    transportation, guides, airport_staff, hotel_staff, tipping, activities,
    accommodation, entrance_fees, flights, meals, cruises, sleeping_trains,
  ] = await Promise.all([
    // Several companies on one route (migration 460): where one is starred the
    // AI sees only its rows, so it cannot pick the other company's price.
    norm('transportation_rates', resolveTransportSuppliers((transportRes.data || []) as TransportSupplierRow[], () => '')
      .map(r => { const out: Record<string, unknown> = { ...r }; delete out.ambiguity; delete out.supplier_id; delete out.is_preferred; if (onRequestIn(vehicleTypes, r.vehicle_type)) out.on_request = true; return out })),
    norm('guide_rates', guideRows),
    norm('airport_staff_rates', airportRows),
    norm('hotel_staff_rates', hotelStaffRes.data),
    norm('tipping_rates', tippingRes.data),
    norm('activity_rates', activityRes.data),
    norm('accommodation_rates', accommodationRes.data),
    norm('entrance_fees', entranceRes.data),
    norm('flight_rates', flightRows),
    norm('meal_rates', mealRes.data),
    norm('nile_cruises', cruiseRes.data),
    norm('sleeping_train_rates', sleepingTrainRes.data),
  ])

  return {
    transportation, guides, airport_staff, hotel_staff, tipping, activities,
    accommodation, entrance_fees, flights,
    // A price that covers several meals (migration 467) is listed once per
    // meal, under the same ids the grid's own list uses.
    meals: (meals as Array<{ id: string }>).flatMap(r => perMealEntries(r)),
    cruises, sleeping_trains,
  }
}

/** The two airport cards that are not transfers (lib/rates/airport-route). */
const routeMark = (r: { service_type?: string | null; route_name?: string | null; origin_city?: string | null; destination_city?: string | null }) =>
  airportRoute(r)?.kind === 'full_day' ? ' (FULL DAY + AIRPORT)' : isLayoverRoute(r) ? ' (LAYOVER TOUR)' : ''

// ============================================
// Build rate catalog string for AI prompt
// ============================================
function buildRateCatalog(rates: Record<string, any[]>, tier: string, startDate: string | null): string {
  let catalog = ''

  if (rates.accommodation.length > 0) {
    catalog += `\n## ACCOMMODATION (per person double). Selected tier: ${tier}. When the text names a hotel, use THAT hotel whatever its tier; otherwise pick a hotel of the selected tier.\n`
    for (const r of rates.accommodation) {
      const price = gridHotelRate(r, startDate)
      catalog += `ID: ${r.id} | ${hotelNameOf(r)} | ${r.city || ''} | tier: ${r.tier || 'standard'} | ${r.room_type || r.board_basis || 'standard'} | PPD: €${price.ppdEur || 'unpriced'}\n`
    }
  }

  if (rates.transportation.length > 0) {
    catalog += '\n## TRANSPORT (group cost)\n'
    for (const r of rates.transportation) {
      catalog += `ID: ${r.id} | ${r.service_type}${routeMark(r)} | ${r.route_name ? r.route_name + ' | ' : ''}${r.vehicle_type || ''}${r.on_request ? ' (ONLY when the text asks for this vehicle or a jeep)' : ''} | ${r.origin_city || r.city}${r.destination_city ? ' → ' + r.destination_city : ''} | ${r.capacity_min || '?'}-${r.capacity_max || '?'} pax | €${r.base_rate_eur || 0}\n`
    }
  }

  if (rates.guides.length > 0) {
    catalog += '\n## GUIDES (group cost)\n'
    for (const r of rates.guides) {
      catalog += `ID: ${r.id} | ${r.guide_language || r.guide_type || 'Guide'} | ${r.city || 'Any'} | Full Day: €${r.base_rate_eur || r.full_day_rate || 0}\n`
    }
  }

  if (rates.entrance_fees.length > 0) {
    catalog += '\n## ENTRANCE FEES (per person)\n'
    for (const r of rates.entrance_fees) {
      // `?? 'unpriced'` — printing €0 for a NULL rate told the model the
      // attraction is free, which is how an unpriced line reaches a quote.
      catalog += `ID: ${r.id} | ${r.attraction_name} | ${r.city || ''} | EU: ${r.eur_rate ?? 'unpriced'} | Non-EU: ${r.non_eur_rate ?? 'unpriced'}\n`
    }
  }

  if (rates.flights.length > 0) {
    catalog += '\n## FLIGHTS (per person)\n'
    for (const r of rates.flights) {
      catalog += `ID: ${r.id} | ${r.route_name || r.route_from + ' → ' + r.route_to} | ${r.airline || ''} | €${r.base_rate_eur || 0}\n`
    }
  }

  if (rates.meals.length > 0) {
    catalog += '\n## MEALS (per person). A dinner or sunset cruise is one of these, not a Nile cruise.\n'
    for (const r of rates.meals) {
      catalog += `ID: ${r.id} | ${r.restaurant_name || ''} | ${r.meal_type || ''} | ${r.city || ''} | €${r.base_rate_eur || 0}\n`
    }
  }

  if (rates.activities.length > 0) {
    catalog += '\n## ACTIVITIES / EXPERIENCES (per person for experiences, group for boats)\n'
    for (const r of rates.activities) {
      catalog += `ID: ${r.id} | ${r.activity_name} | ${r.city || ''} | ${r.activity_category || ''} | €${r.base_rate_eur || 0}\n`
    }
  }

  if (rates.cruises.length > 0) {
    catalog += `\n## NILE CRUISES (per person per night). Selected tier: ${tier}. When the text names a ship, use THAT ship whatever its tier; otherwise pick a ship of the selected tier.\n`
    for (const r of rates.cruises) {
      // The period covering the trip's start date (grid-cruise-rate.ts).
      const price = gridCruiseRate(r, startDate)
      catalog += `ID: ${r.id} | ${r.ship_name} | tier: ${r.tier || 'standard'} | ${r.cabin_type || ''} | ${r.route_name || ''} | PPD: €${price.ppdEur || 'unpriced'} | Supp: €${price.singleSuppEur || 0}\n`
    }
  }

  if (rates.airport_staff.length > 0) {
    catalog += '\n## AIRPORT SERVICES (group cost)\n'
    for (const r of rates.airport_staff) {
      catalog += `ID: ${r.id} | ${r.service_type} | ${r.airport_code} | ${r.direction} | €${r.rate_eur || 0}\n`
    }
  }

  if (rates.hotel_staff.length > 0) {
    catalog += '\n## HOTEL SERVICES (group cost)\n'
    for (const r of rates.hotel_staff) {
      catalog += `ID: ${r.id} | ${r.service_type} | ${r.hotel_category || 'all'} | €${r.rate_eur || 0}\n`
    }
  }

  if (rates.tipping.length > 0) {
    catalog += '\n## TIPPING (group cost)\n'
    for (const r of rates.tipping) {
      catalog += `ID: ${r.id} | ${r.role_type} | ${r.context || ''} | ${r.rate_unit || ''} | €${r.rate_eur || 0}\n`
    }
  }

  if (rates.sleeping_trains.length > 0) {
    catalog += '\n## SLEEPING TRAINS (per person)\n'
    for (const r of rates.sleeping_trains) {
      catalog += `ID: ${r.id} | ${r.origin_city} → ${r.destination_city} | ${r.cabin_type || ''} | €${r.rate_oneway_eur || 0}\n`
    }
  }

  return catalog
}

// ============================================
// Build flat rate lookup map for validation
// ============================================
function buildRateMap(rates: Record<string, any[]>, startDate: string | null): Map<string, { rate: number; rateNonEur: number; label: string; table: string }> {
  const map = new Map<string, { rate: number; rateNonEur: number; label: string; table: string }>()

  for (const r of rates.accommodation) {
    // The grid's own pricing of a hotel (periods, either column family).
    const price = gridHotelRate(r, startDate)
    map.set(r.id, { rate: price.ppdEur, rateNonEur: price.ppdNonEur, label: `${hotelNameOf(r)} ${r.city || ''} (${r.tier || 'standard'})`, table: 'accommodation' })
  }
  for (const r of rates.transportation) {
    map.set(r.id, { rate: Number(r.base_rate_eur) || 0, rateNonEur: Number(r.base_rate_eur) || 0, label: `${r.service_type} ${r.vehicle_type || ''} ${r.origin_city || r.city}`, table: 'transportation' })
  }
  for (const r of rates.guides) {
    map.set(r.id, { rate: Number(r.base_rate_eur) || Number(r.full_day_rate) || 0, rateNonEur: Number(r.base_rate_eur) || Number(r.full_day_rate) || 0, label: `${r.guide_language || r.guide_type || 'Guide'} ${r.city || ''}`, table: 'guide' })
  }
  for (const r of rates.entrance_fees) {
    map.set(r.id, { rate: Number(r.eur_rate) || 0, rateNonEur: Number(r.non_eur_rate) || Number(r.eur_rate) || 0, label: r.attraction_name, table: 'entrance_fees' })
  }
  for (const r of rates.flights) {
    map.set(r.id, { rate: Number(r.base_rate_eur) || 0, rateNonEur: Number(r.base_rate_non_eur) || 0, label: r.route_name || `${r.route_from} → ${r.route_to}`, table: 'flights' })
  }
  for (const r of rates.meals) {
    map.set(r.id, { rate: Number(r.base_rate_eur) || 0, rateNonEur: Number(r.base_rate_non_eur) || 0, label: `${r.restaurant_name || ''} ${r.meal_type || ''}`, table: 'meals' })
  }
  for (const r of rates.activities) {
    map.set(r.id, { rate: Number(r.base_rate_eur) || 0, rateNonEur: Number(r.base_rate_non_eur) || 0, label: r.activity_name, table: 'activities' })
  }
  for (const r of rates.cruises) {
    // Priced as the grid lists it: the period covering the trip's start date,
    // not the first period the base columns mirror (grid-cruise-rate.ts).
    const price = gridCruiseRate(r, startDate)
    map.set(r.id, { rate: price.ppdEur, rateNonEur: price.ppdNonEur, label: `${r.ship_name} ${r.cabin_type || ''}`, table: 'cruise' })
  }
  for (const r of rates.airport_staff) {
    map.set(r.id, { rate: Number(r.rate_eur) || 0, rateNonEur: Number(r.rate_eur) || 0, label: `${r.service_type} ${r.airport_code}`, table: 'airport_staff' })
  }
  for (const r of rates.hotel_staff) {
    map.set(r.id, { rate: Number(r.rate_eur) || 0, rateNonEur: Number(r.rate_eur) || 0, label: `${r.service_type}`, table: 'hotel_staff' })
  }
  for (const r of rates.tipping) {
    map.set(r.id, { rate: Number(r.rate_eur) || 0, rateNonEur: Number(r.rate_eur) || 0, label: `${r.role_type} ${r.context || ''}`, table: 'tipping' })
  }
  for (const r of rates.sleeping_trains) {
    map.set(r.id, { rate: Number(r.rate_oneway_eur) || 0, rateNonEur: Number(r.rate_oneway_eur) || 0, label: `${r.origin_city} → ${r.destination_city}`, table: 'sleeping_trains' })
  }

  return map
}

// ============================================
// AI call — a failed CALL is not a failed PARSE
// ============================================
// The route used to wrap the call and JSON.parse in one catch, so a rejected API
// key (401), an exhausted credit balance or an outage all fell through to the
// generative fallback, failed identically there, and reached the operator as
// "Could not parse or generate itinerary from the provided text" — blaming their
// text for a platform fault. Now a service failure THROWS (the caller answers
// with aiServiceFailure, which names it), and only a reply that is not usable
// JSON comes back as null.
async function askForJson(system: string, userContent: string, effort: 'low' | 'medium' = 'medium'): Promise<unknown> {
  const response = await createMessageWithRetry({
    model: CLAUDE_MODEL,
    max_tokens: 16000,
    // Matching lines to rate ids needs some reasoning, not deep thought.
    output_config: { effort },
    system,
    messages: [{ role: 'user', content: userContent }],
  })

  const text = replyText(response)
  if (!text.trim()) return null
  if (response.stop_reason === 'max_tokens') {
    console.error('Pricing grid parse: AI reply hit max_tokens — JSON is truncated')
  }
  const jsonText = text.trim()
    .replace(/^```(?:json)?\s*\n?/i, '')
    .replace(/\n?```\s*$/i, '')
  try {
    return JSON.parse(jsonText)
  } catch (parseError) {
    console.error('Pricing grid parse: AI reply was not valid JSON:', (parseError as Error).message)
    return null
  }
}

function aiServiceFailure(error: unknown) {
  const { message, status } = getUserFriendlyError(error)
  return NextResponse.json({ success: false, error: message }, { status })
}

// ============================================
// POST handler
// ============================================
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const hidden = costsDenied(authResult.role)
    if (hidden) return hidden
    const { tenant_id } = authResult
    if (!tenant_id) {
      return NextResponse.json({ success: false, error: msg('No tenant') }, { status: 403 })
    }
    const overBudget = await aiBudgetDenied(authResult.user!.id, tenant_id)
    if (overBudget) return overBudget

    const body = await request.json()
    const words = await serverWords(body.lang)
    const { t } = words
    const { text, tier = 'standard', pax = 2, mode = 'full', package_type } = body
    const startDate = typeof body.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.start_date) ? body.start_date : null

    if (!text || typeof text !== 'string' || text.trim().length < 10) {
      return NextResponse.json({ success: false, error: msg('Text input is required (min 10 chars)') }, { status: 400 })
    }
    const tooLong = aiInputTooLong(text)
    if (tooLong) return tooLong

    const ownAddresses = () => loadOwnAddresses(authResult.supabase!, tenant_id, authResult.user, createAdminClient())

    // --- Structure-only mode: extract itinerary without rate matching ---
    if (mode === 'structure') {
      // A trip plan's first draft (body.learn): with what this company's
      // customers changed in earlier plans (lib/trip-plans/lessons).
      const lessons = body.learn === true ? await loadPlanLessons(tenant_id) : []
      const country = await operatingCountryOf(tenant_id)
      return await billTo(tenant_id, 'Quote from text', () => handleStructureParse(text, pax, country, ownAddresses, lessons))
    }

    // 1. Fetch all rates for this tenant
    // The company's own country (Settings → Organization), not Egypt for all.
    const country = await operatingCountryOf(tenant_id)
    const glossary = isEgypt(country) ? EGYPT_GLOSSARY : ''
    const rates = await fetchAllRates(tenant_id)
    const rateCatalog = buildRateCatalog(rates, tier, startDate)
    const rateMap = buildRateMap(rates, startDate)

    if (rateCatalog.trim().length < 50) {
      return NextResponse.json({
        success: false,
        error: msg('No rates found in database. Please add rates first in the Rates section.'),
      }, { status: 400 })
    }

    // 2. What the customer asked for, read without rates or package. A reply
    // that cannot be used leaves no list, and the operator is told so; the
    // pricing goes on as before.
    const reading = toReading(await billTo(tenant_id, 'Quote from text', () => askForJson(READING_PROMPT, `Read this request:\n\n${text}`, 'low')), text)
    const asked = airportAsked(reading)

    // What the customer is buying. Decides what the AI is TOLD to include and
    // what the scrub allows. The airport is the trip's own: what the request
    // says wins over the ticks, and the ticks over the package.
    const ticked = airportChoice({
      packageType: package_type,
      airportPickup: typeof body.airport_pickup === 'boolean' ? body.airport_pickup : null,
      airportDropoff: typeof body.airport_dropoff === 'boolean' ? body.airport_dropoff : null,
    })
    const airport = { pickup: asked.pickup ?? ticked.pickup, dropoff: asked.dropoff ?? ticked.dropoff }
    const pkg = packageSold(package_type, airport)

    // 2b. Stage 1: AI structured parse

    const systemPrompt = `You are a ${regionTravelPhrase(country)} itinerary parser for a tour operator pricing system.

Given a text input (WhatsApp message, email, booking request, or itinerary), extract a structured day-by-day itinerary.
${packageRules(pkg, airport)}

${glossary}

## AVAILABLE RATE CATALOG
Match services to these exact IDs from the database:
${rateCatalog}

## OUTPUT FORMAT
Return valid JSON only (no markdown, no backticks):
{
  "metadata": {
    "clientName": "string or null",
    "clientEmail": "string or null",
    "clientPhone": "string or null",
    "pax": number or null,
    "startDate": "YYYY-MM-DD or null",
    "passport": "eu or non_eu or null",
    "tourName": "string or null",
    "nationality": "string or null",
    "hotelsNamed": [{ "name": "a hotel the customer names for their nights, as written", "nights": [1, 2] }],
    "ownHotels": "true when the customer says they book or already have their own hotels, else false"
  },
  "days": [
    {
      "dayNumber": 1,
      "title": "Day title",
      "city": "Primary city",
      "description": "What happens that day, in order: the pick-up place and time, every stop the text names, the final drop-off. Short, for the customer to read. Nothing the text does not say",
      "slots": {
        "route": ["rate_id1", "rate_id2"],
        "guide": "rate_id or null",
        "airport_services": ["rate_id1"],
        "hotel_services": ["rate_id1"],
        "tipping": ["rate_id1", "rate_id2"],
        "boat_rides": ["rate_id1"],
        "other_group": null,
        "accommodation": "rate_id or null",
        "entrance_fees": ["rate_id1", "rate_id2"],
        "flights": ["rate_id1"],
        "experiences": ["rate_id1"],
        "meals": ["rate_id1", "rate_id2"],
        "water": 1,
        "cruise": "rate_id or null",
        "sleeping_trains": "rate_id or null",
        "other_pp": null
      }
    }
  ]
}

## TRANSPORT RULES
The transport catalog has different service_type values. A single day often needs MULTIPLE transport entries:
- "airport_transfer" — one-way airport-to-hotel or hotel-to-airport transfer
- "day_tour" / "half_day" / "long_day_tour" — sightseeing transport within a city (eight, four, twelve hours)
- "intercity_dropoff" — one way by road to another city, sleeping there (e.g., Cairo → Alexandria, night in Alexandria)
- "intercity_day_trip" — by road to another city and BACK THE SAME DAY, sleeping where the day started (e.g., Cairo → Alexandria → Cairo)
- "intercity_overnight" — by road to another city, a night there, and back the NEXT day (priced once, on the day out)

**Airport transfer and day tour are ALWAYS separate entries, even in the same city on the same day.**

**Never pick a route marked (FULL DAY + AIRPORT) yourself.** Pick the day_tour and the airport_transfer; the system puts the combined price in their place.

**A LAYOVER TOUR is not a transfer.** An airport_transfer marked (LAYOVER TOUR) — e.g. "Airport → Full Day → Airport" — is for travellers in transit: met at the airport, touring, and back to the airport for an onward flight the same day. Use it ONLY when the text says the party is in transit / on a layover and does not stay at a hotel. An arrival (airport → hotel) or departure (hotel → airport) takes a plain airport_transfer, plus a day_tour if they sightsee.

**Where the party sleeps decides the road rate.** A day that sightsees in one city and sleeps in another (an "Alexandria day trip" from a Cairo hotel, "CAI/ALX/CAI") takes the intercity_day_trip from the hotel's city to the sightseeing city — never intercity_overnight, never intercity_dropoff, and not a day_tour inside the sightseeing city. Its hotel stays in the city where they sleep. If the catalog has no intercity_day_trip for that road, a day_tour from the hotel's city to that city; otherwise leave the route empty for the operator rather than take another kind of journey.

Common patterns (select ALL that apply for each day):
- Arrival day with sightseeing: airport_transfer (airport→hotel) + day_tour (sightseeing transport)
- Pure sightseeing day: day_tour only
- Departure day with sightseeing: day_tour (sightseeing) + airport_transfer (hotel→airport)
- Departure day (no sightseeing): airport_transfer (hotel→airport) only
- Multi-city day via flight (e.g., fly Cairo→Luxor then sightsee):
  * airport_transfer in origin city (hotel→airport)
  * airport_transfer in destination city (airport→hotel or airport→sites)
  * day_tour in destination city (if sightseeing)
- Intercity by road, sleeping in the new city: intercity_dropoff (replaces flight + airport transfers)
- Landing at an airport and going straight on by road to sleep in another city (land in Aswan, drive to Abu Simbel): the road rate only — intercity_overnight or intercity_dropoff from the airport's city. The car meets the party at the airport: no airport_transfer that day, and no hotel in the airport's city.
- The day back of an intercity_overnight takes no road rate of its own: the return is in the price picked on the day out. Its hotel is the one where they sleep that night.
- Day trip to another city and back to the same hotel: intercity_day_trip (hotel's city → sightseeing city)

Pick vehicle size based on pax count (${pax} travelers): sedan(1-2), minivan(3-7), van(8-12), minibus(13-20), bus(21-45).
Match the origin_city and destination_city of each transport entry to the day's actual route.

## RULES
- Match attractions/hotels/restaurants by name to the EXACT IDs in the catalog
- For entrance fees: use EU or non-EU rates based on passport type
- Multi-select slots (route, entrance_fees, meals, etc.) use arrays of IDs
- Single-select slots (guide, accommodation, cruise) use a single ID string
- Guides: ONE language for the whole trip — the language the text asks for ("Spanish-speaking guide"), else the same language on every day; pick each day's guide in that language from the day's city
- Custom slots (water, other_group, other_pp) use a number (EUR amount) or null
- Set water to 1 EUR per person per day by default
- For cruise days: set the cruise slot and leave route empty (the grid adds the car for the day's sightseeing in Luxor and Aswan itself)
- A dinner, lunch or sunset cruise ("Sunset Nile dinner cruise" in Cairo) is a MEAL, not a cruise: put the restaurant from MEALS whose name says Dinner Cruise (in that city, the trip's tier first) in "meals", never in "cruise"; the party sleeps in its hotel that night
- If a day mentions arrival only (no sightseeing), only add airport transfer
- If a day mentions departure only, only add airport transfer
- Extract client metadata from greetings, signatures, or context clues
- tourName should be a descriptive name like "Cairo & Luxor Classic" based on the itinerary content
- If service lines are prefixed with [GROUP] or [PP], use that to determine which slot category they belong to (GROUP = route/guide/airport_services/hotel_services/tipping/boat_rides/other_group, PP = accommodation/entrance_fees/flights/experiences/meals/water/cruise/sleeping_trains/other_pp)`

    let aiResult: any = null
    let generationMode: 'parsed' | 'generated' = 'parsed'

    aiResult = await billTo(tenant_id, 'Quote from text', () => askForJson(
      systemPrompt,
      `Parse this travel inquiry/itinerary into a priced day-by-day grid:\n\n${text}${readingForPrompt(reading)}`,
    ))

    // 3. Stage 2: Generative fallback if 0 days
    if (!aiResult || !aiResult.days || aiResult.days.length === 0) {
      generationMode = 'generated'
      const genPrompt = `You are a ${regionTravelPhrase(country)} expert. The user sent a vague inquiry. Generate a suggested ${pax}-person itinerary.
${packageRules(pkg, airport)}

${glossary}

## AVAILABLE RATES
${rateCatalog}

Return the same JSON format as before with suggested days, matching real rate IDs from the catalog.
Generate a reasonable 5-7 day itinerary${country ? ` in ${country}` : ''} covering popular sites, using only places that appear in the rates above.`

      aiResult = await billTo(tenant_id, 'Quote from text', () => askForJson(genPrompt, `Generate a suggested itinerary for this inquiry:\n\n${text}`))
      if (!aiResult) {
        return NextResponse.json({
          success: false,
          error: msg('Could not parse or generate itinerary from the provided text'),
        }, { status: 422 })
      }
    }

    if (!aiResult || !aiResult.days || aiResult.days.length === 0) {
      return NextResponse.json({
        success: false,
        error: msg('AI could not extract any days from the input'),
      }, { status: 422 })
    }

    // 4. Post-processing: validate IDs, build GridDay objects
    const days = aiResult.days.map((aiDay: any, index: number) => {
      const dayId = crypto.randomUUID()
      const dayNumber = aiDay.dayNumber || index + 1

      // Build slots array
      const slots = buildSlotsFromAI(aiDay.slots || {}, rateMap)

      return {
        id: dayId,
        dayNumber,
        title: aiDay.title || `Day ${dayNumber}`,
        city: aiDay.city || '',
        description: aiDay.description || '',
        isExpanded: index === 0, // First day expanded
        slots,
      }
    })

    // 4b. THE PACKAGE SCRUB — the prompt above ASKS the AI to leave excluded
    // components empty; this GUARANTEES it. A model that adds a hotel to a
    // tours-only trip anyway gets it removed here, deterministically, before
    // anything is priced or saved.
    type ScrubbableSlot = { slotId: string; selectedItems?: unknown[]; customAmount?: number }
    const clearSlot = (day: { slots: ScrubbableSlot[] }, slotId: string) => {
      const slot = day.slots.find(sl => sl.slotId === slotId)
      if (!slot) return
      slot.selectedItems = []
      slot.customAmount = 0
    }
    // Transport is scrubbed by the journey's TYPE: an airport transfer the
    // AI put in the route row survived a package that sells none (only the
    // meet-and-assist row was cleared), and a day-trip product could move
    // the party to another city overnight.
    const rowsOfType = (types: string[]) => new Set(
      (rates.transportation as Array<{ id: string; service_type?: string | null }>)
        .filter(r => types.includes(String(r.service_type ?? '')))
        .map(r => String(r.id)),
    )
    const airportRows = new Set(
      (rates.transportation as Array<{ id: string; service_type?: string | null; route_name?: string | null }>)
        .filter(r => airportRoute(r))
        .map(r => String(r.id)),
    )
    const overnightMoveRows = rowsOfType(['intercity_dropoff', 'intercity_overnight', 'intercity_transfer'])
    const dropRoutes = (day: { slots: ScrubbableSlot[] }, ids: Set<string>) => {
      const slot = day.slots.find(sl => sl.slotId === 'route')
      if (!slot?.selectedItems) return
      slot.selectedItems = slot.selectedItems.filter(it => !ids.has(String((it as { rateId?: string }).rateId)))
    }
    // What it takes out is said: a thing the customer asked for must not go
    // without a word.
    const notes: string[] = []
    const count = (day: { slots: ScrubbableSlot[] }) => (slotId: string) => day.slots.find(sl => sl.slotId === slotId)?.selectedItems?.length ?? 0
    const said = (what: string, day: { dayNumber: number }) =>
      notes.push(t('Day {day}: {what} was left out, because {package} does not include it. If the customer asked for it, choose another package or add it by hand.', { day: day.dayNumber, what: t(what), package: t(pkg.name) }))
    for (const day of days) {
      const before = count(day)
      const had = { hotel: before('accommodation'), cruise: before('cruise'), route: before('route') }
      const airportBefore = (day.slots as ScrubbableSlot[]).find(sl => sl.slotId === 'route')?.selectedItems?.filter(it => airportRows.has(String((it as { rateId?: string }).rateId))).length ?? 0
      if (!pkg.includes.accommodation) {
        clearSlot(day, 'accommodation')
        clearSlot(day, 'hotel_services')
      }
      // A flight between two cities keeps its transfers: they are part of the move.
      const noAirport = !pkg.includes.airportTransfers && before('flights') === 0
      if (noAirport) {
        clearSlot(day, 'airport_services')
        dropRoutes(day, airportRows)
      }
      if (!pkg.includes.overnightMoves) dropRoutes(day, overnightMoveRows)
      // A package with hotels may carry a cruise the text names; the two
      // cruise packages require one; the others sell no night at all.
      if (!sellsCruise(pkg)) clearSlot(day, 'cruise')
      if (pkg.includes.meals === 'none') clearSlot(day, 'meals')
      if (had.hotel > 0 && before('accommodation') === 0) said(msg('the hotel'), day)
      if (had.cruise > 0 && before('cruise') === 0) said(msg('the cruise'), day)
      const airportGone = noAirport ? airportBefore : 0
      if (airportGone > 0) notes.push(t('Day {day}: an airport transfer was left out, because the airport is not ticked for this trip. Tick it above if the customer needs it.', { day: day.dayNumber }))
      if (had.route - airportGone > before('route')) said(msg('a transfer to spend the night in another city'), day)
    }

    // 4b'. NO LAYOVER TOUR ON AN ARRIVAL — "Airport → Full Day → Airport" is
    // saved as an airport transfer, so the model took it for the arrival day's
    // transfer. Unless the text says the party is in transit, it is swapped
    // for the plain transfer in that city (same vehicle), or named for the
    // operator when there is none.
    if (!LAYOVER_TEXT.test(text)) {
      type TRow = { id: string; route_name?: string | null; service_type?: string | null; vehicle_type?: string | null; city?: string | null; origin_city?: string | null; destination_city?: string | null }
      const tRows = (rates.transportation as TRow[]).map(r => ({ ...r, id: String(r.id) }))
      const tById = new Map(tRows.map(r => [r.id, r]))
      const toursOn = (day: { dayNumber: number; slots: Array<{ slotId: string; selectedItems?: unknown[] }> }) =>
        day.slots.some(sl => ['entrance_fees', 'guide'].includes(sl.slotId) && (sl.selectedItems?.length ?? 0) > 0)
        || !!reading?.items.some(i => i.kind === 'stop' && (i.day ?? day.dayNumber) === day.dayNumber)
      for (const day of days as Array<{ dayNumber: number; slots: Array<{ slotId: string; selectedItems?: unknown[] }> }>) {
        const slot = day.slots.find(sl => sl.slotId === 'route')
        if (!slot?.selectedItems) continue
        slot.selectedItems = slot.selectedItems.map(it => {
          const row = tById.get(String((it as { rateId?: string }).rateId))
          if (!row || !isLayoverRoute(row)) return it
          // The day's car with the airport at one end is right on a day that
          // tours; only a plain arrival or departure has no use for it.
          if (airportRoute(row)?.kind === 'full_day' && toursOn(day)) return it
          const plain = plainTransferFor(row, tRows)
          const info = plain ? rateMap.get(plain.id) : undefined
          if (!plain || !info) {
            notes.push(t('Day {day}: "{name}" is a layover tour (airport → tour → airport), and no plain airport transfer is saved in {city} — pick the transfer by hand.', { day: day.dayNumber, name: String(row.route_name), city: row.city || row.origin_city || t('that city') }))
            return it
          }
          return { rateId: plain.id, name: info.label, rateEur: info.rate, rateNonEur: info.rateNonEur }
        })
      }
    }

    // 4b''. LANDING AND DRIVING ON — an airport transfer in a city the day
    // also leaves by road, to sleep elsewhere, is a car for a hotel the party
    // never goes to: the road car meets them at the airport (lib/rates/road-from-airport).
    {
      const rById = new Map((rates.transportation as unknown as RoadRow[]).map(r => [String(r.id), { ...r, id: String(r.id) }]))
      for (const day of days as Array<{ dayNumber: number; slots: Array<{ slotId: string; selectedItems?: unknown[] }> }>) {
        const slot = day.slots.find(sl => sl.slotId === 'route')
        if (!slot?.selectedItems?.length) continue
        const picked = slot.selectedItems.map(it => rById.get(String((it as { rateId?: string }).rateId))).filter((r): r is RoadRow => !!r)
        const extra = new Set(airportBeforeRoad(picked))
        if (extra.size === 0) continue
        slot.selectedItems = slot.selectedItems.filter(it => !extra.has(String((it as { rateId?: string }).rateId)))
        notes.push(t('Day {day}: the airport transfer was left off — the car on to the next city meets the party at the airport.', { day: day.dayNumber }))
      }
    }

    // 4c. THE NAMED HOTEL — the text named a hotel ("4-Day Stay at Marriott
    // Mena House"): every night the AI gave another hotel in that city is that
    // hotel. Decided here from the names, not left to the model; and a named
    // hotel saved under another tier than the one chosen is said, so the
    // operator fixes the tier in Rates → Hotels instead of wondering.
    if (pkg.includes.cruise && !days.some((d: { slots: ScrubbableSlot[] }) => (d.slots.find(s => s.slotId === 'cruise')?.selectedItems?.length ?? 0) > 0)) {
      notes.push(t('{package}: no cruise was matched to your cruise rates — pick the ship on the cruise nights, or choose another package.', { package: t(pkg.name) }))
    }
    if (pkg.includes.accommodation) {
      const hotels = (rates.accommodation as Array<Record<string, unknown>>).map(r => ({
        id: String(r.id),
        name: hotelNameOf(r as { property_name?: string | null; hotel_name?: string | null }),
        city: (r.city as string | null) ?? null,
        tier: (r.tier as string | null) ?? null,
      }))
      const byId = new Map(hotels.map(h => [h.id, h]))
      const mentioned = hotelsMentioned(text, hotels)
      const usedOtherTier = new Map<string, string>()
      for (const day of days as Array<{ city: string; slots: Array<{ slotId: string; selectedItems: unknown[]; label?: string }> }>) {
        const slot = day.slots.find(s => s.slotId === 'accommodation')
        const picked = (slot?.selectedItems?.[0] as { rateId?: string } | undefined)?.rateId ?? null
        if (!slot || !picked) continue
        const named = namedHotelFor(picked, day.city, byId, mentioned, tier)
        const finalId = named ? named.id : picked
        if (named) {
          const info = rateMap.get(named.id)
          if (info) {
            slot.selectedItems = [{ rateId: named.id, name: info.label, rateEur: info.rate, rateNonEur: info.rateNonEur }]
            slot.label = info.label
          }
        }
        const final = byId.get(finalId)
        if (final && mentioned.some(m => m.id === finalId) && (final.tier ?? 'standard') !== tier) {
          usedOtherTier.set(final.name, final.tier ?? 'standard')
        }
      }
      for (const [name, savedTier] of usedOtherTier) {
        notes.push(t('{name} is saved as "{saved}" in Rates → Hotels, not "{tier}" — it is used because the text names it. Correct its tier there if it is wrong.', { name, saved: savedTier, tier }))
      }
    }

    // 4d. A SHIP OF ANOTHER TIER — the cruise list is every tier's, as the
    // grid's own search is (#919), so a ship the text names is picked
    // whatever tier it is saved under (M/S A SARA, Budget, on a Standard
    // trip). Said either way, so the operator fixes a wrong tier in Rates →
    // Cruises, and an unnamed ship of another tier (the model ignoring the
    // tier) is said so it is checked. Before, a named ship of another tier
    // could not be picked at all (ITN-S-2026-7981).
    if (sellsCruise(pkg)) {
      const ships = (rates.cruises as Array<{ id: string; ship_name?: string | null; tier?: string | null }>)
        .filter(r => r.ship_name)
      const shipById = new Map(ships.map(r => [String(r.id), r]))
      const picked = (days as Array<{ slots: Array<{ slotId: string; selectedItems?: unknown[] }> }>)
        .flatMap(d => (d.slots.find(s => s.slotId === 'cruise')?.selectedItems ?? []) as Array<{ rateId?: string }>)
        .map(it => (it?.rateId ? shipById.get(String(it.rateId)) : undefined))
        .filter((r): r is { id: string; ship_name: string; tier?: string | null } => !!r)
        .map(r => ({ name: r.ship_name, tier: r.tier ?? null }))
      const check = cruisePicksAgainstTier(
        text,
        ships.map(r => ({ name: String(r.ship_name), tier: r.tier ?? null })),
        picked,
        tier,
      )
      for (const ship of check.usedNamed) {
        notes.push(t('{name} is saved as "{saved}" in Rates → Cruises, not "{tier}" — it is used because the text names it. Correct its tier there if it is wrong.', { name: ship.name, saved: String(ship.tier), tier }))
      }
      for (const ship of check.missedNamed) {
        notes.push(t('The text names {name} ("{tiers}" in Rates → Cruises), but it was not picked — check the ship on the cruise nights.', { name: ship.name, tiers: ship.tiers.join('" / "') }))
      }
      for (const ship of check.unnamedOffTier) {
        notes.push(t('{name} was picked for the cruise but is saved as "{saved}", not "{tier}" — check the ship on the cruise nights.', { name: ship.name, saved: String(ship.tier), tier }))
      }
    }

    if (!reading) notes.push(t('The request could not be listed item by item this time. Compare the quote with the original text before you send it.'))

    // 4e. NIGHTS WITHOUT A BED — a hotel the customer names that is not in
    // Rates › Hotels, a customer with their own hotels on a package that
    // sells them, a night left empty: said, never silent (lib/pricing/hotel-gaps).
    {
      const meta = (aiResult.metadata ?? {}) as { hotelsNamed?: unknown; ownHotels?: unknown }
      const named = Array.isArray(meta.hotelsNamed)
        ? (meta.hotelsNamed as Array<{ name?: unknown; nights?: unknown }>).flatMap(h =>
            typeof h?.name === 'string' && h.name.trim()
              ? [{ name: h.name.slice(0, 120), nights: Array.isArray(h.nights) ? h.nights.map(Number).filter(n => Number.isInteger(n)) : [] }]
              : [])
        : []
      const bed = (d: { slots: ScrubbableSlot[] }) => ['accommodation', 'cruise'].some(id => (d.slots.find(s => s.slotId === id)?.selectedItems?.length ?? 0) > 0)
      notes.push(...hotelGapNotes({
        named,
        ownHotels: meta.ownHotels === true || meta.ownHotels === 'true',
        sellsHotels: pkg.includes.accommodation,
        sellsCruise: sellsCruise(pkg),
        packageName: t(pkg.name),
        catalog: (rates.accommodation as Array<{ property_name?: string | null; hotel_name?: string | null }>).map(r => hotelNameOf(r)),
        days: (days as Array<{ dayNumber: number; slots: ScrubbableSlot[]; city?: string; title?: string }>).map(d => ({
          dayNumber: d.dayNumber,
          hasBed: bed(d),
          hasCruise: (d.slots.find(s => s.slotId === 'cruise')?.selectedItems?.length ?? 0) > 0,
          city: d.city,
          title: d.title,
        })),
      }, words))
    }

    // 5. Auto-fill water on days that don't have it
    for (const day of days) {
      const waterSlot = day.slots.find((s: any) => s.slotId === 'water')
      const waterEmpty = waterSlot && (waterSlot.selectedItems?.length ?? 0) === 0 && !waterSlot.customAmount
      if (waterEmpty) {
        // A visible Water item, priced by the grid from the company's water
        // rate (hydrate-rates.ts). It used to be a hidden custom amount of 1
        // that the Water row could neither show nor replace.
        waterSlot.selectedItems = [{ rateId: 'water-standard', name: 'Water Bottles', rateEur: 0, rateNonEur: 0 }]
        waterSlot.customAmount = 0
      }
    }

    // AI FENCE: flag drafts that must be human-reviewed before they can become
    // a deliverable quote — either the whole itinerary was AI-generated, or some
    // custom items carry an AI hint that needs a real, manually-entered price.
    const needsHumanInputCount = days.reduce(
      (n: number, d: any) => n + d.slots.filter((s: any) => s.needsHumanInput).length,
      0
    )
    const needsReview = generationMode === 'generated' || needsHumanInputCount > 0

    return NextResponse.json({
      success: true,
      days,
      metadata: await clientMetadata(aiResult.metadata, text, ownAddresses),
      generationMode,
      needsReview,
      needsHumanInputCount,
      notes,
      // What the customer asked for; the grid checks the quote against it.
      request: reading ? { items: reading.items, airport: asked, startCity: reading.startCity, endCity: reading.endCity } : null,
      reviewReason:
        generationMode === 'generated'
          ? 'AI generated a suggested itinerary — review every line and confirm prices before sending.'
          : needsHumanInputCount > 0
            ? 'Some custom items need a manually-entered price before sending.'
            : undefined,
    })

  } catch (error: any) {
    if (isAiServiceError(error)) return aiServiceFailure(error)
    console.error('Pricing grid parse error:', error)
    return NextResponse.json(
      { success: false, error: error.message || msg('Parse failed') },
      { status: 500 }
    )
  }
}

// ============================================
// Build slot values from AI response
// ============================================
export function buildSlotsFromAI(
  aiSlots: Record<string, any>,
  rateMap: Map<string, { rate: number; rateNonEur: number; label: string; table: string }>
) {
  // The 15 fixed grid slots (matches app/pricing-grid/types SLOT_DEFINITIONS).
  const ALL_SLOT_IDS = [
    'route', 'guide', 'airport_services', 'hotel_services', 'tipping', 'boat_rides', 'other_group',
    'accommodation', 'entrance_fees', 'flights', 'experiences', 'meals', 'water', 'cruise', 'other_pp',
  ]

  const MULTI_SLOTS = new Set(['route', 'airport_services', 'hotel_services', 'tipping', 'boat_rides', 'entrance_fees', 'flights', 'experiences', 'meals'])
  const SINGLE_SLOTS = new Set(['guide', 'accommodation', 'cruise'])
  const CUSTOM_SLOTS = new Set(['water', 'other_group', 'other_pp'])

  // Build a passport-aware SelectedItem from a rate id (matches types SelectedItem).
  const toItem = (id: string) => {
    const info = rateMap.get(id)
    if (!info) return null
    return { rateId: id, name: info.label || '', rateEur: info.rate || 0, rateNonEur: info.rateNonEur || 0 }
  }

  return ALL_SLOT_IDS.map(slotId => {
    const raw = aiSlots[slotId]

    if (CUSTOM_SLOTS.has(slotId)) {
      // AI FENCE (harness Layer 3): never let the model's free-text number
      // become a price. For the catch-all slots (other_group, other_pp) we keep
      // the AI's figure ONLY as a non-binding hint and require a human to enter
      // the real amount. 'water' is left at 0 here and auto-filled downstream
      // with the code constant (€1 pp/day), not the AI's number.
      const aiSuggested = typeof raw === 'number' ? raw : null
      const needsHumanInput = slotId !== 'water' && aiSuggested !== null
      return {
        slotId,
        selectedItems: [],
        customAmount: 0,
        aiSuggested,
        needsHumanInput,
        label: needsHumanInput ? `Needs manual price (AI hint: €${aiSuggested})` : '',
      }
    }

    if (SINGLE_SLOTS.has(slotId)) {
      const id = typeof raw === 'string' ? raw : null
      const item = id ? toItem(id) : null
      return {
        slotId,
        selectedItems: item ? [item] : [],
        customAmount: 0,
        label: item?.name || '',
      }
    }

    if (MULTI_SLOTS.has(slotId)) {
      const ids = Array.isArray(raw) ? raw.filter((id: string) => rateMap.has(id)) : []
      const items = ids.map((id: string) => toItem(id)).filter(Boolean)
      return {
        slotId,
        selectedItems: items,
        customAmount: 0,
        label: items.map((it: any) => it.name).filter(Boolean).join(', '),
      }
    }

    return {
      slotId,
      selectedItems: [],
      customAmount: 0,
      label: '',
    }
  })
}

// ============================================
// Structure-only parse (no rate matching)
// ============================================
/** The newest "I'd like changes" notes of this company's trip plans. Best-effort: none on error. */
async function loadPlanLessons(tenantId: string): Promise<string[]> {
  try {
    const { data } = await createAdminClient().from('trip_plan_sends').select('answer_note')
      .eq('tenant_id', tenantId).eq('answer', 'changes').not('answer_note', 'is', null)
      .order('answered_at', { ascending: false }).limit(40)
    return planLessons((data ?? []).map(r => r.answer_note))
  } catch {
    return []
  }
}

async function handleStructureParse(text: string, pax: number, country: string | null, ownAddresses: () => Promise<OwnAddresses>, lessons: string[] = []) {
  const systemPrompt = `You are a ${regionTravelPhrase(country)} itinerary parser. Extract a structured day-by-day itinerary from the input text WITHOUT matching any rates or prices.

${isEgypt(country) ? EGYPT_GLOSSARY : ''}

${lessonsPrompt(lessons)}

## OUTPUT FORMAT
Return valid JSON only (no markdown, no backticks):
{
  "metadata": {
    "clientName": "string or null",
    "clientEmail": "string or null",
    "clientPhone": "string or null",
    "pax": number or null,
    "startDate": "YYYY-MM-DD or null",
    "passport": "eu or non_eu or null",
    "tourName": "string or null",
    "nationality": "string or null"
  },
  "days": [
    {
      "dayNumber": 1,
      "title": "Descriptive day title",
      "city": "Primary city",
      "description": "What happens this day",
      "services": [
        { "text": "Human-readable service description", "category": "group or per_person" }
      ]
    }
  ]
}

## SERVICE CATEGORIES
Group services (shared cost across all travelers):
- Transport / transfers (airport transfers, intercity drives, day tour transport)
- Guide services
- Airport meet & assist
- Hotel check-in/check-out assistance
- Tipping
- Boat rides (felucca, motorboat)

Per-person services (cost per traveler):
- Accommodation / hotel nights
- Entrance fees to sites and attractions
- Domestic flights
- Experiences and activities
- Meals (breakfast, lunch, dinner)
- Nile Cruise nights
- Sleeping train tickets

## TRANSPORT RULES
A single day often needs MULTIPLE separate transport services. Always list each as a separate service item:
- "airport_transfer" — one-way airport-to-hotel or hotel-to-airport transfer
- "day_tour" — full-day sightseeing transport within a city
- intercity by road — one way and sleeping there; a day trip there and back the same day; or there and back the next day

**Airport transfer and day tour are ALWAYS separate entries, even in the same city on the same day.**

Common patterns (list ALL that apply):
- Arrival day with sightseeing: "Airport transfer from [Airport] to hotel" (group) + "Full-day sightseeing transport in [City]" (group)
- Pure sightseeing day: "Full-day sightseeing transport in [City]" (group)
- Departure day with sightseeing: "Full-day sightseeing transport in [City]" (group) + "Transfer from hotel to [Airport]" (group)
- Departure day (no sightseeing): "Transfer from hotel to [Airport]" (group) only
- Multi-city day via flight (e.g., fly Cairo→Luxor then sightsee):
  * "Transfer from hotel to Cairo Airport" (group)
  * "Airport transfer from Luxor Airport to hotel/sites" (group)
  * "Full-day sightseeing transport in Luxor" (group)
- Intercity by road, sleeping in the new city: "Intercity drop-off from [City A] to [City B]" (group)
- Day trip to another city, back to the same hotel the same day: "Intercity day trip from [Hotel city] to [City B] and back" (group) — the hotel stays in the hotel's city

## RULES
- List every service/activity mentioned or implied for each day as a separate item
- Use clear, descriptive text for each service (e.g. "Airport transfer from Cairo Airport to hotel", "Full-day sightseeing transport in Cairo", "Entrance to Pyramids of Giza", "Full-day Egyptologist guide in Luxor")
- For transport: always list airport transfers and day tour transport as SEPARATE service items
- For accommodation, include the hotel name if mentioned
- For meals, specify the meal type (breakfast, lunch, dinner)
- Include "Water (1 bottle per person)" for each touring day
- For arrival-only days, include airport transfer and accommodation
- For departure days, include hotel checkout and airport transfer
- For cruise days, list the cruise as a service and include any shore excursions
- Extract client metadata from greetings, signatures, or context clues
- tourName should be descriptive (e.g. "Cairo & Luxor Classic") based on itinerary content
- If the text is vague, generate a reasonable suggested itinerary for ${pax} travelers`

  let aiResult: any
  try {
    // createMessageWithRetry already retries 429/529/500/503.
    aiResult = await askForJson(
      systemPrompt,
      `Parse this travel inquiry into a structured day-by-day itinerary (no pricing):\n\n${text}`,
    )
  } catch (error) {
    if (isAiServiceError(error)) return aiServiceFailure(error)
    throw error
  }
  if (!aiResult) {
    return NextResponse.json({
      success: false,
      error: msg('Could not parse itinerary structure from the provided text'),
    }, { status: 422 })
  }

  if (!aiResult || !aiResult.days || aiResult.days.length === 0) {
    return NextResponse.json({
      success: false,
      error: msg('AI could not extract any days from the input'),
    }, { status: 422 })
  }

  const days = aiResult.days.map((aiDay: any, index: number) => ({
    id: crypto.randomUUID(),
    dayNumber: aiDay.dayNumber || index + 1,
    title: aiDay.title || `Day ${index + 1}`,
    city: aiDay.city || '',
    description: aiDay.description || '',
    isExpanded: true,
    services: (aiDay.services || []).map((svc: any) => ({
      id: crypto.randomUUID(),
      text: svc.text || '',
      category: svc.category === 'group' ? 'group' : 'per_person',
    })),
  }))

  return NextResponse.json({
    success: true,
    days,
    metadata: await clientMetadata(aiResult.metadata, text, ownAddresses),
    mode: 'structure',
    lessonsUsed: lessons.length,
  })
}
