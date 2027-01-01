// ============================================
// AUTO-PRICING SERVICE - v4 (Smart Transport)
// File: lib/auto-pricing-service.ts
//
// Holistic B2B pricing engine that processes
// tour_templates.itinerary JSONB day-by-day
//
// Features:
// - PPD (Per Person Double) + Single Supplement model
// - Mixed itineraries (Hotel + Cruise)
// - Tour Leader (+0/+1) support
// - Multi-pax calculation (1-40)
// - Smart transportation selection (duration, pickup area, sights)
// - All service types (accommodation, meals, entrances, transport, guide, airport, hotel services)
//
// v4 Changes:
// - Smart transport type detection (airport, intercity, day_tour)
// - Duration detection (full_day, half_day)
// - Area-based transport matching (east_bank, west_bank, etc.)
// - Special vehicle handling (Horse Carriage for Edfu)
// - Itinerary-level transport overrides
//
// BACKWARD COMPATIBLE:
// - Exports calculateAutoPricing() with same interface as v2/v3
// - New: calculateDayBasedPricing() returns full pricing table
// ============================================

import { isSightseeingCar, shipCoversMessage } from './pricing/ship-sightseeing'
import { createClient } from '@supabase/supabase-js'
import { isDatedTable, validityKey, validityNote } from '@/lib/pricing/expired-prices'
import { loadValidity } from '@/lib/pricing/expired-check'
import { packageConfig } from '@/lib/package-types'
import { normalizeRateRows } from '@/lib/rates/rate-currency'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { getCurrencySymbol } from '@/lib/currency'
import { seasonForDate, computeUplift, type SeasonWindow } from '@/lib/pricing/season-uplift'
import { resolveTravelDateRates } from '@/lib/rates/rate-seasons'
import { nightDate } from '@/lib/rates/night-rates'
import { passportRate, periodRatesForPassport } from '@/lib/rates/passport-rate'
import { resolveEntranceRate } from '@/lib/pricing/entrance-rate'
import { loadAttractionAliasIndex, resolveAttractionAlias } from '@/lib/pricing/attraction-aliases'
import { memoRead, withQueryMemo } from '@/lib/pricing/query-memo'
import { ttlMemo } from '@/lib/ttl-memo'
import {
  collectTicketLegs, rowServesRoute, selectTicketRow,
  groupSleeperTrains, trainForNamedRow,
} from '@/lib/pricing/ticket-legs'
import type { RateSource, PricingHole } from './pricing-types'
import { sortByItineraryFlow } from '@/lib/pricing/breakdown-order'
import { fetchEveryRow } from '@/lib/db/fetch-all-pages'
import { getCatalogScope, catalogOrExpr, type CatalogScope } from '@/lib/catalog-scope'
import { pickCandidate, ambiguityMessage, type Ambiguity } from '@/lib/pricing/candidate-selection'
import { chooseTransportCards, withoutRoadsOut, resolveTransportSuppliers, routeChoiceWarning, suppliersNeedingNames, transportLookupKey, type RouteChoice } from '@/lib/pricing/transport-suppliers'
import { presetTierFor, defaultTierKey, vehicleForPax, slugifyKey, type VehicleBand } from '@/lib/vocabulary'
import { tierLadderForTenant, vehicleBandsForTenant, vocabularyLabelsForTenant, guideGradesForTenant } from '@/lib/vocabulary-server'
import type { VocabularyKind } from '@/lib/vocabulary'
import { getFixedDailyCosts } from '@/lib/fixed-costs'
import { parseDateOnly } from '@/lib/date-utils'
import { msg, type Phrase } from '@/lib/i18n/core'
import { namesSeveralPlaces, severalPlacesReason } from '@/lib/tours/day-city'
import { pickStartingPrice, type TierPrice } from '@/lib/tours/pick-starting-price'
import { priceDayActivity, type ActivityRow } from '@/lib/pricing/day-activity'
import { landPackageCoverage, packageInclusions, packageLineName, packagePricePerPerson, sightCovered, type Coverage, type LandPackageRow } from '@/lib/pricing/land-package'
import { sailsOn, sailingDaysLabel } from '@/lib/rates/cruise-sailing'
import { sightseeingStatement, isDayTourProgramme, SINGLE_DAY_TOUR_TYPES, SIGHTSEEING_NOT_STATED, SIGHTSEEING_HOW_TO_STATE, DAY_TOUR_NO_ATTRACTIONS } from '@/lib/tours/day-sightseeing'
import { wordedAttractionsForDay } from '@/lib/tours/day-attractions'
import { cruiseNightsStated } from '@/lib/rates/cruise-ppd'
import { knownAirportCode, routeAirportCode, legAssistance, legRoute, arrivalDayIndex, departureDayIndex, groundedNeighbour, isInTransit, sanitizeLegPlace, sanitizeLegAssist, type LegAssist } from '@/lib/pricing/flight-leg'
import { pickNamedProperty, namedAmbiguityMessage, type NamedPick, type PropertyRow } from '@/lib/pricing/named-property'
import { sanitizeTransportLines, isIntercityType, type TransportLine } from '@/lib/pricing/transport-lines'
import { carCost, onRequestIn, parsePeoplePrices } from '@/lib/pricing/people-prices'
import { cruiseSailings } from '@/lib/pricing/cruise-package'
import { cruisePort, docksideCruiseStop } from '@/lib/pricing/cruise-stops'
import { pickCruiseDayRoute, type RoutePick } from '@/lib/pricing/cruise-day-route'
import { narrowCruiseCandidates } from '@/lib/rates/cruise-candidates'
import { guideLanguageKey, pickGuideRateRow, rateSpeaks, type GuideRateRow } from '@/lib/guides/guide-language'
import { roadShapeAt, type RoadShape } from '@/lib/pricing/road-trips'
import { dayTripFrom } from '@/lib/pricing/day-trip'
import { noSinglePriceText } from '@/lib/pricing/single-price'
import { driversFor, tipLinesForTour, tipTotals, type TippingRow, type DayOccasions, type TipLine } from '@/lib/pricing/tipping'
import { chooseEntranceFee, ambiguousFeeMessage } from '@/lib/pricing/entrance-fee-match'
// The shared multi-pax rate-sheet primitive — the ONE engine both the pricing
// grid and this service feed. See lib/pricing/pax-range.ts and STEP 10 below.
import { markupAdjustment, type MarkupByType, type MarkupType } from '@/lib/pricing/markup'
import { houseMarkup } from '@/lib/pricing/house-markup'
import { priceAcrossPax } from '@/lib/pricing/pax-range'
import { ANY_ZONE, isNonDefaultZone, zoneLabel, type CityZone } from '@/lib/rates/city-zones'
import { chooseCardForSights, chooseNamedCard, pickupZoneFor } from '@/lib/pricing/transport-zone'
import { nearby as nearbyCity } from '@/lib/maps/travel'
import { rateServesMeal } from '@/lib/meals/meal-rate-meals'
import { priceByBasis, toPricingBasis, unitsFor, type PricingBasis } from '@/lib/pricing/pricing-basis'

// Lazy-initialized Supabase admin client (avoids build-time errors)
let _supabaseAdmin: ReturnType<typeof createClient> | null = null

function getSupabaseAdmin() {
  if (!_supabaseAdmin) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      throw new Error('NEXT_PUBLIC_SUPABASE_URL is not set')
    }
    _supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }
  return _supabaseAdmin
}

// ============================================
// TYPES
// ============================================

/** A key from the tenant's tier vocabulary (Settings → Your vocabulary); the
 *  four preset words are the Egypt default. Where the engine needs a notion of
 *  low / mid / high it maps the tenant's ladder onto the preset by POSITION
 *  (lib/vocabulary: presetTierFor). */
export type ServiceTier = string
export type AccommodationType = 'hotel' | 'cruise' | 'none'
/** What a day does about a meal — and what the engine does with it:
 *    included  in the hotel/cruise rate (board basis); no separate line.
 *    external  the operator takes them to a restaurant; priced per pax from
 *              meal rates. ANY meal — a restaurant breakfast is real (guests
 *              who land before check-in and cannot yet visit anything).
 *    none      not provided; the customer's own arrangement.
 *  'external' is therefore a COST, not "own expense" — that is 'none'.
 *  The rule the builder enforces: every meal on every day is STATED as one
 *  of these. An unstated meal is a badly written itinerary, not a 'none'. */
export type MealStatus = 'included' | 'external' | 'none'
export type MealKind = 'breakfast' | 'lunch' | 'dinner'
export const MEAL_KINDS: readonly MealKind[] = ['breakfast', 'lunch', 'dinner']

// Transport service types (normalized)
// The keys the RATES actually carry, which are the keys of the
// transport_service_type vocabulary. Three of the old names existed nowhere in
// the data — 'intercity_transfer' (the rows are intercity_dropoff /
// intercity_day_trip / intercity_overnight, 939 of them), 'dinner_transfer'
// (outside_dinner) and 'sound_light_transfer' (sound_light) — and the lookup
// keys embed the service type, including the approximate fallbacks. So every
// road transfer BETWEEN CITIES priced at nothing and became a hole, on every
// programme, and dinner and sound & light transfers did the same.
//
// The trip shape the sibling app added a column for (one_way /
// same_day_return / overnight_return) is already here, in these keys:
// drop-off, day trip, overnight.
export type TransportServiceType =
  | 'airport_transfer'
  | 'city_transfer'
  | 'transfer_within_city'
  | 'day_tour'
  | 'half_day'
  | 'long_day_tour'
  | 'multi_day'
  | 'outside_dinner'
  | 'sound_light'
  | 'intercity_dropoff'
  | 'intercity_day_trip'
  | 'intercity_overnight'

/** The intercity family: a road journey between two cities, by trip shape. */
export const INTERCITY_SERVICE_TYPES: readonly TransportServiceType[] = [
  'intercity_dropoff',
  'intercity_day_trip',
  'intercity_overnight',
]

const isIntercity = (t: string): boolean =>
  (INTERCITY_SERVICE_TYPES as readonly string[]).includes(t)

export type TransportDuration = 'full_day' | 'half_day' | 'one_way'

// Enhanced Itinerary Day Structure
export interface ItineraryDay {
  day: number
  title: string
  description?: string
  city: string
  accommodation_type: AccommodationType
  meals: {
    breakfast: MealStatus
    lunch: MealStatus
    dinner: MealStatus
  }
  attractions: string[]
  /** Explicit entrance_fees ids picked on the day editor (A-item 13). When
   *  present they WIN and silence the free-text `attractions` wording —
   *  an id is a decision, wording is a guess. */
  attraction_ids?: string[]
  /** The pickup area of the day's transport (a zone key, migration 469) when
   *  the day has no hotel there to say it — a cruise day, a quote with no
   *  hotel (docs/transport-zones/PLAN.md D9). Absent = from the hotel. */
  pickup_zone?: string | null
  /** The car card this day uses, by its route name ("Hotel → Town Tour →
   *  Hotel"), for a day whose sights cannot pick it (a car & guide day lists
   *  none). Wins over the sights when that lookup has a card of that name;
   *  absent or unknown = the sights choose, exactly as before. */
  transport_card?: string
  /** Activities the operator added on this day (the motorboat at Philae, a
   *  felucca) — activity_rates ids, priced from the catalogue by each row's
   *  own model. Skipped on a cruise day, where they ride in the cruise
   *  sightseeing package. Absent = none, exactly as before. */
  activity_ids?: string[]
  /** A LAND PACKAGE starts on this day (migration 462, lib/pricing/land-package):
   *  priced once per person and covering this day and the next ones; on those
   *  days what it includes is not charged again. Absent = none. */
  land_package_id?: string
  /** Set on a package's last day: the package drives the group back to this
   *  city, so the NEXT day is no road move from here. */
  ends_in_city?: string
  /** How this day travels (B-item 2). Absent = road, exactly as before.
   *  flight/train legs run PREVIOUS day's city → this day's city; a
   *  sleeping train runs THIS day's city → the NEXT day's (board tonight,
   *  wake there) and forces no hotel bed that night — the ticket IS the
   *  bed. */
  transport_type?: 'flight' | 'train' | 'sleeping_train'
  /** The EXACT ticket row when several serve the route; named rows win. */
  transport_rate_id?: string
  /** The leg's own route when it is not "yesterday's city → today's" — a
   *  connection on the arrival day (lib/pricing/flight-leg.ts). */
  leg_from?: string
  leg_to?: string
  /** Airport assistance at each end of a flight leg; absent = the day's
   *  default (on for an arrival-day connection, off otherwise). */
  leg_assist?: LegAssist
  /** The whole day is spent IN THE AIR (the overnight flight out): nothing is
   *  sold on it, and the arrival belongs to the next day on the ground. */
  in_transit?: boolean
  /** The operator's own transport for the day (lib/pricing/transport-lines):
   *  present = exactly these lines, nothing derived; absent = the rules. */
  transport_lines?: TransportLine[]
  /** Road beside a ticket (sibling #447). Absent = as always: a road day has
   *  its vehicle, a ticket day has its ticket and nothing more. true on a
   *  ticket day adds the transfers at each end (airport / station); false on
   *  a road day means no vehicle that day. */
  road_transfers?: boolean
  /** The property this night is spent at, chosen per tier: the same programme
   *  is sold at several tiers and each has its own hotel. The value is the
   *  rate row's id, which the engine PINS to — a chosen property that is
   *  switched off or deleted becomes a hole, never a silent substitution by
   *  whatever else happens to be in that city. Absent = the engine picks, as
   *  it always has. */
  property_by_tier?: Record<string, string>
  /** A DAY TRIP (lib/pricing/day-trip): the city the party goes to and comes
   *  back from the same day. `city` is then where it is STAYING — the hotel,
   *  the road moves before and after — and the vehicle is the Intercity Day
   *  Trip from `city` to here. Absent = an ordinary day. */
  day_trip_to?: string
  /** A transfer to somewhere else in town that is NOT sightseeing: the sound &
   *  light show, the market in Luxor or Aswan, an evening out. A day tour is
   *  the sightseeing; this is the getting there and back (operator,
   *  2026-09-18). It sits on the DAY rather than in `services` because an
   *  explicit services object REPLACES the defaults, so a flag in there would
   *  silently drop the airport and hotel ones. */
  city_transfer?: boolean
  /** How long the sightseeing runs, which is how the transport is priced:
   *  half day is 4 hours, a day tour 8, a long day tour 12 (operator,
   *  2026-09-18). The LENGTH is the service type, not the `duration` column —
   *  that column is NULL on all 2,040 production rows. Absent = a day tour,
   *  exactly as before. */
  sightseeing_length?: 'half_day' | 'day_tour' | 'long_day_tour'
  /** The day STORES nothing the engine prices from — no city, no services, no
   *  attractions, no night — and its title gave the engine nothing to ask for
   *  either. Such a day is prose: it costs nothing to "price", so it used to
   *  count as fully priced. See the hole in calculateDayBasedPricing. */
  unstated?: boolean
  /** The day says NOTHING about sightseeing — no attractions, no services
   *  block, no "no guided sightseeing". lib/tours/day-sightseeing.ts. */
  sightseeingUnstated?: boolean
  dayTourWithoutAttractions?: boolean
  services: {
    airport_arrival: boolean
    airport_departure: boolean
    hotel_checkin: boolean
    hotel_checkout: boolean
    guide_required: boolean
    // ---- Service levels (optional) ----
    // The booleans say WHETHER a service is wanted; these say WHICH LEVEL.
    // Both rate tables carry levels the itinerary had no way to ask for — 7
    // rows in hotel_staff_rates (full_service, concierge) and 14 in
    // airport_staff_rates (customs_assist, full_service, vip_service) were
    // priced and permanently unreachable.
    //
    // Optional, and each falls back to the level that has always been charged,
    // so every existing itinerary prices exactly as before.
    /** Defaults to 'meet_greet'. Applies to both arrival and departure. */
    airport_service_level?: AirportServiceType
    /** Defaults to 'checkin_assist'. */
    hotel_checkin_level?: HotelServiceType
    /** Defaults to 'porter'. */
    hotel_checkout_level?: HotelServiceType
    /** Boarding the ship / leaving it — priced from the hotel check-in and
     *  check-out assistance rates. Derived from the nights (first night
     *  aboard, first day ashore) when not stated; a stated value wins. */
    cruise_embark?: boolean
    cruise_disembark?: boolean
  }
  // NEW: Transport overrides (optional)
  transport?: {
    service_type?: TransportServiceType
    duration?: TransportDuration
    vehicle_type?: string // e.g., 'Horse Carriage' for Edfu
  }
}

// Pricing parameters
export interface DayPricingParams {
  templateId: string
  /** What the customer is buying (lib/package-types.ts). Templates carry no
   *  package column yet, so callers usually omit this — full-package, the
   *  historical assumption. */
  packageType?: string
  /** Whose rates to price from. Scopes every rate lookup to this tenant's
   * rows (merged with the global catalog when the tenant's
   * use_global_catalog flag is on — see lib/catalog-scope.ts). */
  tenantId: string
  tier: ServiceTier
  isEurPassport: boolean
  language?: string
  travelDate?: string
  marginPercent?: number
  /** Types of service with a markup of their own (lib/pricing/markup); the
   *  rest, and every type when absent, sell at marginPercent. */
  markupByType?: MarkupByType | null
  // ---- Guide grades + the throughout guide (B-item 1) ----
  /** A key from the agency's Guide grades vocabulary. Absent = its first
   *  active grade, which keeps the historical roster fallback; any other
   *  grade must match a real guide_rates row — hole, never a guess. */
  guideGrade?: GuideGrade
  /** 'spot' (default, historical: per-city guide on sightseeing days) or
   *  'throughout' (+1: one guide travels day 1 → end — a fee every day, a
   *  bed each night at the property's period guide rate, meals at group
   *  rates for small parties). He is never counted when a vehicle is chosen. */
  guideMode?: GuideMode
  /** The pax count the quote is FOR. Used only by the throughout guide's
   *  meal rule (guide eats at group rates when the party is ≤ 3); the
   *  multi-pax sheet keeps the line at all counts — a documented
   *  approximation, exactly as in the sibling. */
  requestedPax?: number
  /** Land-only price: the travellers' flight fares are left out (each flight
   *  is listed at 0, marked `excluded`). Everything on the ground stays in —
   *  airport assistance at either end, transfers, the guide. A throughout
   *  guide's own flight seat is the agency's staff cost and stays in too.
   *  The public rate asks for this when the company's setting says so
   *  (tenants.public_rate_excludes_flights). */
  flightsNotIncluded?: boolean
}

/** How to report a calculation; nothing here changes a figure. */
export interface DayPricingReport {
  /** Also return which rate row each line was priced from (lineSources) and
   *  the gaps of the requested group alone (groupHoles). Absent = the result
   *  is exactly as before. Used by lib/agents/rate-lines.ts. */
  traceSources?: boolean
}

/** The rate row a line was priced from. */
export interface LineSource {
  table: 'entrance_fees' | 'guide_rates' | 'transportation_rates' | 'meal_rates' | 'tipping_rates'
    | 'activity_rates' | 'airport_staff_rates' | 'hotel_staff_rates'
  id: string
  /** How many times the row is charged on the line (two transfers' tips). */
  times: number
}

// Any key of the agency's Guide grades vocabulary. It was 'egyptologist' |
// 'senior', so a grade an agency added could be saved on a rate but never
// quoted, and a non-Egypt agency's first grade was a word it does not use.
export type GuideGrade = string
export type GuideMode = 'spot' | 'throughout'
/** The grade when the agency's vocabulary has none (guideGradesForTenant). */
export const DEFAULT_GUIDE_GRADE: GuideGrade = 'egyptologist'
/** The party size at and below which the throughout guide eats at group rates. */
export const GUIDE_MEALS_MAX_PAX = 3

// Single pax calculation result
export interface PaxPricingResult {
  numPax: number
  withoutLeader: {
    totalCost: number
    marginAmount: number
    sellingPrice: number
    pricePerPerson: number
    /** No vehicle for this many on some route (lib/pricing/pax-range). */
    onRequest?: true
  }
  withLeader: {
    totalCost: number
    tourLeaderCost: number
    marginAmount: number
    sellingPrice: number
    pricePerPerson: number
    onRequest?: true
  }
}

// Service line item
export interface PricedService {
  id: string
  dayNumber: number
  serviceType: string
  serviceName: string
  quantity: number
  quantityMode: 'fixed' | 'per_pax' | 'per_room' | 'per_day'
  unitCost: number
  lineTotal: number
  rateSource: string
  isPerPax: boolean  // true = scales with pax, false = fixed cost
  isOptional: boolean  // true = optional add-on service
  notes?: string
  /** No usable rate: the line is listed in its day at 0 so the operator can
   *  see WHAT is missing and WHERE, instead of reading a separate list of
   *  holes and matching it back to the programme by hand. Totals are
   *  unaffected — an unpriced line adds nothing. */
  unpriced?: boolean
  /** Already paid for inside another line (breakfast in the hotel rate). */
  included?: boolean
  /** Not part of this price at all: a flight in a land-only price
   *  (flightsNotIncluded). Listed at 0 so the day still shows the flight. */
  excluded?: boolean
  /** The operator-facing reason for an unpriced or included line. */
  issue?: string
  /** The price is used outside its dates (lib/pricing/expired-prices). */
  expired?: { key: string; note: string }
  /** A hotel or ship the customer stays on, by name — for pages that show
   *  where a tour sleeps (Publish) without parsing serviceName. */
  property?: { kind: 'hotel' | 'cruise'; name: string; city?: string }
}

// Complete pricing result
export interface DayPricingResult {
  success: boolean
  templateId: string
  templateName: string
  tier: ServiceTier
  totalDays: number

  // Accommodation breakdown
  hotelNights: number
  cruiseNights: number

  // Single supplement (one number for whole tour)
  singleSupplement: number

  // Triple reduction (one number for whole tour) - PPD model
  tripleReduction: number

  // Services detail (for 2 pax reference)
  services: PricedService[]

  // Multi-pax pricing table
  paxPricing: PaxPricingResult[]

  // Correctness (harness Layer 1): a price is deliverable ONLY when complete.
  // complete === true  ⇔  holes.length === 0 (every component traced to a real
  // exact DB rate). When false, the numbers in paxPricing are partial and must
  // NOT be sent to a customer — resolve the holes first.
  complete: boolean
  holes: PricingHole[]

  // Metadata
  currency: string
  marginPercent: number
  warnings: string[]

  /** Only with traceSources: the rate row behind each line, by line id. A
   *  line with no entry (a hotel night, a ticket, water) is not traced. */
  lineSources?: Map<string, LineSource>
  /** Only with traceSources: the holes found pricing the LINES, i.e. for the
   *  requested group — not those of other sizes on the rate sheet. */
  groupHoles?: PricingHole[]
}

// Transport rate from database
interface TransportRate {
  id: string
  service_code: string
  service_type: string
  vehicle_type: string
  city: string | null
  origin_city: string | null
  destination_city: string | null
  duration: string | null
  route_name: string | null
  base_rate_eur: number
  base_rate_non_eur: number
  capacity_min: number | null
  capacity_max: number | null
  is_active: boolean
  /** The transport company (migration 355); several may price one route (460). */
  supplier_id?: string | null
  is_preferred?: boolean | null
  /** The card's pickup area within its city (migration 471). Normalised in
   *  the cache: the city's default area reads as null. */
  zone?: string | null
  /** The sights a sightseeing card covers (migration 471). */
  covers_sights?: string[] | null
  /** A jeep: the whole car's price with 1 person, 2, 3 … (migration 566). */
  people_prices?: unknown
  /** Used only when a day asks for it; stamped from the agency's vehicle list. */
  on_request?: boolean
  /** Set when several companies price this journey and none (or several) is
   *  starred — a lookup landing here is a hole, not a price. */
  ambiguity?: Ambiguity
}

// ============================================
// CONSTANTS
// ============================================

// Generate pax counts 1-40 (supports solo travelers through large groups)
export const PAX_COUNTS = Array.from({ length: 40 }, (_, i) => i + 1)

// Vehicle capacity tiers
export const VEHICLE_CAPACITY: Record<string, { min: number; max: number }> = {
  'Sedan': { min: 1, max: 2 },
  'Minivan': { min: 3, max: 7 },
  'Van': { min: 8, max: 14 },
  'Minibus': { min: 15, max: 20 },
  'Bus': { min: 21, max: 45 },
  'Horse Carriage': { min: 1, max: 4 }  // Special for Edfu
}

/** A vehicle key from the tenant's vocabulary ('sedan'); the built-in names
 *  above are the Egypt default. Matching is by slug, so 'Sedan' and 'sedan'
 *  are one vehicle. */
export type VehicleType = string


/** Vehicle types compare as slugs: a row saying 'Sedan' and a vocabulary key
 *  'sedan' are the same vehicle. */
const vehicleKey = (v: unknown) => slugifyKey(String(v ?? ''))

// The tenant's tier ladder and vehicle bands (Settings → Your vocabulary),
// memoised for a minute — a pricing run asks for them several times, and the
// tiers now ask together, so the memo holds the in-flight read rather than
// only the answer (lib/ttl-memo.ts).
const VOCAB_TTL_MS = 60_000
const ladderMemo = ttlMemo<string[]>(VOCAB_TTL_MS)
const vehicleMemo = ttlMemo<VehicleBand[]>(VOCAB_TTL_MS)
const labelMemo = ttlMemo<Map<string, string>>(VOCAB_TTL_MS)
type VocabClient = Parameters<typeof tierLadderForTenant>[0]

async function tenantTierLadder(tenantId: string): Promise<string[]> {
  return ladderMemo(tenantId, () =>
    tierLadderForTenant(getSupabaseAdmin() as unknown as VocabClient, tenantId))
}

async function tenantVehicleBands(tenantId: string): Promise<VehicleBand[]> {
  return vehicleMemo(tenantId, () =>
    vehicleBandsForTenant(getSupabaseAdmin() as unknown as VocabClient, tenantId))
}

/** The agency's word for a stored key of `kind`, for service names and
 *  hole messages ("Train ENR First Class", not "Train ENR first_class").
 *  A key the vocabulary does not know reads as itself. */
async function tenantVocabularyLabels(tenantId: string, kind: VocabularyKind): Promise<Map<string, string>> {
  return labelMemo(`${tenantId}:${kind}`, () =>
    vocabularyLabelsForTenant(getSupabaseAdmin() as unknown as VocabClient, tenantId, kind))
}

async function tenantVocabularyLabeller(tenantId: string, kind: VocabularyKind): Promise<(key: string | null | undefined) => string> {
  const labels = await tenantVocabularyLabels(tenantId, kind)
  return key => (key ? (labels.get(key) ?? key) : '')
}

/** Test seam: forget memoised vocabularies. */
export function clearVocabularyMemo() { ladderMemo.clear(); vehicleMemo.clear(); labelMemo.clear() }

// NOTE: DEFAULT_RATES (hardcoded per-tier fallback prices) was REMOVED in the
// pricing harness (Layer 1). Per policy — "never fabricate or invent rates" —
// a missing or fuzzy-matched rate now produces a PricingHole and marks the
// result `complete: false`, instead of silently substituting a guessed number.
// See docs/PRICING-HARNESS-PLAN.md.

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Get vehicle type based on pax count (including tour leader if applicable)
 */
export function getVehicleTypeByPax(totalPax: number, city?: string, bands?: VehicleBand[]): VehicleType {
  // The tenant's own vehicles, when it has defined their passenger bands.
  if (bands && bands.length > 0) {
    const key = vehicleForPax(bands, totalPax)
    if (key) return key
  }

  if (totalPax <= 2) return 'Sedan'
  if (totalPax <= 7) return 'Minivan'
  if (totalPax <= 14) return 'Van'
  if (totalPax <= 20) return 'Minibus'
  return 'Bus'
}

/**
 * Get airport code from city name, or null when the city has no airport on
 * file. It used to return 'CAI' for anything it did not recognise, so a
 * "Marsa Alam" or misspelled arrival day was priced at CAIRO's meet & greet
 * rate, with rateSource 'airport_staff_rates' and no hole — a wrong price a
 * client could be sent. Callers record a hole instead.
 */
export function getAirportCode(city: string): string | null {
  // One map, in the client-safe module the day editor reads too.
  return knownAirportCode(city)
}

/**
 * Map tier to hotel category for hotel_staff_rates
 */
export function getTierCategory(tier: ServiceTier, ladder?: readonly string[]): string {
  const preset = ladder ? presetTierFor(ladder, tier) : tier
  if (preset === 'budget') return 'budget'
  if (preset === 'luxury') return 'luxury'
  return 'standard'  // standard and deluxe both map to standard
}

/**
 * Detect duration from number of attractions
 */
export function detectDurationFromAttractions(attractions: string[]): TransportDuration {
  if (!attractions || attractions.length === 0) return 'half_day'
  if (attractions.length >= 3) return 'full_day'
  return 'half_day'
}

/**
 * Determine transport requirements for a day
 */
export function determineTransportNeeds(
  day: ItineraryDay,
  previousDay: ItineraryDay | null,
  nextDay: ItineraryDay | null,
  /** The road move's shape read from the whole programme (lib/pricing/road-trips):
   *  an overnight return is asked for as one, at its own rate. */
  roadShape?: RoadShape | null
): {
  serviceType: TransportServiceType
  duration: TransportDuration
  useSpecialVehicle: boolean
  specialVehicleType?: VehicleType
  /** The road the vehicle runs when it is not "yesterday's city → today's":
   *  a day trip's stay → sightseeing city. */
  originCity?: string
  destinationCity?: string
} {
  // Check for explicit overrides first
  if (day.transport?.service_type) {
    return {
      serviceType: day.transport.service_type,
      duration: day.transport.duration || 'full_day',
      useSpecialVehicle: !!day.transport.vehicle_type,
      specialVehicleType: day.transport.vehicle_type as VehicleType
    }
  }

  const cityLower = day.city.toLowerCase()

  // No city forces a vehicle: Edfu's horse carriage is an activity the
  // operator adds (Rates → Activities), not the day's transport (2026-12-05).
  const useSpecialVehicle = false
  const specialVehicleType: VehicleType | undefined = undefined

  // Airport arrival
  if (day.services.airport_arrival) {
    return {
      serviceType: 'airport_transfer',
      duration: 'one_way',
      useSpecialVehicle: false
    }
  }

  // Airport departure
  if (day.services.airport_departure) {
    return {
      serviceType: 'airport_transfer',
      duration: 'one_way',
      useSpecialVehicle: false
    }
  }

  // A day trip (lib/pricing/day-trip): out from where the party stays to the
  // sightseeing city and back the same day — the agency's "Intercity Day
  // Trip", priced on that road. Whatever city the day before was in, the
  // party is based here tonight, so it is not a road move.
  if (day.day_trip_to) {
    return {
      serviceType: 'intercity_day_trip',
      duration: 'full_day',
      useSpecialVehicle: false,
      originCity: day.city,
      destinationCity: day.day_trip_to,
    }
  }

  // Intercity transfer (city changed from previous day, and not a cruise).
  // NOT for a day that arrived by TICKET — its own flight or train, or last
  // night's sleeper: the ticket made the journey, and a road drop-off on top
  // of it was a second charge for the same move (found on a flight day and a
  // sleeper morning that had sightseeing; sibling #447). Such a day is a
  // sightseeing day in the city it arrived in.
  // A land package that drove the group back (ends_in_city) leaves it there:
  // the day after is no road move from the package's own city.
  if (previousDay && 
      (previousDay.ends_in_city ?? previousDay.city).toLowerCase() !== cityLower &&
      !day.transport_type &&
      previousDay.transport_type !== 'sleeping_train' &&
      day.accommodation_type !== 'cruise' &&
      previousDay.accommodation_type !== 'cruise' &&
      roadShape?.kind !== 'return_included') {
    return {
      // Moving to another city and sleeping there is a one-way journey: the
      // agency's "Intercity Drop-off" — unless the programme comes BACK the
      // next day, which is the agency's "Intercity Overnight", priced once
      // (sibling #462). A same-day return is a day tour, not a city change.
      serviceType: roadShape?.kind === 'overnight_return' ? 'intercity_overnight' : 'intercity_dropoff',
      duration: 'one_way',
      useSpecialVehicle: false
    }
  }

  // Regular sightseeing day
  const hasAttractions = day.attractions && day.attractions.length > 0
  const guideRequired = day.services.guide_required

  if (hasAttractions || guideRequired) {
    const duration = detectDurationFromAttractions(day.attractions)

    return {
      // Four hours, eight, or twelve: the agency prices those as different
      // routes, so the length is the service type.
      serviceType: day.sightseeing_length ?? 'day_tour',
      duration,
      useSpecialVehicle,
      specialVehicleType
    }
  }

  // Default: day tour full day
  return {
    serviceType: 'day_tour',
    duration: 'full_day',
    useSpecialVehicle,
    specialVehicleType
  }
}

/**
 * Parse itinerary JSONB - handles both old and new formats
 */
export function parseItinerary(itineraryData: any, opts?: {
  /** What the customer is buying. Gates the DEFAULT service flags below the
   *  same way the grid's completeness mask does (lib/package-types.ts): a
   *  product with no airport transfers must not default them onto days, and
   *  a product with no accommodation has no hotel check-ins to price.
   *  EXPLICIT day.services always win — same precedence as the grid.
   *  Omitted = hotels and airport transfers (Land Package), the
   *  engine's historical assumption. */
  packageType?: string
  /** A DAY TOUR (operator, 2026-09-21): "Overnight at a certain city is used
   *  only in packages, but day tours do not require overnight or stays to be
   *  priced. However, days which include guiding, entrance fees,
   *  transportation, meals and tipping should be calculated correctly, not
   *  ignored." So on a day tour every day IS a sightseeing day — guide,
   *  vehicle and tips are asked for whether or not anybody named an
   *  attraction — and there is never a night, whatever the day says. */
  dayTour?: boolean
  /** The attractions picked on the TOUR ("Main Attractions"). Only a one-day
   *  tour's day takes them, and only when it names none of its own. */
  tourAttractions?: unknown
}): ItineraryDay[] {
  if (!itineraryData || !Array.isArray(itineraryData)) {
    return []
  }

  // The first and last day ON THE GROUND. The defaults a day gets from its
  // POSITION — the arrival transfer and meet & greet, the hotel check-in, the
  // departure — belong to those, not to a day spent in the air before them.
  const firstGrounded = arrivalDayIndex(itineraryData)
  const lastGrounded = departureDayIndex(itineraryData)

  return itineraryData.map((day: any, index: number) => {
    // IN THE AIR (sibling #456). The overnight flight out is a day of the
    // programme — the traveller's Day 1 — and nothing on it is sold: no bed, no
    // vehicle, no guide, no meal, no airport help. The operator SAYS so in the
    // day editor; it wins over a city or attractions left on the day, because
    // that is exactly what was being priced (a Cairo hotel, an airport
    // transfer and a meet & greet for a night spent over the Mediterranean).
    if (isInTransit(day)) {
      return {
        day: day.day || index + 1,
        title: day.title || `Day ${index + 1}`,
        description: day.description || '',
        in_transit: true,
        unstated: false,
        sightseeingUnstated: false,
        dayTourWithoutAttractions: false,
        city: '',
        accommodation_type: 'none' as AccommodationType,
        meals: { breakfast: 'none' as MealStatus, lunch: 'none' as MealStatus, dinner: 'none' as MealStatus },
        attractions: [],
        attraction_ids: [],
        activity_ids: [],
        transport_type: undefined,
        transport_rate_id: undefined,
        city_transfer: false,
        sightseeing_length: undefined,
        property_by_tier: undefined,
        services: { airport_arrival: false, airport_departure: false, hotel_checkin: false, hotel_checkout: false, guide_required: false },
        transport: undefined,
      }
    }

    // Handle old format (simple meals array)
    let meals = {
      breakfast: 'none' as MealStatus,
      lunch: 'none' as MealStatus,
      dinner: 'none' as MealStatus
    }

    if (day.meals) {
      if (Array.isArray(day.meals)) {
        // Old format: ["Breakfast", "Lunch", "Dinner"] — a LIST of the meals
        // the day has. Every one was read as 'included' (already paid for in
        // the hotel), so a restaurant lunch or dinner was never charged and no
        // hole was recorded: the meal was given away. The only writer of this
        // shape (app/api/b2b/create-template-from-itinerary) listed lunch or
        // dinner exactly when the itinerary had a MEAL SERVICE that day, which
        // is a restaurant meal = 'external' (priced by the engine). Breakfast
        // is the hotel's, as it always was.
        const mealArray = day.meals.map((m: string) => String(m).toLowerCase())
        meals.breakfast = mealArray.includes('breakfast') ? 'included' : 'none'
        meals.lunch = mealArray.includes('lunch') ? 'external' : 'none'
        meals.dinner = mealArray.includes('dinner') ? 'external' : 'none'
      } else {
        // New format: { breakfast: 'included', lunch: 'external', dinner: 'none' }
        meals = {
          breakfast: day.meals.breakfast || 'none',
          lunch: day.meals.lunch || 'none',
          dinner: day.meals.dinner || 'none'
        }
      }
    }

    // Handle services - default based on day position
    const isFirstDay = index === firstGrounded
    const isLastDay = index === lastGrounded
    // What the day SAYS about sightseeing, read from what is stored — before
    // any wording is consulted. "No guided sightseeing" is a decision, so a
    // word in the title ("…Valley…") must not earn the day a guide anyway.
    const statement = sightseeingStatement(day)
    const saysNoSightseeing = day.sightseeing === 'none'
    const isDayTour = opts?.dayTour === true
    // Only what the day STORES. Until 2026-09-21 a word in the title —
    // "temple", "pyramid", "museum", "valley", "tomb" — earned the day a guide,
    // and the title was then searched for twenty sight names to charge entrance
    // fees for (below). A title is marketing wording, not a list of tickets:
    // "Birth of the Pyramid" bought a Giza ticket on a Saqqara day, any title
    // containing the letters "gem" bought the Grand Egyptian Museum, and two
    // live Sawa day tours that name NO attraction escaped the "names no
    // attractions" gap because their titles happened to say Abu Simbel and
    // Kom Ombo. Same doctrine as the cruise night and the city: refuse to guess.
    const namesAttractions =
      (Array.isArray(day.attractions) && day.attractions.some((a: unknown) => typeof a === 'string' && a.trim() !== '')) ||
      (Array.isArray(day.attraction_ids) && day.attraction_ids.some((v: unknown) => typeof v === 'string' && v.length > 0))
    const hasAttractions = !saysNoSightseeing && namesAttractions

    // The defaults describe a FULL PACKAGE, so they are gated on what the
    // product actually includes. Two latent bugs lived here: a SINGLE-day
    // template with no explicit services defaulted airport arrival AND
    // departure AND hotel check-in AND check-out onto its one day — a day
    // tour priced like a whole package — and no product ever escaped the
    // full-package assumption. Explicit day.services still win.
    const pkgIncludes = packageConfig(opts?.packageType).includes
    const isSingleDay = itineraryData.length === 1

    // On a day tour the guide is not something a day has to ask for: it is
    // what a day tour is. This beats a services block that says `false`, which
    // on production is a blank cell in a days sheet (every bool imports as
    // false), not a decision — 9 of Travel2Egypt's day tours carry one. Only
    // the editor's explicit "No guided sightseeing" switches it off.
    const dayTourGuide = isDayTour && !saysNoSightseeing
    const baseServices = day.services || {
      airport_arrival: pkgIncludes.airportTransfers && isFirstDay,
      airport_departure: pkgIncludes.airportTransfers && isLastDay,
      // A single-day trip has no overnight, so there is no hotel to check
      // into whatever the package says — day-use is an explicit flag.
      hotel_checkin: pkgIncludes.accommodation && !isSingleDay && isFirstDay,
      hotel_checkout: pkgIncludes.accommodation && !isSingleDay && isLastDay,
      guide_required: hasAttractions
    }
    const services = dayTourGuide && !baseServices.guide_required
      ? { ...baseServices, guide_required: true }
      : baseServices
    // A stated boarding / leaving tick rides on the services block; anything
    // that is not a boolean is "not stated" and is derived from the nights.
    for (const k of ['cruise_embark', 'cruise_disembark'] as const) {
      const v = (day.services ?? {})[k]
      if (typeof v === 'boolean') services[k] = v
    }

    // The attractions the day names — and no others (see above). One
    // exception that is not a guess: a ONE-day tour whose day names none is
    // priced for the attractions picked on the TOUR (lib/tours/day-attractions).
    const attractions: string[] = wordedAttractionsForDay(day, itineraryData.length, opts?.tourAttractions)

    // Explicit entrance-fee ids from the day editor (A-item 13).
    const attraction_ids: string[] = Array.isArray(day.attraction_ids)
      ? day.attraction_ids.filter((v: unknown): v is string => typeof v === 'string' && v.length > 0)
      : []

    // Activities the operator added on this day (the motorboat at Philae).
    const activity_ids: string[] = Array.isArray(day.activity_ids)
      ? day.activity_ids.filter((v: unknown): v is string => typeof v === 'string' && v.length > 0)
      : []

    // A land package starting on this day (migration 462).
    const land_package_id = typeof day.land_package_id === 'string' && day.land_package_id ? day.land_package_id : undefined

    // Travel mode (B-item 2). Unknown values read as road — never a guess.
    const transport_type =
      day.transport_type === 'flight' || day.transport_type === 'train' || day.transport_type === 'sleeping_train'
        ? day.transport_type
        : undefined
    const transport_rate_id =
      typeof day.transport_rate_id === 'string' && day.transport_rate_id.length > 0
        ? day.transport_rate_id
        : undefined

    // Nothing stored AND nothing the wording could be read for. Meals do not
    // count: a lunch is not what a day of a tour costs.
    const storesNothing =
      !day.city && !day.services && !day.accommodation_type && !transport_type &&
      day.city_transfer !== true && attraction_ids.length === 0 &&
      !(Array.isArray(day.attractions) && day.attractions.length > 0)
    // The airport and hotel defaults above come from the day's POSITION in the
    // tour, not from anything it says, so they do not make it a stated day.
    const asksForNothing = attractions.length === 0 && !hasAttractions

    // A day trip is filed under where the party STAYS; the sightseeing city
    // rides beside it (lib/pricing/day-trip).
    const tripFrom = dayTripFrom({ ...day, transport_type })
    const dayCity = day.city || inferCityFromTitle(day.title || '')

    return {
      day: day.day || index + 1,
      title: day.title || `Day ${index + 1}`,
      description: day.description || '',
      // Not on a day tour: there the guide, vehicle and tips ARE priced, so
      // "nothing on it can be priced" would be untrue — the specific gaps
      // (no attractions named, no city to find a vehicle in) say what is missing.
      unstated: storesNothing && asksForNothing && !isDayTour,
      // A day tour's day never has to SAY it has sightseeing — it is one.
      sightseeingUnstated: statement === 'unstated' && !isDayTour,
      /** A day-tour day that names no attraction: the guide, the vehicle and
       *  the tips are asked for, but its entrance fees cannot be. */
      // A car & guide day (`sightseeing: 'guide_only'`) sells no entrance
      // fees on purpose — no fixed route (operator, 2026-11-16) — so no gap.
      dayTourWithoutAttractions: isDayTour && !saysNoSightseeing && day.sightseeing !== 'guide_only' && attractions.length === 0 && attraction_ids.length === 0,
      city: tripFrom ?? dayCity,
      ...(tripFrom ? { day_trip_to: String(day.city).trim() } : {}),
      // A sleeping-train night has no hotel bed — the ticket IS the bed
      // (B-item 2); the sleeper night joins the rooming list instead.
      // A day tour has no overnight, whatever the day says: three live
      // Travel2Egypt day tours store "hotel" on their one day and were being
      // asked for a hotel night (operator, 2026-09-21).
      accommodation_type: transport_type === 'sleeping_train' || isDayTour
        ? 'none'
        : (day.accommodation_type || inferAccommodationType(day, itineraryData, itineraryData.length === 1)),
      meals,
      attractions,
      attraction_ids,
      activity_ids,
      ...(land_package_id ? { land_package_id } : {}),
      transport_type,
      transport_rate_id,
      // Only a day that travels by ticket has a leg to name.
      ...(transport_type ? { leg_from: sanitizeLegPlace(day.leg_from), leg_to: sanitizeLegPlace(day.leg_to) } : {}),
      ...(transport_type === 'flight' ? { leg_assist: sanitizeLegAssist(day.leg_assist) } : {}),
      city_transfer: day.city_transfer === true,
      ...(typeof day.road_transfers === 'boolean' ? { road_transfers: day.road_transfers } : {}),
      ...(Array.isArray(day.transport_lines) ? { transport_lines: sanitizeTransportLines(day.transport_lines) } : {}),
      ...(typeof day.pickup_zone === 'string' && /^[a-z0-9][a-z0-9_]{0,59}$/.test(day.pickup_zone.trim()) ? { pickup_zone: day.pickup_zone.trim() } : {}),
      ...(typeof day.transport_card === 'string' && day.transport_card.trim() ? { transport_card: day.transport_card.trim().slice(0, 120) } : {}),
      sightseeing_length:
        day.sightseeing_length === 'half_day' || day.sightseeing_length === 'long_day_tour'
          ? day.sightseeing_length
          : undefined,
      property_by_tier: day.property_by_tier && typeof day.property_by_tier === 'object'
        ? (day.property_by_tier as Record<string, string>)
        : undefined,
      services,
      // Parse transport overrides if present
      transport: day.transport || undefined
    }
  })
}

/**
 * Infer city from day title
 */
function inferCityFromTitle(title: string): string {
  const lower = title.toLowerCase()

  if (lower.includes('cairo') || lower.includes('pyramid') || lower.includes('sphinx') || lower.includes('giza')) {
    return 'Cairo'
  }
  if (lower.includes('luxor') || lower.includes('karnak') || lower.includes('valley of')) {
    return 'Luxor'
  }
  if (lower.includes('aswan') || lower.includes('philae') || lower.includes('high dam')) {
    return 'Aswan'
  }
  if (lower.includes('edfu')) {
    return 'Edfu'
  }
  if (lower.includes('kom ombo') || lower.includes('komombo')) {
    return 'Kom Ombo'
  }
  if (lower.includes('hurghada')) {
    return 'Hurghada'
  }
  if (lower.includes('sharm')) {
    return 'Sharm El-Sheikh'
  }
  if (lower.includes('alexandria')) {
    return 'Alexandria'
  }
  if (lower.includes('abu simbel')) {
    return 'Abu Simbel'
  }

  // Unknown. It used to return 'Cairo', so a day the wording did not place —
  // "Leisure day", "Free morning", a city not in this list, or a title in
  // another language — was priced with CAIRO's hotel, transport and airport
  // rates and nothing said so. Callers treat '' as "no city on this day" and
  // record a hole. The cure is for the day to CARRY its city: the live
  // templates store none, so every city here is read out of a title.
  return ''
}

/**
 * Infer accommodation type from day data and context
 */
function inferAccommodationType(day: any, _allDays?: any[], isSingleDay = false): AccommodationType {
  if (day.accommodation_type) {
    return day.accommodation_type
  }

  // A one-day programme has no night. This returned 'hotel' for every day
  // tour that did not say otherwise, so on production 12 of Sawa Tours' and
  // Travel2Egypt's single-day tours — "Giza Pyramids, Sphinx & the Grand
  // Egyptian Museum", "Luxor in Depth", "Cairo to Alexandria" — were priced
  // with a hotel night nobody sleeps.
  if (isSingleDay) return 'none'

  const title = (day.title || '').toLowerCase()
  const description = (day.description || '').toLowerCase()
  const combined = title + ' ' + description

  // The day they GET OFF the ship is not a night aboard. `includes('embark')`
  // matched "disembark", so "Disembark in Aswan, transfer to your hotel" was
  // billed as a cruise night and the hotel night it really is was never
  // priced. Checked first, and the ship words are matched as whole words so
  // "disembarkation" cannot come back in through 'embark'.
  const LEAVES_THE_SHIP = /\b(disembark\w*|end of (the )?cruise|leave the ship|check out of the ship)\b/
  if (LEAVES_THE_SHIP.test(combined)) {
    return 'hotel'
  }

  // The TITLE is where a day says what it is. Descriptions are not: on the
  // live "Egypt End to End" tour the description of day 4 ends with "a felucca
  // sail" (an afternoon boat ride) and the DEPARTURE day's description carries
  // the marketing line "hand-picked hotels and cruise boats across three
  // comfort tiers" — both were read as nights aboard. Only an explicit
  // overnight phrase in the description counts.
  const SHIP_WORDS = /\b(cruise|cruiser|cruising|sail|sails|sailing|aboard|on board|embark|embarkation|embarking)\b/
  const OVERNIGHT_ABOARD = /\b((overnight|night|nights|sleep|stay|staying)\s+(on\s?board|aboard|on the (cruise|ship|boat))|overnight on the nile cruise)\b/
  if (SHIP_WORDS.test(title) || OVERNIGHT_ABOARD.test(description)) {
    return 'cruise'
  }

  // Check if it's a departure day (usually last day)
  if (combined.includes('departure') || combined.includes('fly out') ||
      combined.includes('transfer to airport') || combined.includes('end of')) {
    return 'none'
  }

  // A night that is not aboard is a night in a hotel. There used to be a rule
  // here that read every OTHER day: if any day in the programme mentioned a
  // cruise, every day that was not a departure became a night aboard. On the
  // live 12-day "Egypt End to End" programme that made 11 of 12 nights cruise
  // nights — three in Cairo before anyone boarded and two on the beach in
  // Hurghada — so no Cairo or Hurghada hotel was ever looked up and the ship
  // was charged for eight nights nobody spent on it. Each day is judged on
  // what that day says, and the rest is a hotel. Same rule as the sibling app
  // (travel-ops-pro #446).
  return 'hotel'
}

// ============================================
// Gaps, listed where they happen
// ============================================
// Turns the holes into the lines that say, on the day, what could not be
// priced. A hole that already has a line (a fuzzy rate still produced one)
// does not get a second.

const HOLE_LINE_LABEL: Record<string, { name: string; serviceType: string; perPax: boolean; line?: string }> = {
  hotel: { name: 'Hotel night', serviceType: 'accommodation', perPax: true },
  cruise: { name: 'Cruise night', serviceType: 'cruise', perPax: true },
  guide: { name: 'Guide', serviceType: 'guide', perPax: false },
  meal: { name: 'Meal', serviceType: 'meal', perPax: true },
  entrance: { name: 'Entrance fee', serviceType: 'entrance', perPax: true },
  transport: { name: 'Transport', serviceType: 'transportation', perPax: false },
  airport_service: { name: 'Airport service', serviceType: 'airport_service', perPax: false },
  hotel_service: { name: 'Hotel service', serviceType: 'hotel_service', perPax: false },
  tipping: { name: 'Tips', serviceType: 'tips', perPax: true },
  activity: { name: 'Activity', serviceType: 'activity', perPax: true },
  // The day itself is the problem, not a rate: it is only a description, or
  // its city is a list. Only the ones that name a day get a line.
  template: { name: 'This day', serviceType: 'other', perPax: false, line: 'This day cannot be priced as written' },
}

export function unpricedLinesForHoles(
  holes: PricingHole[],
  days: ItineraryDay[],
  existing: PricedService[]
): PricedService[] {
  const lines: PricedService[] = []
  const priced = new Set(existing.map(s => `${s.dayNumber}|${s.serviceType}`))

  const dayNumbersFor = (hole: PricingHole): number[] => {
    if (typeof hole.dayNumber === 'number' && hole.dayNumber > 0) return [hole.dayNumber]
    // A hotel hole is recorded per CITY (one lookup serves every night there),
    // and a cruise hole for the sailing as a whole. List the nights it covers.
    if (hole.kind === 'hotel' && hole.city) {
      return days.filter(d => d.accommodation_type === 'hotel' && d.city === hole.city).map(d => d.day)
    }
    if (hole.kind === 'cruise') {
      const aboard = days.filter(d => d.accommodation_type === 'cruise').map(d => d.day)
      return aboard.length ? [aboard[0]] : []
    }
    // The rest are recorded once for the whole trip (one guide-rate lookup
    // serves every guided day). List them on the days that ASKED for the
    // service — that is where the operator is looking for them.
    const asked = (want: (d: ItineraryDay) => boolean) => days.filter(want).map(d => d.day)
    switch (hole.kind) {
      case 'guide':
        return asked(d => d.services?.guide_required === true)
      case 'meal':
        return asked(d => d.meals.lunch === 'external' || d.meals.dinner === 'external')
      case 'airport_service':
        return asked(d => d.services?.airport_arrival === true || d.services?.airport_departure === true)
      case 'hotel_service':
        return asked(d => d.services?.hotel_checkin === true || d.services?.hotel_checkout === true)
      case 'tipping':
        return days.length ? [days[0].day] : []
      default:
        return []
    }
  }

  for (const hole of holes) {
    const label = HOLE_LINE_LABEL[hole.kind]
    if (!label) continue
    for (const dayNumber of dayNumbersFor(hole)) {
      // A priced 'other' line on the day does not answer for the day itself.
      if (!label.line && priced.has(`${dayNumber}|${label.serviceType}`)) continue
      const id = `day${dayNumber}-${hole.kind}-no-rate`
      if (lines.some(l => l.id === id)) continue
      lines.push({
        id,
        dayNumber,
        serviceType: label.serviceType,
        serviceName: label.line ?? `${label.name} — no rate`,
        quantity: 1,
        quantityMode: 'fixed',
        unitCost: 0,
        lineTotal: 0,
        rateSource: 'none',
        isPerPax: label.perPax,
        isOptional: false,
        unpriced: true,
        issue: hole.message,
      })
    }
  }
  return lines
}

// ============================================
// RATE LOOKUP FUNCTIONS
// ============================================

/**
 * Detect the cruise season (peak | high | low) for a travel date from the
 * ship's season-boundary columns. Seasons recur annually, so dates are compared
 * by month/day (the stored year is ignored). Defaults to 'low'.
 */
export function detectCruiseSeason(cruise: any, startDate: string): 'low' | 'high' | 'peak' {
  // parseDateOnly avoids the UTC off-by-one: a bare YYYY-MM-DD must yield the
  // literal month/day, not the previous day in a negative-offset timezone.
  const d = parseDateOnly(startDate)
  if (!d) return 'low'
  const mmdd = (d.getMonth() + 1) * 100 + d.getDate()
  const toMmdd = (s: string | null | undefined): number | null => {
    const x = parseDateOnly(s)
    if (!x) return null
    return (x.getMonth() + 1) * 100 + x.getDate()
  }
  const inRange = (start: number | null, end: number | null): boolean => {
    if (start == null || end == null) return false
    return start <= end ? (mmdd >= start && mmdd <= end) : (mmdd >= start || mmdd <= end)
  }
  if (inRange(toMmdd(cruise.peak_season_1_start), toMmdd(cruise.peak_season_1_end))) return 'peak'
  if (inRange(toMmdd(cruise.peak_season_2_start), toMmdd(cruise.peak_season_2_end))) return 'peak'
  if (inRange(toMmdd(cruise.high_season_start), toMmdd(cruise.high_season_end))) return 'high'
  return 'low'
}

export interface CruiseNightRate {
  shipName: string
  /** The nile_cruises row priced from — the pin a caller may store. */
  cruiseId?: string
  /** The company the ship is bought from, when the row names one. */
  supplierId?: string | null
  /** The cabin the rate is for, as the row spells it. */
  cabinType?: string | null
  ppdNight: number
  singleSuppNight: number
  tripleRedNight: number
  durationNights: number
  season: 'low' | 'high' | 'peak'
  source: RateSource
  /** The ship's price covers the visits (lib/pricing/ship-sightseeing). */
  sightseeingIncluded?: boolean
  /** The weekday keys this sailing departs on (migration 382); empty = no
   *  fixed day. The day-loop warns when the boarding date does not match. */
  sailingDays?: string[]
  /** The throughout guide's cabin for one night, from the resolved period's
   *  guide_rate_eur (B-item 1). Null = no concession on file — a pricing
   *  hole in throughout mode, never a free bed. */
  guideBedNight?: number | null
  /** Set when the row HAS stored contract periods and none covers the travel
   *  date — a pricing hole naming the uncovered night, never a base-column
   *  fallback (the base columns mirror the FIRST period's rate). */
  periodGap?: { propertyName: string; date: string }
  /** The period that covers the date exists but its nightly rate is blank. */
  periodBlank?: { propertyName: string; date: string; periodName: string }
  /** The row has NO price at all — no period, and nothing in the base or the
   *  room-rate columns. A gap naming it; never an exact match at 0. */
  noPrice?: { propertyName: string }
  /** The ship is priced PER TRIP and does not say how many nights the trip is
   *  (no length, or several) — so it has no nightly price. */
  noDuration?: { propertyName: string }
  /** Several ships fit and none (or more than one) is preferred — a hole
   *  naming the candidates; the engine refuses to pick one (see
   *  lib/pricing/candidate-selection.ts). */
  ambiguous?: Ambiguity
  /** The same ship on another night: a sailing can cross two price periods. */
  onNight?: (date: string | undefined) => CruiseNightRate
}

/**
 * Get cruise rates for a tier (season-aware PPD model).
 * Picks the seasonal PPD for the travel date's season (low = ppd_eur,
 * high = high_season_ppd_eur, peak = peak_season_ppd_eur) + single supplement +
 * triple reduction. Falls back to the base (low) PPD when a seasonal column is
 * unset, then to legacy rates. No travelDate => low season (prior behaviour).
 */
export async function getCruiseRates(
  scope: CatalogScope,
  tier: ServiceTier,
  embarkCity?: string,
  travelDate?: string,
  opts?: {
    rateId?: string | null
    /** Price one of THESE ships by name (the AI's recommendation). A named
     *  ask is not narrowed by tier; the refuse-to-guess rule still applies
     *  among them. Falls back to the tier's ships when none matches. */
    shipNames?: string[]
    /** The traveller's passport: a non-EU traveller pays the ship's non-EU
     *  rate when one is entered (lib/rates/passport-rate). Default EU — the
     *  column every caller read before. */
    isEurPassport?: boolean
    /** The sailing's length in nights: the ships are narrowed to those that
     *  sail that long (lib/rates/cruise-candidates.ts) before the preferred
     *  star decides — one starred boat per route and length. */
    nights?: number | null
  }
): Promise<CruiseNightRate | null> {
  try {
    let cruise: any
    const base = () => getSupabaseAdmin()
      .from('nile_cruises')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
    if (opts?.rateId) {
      // Layer 1: the itinerary's pin. An id is a decision — no tier, city or
      // preference logic; a missing/deactivated id is a re-pick hole (null).
      const { data: rawPinned } = await base().eq('id', opts.rateId).limit(1)
      const pinned = await normalizeRateRows(getSupabaseAdmin(), 'nile_cruises', rawPinned, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
      if (!pinned || pinned.length === 0) return null
      cruise = pinned[0]
    } else {
      // Candidates: the ships the caller named, else the tier's ships.
      const named = (opts?.shipNames ?? []).map(n => String(n ?? '').trim()).filter(Boolean)
      let rows: unknown[] | null = null
      if (named.length > 0) {
        const { data } = await base().in('ship_name', named).limit(AMBIGUITY_SCAN_LIMIT)
        if (data && data.length > 0) rows = data
      }
      if (!rows) {
        let query = base().eq('tier', tier)

        if (embarkCity) {
          query = query.ilike('embark_city', `%${embarkCity}%`)
        }

        // Every candidate, then the refuse-to-guess rule — not `limit(1)`,
        // which priced whichever ship Postgres happened to return first.
        const { data, error } = await query.limit(AMBIGUITY_SCAN_LIMIT)
        if (error || !data || data.length === 0) {
          // No exact cruise rate for this tier — flag a hole, never guess.
          return null
        }
        rows = data
      }
      // One sailing is a route + length: a 3-night tour is not priced from the
      // 4-night ship (the star is one boat per route and length).
      rows = narrowCruiseCandidates(rows as Record<string, unknown>[], { nights: opts?.nights })
      const cruises = await normalizeRateRows(getSupabaseAdmin(), 'nile_cruises', rows as Record<string, unknown>[], await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

      const pick = pickCandidate(cruises as any[], (c: any) => c.ship_name || c.id)
      if (pick.kind === 'ambiguous') {
        return {
          shipName: '',
          ppdNight: 0,
          singleSuppNight: 0,
          tripleRedNight: 0,
          durationNights: 0,
          season: 'low',
          source: 'missing',
          ambiguous: { count: pick.count, names: pick.names, preferredCount: pick.preferredCount },
        }
      }
      if (pick.kind === 'none') return null
      cruise = pick.row
    }
    const onNight = (travelDate: string | undefined): CruiseNightRate => {
    // The trip's length — when the ship SAYS (lib/rates/cruise-ppd). It was
    // `|| 4`. Needed only to turn a per-TRIP price into a nightly one, below.
    const statedNights = cruiseNightsStated(cruise.duration_nights)
    const durationNights = statedNights ?? 0

    // Use new PPD fields if available, otherwise derive from legacy fields
    let ppdNight: number
    let singleSuppNight: number
    let tripleRedNight: number
    let guideBedNight: number | null = null
    let season: 'low' | 'high' | 'peak' = 'low'

    // C3.2: dated rate periods first. `seasons` (migration 305) is the
    // operator's real contract windows, WITH years — the low/high/peak
    // detection below compares month-day only, so a window entered for one
    // contract year silently applied to every year after it. Only a row with
    // NO stored periods falls through to the legacy columns: a stored
    // contract whose windows don't cover the night is a GAP — the base
    // columns mirror the FIRST period's rate, so falling through would price
    // an uncovered October night at the summer rate and call it complete.
    const cruisePeriod = resolveTravelDateRates(cruise, 'cruise', travelDate)
    if (cruisePeriod.kind === 'gap') {
      return {
        shipName: cruise.ship_name,
        cruiseId: cruise.id,
        supplierId: cruise.supplier_id ?? null,
        cabinType: cruise.cabin_type ?? null,
        ppdNight: 0,
        singleSuppNight: 0,
        tripleRedNight: 0,
        durationNights,
        season: 'low',
        source: 'missing',
        periodGap: { propertyName: cruise.ship_name || 'this cruise', date: cruisePeriod.travelDate },
      }
    }
    const eu = opts?.isEurPassport ?? true
    if (cruisePeriod.kind === 'period' && !(cruisePeriod.rates.ppd_eur > 0)) {
      // Blank nightly rate in the covering period — see the hotel path above.
      return {
        shipName: cruise.ship_name,
        cruiseId: cruise.id,
        ppdNight: 0,
        singleSuppNight: 0,
        tripleRedNight: 0,
        durationNights,
        season: 'low',
        source: 'missing',
        periodBlank: {
          propertyName: cruise.ship_name || 'this cruise',
          date: cruisePeriod.season.from,
          periodName: cruisePeriod.season.name,
        },
      }
    }
    if (cruisePeriod.kind === 'period') {
      const r = periodRatesForPassport(cruisePeriod.rates, eu)
      ppdNight = r.ppd
      singleSuppNight = r.singleSupplement
      tripleRedNight = r.tripleReduction
      // Guide cabin: 0 in a period means "no concession entered" (the
      // sanitizer stores blanks as 0) — null here, a hole upstream.
      guideBedNight = cruisePeriod.rates.guide_rate_eur > 0 ? cruisePeriod.rates.guide_rate_eur : null
      // The old three-level label is kept for the result shape; a named
      // period is reported as its own name by the caller.
      season = 'low'
    } else if (cruise.ppd_eur !== null && cruise.ppd_eur !== undefined) {
      // PPD model — pick the seasonal PPD for the travel date, falling back to
      // the base (low) PPD when a seasonal rate isn't set. No travelDate => low.
      season = travelDate ? detectCruiseSeason(cruise, travelDate) : 'low'
      // Each column for the passport (lib/rates/passport-rate).
      const col = (field: string) => passportRate(cruise[`${field}_eur`], cruise[`${field}_non_eur`], eu)
      if (season === 'peak') {
        ppdNight = col('peak_season_ppd') ?? col('ppd')
        singleSuppNight = col('peak_season_single_supplement') ?? col('single_supplement') ?? 0
        tripleRedNight = col('peak_season_triple_reduction') ?? col('triple_reduction') ?? 0
      } else if (season === 'high') {
        ppdNight = col('high_season_ppd') ?? col('ppd')
        singleSuppNight = col('high_season_single_supplement') ?? col('single_supplement') ?? 0
        tripleRedNight = col('high_season_triple_reduction') ?? col('triple_reduction') ?? 0
      } else {
        ppdNight = col('ppd')
        singleSuppNight = col('single_supplement') ?? 0
        tripleRedNight = col('triple_reduction') ?? 0
      }
    } else {
      // Legacy model — whole-trip PER-PERSON rates (double occupancy), the
      // sibling's stated semantics and this repo's hotel convention. The
      // old code divided rate_double_eur by 2 as if it were a cabin rate,
      // which HALVED every legacy cruise price.
      const ppdTrip = passportRate(cruise.rate_double_eur, cruise.rate_double_non_eur, eu)
      // A price per trip and no single trip length: there IS no nightly price.
      // Dividing by an assumed four nights made one up.
      if (Number(ppdTrip) > 0 && !statedNights) {
        return {
          shipName: cruise.ship_name,
          cruiseId: cruise.id,
          supplierId: cruise.supplier_id ?? null,
          cabinType: cruise.cabin_type ?? null,
          ppdNight: 0,
          singleSuppNight: 0,
          tripleRedNight: 0,
          durationNights: 0,
          season,
          source: 'missing',
          noDuration: { propertyName: cruise.ship_name || 'this cruise' },
        }
      }
      ppdNight = ppdTrip / durationNights
      const singleSuppTrip = (passportRate(cruise.rate_single_eur, cruise.rate_single_non_eur, eu) || ppdTrip) - ppdTrip
      singleSuppNight = Math.max(0, singleSuppTrip / durationNights)
      tripleRedNight = 0
    }



    // The same for a ship (see getHotelRates): a cruise with nothing in any
    // price column is a gap naming it, never an exact match at 0. `> 0` also
    // refuses NaN — the legacy branch divides a NULL trip rate by the nights.
    if (!(Number(ppdNight) > 0)) {
      return {
        shipName: cruise.ship_name,
        cruiseId: cruise.id,
        supplierId: cruise.supplier_id ?? null,
        cabinType: cruise.cabin_type ?? null,
        ppdNight: 0,
        singleSuppNight: 0,
        tripleRedNight: 0,
        durationNights,
        season,
        source: 'missing',
        noPrice: { propertyName: cruise.ship_name || 'this cruise' },
      }
    }

    return {
      shipName: cruise.ship_name,
      cruiseId: cruise.id,
      supplierId: cruise.supplier_id ?? null,
      cabinType: cruise.cabin_type ?? null,
      ppdNight,
      singleSuppNight: Number(singleSuppNight) > 0 ? singleSuppNight : 0,
      tripleRedNight: Number(tripleRedNight) > 0 ? tripleRedNight : 0,
      guideBedNight,
      durationNights,
      season,
      // The weekdays this sailing departs on (migration 382); empty = no fixed
      // day. The day-loop warns when the boarding date does not match.
      sailingDays: cruise.sailing_days ?? [],
      sightseeingIncluded: cruise.sightseeing_included === true,
      source: 'db'
    }
    }
    return { ...onNight(travelDate), onNight }
  } catch (err) {
    console.error('Error fetching cruise rates:', err)
    return null
  }
}

/**
 * Detect the hotel season (peak | high | low) for a travel date from the
 * accommodation row's season-boundary columns (migration 103). Seasons recur
 * annually, so dates are compared by month/day (the stored year is ignored).
 * Defaults to 'low' — mirrors detectCruiseSeason.
 */
export function detectHotelSeason(hotel: any, startDate: string): 'low' | 'high' | 'peak' {
  // parseDateOnly avoids the UTC off-by-one (see detectCruiseSeason).
  const d = parseDateOnly(startDate)
  if (!d) return 'low'
  const mmdd = (d.getMonth() + 1) * 100 + d.getDate()
  const toMmdd = (s: string | null | undefined): number | null => {
    const x = parseDateOnly(s)
    if (!x) return null
    return (x.getMonth() + 1) * 100 + x.getDate()
  }
  const inRange = (start: number | null, end: number | null): boolean => {
    if (start == null || end == null) return false
    return start <= end ? (mmdd >= start && mmdd <= end) : (mmdd >= start || mmdd <= end)
  }
  if (inRange(toMmdd(hotel.peak_season_from), toMmdd(hotel.peak_season_to))) return 'peak'
  if (inRange(toMmdd(hotel.peak_season_2_from), toMmdd(hotel.peak_season_2_to))) return 'peak'
  if (inRange(toMmdd(hotel.high_season_from), toMmdd(hotel.high_season_to))) return 'high'
  return 'low'
}

export interface HotelNightRate {
  hotelName: string
  /** The accommodation_rates row priced from — the pin a caller may store. */
  hotelId?: string
  /** The hotel's area within its city (migration 470) — where its transfers start. */
  zone?: string | null
  ppdNight: number
  singleSuppNight: number
  tripleRedNight: number
  season: 'low' | 'high' | 'peak'
  source: RateSource
  /** The throughout guide's bed for one night, from the resolved period's
   *  guide_rate_eur (B-item 1). Null = no concession on file — a pricing
   *  hole in throughout mode, never a free bed. */
  guideBedNight?: number | null
  /** Set when the row HAS stored contract periods and none covers the travel
   *  date — a pricing hole naming the uncovered night, never a base-column
   *  fallback (the base columns mirror the FIRST period's rate). */
  periodGap?: { propertyName: string; date: string }
  /** The period that covers the date exists but its nightly rate is blank. */
  periodBlank?: { propertyName: string; date: string; periodName: string }
  /** The row has NO price at all — no period, and nothing in the base or the
   *  room-rate columns. A gap naming it; never an exact match at 0. */
  noPrice?: { propertyName: string }
  /** Several hotels fit and none (or more than one) is preferred — a hole
   *  naming the candidates; the engine refuses to pick one (see
   *  lib/pricing/candidate-selection.ts). */
  ambiguous?: Ambiguity
  /** The same hotel on another night: a stay can cross two price periods. */
  onNight?: (date: string | undefined) => HotelNightRate
}

/**
 * Get hotel rates for a city and tier (season-aware PPD model, mirrors
 * getCruiseRates). Picks the seasonal PPD for the travel date's season
 * (low = ppd_eur, high = high_season_ppd_eur, peak = peak_season_ppd_eur)
 * + matching single supplement + triple reduction. Falls back to the base
 * (low) PPD when a seasonal column is unset, then to legacy rates.
 * No travelDate => low season (prior behaviour).
 */
export async function getHotelRates(
  scope: CatalogScope,
  city: string,
  tier: ServiceTier,
  travelDate?: string,
  opts?: {
    rateId?: string | null
    /** The traveller's passport: a non-EU traveller pays the hotel's non-EU
     *  rate when one is entered (lib/rates/passport-rate). Default EU — the
     *  column every caller read before. */
    isEurPassport?: boolean
  }
): Promise<HotelNightRate | null> {
  const cityNorm = city.trim().toLowerCase()
  const eu = opts?.isEurPassport ?? true

  const priceRow = (hotel: any, source: RateSource, travelDate: string | undefined): HotelNightRate => {
    // C3.2: dated rate periods first — real contract windows with years.
    // detectHotelSeason below compares month-day only, so a window entered
    // for one contract year silently applied to every year after it. A row
    // with stored periods that don't cover the night is a GAP, not a
    // fall-through: the base columns mirror the FIRST period's rate, so the
    // old fallback priced an uncovered October night at the summer rate.
    const period = resolveTravelDateRates(hotel, 'accommodation', travelDate)
    if (period.kind === 'gap') {
      const name = hotel.property_name || hotel.name
      return {
        hotelName: name,
        hotelId: hotel.id,
        ppdNight: 0,
        singleSuppNight: 0,
        tripleRedNight: 0,
        season: 'low' as const,
        source: 'missing' as RateSource,
        periodGap: { propertyName: name || 'this hotel', date: period.travelDate },
      }
    }
    if (period.kind === 'period') {
      // A period whose nightly rate is blank stores 0 (the sanitizer's
      // convention). Returning it as a real rate priced the night at 0 and
      // recorded nothing — the client was quoted a free hotel. A hole says so.
      if (!(period.rates.ppd_eur > 0)) {
        return {
          hotelName: hotel.property_name || hotel.name,
          hotelId: hotel.id,
          ppdNight: 0,
          singleSuppNight: 0,
          tripleRedNight: 0,
          season: 'low' as const,
          source: 'missing' as RateSource,
          periodBlank: {
            propertyName: hotel.property_name || hotel.name || 'this hotel',
            date: period.season.from,
            periodName: period.season.name,
          },
        }
      }
      const r = periodRatesForPassport(period.rates, eu)
      return {
        hotelName: hotel.property_name || hotel.name,
        hotelId: hotel.id,
        ppdNight: r.ppd,
        singleSuppNight: Math.max(0, r.singleSupplement),
        tripleRedNight: Math.max(0, r.tripleReduction),
        // 0 = blank in the editor (the sanitizer's convention) = no
        // concession — null here, a hole upstream in throughout mode.
        guideBedNight: period.rates.guide_rate_eur > 0 ? period.rates.guide_rate_eur : null,
        season: 'low' as const,
        source,
      }
    }

    const season = travelDate ? detectHotelSeason(hotel, travelDate) : 'low'

    // Each column for the passport (lib/rates/passport-rate).
    const col = (field: string) => passportRate(hotel[`${field}_eur`], hotel[`${field}_non_eur`], eu)

    // Base (low season) PPD; legacy fields as last resort
    const doubleRate = col('double_rate')
    const basePpd = col('ppd') ?? (doubleRate ? doubleRate / 2 : 0)
    const baseSupp = col('single_supplement') ?? Math.max(0, (col('single_rate') || 0) - basePpd)
    const baseRed = col('triple_reduction') ?? 0

    // Seasonal columns; unset seasonal column falls back to the base rate
    const ppd = (season === 'peak' ? col('peak_season_ppd')
      : season === 'high' ? col('high_season_ppd')
      : null) ?? basePpd
    const singleSupp = (season === 'peak' ? col('peak_season_single_supplement')
      : season === 'high' ? col('high_season_single_supplement')
      : null) ?? baseSupp
    const tripleRed = (season === 'peak' ? col('peak_season_triple_reduction')
      : season === 'high' ? col('high_season_triple_reduction')
      : null) ?? baseRed

    // NO PRICE IS NOT A PRICE OF ZERO. A hotel entered with its name, city and
    // tier and nothing in any price column arrived here as `ppd = 0` and went
    // out as an EXACT match — the night was priced at nothing and no gap was
    // recorded. Live, 2026-09-22: Sillage Egypte's "The Nile & the Red Sea",
    // luxury, day 3 — Old Cataract, Aswan, free. The period path above has
    // refused a blank since #431; the columns path never did.
    // Only for the hotel that WOULD have been priced. A wrong-tier stand-in
    // ('fuzzy') is already a gap, and the right thing to say there is that the
    // tier has no hotel — not that some other tier's hotel lacks a price.
    if (source === 'db' && !(Number(ppd) > 0)) {
      const name = hotel.property_name || hotel.name
      return {
        hotelName: name,
        hotelId: hotel.id,
        ppdNight: 0,
        singleSuppNight: 0,
        tripleRedNight: 0,
        guideBedNight: null,
        season,
        source: 'missing' as RateSource,
        noPrice: { propertyName: name || 'this hotel' },
      }
    }

    return {
      hotelName: hotel.property_name || hotel.name,
      hotelId: hotel.id,
      ppdNight: ppd,
      singleSuppNight: Math.max(0, singleSupp),
      tripleRedNight: Math.max(0, tripleRed),
      // Legacy rows carry no guide-bed concession at all.
      guideBedNight: null,
      season,
      source,
    }
  }

  const mapRow = (hotel: any, source: RateSource): HotelNightRate => {
    const zone = (hotel as { zone?: string | null }).zone ?? null
    const onNight = (date: string | undefined): HotelNightRate => ({ ...priceRow(hotel, source, date), zone })
    return { ...onNight(travelDate), onNight }
  }

  try {
    const base = () => getSupabaseAdmin()
      .from('accommodation_rates')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
    if (opts?.rateId) {
      // Layer 1: the itinerary's pin. An id is a decision — no tier, city or
      // preference logic; a missing/deactivated id is a re-pick hole (null).
      const { data: rawPinned } = await base().eq('id', opts.rateId).limit(1)
      const pinned = await normalizeRateRows(getSupabaseAdmin(), 'accommodation_rates', rawPinned, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
      if (!pinned || pinned.length === 0) return null
      return mapRow(pinned[0], 'db')
    }

    // Primary: exact tier; city matched by ilike (substring). EVERY candidate
    // is fetched and the refuse-to-guess rule decides — not `limit(1)`, which
    // priced whichever hotel Postgres happened to return first.
    const { data: rawHotels, error } = await base()
      .eq('tier', tier)
      .ilike('city', `%${city}%`)
      .limit(AMBIGUITY_SCAN_LIMIT)
    const hotels = await normalizeRateRows(getSupabaseAdmin(), 'accommodation_rates', rawHotels, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    if (!error && hotels && hotels.length > 0) {
      // ilike can match a DIFFERENT city ("Cairo" ~ "New Cairo"). Only an exact
      // city name (case-insensitive) counts as a definite 'db' match; otherwise
      // it is a fuzzy match and must be confirmed (treated as a hole).
      const exact = (hotels as any[]).filter(h => String(h.city ?? '').trim().toLowerCase() === cityNorm)
      const pool = exact.length > 0 ? exact : (hotels as any[])
      const pick = pickCandidate(pool, (h: any) => h.property_name || h.name || h.id)
      if (pick.kind === 'ambiguous') {
        return {
          hotelName: '',
          ppdNight: 0,
          singleSuppNight: 0,
          tripleRedNight: 0,
          season: 'low',
          source: 'missing',
          ambiguous: { count: pick.count, names: pick.names, preferredCount: pick.preferredCount },
        }
      }
      if (pick.kind === 'one') return mapRow(pick.row, exact.length > 0 ? 'db' : 'fuzzy')
    }

    // Fallback: any tier for this city — wrong tier ⇒ fuzzy, never deliverable.
    const { data: rawAnyHotel } = await getSupabaseAdmin()
      .from('accommodation_rates')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .ilike('city', `%${city}%`)
      .limit(1)
    const anyHotel = await normalizeRateRows(getSupabaseAdmin(), 'accommodation_rates', rawAnyHotel, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    if (anyHotel && anyHotel.length > 0) {
      return mapRow(anyHotel[0], 'fuzzy')
    }

    // No rate at all.
    return null
  } catch (err) {
    console.error('Error fetching hotel rates:', err)
    return null
  }
}

/**
 * Get an entrance fee by its ID — the picker's path (A-item 13).
 *
 * An id is a decision: no ilike, no keyword fallback, no alias. A missing
 * or deactivated id returns null so the caller records a hole telling the
 * operator to re-pick — never a guess at what they might have meant.
 * source is always 'db': the row was chosen by hand.
 */
export async function getEntranceFeeById(
  scope: CatalogScope,
  id: string,
  isEurPassport: boolean
): Promise<{ id: string; name: string; rate: number; source: RateSource } | null> {
  // Keyed on everything that changes the answer: the catalogue scope, the
  // fee, and the passport (which picks the column).
  return memoRead(`fee-id|${scope.tenantId}|${id}|${isEurPassport}`, async () => {
  try {
    let { data: fees } = await getSupabaseAdmin()
      .from('entrance_fees')
      .select('id, attraction_name, eur_rate, non_eur_rate, egyptian_rate, rate_currency, is_active')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .eq('id', id)
      .limit(1)

    if (!fees || fees.length === 0) return null

    fees = await normalizeRateRows(getSupabaseAdmin(), 'entrance_fees', fees, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
    const fee = fees[0] as { id: string; attraction_name: string; eur_rate: number | null; non_eur_rate: number | null }
    // NULL = not priced yet (hole); 0 = genuinely free — see getEntranceFee.
    const rate = resolveEntranceRate(fee, isEurPassport)
    if (rate === null) return null

    return { id: fee.id, name: fee.attraction_name, rate, source: 'db' }
  } catch (err) {
    console.error('Error fetching entrance fee by id:', err)
    return null
  }
  })
}

/**
 * Get entrance fee for an attraction
 */
/** Every fee a wording could mean. A sheet is ~120 rows, so this is "all of
 *  them" in practice while still never dragging a whole table across. */
const FEE_CANDIDATE_LIMIT = 50

export async function getEntranceFee(
  scope: CatalogScope,
  attractionName: string,
  isEurPassport: boolean
): Promise<{ id: string; name: string; rate: number; source: RateSource; ambiguous?: Ambiguity } | null> {
  // A fee does not change with the tier, but every tier asks for it — and the
  // fuzzy path can cost several requests on its own. Keyed on everything that
  // changes the answer.
  return memoRead(`fee-name|${scope.tenantId}|${attractionName.toLowerCase()}|${isEurPassport}`, async () => {
  try {
    let { data: fees, error } = await getSupabaseAdmin()
      .from('entrance_fees')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .ilike('attraction_name', `%${attractionName}%`)
      // Every fee that CONTAINS the wording, not the first one: this was
      // `.limit(1)` with no ordering, so "Egyptian Museum" could come back as
      // The Grand Egyptian Museum (1,640 EGP, not 600) and be called definite.
      // lib/pricing/entrance-fee-match.ts has the rule and the live evidence.
      .order('attraction_name', { ascending: true })
      .limit(FEE_CANDIDATE_LIMIT)

    // A full-name match is definite; a keyword fallback is approximate.
    let matchSource: RateSource = 'db'

    const choice = chooseEntranceFee((fees ?? []) as Array<{ attraction_name?: string | null }>, attractionName)
    if (!error && choice.kind === 'ambiguous') {
      // Not a price. `source: 'fuzzy'` so that a caller which only knows the
      // old contract (`source === 'db'` means usable) still refuses it.
      return { id: '', name: attractionName, rate: 0, source: 'fuzzy', ambiguous: choice.ambiguity }
    }
    fees = (!error && choice.kind === 'one' ? [choice.row] : []) as typeof fees

    if (error || !fees || fees.length === 0) {
      matchSource = 'fuzzy'
      const keywords = attractionName.toLowerCase().split(/\s+/).filter(k => k.length > 3)

      for (const keyword of keywords) {
        const { data: keywordFees } = await getSupabaseAdmin()
          .from('entrance_fees')
          .select('*')
          .or(catalogOrExpr(scope))
          .eq('is_active', true)
          .ilike('attraction_name', `%${keyword}%`)
          .limit(1)

        if (keywordFees && keywordFees.length > 0) {
          fees = keywordFees
          break
        }
      }
    }

    if (!fees || fees.length === 0) {
      return null
    }

    fees = await normalizeRateRows(getSupabaseAdmin(), 'entrance_fees', fees, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
    const fee = fees[0] as any

    // `??`, not `||`. Since migration 278 the schema distinguishes the two
    // cases that used to collapse into one:
    //
    //   NULL = not priced yet  -> return null, so the caller records an
    //                             `entrance` hole and the quote needs manual
    //                             pricing rather than silently discounting.
    //   0    = genuinely free  -> a real price. Khan el-Khalili and the
    //                             Colossi of Memnon have no entry ticket, and
    //                             flagging them as missing rates sent the
    //                             operator to fix something already correct.
    //
    // `||` treated free as absent, which is exactly the "blank cell read as a
    // price of zero" defect from the other direction.
    const rate = resolveEntranceRate(fee, isEurPassport)

    if (rate === null) {
      return null
    }

    return {
      id: fee.id,
      name: fee.attraction_name,
      rate,
      source: matchSource,
    }
  } catch (err) {
    console.error('Error fetching entrance fee:', err)
    return null
  }
  })
}

/**
 * Get guide rate
 */
/**
 * Get the guide rate for a language, grade and duration (B-item 1).
 *
 * The RATE table (guide_rates: guide_language + guide_type as the grade
 * axis + tour_duration as the fee kind) is asked FIRST. The critical
 * semantics, ported from the sibling:
 *
 *   - the DEFAULT ask (egyptologist / full_day) keeps the historical
 *     roster fallback below, so ungraded installs price exactly as before;
 *   - a NON-DEFAULT ask (senior, meet_greet) must match a real row —
 *     null (a hole), never a guess from the roster or another grade.
 */
export async function getGuideRate(
  scope: CatalogScope,
  language: string,
  tier: ServiceTier,
  opts?: { grade?: GuideGrade; duration?: 'full_day' | 'half_day' | 'meet_greet'; city?: string | null; mode?: string }
): Promise<{ id: string; name: string; dailyRate: number; source: RateSource; ambiguous?: Ambiguity; cityMatched?: boolean; fromRateTable?: boolean } | null> {
  // The agency's grades, first = the default ask.
  const grades = await memoRead(`guide-grades|${scope.tenantId}`, () =>
    guideGradesForTenant(getSupabaseAdmin() as never, scope.tenantId))
  const defaultGrade = grades[0] ?? DEFAULT_GUIDE_GRADE
  const grade = opts?.grade || defaultGrade
  const duration = opts?.duration ?? 'full_day'
  // The quote's guide MODE (sibling #464): a Throughout quote is priced only
  // from Throughout rates, a Spot quote only from Spot rates — a rate says
  // which it is for (guide_rates.guide_mode, migration 380). Never the other.
  const mode = opts?.mode ?? 'spot'
  const isDefaultAsk = grade === defaultGrade && duration === 'full_day'
  try {
    // ---- guide_rates: the rate table, matched EXACTLY (lib/guides/guide-language) ----
    // The language is a vocabulary key; a row may store the key or an older
    // word, and both resolve to the same key — never a substring match. The
    // day's CITY picks the row (the agency prices guides per city); with none,
    // the row that names no city. Several rows at different prices are a gap.
    const languageItems = [...(await tenantVocabularyLabels(scope.tenantId, 'guide_language'))].map(([key, label]) => ({ key, label }))
    const languageKey = guideLanguageKey(language, languageItems)
    const rateRows = await memoRead(`guide-rates|${scope.tenantId}|${grade}|${duration}`, async () => {
      const { data } = await getSupabaseAdmin()
        .from('guide_rates')
        .select('id, guide_language, other_languages, guide_type, guide_mode, tour_duration, city, other_cities, full_day_rate, half_day_rate, base_rate_eur, base_rate_non_eur, rate_currency, is_active')
        .or(catalogOrExpr(scope))
        .eq('is_active', true)
        .eq('guide_type', grade)
        .eq('tour_duration', duration)
      return (await normalizeRateRows(getSupabaseAdmin(), 'guide_rates', data, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)) ?? []
    })
    // A row with no mode is a Spot rate — the column's default (380).
    const forLanguage = (rateRows as Array<GuideRateRow & { guide_mode?: string | null }>)
      .filter(r => (r.guide_mode || 'spot') === mode)
      .filter(r => rateSpeaks(r, languageKey, languageItems))
    const pick = pickGuideRateRow(forLanguage, opts?.city)
    if (pick.kind === 'one') {
      return {
        id: pick.row.id,
        name: `${language} ${grade === defaultGrade ? '' : `${(await tenantVocabularyLabels(scope.tenantId, 'guide_grade')).get(grade) ?? grade} `}Guide`,
        dailyRate: pick.rate,
        source: 'db',
        cityMatched: pick.cityMatched,
        fromRateTable: true,
      }
    }
    if (pick.kind === 'ambiguous') {
      return {
        id: '', name: '', dailyRate: 0, source: 'missing',
        ambiguous: { count: pick.count, names: pick.rates.map(r => `${r}`), preferredCount: 0 },
      }
    }

    // A non-default ask stops here: another grade or Meet & Assist without a row
    // is a HOLE naming what to add — pricing an egyptologist as a senior
    // (or a full day as a meet & greet) would be a silent wrong number.
    if (!isDefaultAsk) return null

    const { data: rawGuides, error } = await getSupabaseAdmin()
      .from('guides')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .contains('languages', [language])
      .order('is_preferred', { ascending: false })
    const guides = await normalizeRateRows(getSupabaseAdmin(), 'guides', rawGuides, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    if (!error && guides && guides.length > 0) {
      // Several guides in the requested tier: the preferred one, else a hole
      // naming them — never the first row (refuse-to-guess rule).
      const tierMatches = (guides as any[]).filter((g: any) => g.tier === tier)
      const pick = pickCandidate(tierMatches, (g: any) => g.name || g.id)
      if (pick.kind === 'ambiguous') {
        return {
          id: '',
          name: '',
          dailyRate: 0,
          source: 'missing',
          ambiguous: { count: pick.count, names: pick.names, preferredCount: pick.preferredCount },
        }
      }
      const tierMatch = pick.kind === 'one' ? pick.row : null
      const selected = (tierMatch || guides[0]) as any
      if (!selected.daily_rate) return null
      return {
        id: selected.id,
        name: selected.name,
        dailyRate: selected.daily_rate,
        // Definite only when the chosen guide is actually in the requested tier;
        // falling back to guides[0] (a different tier) is a fuzzy match.
        source: tierMatch ? 'db' : 'fuzzy',
      }
    }

    // No guide of the asked language: a miss. (This used to fall back to a
    // guide of ANY language, marked approximate — a line that could never be
    // delivered and only muddied the gap.)
    return null
  } catch (err) {
    console.error('Error fetching guide rate:', err)
    return null
  }
}

/** Candidate rows scanned before the refuse-to-guess rule decides. */
const AMBIGUITY_SCAN_LIMIT = 200

/** The meal hole's message: the ambiguity when that is the cause, else the
 *  plain "no rate" text. */
export function mealHoleMessage(
  mealRates: MealRatesResult | null,
  kind: MealKind,
  tier: string
): string {
  const a = mealRates?.ambiguous[kind]
  return a
    ? ambiguityMessage(`${tier} ${kind} restaurants`, a, 'Rates → Meals')
    : `No ${kind} rate. Add a ${kind} rate in Rates → Meals.`
}

/**
 * Get meal rates — PER MEAL.
 *
 * Returns whatever unambiguous, priced rates exist, keyed by meal, plus the
 * ambiguity per meal where several restaurants compete. It never returns
 * nothing because ONE meal is missing: a tenant with lunch and dinner rates
 * and no breakfast rate still prices its lunches and dinners, and only a day
 * that actually asks for a restaurant breakfast records a breakfast hole.
 * (It used to return null unless BOTH lunch and dinner existed — a missing
 * dinner rate silently unpriced every lunch.)
 */
export type MealRatesResult = {
  source: 'db'
  /** Only the meals a real, unambiguous, >0 rate was found for. */
  rates: Partial<Record<MealKind, number>>
  /** A meal with several restaurants in this tier and none (or more than
   *  one) preferred — a hole per meal naming the candidates. */
  ambiguous: Partial<Record<MealKind, Ambiguity>>
}

export async function getMealRates(
  scope: CatalogScope,
  tier: ServiceTier
): Promise<MealRatesResult | null> {
  return (await loadMealRates(scope, tier))?.result ?? null
}

/** getMealRates, with the row each rate came from. */
async function loadMealRates(
  scope: CatalogScope,
  tier: ServiceTier
): Promise<{ result: MealRatesResult; rowIds: Partial<Record<MealKind, string>> } | null> {
  try {
    // meal_rates holds one row per restaurant price AND tier (a price names
    // the meal or meals it covers — meal_type + other_meal_types), with the rate in
    // `base_rate_eur`. This selected `lunch_rate_eur, dinner_rate_eur`, which
    // do not exist on the table — PostgREST returns them as absent, the null
    // check below caught it, and this function has therefore returned null for
    // every call it has ever served. It failed SAFE (the caller records a hole
    // rather than fabricating) but meals could never be priced.
    const { data: rawMealRows } = await getSupabaseAdmin()
      .from('meal_rates')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .eq('tier', tier)
    const mealRows = await normalizeRateRows(getSupabaseAdmin(), 'meal_rates', rawMealRows, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    const rows = (mealRows ?? []) as Array<{
      id?: string
      meal_type?: string | null
      other_meal_types?: string[] | null
      restaurant_name?: string | null
      base_rate_eur?: number | string | null
      is_preferred?: boolean | null
    }>

    const rates: Partial<Record<MealKind, number>> = {}
    const rowIds: Partial<Record<MealKind, string>> = {}
    const ambiguous: Partial<Record<MealKind, Ambiguity>> = {}

    for (const kind of MEAL_KINDS) {
      // Several restaurants serve the same meal in this tier: the preferred
      // one, else a hole naming them — never `find()`'s first row.
      // A price serves the meal when it is its first meal or one of the
      // further meals it covers (migration 467) — one row may be both the
      // lunch and the dinner price.
      const matches = rows.filter((r) => rateServesMeal(r, kind))
      const chosen = pickCandidate(matches, (r) => r.restaurant_name || r.meal_type || r.id || '?')
      if (chosen.kind === 'ambiguous') {
        ambiguous[kind] = { count: chosen.count, names: chosen.names, preferredCount: chosen.preferredCount }
        continue
      }
      if (chosen.kind === 'none') continue
      const n = Number(chosen.row.base_rate_eur)
      // Zero is bad data, not a free meal.
      // No tier multiplier: the query is already tier-scoped, so applying one
      // would charge the tier uplift twice.
      if (Number.isFinite(n) && n > 0) {
        rates[kind] = Math.round(n)
        if (chosen.row.id) rowIds[kind] = chosen.row.id
      }
    }

    return { result: { source: 'db', rates, ambiguous }, rowIds }
  } catch (err) {
    return null
  }
}

/**
 * Get airport service rate
 */
/**
 * The airport assistance level an itinerary is priced at.
 *
 * The rate table also carries `customs_assist`, `full_service` and
 * `vip_service`, but the itinerary model has only a boolean
 * (`day.services.airport_arrival` / `airport_departure`) and no way to say
 * WHICH level is wanted — so nothing can currently request them. Expressing
 * service levels is a product decision, not something this lookup should
 * invent; until then `meet_greet` is the baseline and is what the engine has
 * de-facto been charging.
 */
export type AirportServiceType = 'meet_greet' | 'customs_assist' | 'full_service' | 'vip_service'

/**
 * The hotel assistance level an itinerary is priced at.
 *
 * `checkin_assist` and `porter` are the defaults the two booleans have always
 * mapped to. `full_service` bundles both (its rates sit at roughly the sum of
 * the two) and `concierge` is a separate premium service — 7 priced rows that
 * nothing could request until day.services gained a level.
 */
export type HotelServiceType = 'checkin_assist' | 'checkout_assist' | 'porter' | 'full_service' | 'concierge'

/** Human labels for the service levels, used on line items and holes. */
const AIRPORT_LEVEL_LABEL: Record<AirportServiceType, string> = {
  meet_greet: 'Meet & Greet',
  customs_assist: 'Customs Assistance',
  full_service: 'Full Service',
  vip_service: 'VIP Service',
}
const HOTEL_LEVEL_LABEL: Record<HotelServiceType, string> = {
  checkin_assist: 'Check-in Assistance',
  checkout_assist: 'Check-out Assistance',
  porter: 'Porter',
  full_service: 'Full Service',
  concierge: 'Concierge',
}

// Check-out used to be conflated with the porter row (its label read
// "Check-out & Porter" while the data said luggage-only). checkout_assist is
// its own type now; a tenant whose table predates it still prices from the
// legacy rows in this order — the engine asks for the real thing FIRST and
// accepts the historical shapes (A-item 19).
const HOTEL_LEVEL_FALLBACK: Partial<Record<HotelServiceType, HotelServiceType[]>> = {
  checkout_assist: ['porter', 'full_service'],
}


/**
 * Get the airport assistance rate.
 *
 * NOTE: deliberately takes no `tier`. It used to, and silently ignored it —
 * `airport_staff_rates` has no tier or category column, so there is nothing to
 * filter on. A parameter that looks like it selects a price and does not is
 * worse than its absence: every call site read as though airport assistance
 * were tier-aware, and it never has been.
 */
export async function getAirportServiceRate(
  scope: CatalogScope,
  airportCode: string,
  direction: 'arrival' | 'departure',
  serviceType: AirportServiceType = 'meet_greet'
): Promise<number | null> {
  return (await getAirportServiceRateDetail(scope, airportCode, direction, serviceType))?.rate ?? null
}

/** An airport or hotel assistance rate, with how it applies to the group
 *  (migration 393: per group / per person / per unit). */
export interface StaffServiceRate {
  rate: number
  basis: PricingBasis
  capacity: number | null
  /** The rate row. */
  id?: string
}

function staffRateOf(row: unknown): StaffServiceRate | null {
  const r = row as { id?: unknown; rate_eur?: unknown; pricing_type?: unknown; max_capacity?: unknown } | undefined
  if (!r || typeof r.rate_eur !== 'number') return null
  const capacity = typeof r.max_capacity === 'number' && r.max_capacity > 0 ? r.max_capacity : null
  return { rate: r.rate_eur, basis: toPricingBasis(r.pricing_type) ?? 'flat', capacity, ...(typeof r.id === 'string' ? { id: r.id } : {}) }
}

/** getAirportServiceRate, with the rate's pricing basis. */
export async function getAirportServiceRateDetail(
  scope: CatalogScope,
  airportCode: string,
  direction: 'arrival' | 'departure',
  serviceType: AirportServiceType = 'meet_greet'
): Promise<StaffServiceRate | null> {
  try {
    const { data: rawAirportRates } = await getSupabaseAdmin()
      .from('airport_staff_rates')
      .select('*')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
      .eq('airport_code', airportCode)
      // Without this the query matched EVERY service level for the airport and
      // took `.limit(1)` off an unordered result. Cairo arrival has four
      // candidates — meet_greet €15, customs_assist €25, full_service €40,
      // vip_service €75 — so the same trip could be priced anywhere across a
      // 5x spread. It returned €15 only because that row happened to sit first
      // on disk; a row rewrite or a different query plan would have changed the
      // price with no code change and nothing to notice.
      .eq('service_type', serviceType)
      .or(`direction.eq.${direction},direction.eq.both`)
      // Belt and braces: if a tenant ever holds two rows for the same airport,
      // direction and service level, price the cheaper rather than an
      // arbitrary one. Deterministic beats incidental.
      .order('rate_eur', { ascending: true })
      .limit(1)
    const rates = await normalizeRateRows(getSupabaseAdmin(), 'airport_staff_rates', rawAirportRates, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    if (!rates || rates.length === 0) {
      return null
    }

    return staffRateOf(rates[0])
  } catch (err) {
    return null
  }
}

/**
 * Get hotel service rate
 */
export async function getHotelServiceRate(
  scope: CatalogScope,
  serviceType: HotelServiceType,
  tier: ServiceTier,
  city?: string | null
): Promise<number | null> {
  return (await getHotelServiceRateDetail(scope, serviceType, tier, city))?.rate ?? null
}

/** getHotelServiceRate, with the rate's pricing basis. */
export async function getHotelServiceRateDetail(
  scope: CatalogScope,
  serviceType: HotelServiceType,
  tier: ServiceTier,
  city?: string | null
): Promise<StaffServiceRate | null> {
  try {
    const category = getTierCategory(tier, await tenantTierLadder(scope.tenantId))

    const lookup = async (type: HotelServiceType): Promise<StaffServiceRate | null> => {
      const { data: rawHotelStaffRates } = await getSupabaseAdmin()
        .from('hotel_staff_rates')
        .select('*')
        .or(catalogOrExpr(scope))
        .eq('is_active', true)
        .eq('service_type', type)
        .or(`hotel_category.eq.${category},hotel_category.eq.all`)
        // Ordered so it can never be arbitrary when several rows answer.
        .order('rate_eur', { ascending: true })
        .limit(50)
      // A row with a city is that city's; a row without one is "anywhere".
      // For a day in a city: that city's row, else the anywhere row — never
      // another city's. No city on the day: any row, as before.
      const want = String(city ?? '').trim().toLowerCase()
      const rowCity = (r: { city?: string | null }) => String(r.city ?? '').trim().toLowerCase()
      const all = (rawHotelStaffRates ?? []) as Array<{ city?: string | null }>
      const ofCity = want ? all.filter(r => rowCity(r) === want) : []
      const anywhere = all.filter(r => !rowCity(r))
      const pool = !want ? all : ofCity.length > 0 ? ofCity : anywhere
      const rates = await normalizeRateRows(getSupabaseAdmin(), 'hotel_staff_rates', pool.slice(0, 1) as typeof rawHotelStaffRates, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
      if (!rates || rates.length === 0) return null
      return staffRateOf(rates[0])
    }

    const direct = await lookup(serviceType)
    if (direct != null) return direct
    // The asked type first, then the legacy rows it grew out of — a tenant
    // holding only porter/full_service rows keeps pricing check-out days.
    for (const legacy of HOTEL_LEVEL_FALLBACK[serviceType] ?? []) {
      const rate = await lookup(legacy)
      if (rate != null) return rate
    }
    return null
  } catch (err) {
    return null
  }
}

/**
 * Get tipping rate per day
 */
/** Resolves the daily tip total for one city. */
export interface TippingRateResolver {
  /** Total for a city; null when no rate applies (a hole, never a zero). */
  forCity: (city?: string | null) => number | null
}

/**
 * Get the daily tipping total, resolved PER CITY.
 *
 * Tips are place-specific: what a driver is tipped in Cairo is not what a
 * driver is tipped in Aswan. A row with no city means "anywhere", which is
 * what every row meant before the column existed.
 *
 * The subtlety is that this used to sum EVERY active per-day row. Add cities
 * to that and a trip charges the Cairo driver tip AND the Aswan driver tip on
 * every single day. So rows are grouped by role+context and exactly ONE is
 * charged per group: the city's own rate if it has one, else the country-wide
 * rate, else nothing for that group.
 */
export async function getTippingRates(
  scope: CatalogScope,
  _tier?: ServiceTier
): Promise<TippingRateResolver | null> {
  // Read OUTSIDE the try: no rows is "no tips", but a failed read is an
  // error, never quietly a trip without tips. Every row, not the first 1000.
  const rawTippingRates = await fetchEveryRow('tipping_rates', () => getSupabaseAdmin()
    .from('tipping_rates')
    .select('*')
    .or(catalogOrExpr(scope))
    .eq('is_active', true))
  try {
    const rates = await normalizeRateRows(getSupabaseAdmin(), 'tipping_rates', rawTippingRates, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

    if (!rates || rates.length === 0) {
      return null
    }

    // No tier scaling (operator, 2026-09-21). This used to multiply by
    // 0.8 … 1.5 by tier and round: a 500 driver tip was charged as 400 to 750.
    const perDay = (rates as any[]).filter(r => r.rate_unit === 'per_day')
    const groups = new Map<string, any[]>()
    for (const r of perDay) {
      const key = `${r.role_type ?? ''}|${r.context ?? ''}`
      groups.set(key, [...(groups.get(key) ?? []), r])
    }

    const norm = (c?: string | null) => (c || '').trim().toLowerCase()

    return {
      forCity: (city?: string | null) => {
        const here = norm(city)
        let dailyTotal = 0
        for (const [, rows] of groups) {
          const match =
            (here !== '' ? rows.find(r => norm(r.city) === here) : undefined) ??
            rows.find(r => !r.city)
          if (match) dailyTotal += match.rate_eur || 0
        }
        // 0 means there were rows but none applied here.
        return dailyTotal || null
      },
    }
  } catch (err) {
    return null
  }
}

/** "Driver tip — Day Tour", in the agency's own keys made readable. */
function tipLineName(tip: TipLine): string {
  const words = (k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  const role = tip.role ? `${words(tip.role)} tip` : 'Tip'
  return tip.context ? `${role} — ${words(tip.context)}` : role
}

/**
 * The agency's active tipping rows, in the run's currency — what
 * lib/pricing/tipping.ts prices from. Every unit and every context, not just
 * the per-day ones. [] when there are none (never a gap — see tipping.ts).
 */
export async function loadTippingRows(scope: CatalogScope): Promise<TippingRow[]> {
  // Read OUTSIDE the try: no rows is [] (never a gap), but a failed read
  // throws — it is not a trip without tips. Every row, not the first 1000.
  const data = await fetchEveryRow('tipping_rates', () => getSupabaseAdmin()
    .from('tipping_rates')
    .select('id, tenant_id, role_type, context, rate_unit, rate_eur, rate_currency, city')
    .or(catalogOrExpr(scope))
    .eq('is_active', true))
  try {
    const rows = await normalizeRateRows(getSupabaseAdmin(), 'tipping_rates', data, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
    return (rows ?? []) as TippingRow[]
  } catch {
    return []
  }
}

/** What happens on each day that a tip can be for (lib/pricing/tipping.ts). */
export function tipOccasionsFor(itinerary: ItineraryDay[], guideLanguages: readonly string[] = []): DayOccasions[] {
  return itinerary.map((day, i) => {
    const previousDay = groundedNeighbour(itinerary, i, -1)
    const nextDay = groundedNeighbour(itinerary, i, 1)
    const hasSightseeing = day.services.guide_required || day.attractions.length > 0 || (day.attraction_ids?.length ?? 0) > 0
    // The transfers the day is CHARGED: the airport runs, a road move to
    // another city (not one made by ticket), and the stated local ones.
    const needs = day.city ? determineTransportNeeds(day, previousDay, nextDay) : null
    const intercityByRoad = !!needs && String(needs.serviceType).startsWith('intercity') && !day.transport_type
    const transfers =
      (day.services.airport_arrival ? 1 : 0) +
      (day.services.airport_departure ? 1 : 0) +
      (intercityByRoad && !day.services.airport_arrival && !day.services.airport_departure ? 1 : 0) +
      extraTransfersFor(day, previousDay, nextDay).length
    return {
      day: day.day,
      city: day.city,
      sightseeing: hasSightseeing ? (day.sightseeing_length === 'half_day' ? 'half' : 'full') : null,
      restaurantMeals: MEAL_KINDS.filter(kind => day.meals[kind] === 'external').length,
      transfers,
      airportServices: (day.services.airport_arrival ? 1 : 0) + (day.services.airport_departure ? 1 : 0),
      hotelServices: (day.services.hotel_checkin ? 1 : 0) + (day.services.hotel_checkout ? 1 : 0) +
        (cruiseAssistanceFor(day, previousDay).embark ? 1 : 0) + (cruiseAssistanceFor(day, previousDay).disembark ? 1 : 0),
      night: day.accommodation_type === 'hotel' || day.accommodation_type === 'cruise' ? day.accommodation_type : null,
      guideLanguages,
    }
  })
}

/**
 * Country-wide daily tip total. Kept as the canonical single-value lookup
 * (lib/pricing/rate-resolution.ts re-exports it); pricing runs use
 * getTippingRates() so each day resolves against its own city.
 */
export async function getTippingRate(
  scope: CatalogScope,
  tier: ServiceTier,
  city?: string | null
): Promise<number | null> {
  const resolver = await getTippingRates(scope, tier)
  return resolver ? resolver.forCity(city) : null
}

// ============================================
// SMART TRANSPORT RATE LOOKUP
// ============================================

/**
 * Build transport cache from database
 * Key format: "service_type|city|duration|zone|vehicle_type" (zone = the card's pickup area, empty = the city's default)
 */
export async function buildTransportCache(scope: CatalogScope): Promise<Map<string, TransportRate>> {
  // Every tier reads the same transport rows. Once per calculation.
  return memoRead(`transport|${scope.tenantId}`, () => buildTransportCacheUncached(scope))
}

/** The tenant's zones (migration 469) for the engine; none when unreadable. */
async function loadEngineCityZones(tenantId: string): Promise<Array<Pick<CityZone, 'city' | 'key' | 'label' | 'is_default'>> | null> {
  const { data, error } = await getSupabaseAdmin().from('city_zones').select('city, key, label, is_default').eq('tenant_id', tenantId)
  // Unreadable: price every card as before rather than dropping default-area ones.
  if (error) { console.error('city zones read error:', error); return null }
  return data ?? []
}

async function buildTransportCacheUncached(scope: CatalogScope): Promise<Map<string, TransportRate>> {
  // Every row (not PostgREST's first 1000); a failed read throws rather than
  // leaving an empty cache that would price every transfer as "no rate".
  const rawAllRates = await fetchEveryRow('transportation_rates', () => getSupabaseAdmin()
    .from('transportation_rates')
    .select('*')
    .or(catalogOrExpr(scope))
    .eq('is_active', true))
  const normalized = await normalizeRateRows(getSupabaseAdmin(), 'transportation_rates', rawAllRates, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)

  const cache = new Map<string, TransportRate>()

  if (!normalized) return cache

  // Several companies pricing the same journey (migration 460): the starred
  // one's rows alone, or every row marked ambiguous — never an arbitrary pick.
  // Each card answers for its pickup area (migration 471): the city's default
  // area reads as no area, so an old card and a card set to the default are
  // the same card; a West Bank card answers only a West Bank lookup.
  const [zones, vehicles] = await Promise.all([loadEngineCityZones(scope.tenantId), tenantVehicleBands(scope.tenantId)])
  const rows = (normalized as unknown as TransportRate[])
    // Zones unreadable: every card as the city's (never a non-default card in its place).
    .filter(r => zones || !r.zone)
    .map(r => ({ ...r, zone: zones && isNonDefaultZone(zones, r.city, r.zone) ? r.zone : null, covers_sights: Array.isArray(r.covers_sights) ? r.covers_sights : [],
      ...(onRequestIn(vehicles, r.vehicle_type) ? { on_request: true } : {}) }))
  const nameIds = suppliersNeedingNames(rows)
  const names = new Map<string, string>()
  if (nameIds.length) {
    const { data } = await getSupabaseAdmin().from('suppliers').select('id, company_name, name').in('id', nameIds)
    for (const s of (data ?? []) as Array<{ id: string; company_name: string | null; name: string | null }>) names.set(s.id, s.company_name || s.name || 'a supplier')
  }
  // Several companies → the starred one (or a hole); then one company's
  // several cards for the same lookup → the starred card, else the cheapest
  // with a warning — never the row read last (lib/pricing/transport-suppliers).
  const resolved = resolveTransportSuppliers(rows, id => (id && names.get(id)) || 'no supplier')
  // A lookup whose cards list the sights they cover (migration 471) is chosen
  // per DAY, from the day's sights (lib/pricing/transport-zone): every card
  // of such a lookup is kept here; the cache below holds the plain choice for
  // a lookup asked without sights.
  const sightCards = new Map<string, TransportRate[]>()
  const namedCards = new Map<string, TransportRate[]>()
  {
    const byLookup = new Map<string, TransportRate[]>()
    const add = (m: Map<string, TransportRate[]>, k: string, r: TransportRate) => {
      const group = m.get(k)
      if (group) group.push(r)
      else m.set(k, [r])
    }
    for (const r of resolved) {
      add(byLookup, transportLookupKey(r), r)
      // Undecided between companies: a hole, never a price by name.
      if (!r.ambiguity) add(namedCards, namedCardKey(r), r)
    }
    for (const [k, group] of byLookup) if (group.some(r => (r.covers_sights?.length ?? 0) > 0)) sightCards.set(k, group)
  }
  const allRates = chooseTransportCards(withoutRoadsOut(resolved))
  ;(cache as TransportCache).sightCards = sightCards
  ;(cache as TransportCache).namedCards = namedCards
  ;(cache as TransportCache).zones = zones ?? []
  ;(cache as TransportCache).cards = resolved

  for (const row of allRates) {
    // One row per (route, vehicle) — migration 337 made the tall shape the
    // only shape. The capacity band is the row's own.
    for (const r of [row]) {
    const rate = r as any
    // Build multiple keys for flexible lookup
    const baseKey = [
      rate.service_type || '',
      (rate.city || '').toLowerCase(),
      rate.duration || '',
      rate.zone || '',
      vehicleKey(rate.vehicle_type)
    ].join('|')

    cache.set(baseKey, rate)

    // An intercity rate IS its route, so it is cached by one. The departure is
    // `city` — the rate form calls that field "Departure City" — and
    // origin_city wins when a CSV import filled it in (it is NULL on every row
    // on production today). Without this an intercity rate could only be found
    // by a single city, which matches the wrong direction just as readily.
    if (isIntercity(rate.service_type || '')) {
      const from = (rate.origin_city || rate.city || '').toLowerCase()
      const to = (rate.destination_city || '').toLowerCase()
      if (from && to) {
        const routeKey = [rate.service_type, from, to, vehicleKey(rate.vehicle_type)].join('|')
        if (!cache.has(routeKey)) cache.set(routeKey, rate)
      }
    }
    }
  }


  return cache
}

// ============================================
// The transfers a day needs BESIDES its sightseeing
// ============================================
// A day tour is the sightseeing. A city transfer is getting somewhere else in
// town — dinner out, the sound & light show, the market in Luxor or Aswan.
// They are different rates and a day can need both, but the engine only ever
// asked for ONE thing per day, so 398 City Transfer rows and 30 Outside Dinner
// Transfer rows on production were unreachable.
//
// Derived from what the day STATES, never from its wording: dinner at a
// restaurant means a transfer to it, and the local transfer is a box the
// operator ticks on the day.

export interface ExtraTransfer {
  serviceType: TransportServiceType
  /** What the line says on the quote. */
  label: string
  /** Part of the line id, so two extras on a day cannot collide. */
  slug: string
  /** Other keys that mean the same thing, tried in order. */
  alsoTry?: TransportServiceType[]
  /** Where the rate is looked up when it is not the day's own city — the
   *  airport or station at the OTHER end of a ticket leg. */
  city?: string
  /** A road move between cities: its route (keyed from → to, never by a city). */
  originCity?: string
  destinationCity?: string
  /** The vehicle the day's own line asks for (a 4x4); absent = by group size. */
  vehicleType?: VehicleType
}

/** Boarding the ship / leaving it — derived from the nights unless the day
 *  says. The first night aboard boards; the first day ashore after a night
 *  aboard leaves. A stated value (the day editor's tick) wins either way. */
export function cruiseAssistanceFor(day: ItineraryDay, previousDay?: ItineraryDay | null): { embark: boolean; disembark: boolean } {
  const aboard = day.accommodation_type === 'cruise'
  const wasAboard = previousDay?.accommodation_type === 'cruise'
  return {
    embark: day.services.cruise_embark ?? (aboard && !wasAboard),
    disembark: day.services.cruise_disembark ?? (!aboard && wasAboard),
  }
}

export function extraTransfersFor(day: ItineraryDay, previousDay?: ItineraryDay | null, nextDay?: ItineraryDay | null): ExtraTransfer[] {
  const extras: ExtraTransfer[] = []

  // THE OPERATOR'S OWN LIST (sibling #454): exactly these lines, and nothing
  // derived beside them — the day's vehicle is switched off in the day loop
  // (requiresTransport), and the derived extras below do not run.
  if (day.transport_lines) {
    return day.transport_lines.map((line, n) => {
      const intercity = isIntercityType(line.service_type)
      const from = intercity ? (line.from ?? previousDay?.city ?? '') : undefined
      const to = intercity ? (line.to ?? day.city) : undefined
      const where = intercity ? (to || day.city) : (line.city ?? day.city)
      return {
        serviceType: line.service_type as TransportServiceType,
        label: intercity ? `${line.service_type.replace(/_/g, ' ')} ${from || '?'} → ${to || '?'}` : line.service_type.replace(/_/g, ' '),
        slug: `line-${n + 1}-${line.service_type}`,
        city: where,
        ...(intercity ? { originCity: from, destinationCity: to } : {}),
        ...(line.vehicle_type ? { vehicleType: line.vehicle_type } : {}),
      }
    })
  }

  // ROAD BESIDE A TICKET (sibling #447). A ticket day priced its ticket and
  // nothing more — the operator's decision then. Now a day may SAY it wants
  // the road legs too (road_transfers: true): the transfer to the airport or
  // station at one end and from it at the other. Absent keeps what it was.
  if (day.transport_type && day.road_transfers === true) {
    const { from, to } = legRoute(day.transport_type, day, previousDay, nextDay)
    const station = (label: string, slug: string, city: string): ExtraTransfer => ({
      serviceType: 'transfer_within_city', alsoTry: ['city_transfer'], label, slug, city,
    })
    if (day.transport_type === 'flight') {
      // Departure side: to the airport the flight leaves from. Arrival side:
      // from the airport it lands at — unless the day already has a vehicle
      // there (its arrival service, or its sightseeing, which starts at the
      // airport), so nothing is charged twice.
      if (from) extras.push({ serviceType: 'airport_transfer', label: 'Transfer to the airport', slug: 'road-to-airport', city: from })
      const coveredAtArrival = day.services.airport_arrival || day.services.guide_required || day.attractions.length > 0
      if (to && !coveredAtArrival) extras.push({ serviceType: 'airport_transfer', label: 'Transfer from the airport', slug: 'road-from-airport', city: to })
    } else if (day.transport_type === 'train') {
      if (from) extras.push(station('Transfer to the station', 'road-to-station', from))
      if (to) extras.push(station('Transfer from the station', 'road-from-station', to))
    } else {
      // A sleeper: to the station tonight, in this city; from the station on
      // arrival, in the next day's city. Both belong to the sleeper day.
      if (from) extras.push(station('Transfer to the station', 'road-to-station', from))
      if (to) extras.push(station('Transfer from the station on arrival', 'road-from-station', to))
    }
  }

  // Eating out is a stated meal status ('external'), so the transfer to the
  // restaurant is stated too — no guessing from the title.
  if (day.meals?.dinner === 'external') {
    extras.push({ serviceType: 'outside_dinner', label: 'Dinner transfer', slug: 'dinner-transfer' })
  }
  if (day.city_transfer) {
    // "City Transfer" and "Transfer Within City" are the same thing, and the
    // operator is populating Transfer Within City (2026-09-18). Both are
    // asked for, in that order, so today's 398 City Transfer rows keep
    // working while the new ones land.
    extras.push({
      serviceType: 'transfer_within_city',
      label: 'Local transfer',
      slug: 'city-transfer',
      alsoTry: ['city_transfer'],
    })
  }
  return extras
}

/** The names on the agency's hotel or cruise sheet — what a programme can NAME
 *  (lib/pricing/named-property.ts). Active rows only; read once per calculation. */
async function loadNamedPropertyRows(
  scope: CatalogScope,
  table: 'accommodation_rates' | 'nile_cruises'
): Promise<Array<PropertyRow & { city?: string | null }>> {
  return memoRead(`named-properties|${table}|${scope.tenantId}`, async () => {
    const hotel = table === 'accommodation_rates'
    const { data } = await getSupabaseAdmin()
      .from(table)
      .select(hotel ? 'id, property_name, city, tier, is_preferred' : 'id, ship_name, tier, is_preferred')
      .or(catalogOrExpr(scope))
      .eq('is_active', true)
    return ((data ?? []) as unknown as Array<Record<string, unknown>>).map(r => ({
      id: String(r.id),
      name: (hotel ? r.property_name : r.ship_name) as string | null,
      city: (r.city ?? null) as string | null,
      tier: (r.tier ?? null) as string | null,
      is_preferred: r.is_preferred === true,
    }))
  })
}

// ============================================
// A day's transport, as it WILL be priced — for the day editor (sibling #454)
// ============================================
// The editor shows each day's transport lines before the tour is priced, so
// the operator can change, remove or add them. It has to show exactly what
// pricing will do, so this runs the engine's own steps — parseItinerary →
// determineTransportNeeds / extraTransfersFor → findTransportRate — over the
// editor's current (unsaved) days. Nothing here is a second opinion.

export interface DayTransportPreviewLine {
  serviceType: string
  /** The city the rate is booked in, or the route. */
  city: string
  route?: { from: string; to: string }
  vehicleType: string
  label: string
  /** For the group, or null with `reason` when no exact rate. */
  cost: number | null
  reason?: string
  /** `reason` for the screen to say in the reader's words; the screen adds {vehicle} and {service}. */
  reasonPhrase?: Phrase
  rateName?: string
  /** Derived by the rules (true) or from the day's own list (false). */
  derived: boolean
}

/** The preview found only a rate for somewhere or something else. */
const APPROXIMATE_RATE_ONLY = msg('Only an approximate rate (another city or length) — not used')

export async function previewDayTransport(
  scope: CatalogScope,
  itineraryData: unknown,
  opts: { tourType?: string | null; pax?: number }
): Promise<Array<{ day: number; automatic: boolean; lines: DayTransportPreviewLine[] }>> {
  const days = Array.isArray(itineraryData) ? itineraryData : []
  const itinerary = parseItinerary(days, { dayTour: isDayTourProgramme(opts.tourType, days.length) })
  const [cache, bands, aliasIndex] = await Promise.all([buildTransportCache(scope), tenantVehicleBands(scope.tenantId), loadAttractionAliasIndex(getSupabaseAdmin(), scope.tenantId)])
  const seats = opts.pax ?? 2
  const out: Array<{ day: number; automatic: boolean; lines: DayTransportPreviewLine[] }> = []
  for (let i = 0; i < itinerary.length; i++) {
    const day = itinerary[i]
    const previousDay = groundedNeighbour(itinerary, i, -1)
    const nextDay = groundedNeighbour(itinerary, i, 1)
    const lines: DayTransportPreviewLine[] = []
    // The preview has no hotel chosen: the day's own pickup area, else the
    // city's default; the day's worded sights pick among cards listing theirs.
    const sights = day.attraction_ids && day.attraction_ids.length > 0
      ? undefined
      : [...new Set(day.attractions.flatMap(w => resolveAttractionAlias(w, aliasIndex)))]
    const lookup = (serviceType: string, city: string, route: { from: string; to: string } | undefined, alsoTry: string[], label: string, derived: boolean, asked?: VehicleType) => {
      const vehicleType = asked ?? getVehicleTypeByPax(seats, city, bands)
      const find = (vehicleType: VehicleType) => {
        let match: ReturnType<typeof findTransportRate> = null
        for (const st of [serviceType, ...alsoTry]) {
          match = findTransportRate(cache, { serviceType: st as TransportServiceType, city, duration: '' as never, vehicleType, zone: pickupZoneFor(itinerary, i, city, () => null), sights, ...(route ? { originCity: route.from, destinationCity: route.to } : {}) })
          if (match && match.source !== 'fuzzy') break
        }
        // As pricing does: a cruise's day in Luxor or Aswan takes a city route.
        if (match?.source !== 'db' && match?.source !== 'ambiguous') {
          const car = cruiseCityCar(cache, day, previousDay, { city, serviceType, sights: sights ?? [], vehicleType, seats })
          if (car) match = { rate: car.rate, source: 'db' }
        }
        return match
      }
      const match = matchThatSeats(find, { vehicleType, seats, bands, asked: !!asked })
      const ok = match && match.source === 'db'
      lines.push({
        serviceType, city, route, vehicleType: (ok && match!.vehicle) || vehicleType, label, derived,
        cost: ok ? carCost(match!.rate, seats).cost : null,
        rateName: ok ? (match!.rate.route_name ?? undefined) : undefined,
        reason: ok ? undefined : match?.source === 'ambiguous' || match?.source === 'uncovered' || match?.source === 'too_small'
          ? transportHoleMessage(match, `${vehicleType} ${route ? `${route.from} → ${route.to}` : `in ${city || 'this city'}`}`, '')
          : match ? APPROXIMATE_RATE_ONLY : `No ${vehicleType} rate for ${serviceType.replace(/_/g, ' ')} ${route ? `${route.from} → ${route.to}` : `in ${city || 'this city'}`}`,
        reasonPhrase: ok || match ? undefined
          : route ? { text: msg('No {vehicle} rate for {service} {from} → {to}'), vars: { from: route.from, to: route.to } }
          : city ? { text: msg('No {vehicle} rate for {service} in {city}'), vars: { city } }
          : { text: msg('No {vehicle} rate for {service} in this city') },
      })
    }
    if (day.in_transit) { out.push({ day: day.day, automatic: !day.transport_lines, lines }); continue }
    if (!day.transport_lines) {
      // The rules: the day's one vehicle, as the day loop decides it.
      const hasSightseeing = day.services.guide_required || day.attractions.length > 0 || (day.attraction_ids?.length ?? 0) > 0
      const hasAirportService = day.services.airport_arrival || day.services.airport_departure
      const isIntercityDay = !!previousDay && previousDay.city.toLowerCase() !== day.city.toLowerCase() && !day.transport_type &&
        previousDay.transport_type !== 'sleeping_train' && day.accommodation_type !== 'cruise' && previousDay.accommodation_type !== 'cruise'
      const requires = (hasSightseeing || hasAirportService || isIntercityDay) && !(day.road_transfers === false && !day.transport_type)
      const roadShape = roadShapeAt(itinerary, i)
      if (roadShape?.kind === 'return_included') {
        lines.push({ serviceType: 'intercity_return', city: day.city, route: { from: roadShape.from, to: roadShape.to }, vehicleType: '', derived: true,
          label: `Road transfer back — included in the overnight return priced on day ${itinerary[roadShape.pricedOnIndex].day}`, cost: 0 })
      }
      const requiresHere = requires && !(roadShape?.kind === 'return_included' && !hasSightseeing && !hasAirportService)
      if (requiresHere && day.city) {
        const needs = determineTransportNeeds(day, previousDay, nextDay, roadShape)
        const intercity = isIntercityType(String(needs.serviceType))
        const from = needs.originCity ?? previousDay?.city, to = needs.destinationCity ?? day.city
        lookup(String(needs.serviceType), to, intercity ? { from: from ?? '', to } : undefined, [],
          intercity ? `${String(needs.serviceType).replace(/_/g, ' ')} ${from ?? '?'} → ${to}${needs.originCity ? ' and back' : ''}` : String(needs.serviceType).replace(/_/g, ' '), true)
      }
    }
    // The extras — the derived ones (dinner, local, the road legs of a ticket),
    // or the operator's own list.
    for (const extra of extraTransfersFor(day, previousDay, nextDay)) {
      const route = extra.originCity !== undefined ? { from: extra.originCity ?? '', to: extra.destinationCity ?? '' } : undefined
      lookup(String(extra.serviceType), extra.city ?? day.city, route, (extra.alsoTry ?? []).map(String), extra.label, !day.transport_lines, extra.vehicleType)
    }
    out.push({ day: day.day, automatic: !day.transport_lines, lines })
  }
  return out
}

/** The activity_rates rows a day's activities point at (the motorboat at
 *  Philae, a felucca), in the run currency, keyed by id. Read once per
 *  calculation; only the tenant's own active rows come back, so a foreign or
 *  withdrawn id is simply absent — a hole downstream, never a substitute. */
async function loadActivitiesByIds(scope: CatalogScope, ids: string[]): Promise<Map<string, ActivityRow>> {
  const map = new Map<string, ActivityRow>()
  if (ids.length === 0) return map
  const { data } = await getSupabaseAdmin()
    .from('activity_rates')
    .select('id, activity_name, pricing_type, base_rate_eur, base_rate_non_eur, unit_label, min_capacity, max_capacity, tiers, rate_currency, tenant_id')
    .or(catalogOrExpr(scope))
    .in('id', ids)
    .eq('is_active', true)
  const rows = await normalizeRateRows(getSupabaseAdmin(), 'activity_rates', data as Record<string, unknown>[] | null, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
  for (const r of (rows ?? []) as unknown as ActivityRow[]) map.set(r.id, r)
  return map
}

/** The land packages a trip's days start (Rates → Land packages), in the
 *  run's currency, keyed by id. Only the tenant's own active rows come back,
 *  so a withdrawn id is absent — a gap downstream, never a substitute. */
async function loadLandPackagesByIds(scope: CatalogScope, ids: string[]): Promise<Map<string, LandPackageRow>> {
  const map = new Map<string, LandPackageRow>()
  if (ids.length === 0) return map
  const { data } = await getSupabaseAdmin()
    .from('land_packages')
    .select('id, package_name, city, start_city, duration_days, night_places, meals, includes_transport, includes_local_vehicle, includes_guide, includes_entrance, covered_attractions, vehicle_capacity, base_rate_eur, base_rate_non_eur, rate_currency, description, tenant_id')
    .eq('tenant_id', scope.tenantId)
    .in('id', ids)
    .eq('is_active', true)
  const rows = await normalizeRateRows(getSupabaseAdmin(), 'land_packages', data as Record<string, unknown>[] | null, await getTenantRunCurrency(getSupabaseAdmin(), scope.tenantId), scope.tenantId)
  for (const r of (rows ?? []) as unknown as LandPackageRow[]) map.set(r.id, r)
  return map
}

/** What the package covers, written onto each covered day before anything is
 *  priced — so every step below (transport, guide, meals, nights, entrance)
 *  simply finds nothing to charge for what the package includes. The days are
 *  the provider's, so the agency's own per-sightseeing-day extras (water,
 *  guide tips) do not run on them either. */
function applyLandCoverage(itinerary: ItineraryDay[], coverage: Coverage, packages: ReadonlyMap<string, LandPackageRow>): void {
  for (const day of itinerary) {
    const c = coverage.covered.get(day.day)
    if (!c) continue
    const pkg = packages.get(c.packageId)!
    if (c.transport) {
      // Present-and-empty transport = exactly no vehicle (lib/pricing/transport-lines).
      day.transport_lines = []
      day.day_trip_to = undefined
      day.city_transfer = false
      if (c.endsIn) {
        // The package drives the group back: the day ENDS there — that
        // night's hotel is in that city, and the next day is no road move.
        day.ends_in_city = c.endsIn
        day.city = c.endsIn
      }
    }
    if (c.guide) day.services = { ...day.services, guide_required: false }
    for (const kind of MEAL_KINDS) if (c.meals[kind]) day.meals[kind] = 'included'
    if (c.night) {
      day.accommodation_type = 'none'
      day.services = { ...day.services, hotel_checkin: false }
    }
    if (pkg.includes_entrance) {
      day.attractions = day.attractions.filter(a => !sightCovered(pkg, a))
      if ((pkg.covered_attractions ?? []).length === 0) day.attraction_ids = []
    }
  }
}

/** What a ship whose price includes the sightseeing covers, taken off the days
 *  aboard before anything is priced (lib/pricing/ship-sightseeing). A true
 *  extra is an activity on the day, which stays. Says what was left out. */
function applyShipCoverage(days: ItineraryDay[], shipName: string, throughoutGuide: boolean): string[] {
  const said: string[] = []
  for (const day of days) {
    const sights = day.attractions.length > 0 || (day.attraction_ids?.length ?? 0) > 0
    const ownLines = day.transport_lines?.filter(l => !isSightseeingCar(l.service_type))
    const car = day.transport_lines ? ownLines!.length < day.transport_lines.length : sights || day.services.guide_required || !!day.day_trip_to
    const out = [
      ...(sights ? ['the tickets'] : []),
      ...((sights || day.services.guide_required) && !throughoutGuide ? ['the guide'] : []),
      ...(car ? ['the sightseeing car'] : []),
    ]
    if (out.length === 0) continue
    said.push(`Day ${day.day}: ${shipCoversMessage(shipName, out)}`)
    day.attractions = []
    day.attraction_ids = []
    day.services = { ...day.services, guide_required: false }
    day.day_trip_to = undefined
    if (ownLines) day.transport_lines = ownLines
  }
  return said
}

/** What a transport lookup outside the engine found. */
export interface DayTransportRate { rate: number; rateId: string; vehicleType: string; serviceType: string }

/**
 * The agency's REAL rate for one transport need — the row the tour engine
 * would charge: the service type, the city (or the road FROM → TO), and a
 * vehicle that seats the group. For callers outside the engine (the AI
 * itinerary generator). null = no exact rate: a gap, never a substitute — the
 * nearby-city fallback in findTransportRate is refused here ('fuzzy').
 */
export async function getTransportRateFor(
  scope: CatalogScope,
  need: { serviceType: TransportServiceType; city: string | null | undefined; duration?: TransportDuration; originCity?: string | null; specialVehicleType?: VehicleType; zone?: string | null; sights?: readonly string[] },
  totalPax: number
): Promise<DayTransportRate | null> {
  const where = String(need.city ?? '').trim()
  if (!where) return null
  const [cache, bands] = await Promise.all([buildTransportCache(scope), tenantVehicleBands(scope.tenantId)])
  const vehicleType = need.specialVehicleType ?? getVehicleTypeByPax(totalPax, undefined, bands)
  const match = matchThatSeats(v => findTransportRate(cache, {
    serviceType: need.serviceType, city: where, duration: need.duration ?? ('' as TransportDuration), vehicleType: v,
    originCity: need.originCity ?? undefined, destinationCity: where,
    zone: need.zone, sights: need.sights,
  }), { vehicleType, seats: totalPax, bands, asked: !!need.specialVehicleType })
  if (!match || match.source !== 'db') return null
  const rate = carCost(match.rate, totalPax).cost
  return rate > 0 ? { rate, rateId: match.rate.id, vehicleType: match.vehicle ?? vehicleType, serviceType: need.serviceType } : null
}

/** The one-way airport transfer in a city, for a group of this size. */
export async function getAirportTransferRate(
  scope: CatalogScope,
  city: string | null | undefined,
  totalPax: number
): Promise<{ rate: number; rateId: string; vehicleType: string } | null> {
  return getTransportRateFor(scope, { serviceType: 'airport_transfer', city, duration: 'one_way' }, totalPax)
}

/**
 * Smart transport rate lookup with fallbacks
 */
/** What a transport lookup asks for. */
export type TransportLookup = {
  serviceType: TransportServiceType
  city: string
  duration: TransportDuration
  vehicleType: VehicleType
  originCity?: string
  destinationCity?: string
  /** The pickup area (a zone key) — from the guests' hotel (lib/pricing/transport-zone). */
  zone?: string | null
  /** The day's sights, by fee-sheet name: picks among cards that list theirs. */
  sights?: readonly string[]
  /** The card the day names (ItineraryDay.transport_card): wins when this lookup has it. */
  card?: string | null
}

/**
 * The transport card for a lookup. The cards for the pickup area first; when
 * that area has none that answers (none at all, or none covering the day's
 * sights), a card marked "Any area" of the same city (ANY_ZONE: one price
 * for every area, operator 2026-12-03); only then a nearby city's card.
 */
export function findTransportRate(cache: Map<string, TransportRate>, params: TransportLookup): TransportMatch | null {
  if (isIntercity(params.serviceType)) return findTransportRateInArea(cache, params, true)
  const inArea = findTransportRateInArea(cache, params, false)
  if (inArea && inArea.source !== 'uncovered') return coveringCarNextDoor(cache, params, inArea) ?? inArea
  const anyArea = findTransportRateInArea(cache, { ...params, zone: ANY_ZONE }, false)
  if (anyArea && anyArea.source !== 'uncovered') return coveringCarNextDoor(cache, params, anyArea) ?? anyArea
  const nextDoor = coveringCarNextDoor(cache, params, null)
  if (nextDoor) return nextDoor
  // Cards exist but none covers the day's sights: the gap names all of them.
  if (inArea || anyArea) {
    const gaps = [inArea, anyArea].filter((m): m is Extract<TransportMatch, { source: 'uncovered' }> => m?.source === 'uncovered')
    return { ...gaps[0], cards: [...new Set(gaps.flatMap(g => g.cards))] }
  }
  return findTransportRateInArea(cache, params, true)
}

/**
 * A sightseeing day whose own city has no car covering its sights takes one
 * filed under the city next door that does: "Day tour (Dahshur)" is saved
 * under Giza, and the day is in Cairo. It wins over the city's car that lists
 * no sights, as a covering car of the city itself does; never over the car
 * the day names, nor for guests picked up outside the city's usual area.
 */
function coveringCarNextDoor(cache: Map<string, TransportRate>, params: TransportLookup, own: TransportMatch | null): TransportMatch | null {
  const { sightCards, zones } = cache as TransportCache
  const sights = params.sights ?? []
  if (!sightCards || sights.length === 0 || !SIGHTSEEING_CAR.has(params.serviceType)) return null
  if (params.zone && isNonDefaultZone(zones ?? [], params.city, params.zone)) return null
  if (own?.source === 'ambiguous') return null
  if (own?.source === 'db') {
    if ((own.rate.covers_sights?.length ?? 0) > 0) return null
    if (params.card && chooseNamedCard([own.rate], params.card)) return null
  }
  const cards = [...sightCards.values()].flat().filter(c =>
    c.service_type === params.serviceType && (!c.zone || c.zone === ANY_ZONE) && !c.ambiguity && (c.covers_sights?.length ?? 0) > 0
    && vehicleKey(c.vehicle_type) === vehicleKey(params.vehicleType)
    && String(c.city ?? '').toLowerCase() !== params.city.toLowerCase() && nearbyCity(c.city, params.city))
  const pick = cards.length > 0 ? chooseCardForSights(cards, sights) : null
  if (pick?.kind !== 'card') return null
  const card: TransportRate & { routeChoice?: RouteChoice } = { ...pick.card }
  delete card.routeChoice
  if (pick.routeChoice) card.routeChoice = pick.routeChoice
  return { rate: card, source: 'db' }
}

function findTransportRateInArea(cache: Map<string, TransportRate>, params: TransportLookup, nearby: boolean): TransportMatch | null {
  const found = findTransportRateRaw(cache, params, nearby)
  // Several companies price this journey and none is starred: not a price.
  if (found && found.source === 'db' && found.rate.ambiguity) {
    return { rate: found.rate, source: 'ambiguous', ambiguity: found.rate.ambiguity }
  }
  // A card the day names: that card, when this lookup has it — whether or not
  // any card lists its sights (a price list imported as named routes lists none).
  if (found && found.source === 'db' && params.card) {
    const group = (cache as TransportCache).namedCards?.get(namedCardKey(found.rate))
    const named = group ? chooseNamedCard(group, params.card) : null
    if (named) return { rate: { ...named }, source: 'db' }
  }
  // Cards that list their sights (migration 471): the day's sights choose.
  if (found && found.source === 'db' && params.sights) {
    const group = (cache as TransportCache).sightCards?.get(transportLookupKey(found.rate))
    if (group) {
      const pick = chooseCardForSights(group, params.sights)
      if (pick.kind === 'uncovered') return { rate: found.rate, source: 'uncovered', cards: pick.cards, sights: [...params.sights] }
      // The day's own choice replaces the plain one's warning.
      const card: TransportRate & { routeChoice?: RouteChoice } = { ...pick.card }
      delete card.routeChoice
      if (pick.routeChoice) card.routeChoice = pick.routeChoice
      return { rate: card, source: 'db' }
    }
  }
  return found
}

/** The cards a day may choose from by NAME: the same service, city, area and
 *  vehicle. The length is left out — "City Full Day (8 hrs)" carries one and
 *  its neighbours do not, and the name already says which card it is. */
const namedCardKey = (r: TransportRate) => transportLookupKey({ ...r, duration: undefined })

/** The transport cache, with what a per-day choice needs (migration 471). */
type TransportCache = Map<string, TransportRate> & {
  /** Every card of a lookup whose cards list their sights, by transportLookupKey. */
  sightCards?: Map<string, TransportRate[]>
  /** Every card a day may name, by namedCardKey. */
  namedCards?: Map<string, TransportRate[]>
  /** The tenant's zones, to read a lookup's default area as none. */
  zones?: Array<Pick<CityZone, 'city' | 'key' | 'label' | 'is_default'>>
  /** Every card, after the company choice: a day aboard picks its city
   *  route by the day's sights (lib/pricing/cruise-day-route). */
  cards?: TransportRate[]
}

/** The lengths of a sightseeing car. */
const SIGHTSEEING_CAR = new Set(['day_tour', 'half_day', 'long_day_tour'])

/**
 * The sightseeing car of a cruise's day in Luxor or Aswan when the city has no
 * rate of the kind asked: the city route that names the day's sights, else its
 * full day in town (lib/pricing/cruise-day-route). For a day aboard, and for
 * the day the party leaves the ship. null = no such day, or no such route.
 * One rule for the price and the day editor's preview.
 */
function cruiseCityCar(
  cache: Map<string, TransportRate>,
  day: ItineraryDay,
  previousDay: ItineraryDay | null | undefined,
  ask: { city: string; serviceType: string; sights: readonly string[]; vehicleType: VehicleType; seats: number },
): { rate: TransportRate; pick: RoutePick } | null {
  // An airport run or a dinner transfer with no rate is a gap, not a temple visit.
  if (!SIGHTSEEING_CAR.has(ask.serviceType)) return null
  const byRoad = day.accommodation_type === 'cruise'
    ? !docksideCruiseStop({ city: ask.city, accommodation_type: 'cruise' })
    : cruiseAssistanceFor(day, previousDay).disembark && cruisePort(ask.city)
  if (!byRoad) return null
  const cards = ((cache as TransportCache).cards ?? []).filter(c => !c.ambiguity && c.route_name)
  const pick = pickCruiseDayRoute(cards.map(c => ({
    name: c.route_name || '', service_type: c.service_type, origin_city: c.origin_city || c.city,
    destination_city: c.destination_city, covers_sights: c.covers_sights, defaultArea: !c.zone,
  })), ask.city, ask.sights)
  if (!pick) return null
  const here = (c: string | null | undefined) => String(c ?? '').trim().toLowerCase() === ask.city.trim().toLowerCase()
  const rows = cards.filter(c => c.route_name === pick.name && !c.zone && here(c.origin_city || c.city))
  const rate = rows.find(c => vehicleKey(c.vehicle_type) === vehicleKey(ask.vehicleType))
    ?? rows.filter(c => !c.on_request && (c.capacity_min ?? 1) <= ask.seats && ask.seats <= (c.capacity_max ?? 99))
      .sort((a, b) => (a.capacity_max ?? 99) - (b.capacity_max ?? 99))[0]
  return rate ? { rate, pick } : null
}

/** What a transport lookup found: a definite row, an approximate one (another
 *  city), or several companies with none starred. Only 'db' is a price. */
export type TransportMatch =
  /** `vehicle`: the larger one taken because the first did not seat the group. */
  | { rate: TransportRate; source: 'db' | 'fuzzy'; ambiguity?: undefined; vehicle?: VehicleType }
  | { rate: TransportRate; source: 'ambiguous'; ambiguity: Ambiguity }
  /** Cards list their sights and none covers the day's — a gap naming them. */
  | { rate: TransportRate; source: 'uncovered'; ambiguity?: undefined; cards: string[]; sights: string[] }
  /** The vehicle for this size does not seat it: a gap, never one car for all. */
  | { rate: TransportRate; source: 'too_small'; ambiguity?: undefined; people: number }

/** A price only when the vehicle seats the group: 14 people in one car of 12
 *  is no price (owner, 2026-12-29). Jeeps fill one after another. */
function seatedOrNot(match: TransportMatch | null, people: number): TransportMatch | null {
  if (match?.source !== 'db') return match
  const { rate } = match
  const max = Number(rate.capacity_max)
  if (rate.on_request || parsePeoplePrices(rate.people_prices) || !(max > 0) || max >= people) return match
  return { rate, source: 'too_small', people }
}

/** The vehicles larger than this one, smallest first: the agency's own. */
function largerVehicles(bands: VehicleBand[] | undefined, vehicleType: VehicleType): VehicleType[] {
  const ladder: VehicleType[] = bands && bands.length > 0
    ? bands.filter(b => !b.on_request).sort((a, b) => a.max_pax - b.max_pax || a.min_pax - b.min_pax).map(b => b.key)
    : ['Sedan', 'Minivan', 'Van', 'Minibus', 'Bus']
  const at = ladder.indexOf(vehicleType)
  return at < 0 ? [] : ladder.slice(at + 1)
}

/** The price of a vehicle that seats the group. The agency's list may say a
 *  minivan takes 8 where this route's card says 7: the next size up is tried
 *  before "no vehicle seats them". A vehicle staff asked for is not swapped. */
function matchThatSeats(find: (vehicleType: VehicleType) => TransportMatch | null, ask: { vehicleType: VehicleType; seats: number; bands?: VehicleBand[]; asked?: boolean }): TransportMatch | null {
  const first = seatedOrNot(find(ask.vehicleType), ask.seats)
  if (first?.source !== 'too_small' || ask.asked) return first
  for (const larger of largerVehicles(ask.bands, ask.vehicleType)) {
    const match = seatedOrNot(find(larger), ask.seats)
    if (match?.source === 'db') return { ...match, vehicle: larger }
  }
  return first
}

/** The hole message for a transport lookup that found no price: the
 *  companies to choose between when it was ambiguous, else `fallback`. */
export function transportHoleMessage(match: TransportMatch | null, what: string, fallback: string): string {
  if (match?.source === 'too_small') return `No vehicle seats ${match.people} people on this route (${what}: "${match.rate.route_name || match.rate.vehicle_type}" takes ${match.rate.capacity_max}). Add a larger vehicle in Rates → Transportation, or price this group in the Quote Builder, where you choose the vehicles and how many.`
  if (match?.source === 'ambiguous') return ambiguityMessage(`transport companies price ${what}`, match.ambiguity, 'Rates → Transportation')
  if (match?.source === 'uncovered') return `No ${what} card covers ${match.sights.join(' + ')} (cards: ${match.cards.join(', ')}). Add a card that covers them, or add the sight to a card's "Sights covered", in Rates → Transportation.`
  return fallback
}

function findTransportRateRaw(
  cache: Map<string, TransportRate>,
  params: TransportLookup,
  nearby = true,
): { rate: TransportRate; source: 'db' | 'fuzzy' } | null {
  const { serviceType, city, duration, vehicleType, originCity, destinationCity } = params
  const cityLower = city.toLowerCase()
  // The pickup area, normalised like the cards: the default area is none.
  const zones = (cache as TransportCache).zones ?? []
  const zone = params.zone && isNonDefaultZone(zones, city, params.zone) ? params.zone : ''

  // A ROAD TRANSFER BETWEEN CITIES IS ITS ROUTE, NOT A CITY. The rate form
  // stores the departure in `city` and the engine looks a day up by the day's
  // ARRIVAL city, so the single-city keys below would match a Luxor → Aswan
  // rate to an Aswan → Luxor day and call it definite. An intercity transfer
  // matches on departure → destination only; anything else is a miss, which
  // becomes a hole the operator can see.
  if (isIntercity(serviceType)) {
    const from = (originCity || '').toLowerCase()
    const to = (destinationCity || city || '').toLowerCase()
    if (from && to) {
      const routeKey = [serviceType, from, to, vehicleKey(vehicleType)].join('|')
      if (cache.has(routeKey)) return { rate: cache.get(routeKey)!, source: 'db' }
    }
    return null
  }

  // Priority 1: Exact match (service_type + city + duration + pickup area + vehicle) — definite.
  const exactKey = [serviceType, cityLower, duration, zone, vehicleKey(vehicleType)].join('|')
  if (cache.has(exactKey)) {
    return { rate: cache.get(exactKey)!, source: 'db' }
  }

  // Priority 3: the row carries no duration — which is EVERY row on
  // production: `transportation_rates.duration` is NULL on all 2,040 of them,
  // because the length of a journey is the service type (Half Day is four
  // hours, a day tour eight, a Long Day Tour twelve — operator, 2026-09-18).
  // A row that simply does not use the column is an exact answer for the
  // service type asked for, not an approximate one; treating it as
  // approximate turned every real day-tour rate into a gap.
  const noDurationKey = [serviceType, cityLower, '', zone, vehicleKey(vehicleType)].join('|')
  if (cache.has(noDurationKey)) return { rate: cache.get(noDurationKey)!, source: 'db' }

  // (The old "match without duration, approximately" rule is the exact match
  // above now. A row that DOES carry a different duration is still only ever
  // reached by the nearby-city rule below, as an approximate answer.)

  // Priority 5: Nearby-city substitution (e.g. Luxor for Edfu) — APPROXIMATE.
  if (!nearby) return null
  const fallbackCities = ['luxor', 'aswan', 'cairo']
  for (const fallbackCity of fallbackCities) {
    if (fallbackCity === cityLower) continue

    const fallbackKey = [serviceType, fallbackCity, duration, '', vehicleKey(vehicleType)].join('|')
    if (cache.has(fallbackKey)) {
      return { rate: cache.get(fallbackKey)!, source: 'fuzzy' }
    }
  }

  return null
}

// ============================================
// MAIN PRICING CALCULATION
// ============================================

/**
 * Calculate B2B pricing for a tour template
 * Returns pricing for all pax counts (1-40) with +0 and +1 options
 */
export async function calculateDayBasedPricing(
  params: DayPricingParams,
  { traceSources = false }: DayPricingReport = {}
): Promise<DayPricingResult> {
  const {
    templateId,
    tenantId,
    tier,
    isEurPassport,
    language = 'English',
    travelDate,
    marginPercent = 25,
    markupByType,
    guideGrade: askedGrade,
    guideMode = 'spot',
    requestedPax,
    flightsNotIncluded = false
  } = params
  const throughoutGuide = guideMode === 'throughout'

  // Resolved once per calculation; every rate lookup below is scoped by it.
  const catalogScope = await getCatalogScope(getSupabaseAdmin(), tenantId)
  // The grade asked for, else the agency's first; and its word for it.
  const guideGrades = await memoRead(`guide-grades|${tenantId}`, () =>
    guideGradesForTenant(getSupabaseAdmin() as never, tenantId))
  const defaultGuideGrade = guideGrades[0] ?? DEFAULT_GUIDE_GRADE
  const guideGrade: GuideGrade = askedGrade || defaultGuideGrade
  const guideGradeWord = guideGrade === defaultGuideGrade
    ? ''
    : ((await tenantVocabularyLabels(tenantId, 'guide_grade')).get(guideGrade) ?? guideGrade)

  const warnings: string[] = []
  const services: PricedService[] = []
  const lineSources = new Map<string, LineSource>()
  // The rate behind each line whose price has dates (lib/pricing/expired-prices).
  const datedLines = new Map<string, { table: string; id: string }>()
  const trace = (lineId: string, table: LineSource['table'], id: string | null | undefined, times = 1) => {
    if (traceSources && id) lineSources.set(lineId, { table, id, times })
    if (id && isDatedTable(table)) datedLines.set(lineId, { table, id })
  }

  // Harness Layer 1: collect rate-data gaps instead of fabricating defaults.
  const holes: PricingHole[] = []
  const seenHoleKeys = new Set<string>()
  // Days whose city is a list ("Cairo; Luxor") — filled in once the programme
  // is parsed. See lib/tours/day-city.ts.
  const severalPlaceDays = new Set<number>()
  const addHole = (h: PricingHole) => {
    // A list-city day gets ONE gap that says what is wrong with it. Every
    // lookup made with the list as a city name then misses as well, and
    // reporting those sends the operator to add a sedan rate "in Cairo;
    // Luxor". So does the road transfer the NEXT day appears to need, which
    // exists only because "Cairo; Luxor" is not the same string as "Luxor".
    if (h.kind !== 'template') {
      if (namesSeveralPlaces(h.city)) return
      if (
        h.kind === 'transport' && typeof h.dayNumber === 'number' &&
        severalPlaceDays.has(h.dayNumber - 1) && isIntercity(h.lookupAttempted.split('/')[0])
      ) return
    }
    const key = `${h.kind}|${h.dayNumber ?? ''}|${h.lookupAttempted}`
    if (seenHoleKeys.has(key)) return
    seenHoleKeys.add(key)
    holes.push(h)
  }


  // ============================================
  // STEP 1: Fetch template and parse itinerary
  // ============================================

  // The programme does not change between tiers; read it once per calculation.
  const { data: template, error: templateError } = await memoRead(
    `template|${templateId}`,
    async () => getSupabaseAdmin()
      .from('tour_templates')
      .select(`
        id,
        template_name,
        template_code,
        duration_days,
        tour_type,
        main_attractions,
        itinerary
      `)
      .eq('id', templateId)
      .single()
  )

  if (templateError || !template) {
    console.error('❌ Template not found:', templateId)
    return {
      success: false,
      templateId,
      templateName: 'Unknown',
      tier,
      totalDays: 0,
      hotelNights: 0,
      cruiseNights: 0,
      singleSupplement: 0,
      tripleReduction: 0,
      services: [],
      paxPricing: [],
      complete: false,
      holes: [],
      currency: 'EUR',
      marginPercent,
      warnings: ['Template not found']
    }
  }

  const t = template as any


  // The template's own tour_type is a package signal the engine always
  // SELECTed and never read: a 'day_tour' (or half_day / stopover) is by
  // definition a day trip — no accommodation, no airport transfers sold —
  // yet it priced full-package shaped. An explicit packageType from the
  // caller still wins.
  const effectivePackageType =
    (params as { packageType?: string }).packageType ??
    (SINGLE_DAY_TOUR_TYPES.includes(t.tour_type ?? '') ? 'day-trips' : undefined)

  // A day tour by its type, or by being one day long: a one-day programme
  // cannot have an overnight either (#461).
  const isDayTour = isDayTourProgramme(t.tour_type, Array.isArray(t.itinerary) ? t.itinerary.length : 0)
  const itinerary = parseItinerary(t.itinerary, { packageType: effectivePackageType, dayTour: isDayTour, tourAttractions: t.main_attractions })
  const totalDays = itinerary.length || t.duration_days || 1

  if (itinerary.length === 0) {
    // A HOLE, not a warning. hotelNights/cruiseNights are counted from the
    // itinerary's days, never from duration_nights — so a 3-night package with
    // no day structure priced with ZERO accommodation and still reported a
    // number. A warning in the response is not enough when the output is a
    // price: the harness rule is that a price is deliverable only when
    // complete, and complete means no holes (pricing-types.ts).
    //
    // 'template' is the existing kind for a gap found before any rate lookup —
    // the same shape the AI build-quote route uses when no template matches.
    addHole({
      kind: 'template',
      reason: 'missing',
      tier,
      lookupAttempted: `tour_templates.itinerary for template ${templateId}`,
      message:
        'This tour has no day-by-day itinerary, so its nights, meals and ' +
        'transport cannot be priced. Add the days under Details → Day-by-Day ' +
        'Itinerary, or price this tour through its variations instead of the ' +
        'day builder.',
    })
    warnings.push('No itinerary data found - using defaults')
  }

  // A DAY THAT SAYS NOTHING IS NOT A DAY THAT COSTS NOTHING. Found on live
  // data, 2026-09-20: 27 of Sawa Tours' 48 days are a title and a description
  // and nothing else — no city, no sightseeing, no night. The engine had
  // nothing to look up, so it recorded no gap, and nine full-day tours came
  // out COMPLETE at 12.50 per person: the price of the lunch. Only a flag on
  // the template was keeping that figure off the tours page. A price is
  // deliverable when every component traces to a rate; a day with no
  // components has not been priced, it has been skipped.
  // A DAY IS IN ONE CITY. 21 of 144 live days store a list there; every rate
  // is keyed by the day's city, so none of them could be found. The list is
  // not split and read by position — lib/tours/day-city.ts has the three live
  // rows that break every such rule. One gap, on the day, saying what to do.
  for (const day of itinerary) {
    if (!namesSeveralPlaces(day.city)) continue
    severalPlaceDays.add(day.day)
    addHole({
      kind: 'template',
      reason: 'missing',
      tier,
      dayNumber: day.day,
      city: day.city,
      lookupAttempted: `the one city day ${day.day} is priced in`,
      message:
        `Day ${day.day}: ${severalPlacesReason(day.city)}. Open the tour in Tour ` +
        `Manager, press Edit on the day and choose one.`,
    })
  }

  for (const day of itinerary) {
    if (!day.unstated) continue
    addHole({
      kind: 'template',
      reason: 'missing',
      tier,
      dayNumber: day.day,
      lookupAttempted: `what day ${day.day} includes (city, sightseeing, night)`,
      message:
        `Day ${day.day} ("${day.title}") is only a description: it does not say ` +
        `where it is, what is visited or where the night is, so nothing on it can ` +
        `be priced. Open the tour in Tour Manager, press Edit on the day and fill in ` +
        `its city and the attractions it visits.`,
    })
  }

  // A TOUR THAT ASKS FOR NOTHING BUT MEALS IS NOT PRICED EITHER. Reported from
  // production, 2026-09-21: Sawa Tours' "Aswan Highlights — Unfinished Obelisk,
  // High Dam & Philae" in the B2B calculator at 12.50 per person, one line in
  // the breakdown (Lunch), no gap, and Save as Quote enabled. The guard above
  // had told the operator to fill in the day; they gave it a city (Aswan) and
  // "no night" — and that guard deliberately lets a day with just a city
  // through, because in a multi-day package a free day is a real day.
  //
  // It is, when the REST of the tour has something to price. When no day of
  // the programme asks for a sight, a guide, a night, a transfer or a journey,
  // the whole price is the meals, and a lunch is not the price of a tour. So
  // the test is on the programme, not the day: one empty departure day in a
  // twelve-day package is left alone.
  // A DAY TOUR THAT NAMES NO ATTRACTION. Its guide, vehicle and tips are asked
  // for regardless (see parseItinerary) — but entrance fees are priced per
  // attraction, and nobody can price a ticket to a place that was not named.
  // One gap, for the one thing that is actually missing.
  for (const day of itinerary) {
    if (!day.dayTourWithoutAttractions) continue
    addHole({
      kind: 'entrance',
      reason: 'missing',
      tier,
      dayNumber: day.day,
      lookupAttempted: `the attractions day ${day.day} visits`,
      message:
        `Day ${day.day} ("${day.title}") ${DAY_TOUR_NO_ATTRACTIONS}. Open the tour in Tour Manager, ` +
        `press Edit on the day and pick the attractions it visits.`,
    })
  }

  // A DAY MUST SAY WHETHER IT HAS SIGHTSEEING. Everything a sightseeing day
  // costs — entrance fees, guide, vehicle, tips — follows from its attractions,
  // so a day that names none and says nothing was priced as a free day without
  // anyone having decided that. On production 28 of Sawa Tours' 48 days and 3
  // of Travel2Egypt's 40 were in that state (lib/tours/day-sightseeing.ts). The
  // operator's rule for meals, applied here: a blank is not "none".
  for (const day of itinerary) {
    if (!day.sightseeingUnstated || day.unstated) continue // `unstated` said more, above
    addHole({
      kind: 'template',
      reason: 'missing',
      tier,
      dayNumber: day.day,
      lookupAttempted: `whether day ${day.day} includes sightseeing`,
      message:
        `Day ${day.day} ("${day.title}") ${SIGHTSEEING_NOT_STATED}. Open the tour in ` +
        `Tour Manager, press Edit on the day, and ${SIGHTSEEING_HOW_TO_STATE}.`,
    })
  }

  const asksBeyondMeals = (d: ItineraryDay): boolean =>
    d.accommodation_type !== 'none' ||
    d.attractions.length > 0 ||
    (d.attraction_ids?.length ?? 0) > 0 ||
    // A picked activity is what the day sells (Travel2Egypt's Nubian village by
    // motor boat: the boat, nothing else — no guide, no car, no sights), not a meal.
    (d.activity_ids?.length ?? 0) > 0 ||
    d.services.guide_required ||
    d.services.airport_arrival || d.services.airport_departure ||
    d.services.hotel_checkin || d.services.hotel_checkout ||
    Boolean(d.transport_type) || d.city_transfer === true || Boolean(d.transport)
  if (itinerary.length > 0 && !itinerary.some(asksBeyondMeals)) {
    for (const day of itinerary) {
      if (day.unstated || day.sightseeingUnstated) continue // already said, above
      addHole({
        kind: 'template',
        reason: 'missing',
        tier,
        dayNumber: day.day,
        lookupAttempted: `what day ${day.day} visits or includes`,
        message:
          `Day ${day.day} ("${day.title}") says where it is${day.city ? ` (${day.city})` : ''} but not what ` +
          `happens on it: no sights, no guide, no transport, no night. Only its meals could be priced, ` +
          `and a meal is not the price of a tour. Open the tour in Tour Manager, press Edit on the day ` +
          `and pick the attractions it visits — the guide, the vehicle and the tips follow from them.`,
      })
    }
  }



  // ============================================
  // STEP 1b: LAND PACKAGES (migration 462)
  // ============================================
  // A package (the Bahariya desert trip) is charged once, per person, on the
  // day it starts; on the days it covers, what it includes is taken off the
  // days BEFORE pricing, so no step below charges it again.
  const landPackageIds = [...new Set(itinerary.map(d => d.land_package_id).filter((v): v is string => !!v))]
  const landPackages = await loadLandPackagesByIds(catalogScope, landPackageIds)
  const landCoverage = landPackageCoverage(itinerary, landPackages)
  for (const h of landCoverage.holes) {
    addHole({ kind: 'activity', reason: 'missing', tier, dayNumber: h.day, lookupAttempted: `land package on day ${h.day}`, message: h.message })
  }
  applyLandCoverage(itinerary, landCoverage, landPackages)

  // ============================================
  // STEP 2: Analyze accommodation types
  // ============================================

  const hotelDays = itinerary.filter(d => d.accommodation_type === 'hotel')
  const cruiseDays = itinerary.filter(d => d.accommodation_type === 'cruise')
  const hotelNights = hotelDays.length
  const cruiseNights = cruiseDays.length



  // ============================================
  // STEP 3: Build transport cache
  // ============================================

  const transportCache = await buildTransportCache(catalogScope)
  const vehicleBands = await tenantVehicleBands(tenantId)

  // ============================================
  // STEP 4: Fetch all required rates
  // ============================================

  // Each night is priced at its own date: a stay can cross two price periods
  // (owner, 2026-12-29). A trip with no date reads the rates as before.
  const dateOfNight = (day: number | undefined): string | undefined =>
    (day ? nightDate(travelDate, day) : null) ?? travelDate

  let cruiseRates: CruiseNightRate | null = null
  if (cruiseNights > 0) {
    const firstCruiseDay = cruiseDays[0]
    // A cruise night may NAME its ship for this tier, exactly as a hotel night
    // names its hotel. One sailing, so the first cruise day that says which
    // ship decides it. Absent, the engine picks as it always has.
    const chosenShip = cruiseDays.map(d => d.property_by_tier?.[tier]).find(Boolean) ?? null
    // The ship the programme NAMES wins over the tier — same rule as a hotel.
    const namedShip: NamedPick = chosenShip
      ? { kind: 'none' }
      : pickNamedProperty(
          [t.template_name, ...cruiseDays.flatMap(d => [d.title, d.description])],
          await loadNamedPropertyRows(catalogScope, 'nile_cruises'),
          tier
        )
    // The first sailing's nights narrow the ships to the sailing it really is.
    const sailingNights = cruiseSailings(itinerary)[0]?.nights ?? null
    const cr = namedShip.kind === 'ambiguous' ? null : await getCruiseRates(catalogScope, tier, firstCruiseDay?.city, dateOfNight(firstCruiseDay?.day), {
      rateId: chosenShip ?? (namedShip.kind === 'one' ? namedShip.rateId : undefined),
      isEurPassport,
      nights: sailingNights,
    })
    if (namedShip.kind === 'ambiguous') {
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `ship named in the programme: ${namedShip.names.join(', ')}`,
        message: namedAmbiguityMessage(namedShip, 'ship', 'for this sailing', 'Rates → Cruises'),
      })
    } else if (cr && cr.source === 'db') {
      cruiseRates = cr
      if (cr.sightseeingIncluded) warnings.push(...applyShipCoverage(cruiseDays, cr.shipName, throughoutGuide))
      // A sailing with fixed departure days cannot start on another one.
      // Priced, not blocked — the numbers are real and the operator may be
      // moving the itinerary to fit — but a quote nobody can book must not look
      // clean, and this is the only place that knows the ship's schedule.
      // Silent for a ship with no fixed day, which is most of them.
      if (firstCruiseDay && travelDate) {
        const start = Date.parse(`${travelDate.slice(0, 10)}T00:00:00Z`)
        const boards = Number.isNaN(start)
          ? null
          : new Date(start + (firstCruiseDay.day - 1) * 86400000).toISOString().slice(0, 10)
        if (!sailsOn(cr.sailingDays, boards)) {
          warnings.push(
            `${cr.shipName || 'The cruise'} departs ${sailingDaysLabel(cr.sailingDays)}, but day ${firstCruiseDay.day} boards on ${boards}. ` +
            'Move the cruise day, or pick a sailing that leaves then.'
          )
        }
      }
    } else if (cr?.ambiguous) {
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `cruise rate (${tier})`,
        message: ambiguityMessage(`${tier} cruises${firstCruiseDay?.city ? ` from ${firstCruiseDay.city}` : ''}`, cr.ambiguous, 'Rates → Cruises'),
      })
    } else if (cr?.noDuration) {
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `nights of ${cr.noDuration.propertyName} (${tier})`,
        message: `${cr.noDuration.propertyName} is priced per trip and does not say how many nights that trip is, so a night aboard cannot be priced. Set one Duration on it in Rates → Cruises, or enter its per-person-per-night rate.`,
      })
    } else if (cr?.noPrice) {
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `price of ${cr.noPrice.propertyName} (${tier})`,
        message: `${cr.noPrice.propertyName} is on your cruise sheet with no price. Enter its rate in Rates → Cruises.`,
      })
    } else if (cr?.periodBlank) {
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        lookupAttempted: `cruise nightly rate in period "${cr.periodBlank.periodName}" (${tier})`,
        message: `${cr.periodBlank.propertyName}'s "${cr.periodBlank.periodName}" period has no nightly rate. Fill it in Rates → Cruises, or use a period that has one.`,
      })
    } else if (cr?.periodGap) {
      // The cruise EXISTS and has contract periods — the travel date falls in
      // a gap between them. One hole naming the uncovered date; never the
      // base columns, which hold the first period's rate.
      addHole({
        kind: 'cruise',
        reason: 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `cruise rate period covering ${cr.periodGap.date} (${tier})`,
        message: `${cr.periodGap.propertyName} has rate periods, but none covers ${cr.periodGap.date}. Add a period for that date in Rates → Cruises.`,
      })
    } else {
      addHole({
        kind: 'cruise',
        reason: cr ? 'fuzzy' : 'missing',
        tier,
        city: firstCruiseDay?.city,
        lookupAttempted: `cruise rate (${tier})`,
        message: `No exact ${tier} cruise rate. Add it in Rates → Cruises.`,
      })
    }
  }

  // Fetch per-city hotel rates concurrently (deduped cities), then apply in
  // deterministic order so results/holes match the previous serial version.
  // A day with no city cannot be given a hotel: there is nothing to look up.
  // One hole naming the days, and no lookup with an empty city (which would
  // otherwise match whatever the query's ilike returned first).
  const daysWithoutCity = hotelDays.filter(d => !d.city || !d.city.trim())
  if (daysWithoutCity.length > 0) {
    const dayList = daysWithoutCity.map(d => d.day).join(', ')
    addHole({
      kind: 'hotel',
      reason: 'missing',
      tier,
      lookupAttempted: `hotel rate for day(s) ${dayList} (no city)`,
      message: `Day ${dayList} names no city, so no hotel can be priced for ${daysWithoutCity.length === 1 ? 'that night' : 'those nights'}. Set the city on the day.`,
    })
  }

  const hotelCities = [...new Set(hotelDays.map(d => d.city).filter(c => c && c.trim()))]
  // A day may NAME the hotel for this tier (property_by_tier). The engine
  // pins to it rather than picking: a chosen hotel that is switched off or
  // deleted becomes a hole, never a silent substitution by whatever else is
  // in that city. One choice per city per tier, taken from the first day
  // there that makes one.
  const chosenByCity = new Map<string, string>()
  for (const day of hotelDays) {
    const chosen = day.property_by_tier?.[tier]
    if (chosen && day.city && !chosenByCity.has(day.city)) chosenByCity.set(day.city, chosen)
  }
  // A hotel the programme NAMES wins over the tier (lib/pricing/named-property):
  // the full name of a hotel on the agency's own sheet, written in the text of
  // the nights in that city. A pick on the day still comes first; with no name,
  // the tier's own hotel — the only one, or the one starred — as before.
  const namedHotelByCity = new Map<string, NamedPick>()
  if (hotelCities.some(city => !chosenByCity.has(city))) {
    const hotelSheet = await loadNamedPropertyRows(catalogScope, 'accommodation_rates')
    for (const city of hotelCities) {
      if (chosenByCity.has(city)) continue
      const inCity = hotelSheet.filter(r => (r.city ?? '').trim().toLowerCase() === city.trim().toLowerCase())
      const texts = hotelDays.filter(d => d.city === city).flatMap(d => [d.title, d.description])
      namedHotelByCity.set(city, pickNamedProperty(texts, inCity, tier))
    }
  }
  const hotelRateIdFor = (city: string): string | null => {
    const named = namedHotelByCity.get(city)
    return chosenByCity.get(city) ?? (named?.kind === 'one' ? named.rateId : null)
  }
  const hotelRatesMap = new Map<string, NonNullable<Awaited<ReturnType<typeof getHotelRates>>>>()
  const hotelResults = await Promise.all(
    hotelCities.map(city =>
      getHotelRates(catalogScope, city, tier, dateOfNight(hotelDays.find(d => d.city === city)?.day), { rateId: hotelRateIdFor(city), isEurPassport })
    )
  )
  hotelCities.forEach((city, i) => {
    const rates = hotelResults[i]
    const named = namedHotelByCity.get(city)
    if (named?.kind === 'ambiguous') {
      // Named, and not resolvable: never quietly replaced by the tier's hotel.
      addHole({
        kind: 'hotel',
        reason: 'missing',
        tier,
        city,
        lookupAttempted: `hotel named in the programme (${city}): ${named.names.join(', ')}`,
        message: namedAmbiguityMessage(named, 'hotel', `in ${city}`, 'Rates → Hotels'),
      })
    } else if (rates && rates.source === 'db') {
      hotelRatesMap.set(city, rates)
    } else if (rates?.ambiguous) {
      addHole({
        kind: 'hotel',
        reason: 'missing',
        tier,
        city,
        lookupAttempted: `hotel rate (${city}, ${tier})`,
        message: ambiguityMessage(`${tier} hotels in ${city}`, rates.ambiguous, 'Rates → Hotels'),
      })
    } else if (rates?.noPrice) {
      addHole({
        kind: 'hotel',
        reason: 'missing',
        tier,
        city,
        lookupAttempted: `price of ${rates.noPrice.propertyName} (${city}, ${tier})`,
        message: `${rates.noPrice.propertyName} is on your hotel sheet with no price. Enter its rate in Rates → Hotels.`,
      })
    } else if (rates?.periodBlank) {
      addHole({
        kind: 'hotel',
        reason: 'missing',
        tier,
        city,
        lookupAttempted: `hotel nightly rate in period "${rates.periodBlank.periodName}" (${city}, ${tier})`,
        message: `${rates.periodBlank.propertyName}'s "${rates.periodBlank.periodName}" period has no nightly rate. Fill it in Rates → Hotels, or use a period that has one.`,
      })
    } else if (rates?.periodGap) {
      // The hotel EXISTS and has contract periods — the travel date falls in
      // a gap between them. One hole per property naming the uncovered date;
      // never the base columns, which hold the first period's rate.
      addHole({
        kind: 'hotel',
        reason: 'missing',
        tier,
        city,
        lookupAttempted: `hotel rate period covering ${rates.periodGap.date} (${city}, ${tier})`,
        message: `${rates.periodGap.propertyName} has rate periods, but none covers ${rates.periodGap.date}. Add a period for that date in Rates → Hotels.`,
      })
    } else {
      addHole({
        kind: 'hotel',
        reason: rates ? 'fuzzy' : 'missing',
        tier,
        city,
        lookupAttempted: `hotel rate (${city}, ${tier})`,
        message: `No exact ${tier} hotel rate for ${city}. Add it in Rates → Hotels.`,
      })
    }
  })

  // The nights themselves, from the hotels and the ship found above. A night
  // no period covers is a gap naming its date, and adds nothing.
  const ratesByNight = new Map<number, HotelNightRate>()
  const saidGaps = new Set<string>()
  const nightGap = (kind: 'hotel' | 'cruise', rate: HotelNightRate | CruiseNightRate, day: { day: number; city: string }) => {
    const page = kind === 'hotel' ? 'Rates → Hotels' : 'Rates → Cruises'
    const { periodGap: gap, periodBlank: blank } = rate
    const key = `${kind}|${gap ? `${gap.propertyName}|${gap.date}` : blank ? `${blank.propertyName}|${blank.periodName}` : day.day}`
    if (saidGaps.has(key)) return
    saidGaps.add(key)
    addHole({
      kind,
      reason: 'missing',
      tier,
      dayNumber: day.day,
      city: day.city,
      lookupAttempted: gap ? `${kind} rate period covering ${gap.date} (${day.city}, ${tier})` : `${kind} nightly rate (${day.city}, ${tier})`,
      message: gap
        ? `${gap.propertyName} has rate periods, but none covers ${gap.date}. Add a period for that date in ${page}.`
        : blank
          ? `${blank.propertyName}'s "${blank.periodName}" period has no nightly rate. Fill it in ${page}, or use a period that has one.`
          : `No ${kind} price for the night of day ${day.day}. Add it in ${page}.`,
    })
  }
  for (const day of hotelDays) {
    const found = hotelRatesMap.get(day.city)
    if (!found) continue
    const night = found.onNight?.(dateOfNight(day.day)) ?? found
    if (night.source === 'db') ratesByNight.set(day.day, night)
    else nightGap('hotel', night, day)
  }
  const cruiseNightRates: Array<{ day: number; rate: CruiseNightRate }> = []
  for (const day of cruiseRates ? cruiseDays : []) {
    const night: CruiseNightRate = cruiseRates!.onNight?.(dateOfNight(day.day)) ?? cruiseRates!
    if (night.source === 'db') cruiseNightRates.push({ day: day.day, rate: night })
    else nightGap('cruise', night, day)
  }
  /** Nights aboard at one price, in a row: one line each. */
  const cruiseRuns = (price: (r: CruiseNightRate) => number | null | undefined) => {
    const runs: Array<{ day: number; nights: number; price: number | null }> = []
    for (const { day, rate } of cruiseNightRates) {
      const at = price(rate) ?? null
      const run = runs[runs.length - 1]
      if (run && run.price === at) run.nights++
      else runs.push({ day, nights: 1, price: at })
    }
    return runs
  }

  // These four are independent — fetch concurrently. Water cost is
  // admin-configurable via Rates → Fixed Costs (fixed_daily_costs); falls back
  // to €2 (the previous hardcoded value) if the table is empty.
  // The guide rate is PER CITY (lib/guides/guide-language): each day asks for
  // its own city's row. Rows are read once per grade and duration (memoised),
  // so this is one read, not one per day.
  const quoteGuideMode = throughoutGuide ? 'throughout' : 'spot'
  const guideRateFor = (city: string | null | undefined, duration?: 'meet_greet') =>
    getGuideRate(catalogScope, language, tier, { grade: guideGrade, ...(duration ? { duration } : {}), city, mode: quoteGuideMode })
  const [meals, tippingRows, fixedDailyCosts] = await Promise.all([
    loadMealRates(catalogScope, tier),
    loadTippingRows(catalogScope),
    getTenantRunCurrency(getSupabaseAdmin(), catalogScope.tenantId).then(run => getFixedDailyCosts(catalogScope.tenantId, run)),
  ])
  const mealRates = meals?.result ?? null
  const waterCostPerPax = fixedDailyCosts.waterPerPersonPerDay

  // ============================================
  // STEP 5: Calculate Single Supplement & Triple Reduction (whole tour)
  // ============================================

  let singleSupplement = 0
  let tripleReduction = 0

  for (const day of hotelDays) {
    const hotelRate = ratesByNight.get(day.day)
    if (hotelRate) {
      singleSupplement += hotelRate.singleSuppNight
      tripleReduction += hotelRate.tripleRedNight || 0
    }
    // Missing/fuzzy hotel rate already recorded as a hole in STEP 4 — add nothing.
  }

  for (const { rate } of cruiseNightRates) {
    singleSupplement += rate.singleSuppNight
    tripleReduction += rate.tripleRedNight || 0
  }
  // One guest alone, on a ship with no single supplement: said, never guessed.
  if (requestedPax === 1) {
    const missing = new Map<string, number[]>()
    for (const { day, rate } of cruiseNightRates) {
      if (rate.ppdNight > 0 && !(rate.singleSuppNight > 0)) missing.set(rate.shipName, [...(missing.get(rate.shipName) ?? []), day])
    }
    for (const [ship, on] of missing) warnings.push(noSinglePriceText(ship, on))
  }

  // ----- THROUGHOUT GUIDE: bed each night (fixed) — B-item 1 -----
  // From that night's period guide_rate ("Guide Bed / Night" on the rate
  // periods). One hole per property when the concession is blank — a
  // missing guide bed is a gap in the contract data, never a free bed.
  let guideBedCosts = 0
  const guideBedLines: PricedService[] = []
  if (throughoutGuide) {
    const holedBedCities = new Set<string>()
    for (const day of hotelDays) {
      const hotelRate = ratesByNight.get(day.day)
      if (!hotelRate) continue // the hotel itself is already a hole (STEP 4)
      if (hotelRate.guideBedNight != null) {
        guideBedCosts += hotelRate.guideBedNight
        guideBedLines.push({
          id: `day${day.day}-guide-bed`,
          dayNumber: day.day,
          serviceType: 'accommodation',
          serviceName: `Throughout Guide — bed (${hotelRate.hotelName})`,
          quantity: 1,
          quantityMode: 'fixed',
          unitCost: hotelRate.guideBedNight,
          lineTotal: hotelRate.guideBedNight,
          rateSource: 'accommodation_rates',
          isPerPax: false,
          isOptional: false,
        })
      } else if (!holedBedCities.has(day.city)) {
        holedBedCities.add(day.city)
        addHole({
          kind: 'hotel',
          reason: 'missing',
          tier,
          city: day.city,
          lookupAttempted: `guide bed rate (${hotelRate.hotelName})`,
          message: `${hotelRate.hotelName} has no "Guide Bed / Night" on its rate periods — the throughout guide's bed cannot be priced. Add it in Rates → Hotels.`,
        })
      }
    }
    if (cruiseRates && cruiseNights > 0) {
      const runs = cruiseRuns(r => r.guideBedNight)
      for (const [i, run] of runs.entries()) {
        if (run.price === null) continue
        guideBedCosts += run.price * run.nights
        guideBedLines.push({
          id: i === 0 ? `cruise-guide-bed` : `cruise-guide-bed-day${run.day}`,
          dayNumber: run.day,
          serviceType: 'cruise',
          serviceName: `Throughout Guide — cabin (${cruiseRates.shipName})`,
          quantity: run.nights,
          quantityMode: 'fixed',
          unitCost: run.price,
          lineTotal: run.price * run.nights,
          rateSource: 'nile_cruises',
          isPerPax: false,
          isOptional: false,
        })
      }
      if (runs.some(r => r.price === null)) {
        addHole({
          kind: 'cruise',
          reason: 'missing',
          tier,
          lookupAttempted: `guide cabin rate (${cruiseRates.shipName})`,
          message: `${cruiseRates.shipName} has no "Guide Bed / Night" on its rate periods — the throughout guide's cabin cannot be priced. Add it in Rates → Cruises.`,
        })
      }
    }
  }





  // ============================================
  // TICKET LEGS (B-item 2): flights, day trains, sleeping trains
  // ============================================
  // Legs collected from the parsed days; only the needed catalogues are
  // fetched, currency-normalized. Selection never guesses: named row →
  // exactly one active match → a hole listing the candidates by name.
  // Fares are per-person and sit in per-pax tour cost — so age-based child
  // discounts apply to them (the sibling's documented simplification).
  const ticketLegs = collectTicketLegs(itinerary)
  let ticketFaresPerPax = 0
  // The flights' share of it: flights and trains may be marked up differently.
  let flightFaresPerPax = 0
  let ticketGuideSeatCost = 0
  const ticketGuideLines: PricedService[] = []
  if (ticketLegs.length > 0) {
    const runCurrencyForTickets = await getTenantRunCurrency(getSupabaseAdmin(), catalogScope.tenantId)
    // A non-EU traveller pays the non-EU fare only when one is ENTERED (above
    // zero) — else the EU fare, the rule hotels and cruises already follow.
    // `nonEur ?? eur` read a stored 0 as a free ticket: the sleeper form has
    // one fare and never filled the non-EU column, so every sleeper on
    // production priced non-EU travellers at 0 (operator, 2026-11-15).
    const passengerFare = (eur: unknown, nonEur: unknown): number | null => {
      const v = isEurPassport ? eur : (typeof nonEur === 'number' && nonEur > 0 ? nonEur : eur)
      return typeof v === 'number' && v >= 0 ? v : null
    }
    const validFor = (row: { rate_valid_from?: string | null; rate_valid_to?: string | null }): boolean =>
      !travelDate ||
      ((!row.rate_valid_from || row.rate_valid_from <= travelDate) &&
        (!row.rate_valid_to || row.rate_valid_to >= travelDate))

    const TICKET_COLUMNS = {
      flight_rates:
        'id, airline, flight_number, cabin_class, route_from, route_to, base_rate_eur, tax_eur, base_rate_non_eur, tax_non_eur, guide_rate, rate_valid_from, rate_valid_to, rate_currency, is_active',
      train_rates:
        'id, origin_city, destination_city, operator_name, class_type, rate_eur, guide_rate, rate_valid_from, rate_valid_to, rate_currency, is_active',
      sleeping_train_rates:
        'id, origin_city, destination_city, operator_name, supplier_id, cabin_type, rate_oneway_eur, rate_oneway_non_eur, guide_rate, rate_valid_from, rate_valid_to, rate_currency, is_active',
    } as const
    const fetchMode = async (table: keyof typeof TICKET_COLUMNS) => {
      const { data } = await getSupabaseAdmin()
        .from(table)
        .select(TICKET_COLUMNS[table])
        .or(catalogOrExpr(catalogScope))
        .eq('is_active', true)
      return normalizeRateRows(getSupabaseAdmin(), table, (data ?? []) as unknown as Record<string, unknown>[], runCurrencyForTickets, catalogScope.tenantId)
    }
    const [flightRows, trainRows, sleeperRows] = await Promise.all([
      // A land-only price needs a flight row only for a throughout guide's seat.
      ticketLegs.some(l => l.mode === 'flight') && (!flightsNotIncluded || throughoutGuide) ? fetchMode('flight_rates') : Promise.resolve([]),
      ticketLegs.some(l => l.mode === 'train') ? fetchMode('train_rates') : Promise.resolve([]),
      ticketLegs.some(l => l.mode === 'sleeping_train') ? fetchMode('sleeping_train_rates') : Promise.resolve([]),
    ])

    const MODE_RATES_PAGE = { flight: 'Rates → Flights', train: 'Rates → Trains', sleeping_train: 'Rates → Sleeping Trains' } as const

    interface FlightTicketRow {
      id: string; airline: string; flight_number?: string | null; cabin_class?: string | null
      route_from: string; route_to: string
      base_rate_eur: number | null; tax_eur: number | null
      base_rate_non_eur: number | null; tax_non_eur: number | null
      guide_rate?: number | null; rate_valid_from?: string | null; rate_valid_to?: string | null
    }
    interface TrainTicketRow {
      id: string; origin_city: string; destination_city: string
      operator_name?: string | null; class_type?: string | null
      rate_eur: number | null; guide_rate?: number | null
      rate_valid_from?: string | null; rate_valid_to?: string | null
    }

    // Day-train classes in the agency's words (Settings → Your vocabulary).
    const trainClassLabel = ticketLegs.some(l => l.mode === 'train')
      ? await tenantVocabularyLabeller(catalogScope.tenantId, 'train_class')
      : (key: string | null | undefined) => key ?? ''
    // Airlines too: rows store the carrier KEY (348); lines and holes name the carrier.
    const airlineLabel = ticketLegs.some(l => l.mode === 'flight')
      ? await tenantVocabularyLabeller(catalogScope.tenantId, 'airline')
      : (key: string | null | undefined) => key ?? ''

    for (const leg of ticketLegs) {
      const route = `${leg.from} → ${leg.to}`
      const addLegHole = (message: string, lookup: string) =>
        addHole({
          kind: 'transport',
          reason: 'missing',
          tier,
          dayNumber: leg.dayNumber,
          lookupAttempted: lookup,
          message,
        })

      if (leg.mode === 'flight' && flightsNotIncluded && !throughoutGuide) {
        // Land-only: the flight is the travellers' own purchase. The leg is
        // still a flight — its airport assistance and transfers are priced
        // from ticketLegs below — only the fare is left out, and a missing
        // fare is no gap in a price that does not contain it.
        services.push({
          id: `day${leg.dayNumber}-flight-not-included`,
          dayNumber: leg.dayNumber,
          serviceType: 'flight',
          serviceName: `Flight ${route} — not included in this price`,
          quantity: 1,
          quantityMode: 'per_pax',
          unitCost: 0,
          lineTotal: 0,
          rateSource: 'none',
          isPerPax: true,
          isOptional: false,
          excluded: true,
        })
      } else if (leg.mode === 'flight') {
        // Always the ECONOMY cabin; legacy rows with no cabin_class count
        // as economy — a premium row never auto-resolves.
        const candidates = (flightRows as unknown as FlightTicketRow[]).filter(
          r => rowServesRoute(r, leg) && validFor(r) && (!r.cabin_class || /econom/i.test(r.cabin_class))
        )
        const sel = selectTicketRow(candidates, leg.namedRateId, r => `${airlineLabel(r.airline)}${r.flight_number ? ` ${r.flight_number}` : ''}${r.cabin_class ? ` (${r.cabin_class})` : ''}`)
        if (sel.kind === 'named_missing') {
          addLegHole(`Day ${leg.dayNumber}'s picked flight is no longer in ${MODE_RATES_PAGE.flight} — re-pick it on the day editor.`, `flight id ${sel.namedId}`)
          continue
        }
        if (sel.kind === 'no_rate') {
          addLegHole(`No economy flight rate for ${route}. Add it in ${MODE_RATES_PAGE.flight}.`, `flight ${route}`)
          continue
        }
        if (sel.kind === 'ambiguous') {
          addLegHole(`Several flights serve ${route}: ${sel.candidates.join(', ')}. Pick the exact flight on day ${leg.dayNumber}.`, `flight ${route}`)
          continue
        }
        const r = sel.row
        const base = passengerFare(r.base_rate_eur, r.base_rate_non_eur)
        if (base === null) {
          addLegHole(`The ${airlineLabel(r.airline)} flight for ${route} has no fare yet. Price it in ${MODE_RATES_PAGE.flight}.`, `flight ${route}`)
          continue
        }
        const tax = passengerFare(r.tax_eur, r.tax_non_eur) ?? 0
        const farePerPax = base + tax
        // Land-only with a throughout guide: the row was read for the guide's
        // seat below; the travellers' fare stays out of the price.
        if (!flightsNotIncluded) {
          ticketFaresPerPax += farePerPax
          flightFaresPerPax += farePerPax
        }
        services.push({
          id: `day${leg.dayNumber}-flight-${r.id}`,
          dayNumber: leg.dayNumber,
          serviceType: 'flight',
          serviceName: `Flight ${airlineLabel(r.airline)}${r.flight_number ? ` ${r.flight_number}` : ''} ${route} (economy)${flightsNotIncluded ? ' — not included in this price' : ''}`,
          quantity: 1,
          quantityMode: 'per_pax',
          unitCost: flightsNotIncluded ? 0 : farePerPax,
          lineTotal: flightsNotIncluded ? 0 : farePerPax,
          rateSource: 'flight_rates',
          isPerPax: true,
          isOptional: false,
          ...(flightsNotIncluded ? { excluded: true } : {}),
        })
        if (throughoutGuide) {
          const seat = typeof r.guide_rate === 'number' ? r.guide_rate : farePerPax
          ticketGuideSeatCost += seat
          ticketGuideLines.push({
            id: `day${leg.dayNumber}-guide-flight-${r.id}`,
            dayNumber: leg.dayNumber,
            serviceType: 'flight',
            serviceName: `Throughout Guide — flight seat (${route})`,
            quantity: 1,
            quantityMode: 'fixed',
            unitCost: seat,
            lineTotal: seat,
            rateSource: 'flight_rates',
            isPerPax: false,
            isOptional: false,
          })
        }
      } else if (leg.mode === 'train') {
        const candidates = (trainRows as unknown as TrainTicketRow[]).filter(r => rowServesRoute(r, leg) && validFor(r))
        const sel = selectTicketRow(candidates, leg.namedRateId, r => `${r.operator_name || 'Train'}${r.class_type ? ` ${trainClassLabel(r.class_type)}` : ''}`)
        if (sel.kind === 'named_missing') {
          addLegHole(`Day ${leg.dayNumber}'s picked train is no longer in ${MODE_RATES_PAGE.train} — re-pick it on the day editor.`, `train id ${sel.namedId}`)
          continue
        }
        if (sel.kind === 'no_rate') {
          addLegHole(`No train rate for ${route}. Add it in ${MODE_RATES_PAGE.train}.`, `train ${route}`)
          continue
        }
        if (sel.kind === 'ambiguous') {
          addLegHole(`Several trains serve ${route}: ${sel.candidates.join(', ')}. Pick the exact train on day ${leg.dayNumber}.`, `train ${route}`)
          continue
        }
        const r = sel.row
        const farePerPax = typeof r.rate_eur === 'number' && r.rate_eur >= 0 ? r.rate_eur : null
        if (farePerPax === null) {
          addLegHole(`The ${r.operator_name || 'train'} for ${route} has no fare yet. Price it in ${MODE_RATES_PAGE.train}.`, `train ${route}`)
          continue
        }
        ticketFaresPerPax += farePerPax
        services.push({
          id: `day${leg.dayNumber}-train-${r.id}`,
          dayNumber: leg.dayNumber,
          serviceType: 'transportation',
          serviceName: `Train ${r.operator_name || ''} ${route}${r.class_type ? ` (${trainClassLabel(r.class_type)})` : ''}`.replace(/\s+/g, ' ').trim(),
          quantity: 1,
          quantityMode: 'per_pax',
          unitCost: farePerPax,
          lineTotal: farePerPax,
          rateSource: 'train_rates',
          isPerPax: true,
          isOptional: false,
        })
        if (throughoutGuide) {
          const seat = typeof r.guide_rate === 'number' ? r.guide_rate : farePerPax
          ticketGuideSeatCost += seat
          ticketGuideLines.push({
            id: `day${leg.dayNumber}-guide-train-${r.id}`,
            dayNumber: leg.dayNumber,
            serviceType: 'transportation',
            serviceName: `Throughout Guide — train seat (${route})`,
            quantity: 1,
            quantityMode: 'fixed',
            unitCost: seat,
            lineTotal: seat,
            rateSource: 'train_rates',
            isPerPax: false,
            isOptional: false,
          })
        }
      } else {
        // ----- SLEEPING TRAIN: the ticket IS the bed -----
        const routeRows = (sleeperRows as unknown as import('@/lib/pricing/ticket-legs').SleeperCabinRow[]).filter(r => rowServesRoute(r, leg) && validFor(r as { rate_valid_from?: string | null; rate_valid_to?: string | null }))
        const trains = groupSleeperTrains(routeRows)
        let train = null
        if (leg.namedRateId) {
          train = trainForNamedRow(trains, leg.namedRateId)
          if (!train) {
            addLegHole(`Day ${leg.dayNumber}'s picked sleeping train is no longer in ${MODE_RATES_PAGE.sleeping_train} — re-pick it on the day editor.`, `sleeping train id ${leg.namedRateId}`)
            continue
          }
        } else if (trains.length === 0) {
          addLegHole(`No sleeping-train rate for ${route}. Add it in ${MODE_RATES_PAGE.sleeping_train}.`, `sleeping train ${route}`)
          continue
        } else if (trains.length > 1) {
          addLegHole(`Several sleeping trains serve ${route}: ${trains.map(t => t.label).join(', ')}. Pick the exact train on day ${leg.dayNumber}.`, `sleeping train ${route}`)
          continue
        } else {
          train = trains[0]
        }

        const halfTwinFare = train.halfTwin
          ? passengerFare(train.halfTwin.rate_oneway_eur, (train.halfTwin as { rate_oneway_non_eur?: number | null }).rate_oneway_non_eur)
          : null
        if (halfTwinFare === null) {
          addLegHole(`${train.label} (${route}) has no shared/half-twin cabin rate. Add it in ${MODE_RATES_PAGE.sleeping_train}.`, `sleeping train ${route}`)
          continue
        }
        // Everyone prices at half-twin per person; the night joins the
        // rooming list so a solo traveller pays the single-cabin gap.
        ticketFaresPerPax += halfTwinFare
        services.push({
          id: `day${leg.dayNumber}-sleeper-${train.halfTwin!.id}`,
          dayNumber: leg.dayNumber,
          serviceType: 'transportation',
          serviceName: `Sleeping train ${train.label} ${route} (half twin, per person)`,
          quantity: 1,
          quantityMode: 'per_pax',
          unitCost: halfTwinFare,
          lineTotal: halfTwinFare,
          rateSource: 'sleeping_train_rates',
          isPerPax: true,
          isOptional: false,
        })
        const singleFare = train.single
          ? passengerFare(train.single.rate_oneway_eur, (train.single as { rate_oneway_non_eur?: number | null }).rate_oneway_non_eur)
          : null
        if (singleFare !== null) {
          singleSupplement += Math.max(0, singleFare - halfTwinFare)
        } else {
          warnings.push(`${train.label} (${route}) has no single-cabin row — a solo traveller's sleeper supplement is not included.`)
        }
        if (throughoutGuide) {
          // The guide takes a SINGLE cabin: the single row's guide_rate,
          // else the single fare; with no single row on file, his berth
          // falls back to the half-twin fare — flagged, not silent.
          let seat: number
          if (train.single) {
            seat = typeof train.single.guide_rate === 'number' ? train.single.guide_rate : (singleFare ?? halfTwinFare)
          } else {
            seat = halfTwinFare
            warnings.push(`${train.label} (${route}): no single-cabin row — the throughout guide's berth is priced at the half-twin fare.`)
          }
          ticketGuideSeatCost += seat
          ticketGuideLines.push({
            id: `day${leg.dayNumber}-guide-sleeper-${train.rows[0].id}`,
            dayNumber: leg.dayNumber,
            serviceType: 'transportation',
            serviceName: `Throughout Guide — sleeper single cabin (${route})`,
            quantity: 1,
            quantityMode: 'fixed',
            unitCost: seat,
            lineTotal: seat,
            rateSource: 'sleeping_train_rates',
            isPerPax: false,
            isOptional: false,
          })
        }
      }
    }
  }

  // ============================================
  // STEP 6: Calculate FIXED costs (don't scale with pax)
  // ============================================

  let fixedCosts = 0
  // The guide's and the activities' share of it, for markup by type. What is
  // left is tips and airport / hotel assistance.
  let guideFixed = 0
  let activitiesFixed = 0
  // Airport / hotel assistance priced per person (migration 393) scales with
  // the group; per-unit rates are sized at the requested pax.
  let staffPerPax = 0
  const staffPax = requestedPax ?? 2

  // The throughout guide's beds (STEP 5) and ticket seats (B-item 2) are
  // fixed costs too.
  fixedCosts += guideBedCosts + ticketGuideSeatCost
  guideFixed += guideBedCosts + ticketGuideSeatCost
  services.push(...guideBedLines, ...ticketGuideLines)

  // ----- TIPPING — every row whose occasion happens (lib/pricing/tipping.ts) -----
  // Never a gap: the tipping sheet is the agency's policy, and a tour is not
  // incomplete for the tips an agency chose not to have (operator, 2026-09-21).
  // A tip for one guide language (migration 530): rows keep the vocabulary's
  // key, the request may carry its label, so both are offered.
  const tipLanguage = tippingRows.some(r => r.guide_language)
    ? guideLanguageKey(language, [...(await tenantVocabularyLabels(catalogScope.tenantId, 'guide_language'))].map(([key, label]) => ({ key, label })))
    : ''
  const tipDays = tipOccasionsFor(itinerary, [language, tipLanguage])
  const tips = tipLinesForTour(tippingRows, tipDays)
  const tipSums = tipTotals(tips.lines)
  fixedCosts += tipSums.group
  const tipsPerPax = tipSums.perPerson
  tips.lines.forEach((tip, n) => {
    const total = tip.amount * tip.quantity
    trace(`day${tip.day}-tip-${n}`, 'tipping_rates', tip.rowId, tip.quantity)
    services.push({
      id: `day${tip.day}-tip-${n}`,
      dayNumber: tip.day,
      serviceType: 'tips',
      serviceName: tipLineName(tip),
      quantity: tip.perPerson ? 1 : tip.quantity,
      quantityMode: tip.perPerson ? 'per_pax' : 'fixed',
      unitCost: tip.perPerson ? total : tip.amount,
      lineTotal: total,
      rateSource: 'tipping_rates',
      isPerPax: tip.perPerson,
      isOptional: false,
      ...(tip.quantity > 1 ? { notes: `${tip.amount} × ${tip.quantity}` } : {}),
    })
  })

  for (let i = 0; i < itinerary.length; i++) {
    const day = itinerary[i]
    const previousDay = groundedNeighbour(itinerary, i, -1)
    const nextDay = groundedNeighbour(itinerary, i, 1)
    const hasSightseeing = day.services.guide_required || day.attractions.length > 0

    // ----- GUIDE (fixed per day) -----
    // Spot (historical): a fee on sightseeing days only. Throughout
    // (B-item 1): ONE guide travels day 1 → end — the full-day fee on
    // sightseeing days and the cheaper Meet & Assist fee on every other
    // day. A missing meet/assist rate is a hole NAMING the duration to
    // add, never the full-day rate worn as a guess.
    const gradeLabel = guideGradeWord ? `${guideGradeWord} ` : ''
    let guideRate = (throughoutGuide || hasSightseeing) ? await guideRateFor(day.city) : null
    // A day trip from a city with no guide of its own (Luxor from Hurghada):
    // the guide of the place visited, who meets the party there.
    if (hasSightseeing && day.day_trip_to && !guideRate?.fromRateTable && !guideRate?.ambiguous) {
      const there = await guideRateFor(day.day_trip_to)
      if (there?.fromRateTable || there?.ambiguous) guideRate = there
    }
    // The throughout guide's cheaper fee for meet/goodbye/transit days. Only
    // fetched when asked for — and it must be a REAL row: pricing a meet &
    // assist day at the full-day rate would be a silent guess.
    const guideMeetRate = throughoutGuide && !hasSightseeing ? await guideRateFor(day.city, 'meet_greet') : null
    if (throughoutGuide) {
      const dayRate = hasSightseeing ? guideRate : guideMeetRate
      const feeLabel = hasSightseeing
        ? `Throughout Guide (${language}${guideGradeWord ? `, ${guideGradeWord}` : ''})`
        : 'Throughout Guide — Meet & Assist'
      if (dayRate && dayRate.source === 'db') {
        fixedCosts += dayRate.dailyRate
        guideFixed += dayRate.dailyRate
        if (dayRate.fromRateTable) trace(`day${day.day}-guide`, 'guide_rates', dayRate.id)
        services.push({
          id: `day${day.day}-guide`,
          dayNumber: day.day,
          serviceType: 'guide',
          serviceName: feeLabel,
          quantity: 1,
          quantityMode: 'fixed',
          unitCost: dayRate.dailyRate,
          lineTotal: dayRate.dailyRate,
          rateSource: 'guide_rates',
          isPerPax: false,
          isOptional: false
        })
      } else {
        addHole({
          kind: 'guide',
          reason: dayRate && !dayRate.ambiguous ? 'fuzzy' : 'missing',
          tier,
          dayNumber: day.day,
          lookupAttempted: hasSightseeing
            ? `${language} ${gradeLabel}guide full_day (${tier})`
            : `${language} ${gradeLabel}guide meet_greet (${tier})`,
          message: dayRate?.ambiguous
            ? `${dayRate.ambiguous.count} ${language} ${gradeLabel.toLowerCase()}guide rates apply to day ${day.day}${day.city ? ` (${day.city})` : ''} at different prices (${dayRate.ambiguous.names.join(', ')}). Keep one in Rates → Guides.`
            : hasSightseeing
            ? `No ${language} ${gradeLabel.toLowerCase()}guide full-day rate for the THROUGHOUT mode${day.city ? ` (${day.city}, or all cities)` : ''}. Add one with Guide Mode = Throughout in Rates → Guides — Spot rates are not used for a throughout guide.`
            : `No ${language} ${gradeLabel.toLowerCase()}guide "Meet & Assist" rate for the throughout guide's non-sightseeing days. Add a meet_greet duration row with Guide Mode = Throughout in Rates → Guides.`,
        })
      }
    } else if (hasSightseeing) {
      if (guideRate && guideRate.source === 'db') {
        fixedCosts += guideRate.dailyRate
        guideFixed += guideRate.dailyRate
        if (guideRate.fromRateTable) trace(`day${day.day}-guide`, 'guide_rates', guideRate.id)
        services.push({
          id: `day${day.day}-guide`,
          dayNumber: day.day,
          serviceType: 'guide',
          serviceName: `${language} ${gradeLabel}Speaking Guide`,
          quantity: 1,
          quantityMode: 'fixed',
          unitCost: guideRate.dailyRate,
          lineTotal: guideRate.dailyRate,
          rateSource: 'guides',
          isPerPax: false,
          isOptional: false
        })
      } else {
        addHole({
          kind: 'guide',
          reason: guideRate && !guideRate.ambiguous ? 'fuzzy' : 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `${language} ${gradeLabel}guide (${tier}${day.city ? `, ${day.city}` : ''})`,
          message: guideRate?.ambiguous
            ? `${guideRate.ambiguous.count} ${language} ${gradeLabel.toLowerCase()}guide rates apply to day ${day.day}${day.city ? ` (${day.city})` : ''} at different prices (${guideRate.ambiguous.names.join(', ')}). Keep one in Rates → Guides.`
            : `No ${language} ${gradeLabel.toLowerCase()}guide rate${day.city ? ` for ${day.city}, and none for all cities` : ''}. Add it in Rates → Guides.`,
        })
      }
    }

    // ----- AIRPORT / HOTEL ASSISTANCE: per group, per person or per unit -----
    // (migration 393). A per-person rate scales with the group like an
    // entrance fee; per group and per unit are fixed costs, a unit sized at
    // the requested pax like a per-unit activity boat.
    const priceStaff = (info: StaffServiceRate) => {
      const line = priceByBasis(info.rate, info.basis, staffPax, info.capacity)
      if (line.isPerPax) staffPerPax += info.rate
      else fixedCosts += line.lineTotal
      return {
        quantity: 1,
        quantityMode: line.isPerPax ? ('per_pax' as const) : ('fixed' as const),
        unitCost: info.rate,
        // A per-pax line stores the per-PERSON figure (scaled by pax later);
        // a fixed line stores its group total.
        lineTotal: line.isPerPax ? info.rate : line.lineTotal,
        isPerPax: line.isPerPax,
        ...(info.basis === 'per_unit'
          ? { notes: `${unitsFor(staffPax, info.capacity)} unit(s)${info.capacity ? ` of ${info.capacity}` : ''} × ${info.rate}` }
          : {}),
      }
    }

    // ----- SERVICE LEVELS -----
    // Each defaults to the level that has always been charged, so an itinerary
    // that does not specify one prices exactly as it did before.
    const airportLevel: AirportServiceType = day.services.airport_service_level ?? 'meet_greet'
    const checkinLevel: HotelServiceType = day.services.hotel_checkin_level ?? 'checkin_assist'
    const checkoutLevel: HotelServiceType = day.services.hotel_checkout_level ?? 'checkout_assist'

    // ----- A FLIGHT LEG'S TWO ENDS (lib/pricing/flight-leg.ts) -----
    // On the arrival day a flight leg is a CONNECTION: the party is met where
    // the international flight lands — the leg's origin, and that IS the day's
    // Meet & Greet — and, by default, again where the connection lands. On any
    // other flight day both ends default to no assistance, which is what every
    // existing programme priced.
    const flightLeg = ticketLegs.find(l => l.dayNumber === day.day && l.mode === 'flight')
    const isArrivalDay = i === arrivalDayIndex(itinerary)
    const legAssist = flightLeg ? legAssistance(day.leg_assist, isArrivalDay) : { from: false, to: false }
    const connectionArrival = Boolean(flightLeg && isArrivalDay)
    // Where the party LANDS: the connection's origin, else the day's city. A
    // typed three-letter code counts; an unknown place is a gap naming it.
    const landsAt = connectionArrival && flightLeg ? flightLeg.from : day.city
    const meetOnArrival = connectionArrival ? legAssist.from : day.services.airport_arrival

    const legEndAssist = async (place: string, direction: 'arrival' | 'departure', id: string, label: string) => {
      const code = routeAirportCode(place)
      if (!code) {
        addHole({
          kind: 'airport_service', reason: 'missing', tier, dayNumber: day.day, city: place,
          lookupAttempted: `airport for "${place}" (${label.toLowerCase()})`,
          message: `No airport is on file for "${place}", so the ${label.toLowerCase()} on day ${day.day} cannot be priced. Use a city with an airport (Cairo, Luxor, Aswan…) or its three-letter code in the day's route.`,
        })
        return
      }
      const rate = await getAirportServiceRateDetail(catalogScope, code, direction, airportLevel)
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(id, 'airport_staff_rates', rate.id)
        services.push({
          id, dayNumber: day.day, serviceType: 'airport_service',
          serviceName: `${label} (${code}) — ${flightLeg!.from} → ${flightLeg!.to}`,
          ...priced,
          rateSource: 'airport_staff_rates', isOptional: false,
        })
      } else {
        addHole({
          kind: 'airport_service', reason: 'missing', tier, dayNumber: day.day, city: place,
          lookupAttempted: `airport ${direction} ${airportLevel} (${code})`,
          message: `No ${AIRPORT_LEVEL_LABEL[airportLevel]} ${direction} rate for ${code}. Add it in Rates → Airport Services.`,
        })
      }
    }
    // One assist per airport and direction: a day that ALSO carries the plain
    // arrival / departure service at the same airport is not charged twice.
    const sameAirport = (a: string, b: string) => !!routeAirportCode(a) && routeAirportCode(a) === routeAirportCode(b)
    if (flightLeg && legAssist.from && !connectionArrival &&
        !(day.services.airport_departure && sameAirport(flightLeg.from, day.city))) {
      await legEndAssist(flightLeg.from, 'departure', `day${day.day}-airport-leg-from`, 'Airport Departure Assistance')
    }
    if (flightLeg && legAssist.to &&
        !(!connectionArrival && day.services.airport_arrival && sameAirport(flightLeg.to, day.city))) {
      await legEndAssist(flightLeg.to, 'arrival', `day${day.day}-airport-leg-to`, 'Airport Arrival Assistance')
    }

    // ----- AIRPORT SERVICES (fixed per service) -----
    if (meetOnArrival) {
      const airportCode = connectionArrival ? routeAirportCode(landsAt) : getAirportCode(landsAt)
      const rate = airportCode
        ? await getAirportServiceRateDetail(catalogScope, airportCode, 'arrival', airportLevel)
        : null
      if (!airportCode) {
        addHole({
          kind: 'airport_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: landsAt,
          lookupAttempted: `airport arrival meet & greet (${landsAt || 'no city'})`,
          message: `No airport is on file for "${landsAt || 'this day'}", so the meet & greet cannot be priced. Name a city with an airport, or remove the service.`,
        })
      }
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(`day${day.day}-airport-arrival`, 'airport_staff_rates', rate.id)
        services.push({
          id: `day${day.day}-airport-arrival`,
          dayNumber: day.day,
          serviceType: 'airport_service',
          serviceName: `Airport Meet & Greet (${airportCode})`,
          ...priced,
          rateSource: 'airport_staff_rates',
          isOptional: false
        })
      } else if (airportCode) {
        addHole({
          kind: 'airport_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: landsAt,
          lookupAttempted: `airport arrival ${airportLevel} (${airportCode})`,
          message: `No airport meet & greet rate for ${airportCode}. Add it in Rates → Airport Services.`,
        })
      }
    }

    if (day.services.airport_departure) {
      const airportCode = getAirportCode(day.city)
      const rate = airportCode
        ? await getAirportServiceRateDetail(catalogScope, airportCode, 'departure', airportLevel)
        : null
      if (!airportCode) {
        addHole({
          kind: 'airport_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `airport departure departure assist (${day.city || 'no city'})`,
          message: `No airport is on file for "${day.city || 'this day'}", so the departure assist cannot be priced. Name a city with an airport, or remove the service.`,
        })
      }
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(`day${day.day}-airport-departure`, 'airport_staff_rates', rate.id)
        services.push({
          id: `day${day.day}-airport-departure`,
          dayNumber: day.day,
          serviceType: 'airport_service',
          serviceName: `Airport Departure Assist (${airportCode})`,
          ...priced,
          rateSource: 'airport_staff_rates',
          isOptional: false
        })
      } else if (airportCode) {
        addHole({
          kind: 'airport_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `airport departure ${airportLevel} (${airportCode})`,
          message: `No ${AIRPORT_LEVEL_LABEL[airportLevel]} departure rate for ${airportCode}. Add it in Rates → Airport Services.`,
        })
      }
    }

    // ----- HOTEL SERVICES (fixed per service) -----
    if (day.services.hotel_checkin) {
      const rate = await getHotelServiceRateDetail(catalogScope, checkinLevel, tier, day.city)
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(`day${day.day}-hotel-checkin`, 'hotel_staff_rates', rate.id)
        services.push({
          id: `day${day.day}-hotel-checkin`,
          dayNumber: day.day,
          serviceType: 'hotel_service',
          serviceName: `Hotel ${HOTEL_LEVEL_LABEL[checkinLevel]}`,
          ...priced,
          rateSource: 'hotel_staff_rates',
          isOptional: false
        })
      } else {
        addHole({
          kind: 'hotel_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `hotel ${checkinLevel} (${tier})`,
          message: `No hotel ${HOTEL_LEVEL_LABEL[checkinLevel]} rate for ${tier}. Add it in Rates → Hotel Services.`,
        })
      }
    }

    if (day.services.hotel_checkout) {
      const rate = await getHotelServiceRateDetail(catalogScope, checkoutLevel, tier, day.city)
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(`day${day.day}-hotel-checkout`, 'hotel_staff_rates', rate.id)
        services.push({
          id: `day${day.day}-hotel-checkout`,
          dayNumber: day.day,
          serviceType: 'hotel_service',
          serviceName: `Hotel ${HOTEL_LEVEL_LABEL[checkoutLevel]}`,
          ...priced,
          rateSource: 'hotel_staff_rates',
          isOptional: false
        })
      } else {
        addHole({
          kind: 'hotel_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `hotel ${checkoutLevel} (${tier})`,
          message: `No hotel ${HOTEL_LEVEL_LABEL[checkoutLevel]} rate for ${tier}. Add it in Rates → Hotel Services.`,
        })
      }
    }

    // ----- CRUISE BOARDING / LEAVING ASSISTANCE (sibling #447) -----
    // Never priced by this engine, though every boarding has someone at the
    // quay. Derived from the nights — the first night aboard, the first day
    // ashore after it — unless the day SAYS (services.cruise_embark /
    // cruise_disembark). Priced from the hotel check-in / check-out assistance
    // rates, the same staff, so no new rate table.
    const boarding = cruiseAssistanceFor(day, previousDay)
    for (const [wanted, level, id, name] of [
      [boarding.embark, checkinLevel, 'cruise-embark', 'Cruise Boarding Assistance'],
      [boarding.disembark, checkoutLevel, 'cruise-disembark', 'Cruise Leaving Assistance'],
    ] as const) {
      if (!wanted) continue
      const rate = await getHotelServiceRateDetail(catalogScope, level, tier, day.city)
      if (rate != null) {
        const priced = priceStaff(rate)
        trace(`day${day.day}-${id}`, 'hotel_staff_rates', rate.id)
        services.push({
          id: `day${day.day}-${id}`,
          dayNumber: day.day,
          serviceType: 'hotel_service',
          serviceName: name,
          ...priced,
          rateSource: 'hotel_staff_rates',
          isOptional: false
        })
      } else {
        addHole({
          kind: 'hotel_service',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          city: day.city,
          lookupAttempted: `${name.toLowerCase()} — hotel ${level} (${tier})`,
          message: `No hotel ${HOTEL_LEVEL_LABEL[level]} rate for ${tier}, so the ${name.toLowerCase()} on day ${day.day} cannot be priced. Add it in Rates → Hotel Services.`,
        })
      }
    }
  }

  // ============================================
  // STEP 7: Calculate PER-PAX costs (base rates)
  // ============================================

  let accommodationPPD = 0

  // Hotel PPD
  for (const day of hotelDays) {
    const hotelRate = ratesByNight.get(day.day)
    if (hotelRate) {
      accommodationPPD += hotelRate.ppdNight
      services.push({
        id: `day${day.day}-hotel`,
        dayNumber: day.day,
        serviceType: 'accommodation',
        serviceName: `Hotel - ${hotelRate.hotelName} (${day.city})`,
        property: { kind: 'hotel', name: hotelRate.hotelName, city: day.city },
        quantity: 1,
        quantityMode: 'per_pax',
        unitCost: hotelRate.ppdNight,
        lineTotal: hotelRate.ppdNight,
        rateSource: 'hotel_contacts',
        isPerPax: true,
        isOptional: false,
        notes: 'PPD (Per Person Double)'
      })
    }
    // Missing/fuzzy hotel rate already recorded as a hole in STEP 4 — add nothing.
  }

  // Cruise PPD
  for (const [i, run] of (cruiseRates ? cruiseRuns(r => r.ppdNight) : []).entries()) {
    const nightly = run.price ?? 0
    accommodationPPD += nightly * run.nights
    services.push({
      id: i === 0 ? `cruise-accommodation` : `cruise-accommodation-day${run.day}`,
      dayNumber: run.day,
      serviceType: 'cruise',
      serviceName: `Nile Cruise - ${cruiseRates!.shipName} (${run.nights} ${run.nights === 1 && cruiseNights > 1 ? 'night' : 'nights'})`,
      property: { kind: 'cruise', name: cruiseRates!.shipName },
      quantity: run.nights,
      quantityMode: 'per_pax',
      unitCost: nightly,
      lineTotal: nightly * run.nights,
      rateSource: 'nile_cruises',
      isPerPax: true,
      isOptional: false,
      notes: `PPD €${nightly.toFixed(2)}/night × ${run.nights} nights`
    })
  }

  // ----- Entrance Fees (per pax) -----
  // Collect unique attractions in first-seen order, fetch all concurrently
  // (was one serial round-trip per attraction — the main N+1), then apply in
  // order so the accumulated fee, service list, and holes are unchanged.
  //
  // Resolution order (A-item 13): a day carrying explicit attraction_ids is
  // priced from THOSE rows and its free-text wording is silenced — an id is
  // a decision, wording is a guess. Worded days resolve through the alias
  // table (tenant rows + global catalogue, migration 323) before the
  // catalogue lookup; a canonical joining several fees with ' + ' (a combo
  // ticket) becomes several lines. The historical hardcoded map and ilike
  // fallback still apply after an alias miss, so nothing regresses.
  let entranceFeesPerPax = 0
  const aliasIndex = await loadAttractionAliasIndex(getSupabaseAdmin(), catalogScope.tenantId)
  const processedAttractions = new Set<string>()
  const entranceLookups: { attraction?: string; feeId?: string; day: any }[] = []
  for (const day of itinerary) {
    if (day.attraction_ids && day.attraction_ids.length > 0) {
      for (const feeId of day.attraction_ids) {
        if (processedAttractions.has(`id:${feeId}`)) continue
        processedAttractions.add(`id:${feeId}`)
        entranceLookups.push({ feeId, day })
      }
      continue
    }
    for (const worded of day.attractions) {
      for (const attraction of resolveAttractionAlias(worded, aliasIndex)) {
        const key = attraction.toLowerCase()
        if (processedAttractions.has(key)) continue
        processedAttractions.add(key)
        entranceLookups.push({ attraction, day })
      }
    }
  }

  const entranceFees = await Promise.all(
    entranceLookups.map(l =>
      l.feeId
        ? getEntranceFeeById(catalogScope, l.feeId, isEurPassport)
        : getEntranceFee(catalogScope, l.attraction as string, isEurPassport)
    )
  )

  entranceLookups.forEach(({ attraction, feeId, day }, i) => {
    const fee = entranceFees[i]
    // `>= 0`, not `> 0`: getEntranceFee now returns null for an unpriced
    // attraction, so anything arriving here has a real price — and 0 is a
    // real price for an attraction with no entry ticket. Requiring `> 0`
    // reported those as missing rates.
    if (fee && fee.source === 'db' && fee.rate >= 0) {
      entranceFeesPerPax += fee.rate
      trace(`entrance-${fee.id}`, 'entrance_fees', fee.id)
      services.push({
        id: `entrance-${fee.id}`,
        dayNumber: day.day,
        serviceType: 'entrance',
        serviceName: fee.name,
        quantity: 1,
        quantityMode: 'per_pax',
        unitCost: fee.rate,
        lineTotal: fee.rate,
        rateSource: 'entrance_fees',
        isPerPax: true,
        isOptional: false,
        notes: isEurPassport ? 'EUR rate' : 'non-EUR rate'
      })
    } else if (feeId) {
      // A picked id that no longer resolves (deleted, deactivated, or its
      // rate blanked) is its own hole: the operator RE-PICKS, the engine
      // never guesses what they might have meant.
      addHole({
        kind: 'entrance',
        reason: 'missing',
        tier,
        dayNumber: day.day,
        lookupAttempted: `entrance fee id ${feeId}`,
        message: `Day ${day.day}'s picked attraction is no longer in Rates → Attractions (or has no price). Re-pick it on the day editor.`,
      })
    } else {
      const ambiguousFee = (fee as { ambiguous?: Ambiguity } | null)?.ambiguous
      addHole({
        kind: 'entrance',
        reason: fee ? 'fuzzy' : 'missing',
        tier,
        dayNumber: day.day,
        attraction,
        lookupAttempted: `entrance fee "${attraction}"`,
        // Only the worded lookup can be ambiguous; a picked id is one row.
        message: ambiguousFee
          ? ambiguousFeeMessage(attraction as string, ambiguousFee)
          : `No exact entrance fee for "${attraction}". Add it in Rates → Attractions.`,
      })
    }
  })

  // Each day's sights, by fee-sheet name — what a sightseeing card's "Sights
  // covered" is matched against (migration 471, lib/pricing/transport-zone).
  // Per DAY, not first-seen: a sight seen on two days counts on both.
  const feeNameByLookup = new Map<string, string>()
  entranceLookups.forEach(({ attraction, feeId }, i) => {
    const fee = entranceFees[i]
    if (fee && fee.source === 'db') feeNameByLookup.set(feeId ? `id:${feeId}` : String(attraction).toLowerCase(), fee.name)
  })
  const daySights = new Map<number, string[]>()
  for (const day of itinerary) {
    const names = day.attraction_ids && day.attraction_ids.length > 0
      ? day.attraction_ids.map(id => feeNameByLookup.get(`id:${id}`))
      : day.attractions.flatMap(w => resolveAttractionAlias(w, aliasIndex)).map(a => feeNameByLookup.get(a.toLowerCase()) ?? a)
    daySights.set(day.day, [...new Set(names.filter((n): n is string => !!n))])
  }

  // ----- Day activities (the motorboat at Philae, a felucca) -----
  // Activities the operator added on a day, priced from Rates → Activities by
  // each row's own model (per person / tiered scale with the group; per unit /
  // flat are fixed). On a CRUISE day they are skipped — they ride in the cruise
  // sightseeing package (operator, 2026-09-22) — and shown at 0 so the day does
  // not read as if the activity were dropped. A missing row or an unusable rate
  // is a hole, never a free activity.
  let activitiesPerPax = 0
  // A per-unit boat or carriage and a tiered band depend on the group size.
  // The service LINE shows them at the requested pax (2 by default); the rate
  // sheet re-sizes them at every row (activitiesAtPax → priceAcrossPax's
  // groupSizedAt), as it re-selects the vehicle. They used to be one fixed
  // cost sized at 2, so 8 travellers paid for one two-seat carriage.
  const activityPax = requestedPax ?? 2
  const groupSizedActivities: Array<(pax: number) => number> = []
  const wantedActivityIds = [
    ...new Set(itinerary.flatMap(d => (d.accommodation_type === 'cruise' ? [] : (d.activity_ids ?? [])))),
  ]
  const activityRows = await loadActivitiesByIds(catalogScope, wantedActivityIds)
  const activityRunSym = getCurrencySymbol(await getTenantRunCurrency(getSupabaseAdmin(), catalogScope.tenantId))
  for (const day of itinerary) {
    const ids = day.activity_ids ?? []
    if (ids.length === 0) continue
    if (day.accommodation_type === 'cruise') {
      // Included in the cruise sightseeing package: a 0 line, so the breakdown
      // shows it and the operator sees it was not forgotten.
      for (const id of ids) {
        services.push({
          id: `activity-${day.day}-${id}-incl`, dayNumber: day.day, serviceType: 'activity',
          serviceName: 'Activity (included in cruise package)', quantity: 1, quantityMode: 'fixed',
          unitCost: 0, lineTotal: 0, rateSource: 'activity_rates', isPerPax: false, isOptional: false,
          notes: 'included on the cruise sightseeing package',
        })
      }
      continue
    }
    for (const id of ids) {
      const row = activityRows.get(id)
      const line = row ? priceDayActivity(row, activityPax, isEurPassport, activityRunSym) : null
      if (!row || !line) {
        addHole({
          kind: 'activity',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          lookupAttempted: `activity id ${id}`,
          message: row
            ? `Day ${day.day}'s activity "${row.activity_name}" has no usable rate. Set its price in Rates → Activities & Add-ons.`
            : `Day ${day.day}'s activity is no longer in Rates → Activities & Add-ons (or is inactive). Re-pick it on the day editor.`,
        })
        continue
      }
      const basis = row.pricing_type || 'per_person'
      if (basis === 'per_unit' || basis === 'tiered') {
        groupSizedActivities.push(pax => priceDayActivity(row, pax, isEurPassport, activityRunSym)?.lineTotal ?? 0)
      } else if (line.isPerPax) activitiesPerPax += line.unitCost
      else {
        fixedCosts += line.lineTotal
        activitiesFixed += line.lineTotal
      }
      trace(`activity-${day.day}-${id}`, 'activity_rates', id)
      services.push({
        id: `activity-${day.day}-${id}`, dayNumber: day.day, serviceType: 'activity',
        serviceName: row.activity_name, quantity: 1, quantityMode: line.quantityMode,
        // A per-pax line stores the per-PERSON figure (the engine scales it by
        // pax, like an entrance fee); a fixed line stores its group total.
        unitCost: line.unitCost, lineTotal: line.isPerPax ? line.unitCost : line.lineTotal,
        rateSource: 'activity_rates', isPerPax: line.isPerPax, isOptional: false, notes: line.note,
      })
    }
  }

  // ----- Land packages (per pax, once each — STEP 1b) -----
  let landPackagesPerPax = 0
  for (const { day, pkg } of landCoverage.charges) {
    const perPerson = packagePricePerPerson(pkg, isEurPassport)
    if (perPerson == null) {
      addHole({
        kind: 'activity', reason: 'missing', tier, dayNumber: day,
        lookupAttempted: `land package ${pkg.id}`,
        message: `"${pkg.package_name}" has no price per person. Set it in Rates → Land packages.`,
      })
      continue
    }
    landPackagesPerPax += perPerson
    services.push({
      id: `land-package-${day}-${pkg.id}`, dayNumber: day, serviceType: 'package',
      serviceName: packageLineName(pkg), quantity: 1, quantityMode: 'per_pax',
      unitCost: perPerson, lineTotal: perPerson, rateSource: 'land_packages',
      isPerPax: true, isOptional: false, notes: `Includes: ${packageInclusions(pkg).join(' · ')}`,
    })
  }

  // ----- External Meals (per pax) -----
  // Any meal a day states as 'external' — the operator takes the group to a
  // restaurant — is a per-pax line from meal rates. Breakfast included: a
  // restaurant breakfast is real for guests who land before check-in.
  // Per meal: a missing breakfast rate is a breakfast hole on the day that
  // asked for one, and nothing else.
  let externalMealsPerPax = 0
  const MEAL_LABEL: Record<MealKind, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' }

  for (const day of itinerary) {
    for (const kind of MEAL_KINDS) {
      if (day.meals[kind] !== 'external') continue
      const rate = mealRates?.rates[kind]
      if (rate != null) {
        externalMealsPerPax += rate
        trace(`day${day.day}-${kind}`, 'meal_rates', meals?.rowIds[kind])
        services.push({
          id: `day${day.day}-${kind}`,
          dayNumber: day.day,
          serviceType: 'meal',
          serviceName: MEAL_LABEL[kind],
          quantity: 1,
          quantityMode: 'per_pax',
          unitCost: rate,
          lineTotal: rate,
          rateSource: 'meal_rates',
          isPerPax: true,
          isOptional: false
        })
      } else {
        addHole({
          kind: 'meal',
          reason: 'missing',
          tier,
          dayNumber: day.day,
          lookupAttempted: `meal rates (${kind})`,
          message: mealHoleMessage(mealRates, kind, tier),
        })
      }
    }
  }

  // Operator's rule (B-item 1): with 4+ guests the restaurants feed the
  // guide free; at ≤ GUIDE_MEALS_MAX_PAX guests his portion is bought at
  // the group rate — one FIXED line per external meal. Priced at the
  // REQUESTED pax; the multi-pax sheet keeps the line at every count — a
  // documented approximation, exactly as in the sibling. (Missing meal
  // rates are already holes above; no second hole for the guide's plate.)
  if (throughoutGuide && requestedPax != null && requestedPax <= GUIDE_MEALS_MAX_PAX && mealRates) {
    for (const day of itinerary) {
      for (const meal of MEAL_KINDS) {
        if (day.meals[meal] !== 'external') continue
        const rate = mealRates.rates[meal]
        if (rate == null) continue // its hole is already recorded above
        fixedCosts += rate
        guideFixed += rate
        services.push({
          id: `day${day.day}-guide-${meal}`,
          dayNumber: day.day,
          serviceType: 'meal',
          serviceName: `Throughout Guide — ${meal} (group rate)`,
          quantity: 1,
          quantityMode: 'fixed',
          unitCost: rate,
          lineTotal: rate,
          rateSource: 'meal_rates',
          isPerPax: false,
          isOptional: false,
        })
      }
    }
  }

  // ----- Water (per pax per sightseeing day) -----
  const sightseeingDaysList = itinerary.filter(d => d.services.guide_required || d.attractions.length > 0)
  const sightseeingDays = sightseeingDaysList.length
  const waterPerPax = waterCostPerPax * sightseeingDays

  if (sightseeingDays > 0) {
    services.push({
      id: `water-all-days`,
      dayNumber: 1,
      serviceType: 'water',
      serviceName: `Bottled Water (${sightseeingDays} sightseeing days)`,
      quantity: sightseeingDays,
      quantityMode: 'per_pax',
      unitCost: waterCostPerPax,
      lineTotal: waterPerPax,
      rateSource: 'fixed',
      isPerPax: true,
      isOptional: false,
      notes: `${waterCostPerPax}/day × ${sightseeingDays} days`
    })
  }

  const perPaxCosts = accommodationPPD + entranceFeesPerPax + externalMealsPerPax + waterPerPax + ticketFaresPerPax + tipsPerPax + activitiesPerPax + staffPerPax + landPackagesPerPax



  // ============================================
  // STEP 8: Analyze transport needs per day
  // ============================================

  interface DayTransportInfo {
    day: number
    city: string
    needs: ReturnType<typeof determineTransportNeeds>
    requiresTransport: boolean
  }

  const transportInfoByDay: DayTransportInfo[] = []
  // Days with sightseeing.
  const sightseeingDaySet = new Set<number>()

  for (let i = 0; i < itinerary.length; i++) {
    const day = itinerary[i]
    const previousDay = groundedNeighbour(itinerary, i, -1)
    const nextDay = groundedNeighbour(itinerary, i, 1)

    const hasSightseeing = day.services.guide_required || day.attractions.length > 0
    if (hasSightseeing) sightseeingDaySet.add(day.day)
    const hasAirportService = day.services.airport_arrival || day.services.airport_departure
    // A day travelling by ticket (B-item 2) is NOT an intercity ROAD day —
    // the ticket is the day's transport (and no station transfers are
    // emitted: the operator's decision). A flight day's airport transfers
    // ride on the airport_arrival/departure services, unaffected here.
    // A sleeper's city change lands on the MORNING AFTER: the previous
    // day's overnight ticket covers this day's arrival too.
    // A day in the air is nowhere: it neither arrives by road nor is left by one.
    const isIntercityDay = !day.in_transit && previousDay && 
                           previousDay.city.toLowerCase() !== day.city.toLowerCase() &&
                           !day.transport_type &&
                           previousDay.transport_type !== 'sleeping_train' &&
                           day.accommodation_type !== 'cruise' &&
                           previousDay.accommodation_type !== 'cruise'

    // Determine if this day requires transport. Road switched OFF on a road
    // day (a walking day, a day the hotel's own shuttle covers): no vehicle.
    // Aboard at Edfu, Kom Ombo or Esna the temple is a walk (or Edfu's
    // carriage, an activity) from the ship: no vehicle (lib/pricing/cruise-stops).
    const sightseeingByRoad = hasSightseeing && !docksideCruiseStop(day)
    const requiresTransport = (sightseeingByRoad || hasAirportService || isIntercityDay) && !(day.road_transfers === false && !day.transport_type) && !day.transport_lines

    // The road move's shape, from the whole programme (lib/pricing/road-trips).
    // The day BACK of an overnight return is not looked up — it was priced on
    // the day out — and is listed as included; its sightseeing, if any, still
    // gets its day tour.
    const roadShape = day.transport_lines ? null : roadShapeAt(itinerary, i)
    const returnIncluded = roadShape?.kind === 'return_included'
    if (returnIncluded) {
      services.push({
        id: `day${day.day}-road-return-included`, dayNumber: day.day, serviceType: 'transportation',
        serviceName: `Road transfer back ${roadShape.from} → ${roadShape.to} — included in the overnight return priced on day ${itinerary[roadShape.pricedOnIndex].day}`,
        quantity: 1, quantityMode: 'fixed', unitCost: 0, lineTotal: 0,
        rateSource: 'transportation_rates', isPerPax: false, isOptional: false, notes: 'included in the overnight return',
      })
    }

    if (requiresTransport && !(returnIncluded && !hasSightseeing && !hasAirportService)) {
      const needs = determineTransportNeeds(day, previousDay, nextDay, roadShape)
      // A CONNECTION on an arrival day: the party lands, stays airside and
      // flies on — so its airport transfer is at the FINAL airport (the leg's
      // destination), whatever city the day is filed under. Only when the leg
      // names a city with an airport on file; a typed code is not a place a
      // vehicle rate can be looked up in.
      const connectsTo = day.transport_type === 'flight' && day.services.airport_arrival &&
        needs.serviceType === 'airport_transfer' && day.leg_to && knownAirportCode(day.leg_to)
        ? day.leg_to
        : null
      transportInfoByDay.push({
        day: day.day,
        city: connectsTo ?? day.city,
        needs,
        requiresTransport: true
      })


    } else {
      transportInfoByDay.push({
        day: day.day,
        city: day.city,
        needs: determineTransportNeeds(day, previousDay, nextDay, roadShape),
        requiresTransport: false
      })
    }
  }

  // ============================================
  // STEP 9: The transport LINES — for the group being priced
  // ============================================
  // These lines are what the breakdown shows; the money comes from
  // transportAtPax() in step 10. They used to be sized for TWO passengers
  // whatever the group, so at four the calculator showed the sedan (66.98)
  // above a subtotal that had charged the minivan: reported from production
  // 2026-09-21, the rows of 37 of 45 live tours did not add up at four
  // passengers. Same seats, same city rule as transportAtPax, so the row IS
  // the vehicle that was charged. No group asked for (the rate sheet, the
  // tours page) keeps the two-passenger lines it always had.
  // The guide is never counted (owner, 2026-12-29).
  const shownSeats = requestedPax ?? 2
  // The most cars at once each day, at each group size: every car has a driver to tip.
  const carsAt = new Map<number, Map<number, number>>()
  const noteCars = (people: number, day: number, cars: number) => {
    if (cars < 2) return
    const byDay = carsAt.get(people) ?? new Map<number, number>()
    byDay.set(day, Math.max(byDay.get(day) ?? 1, cars))
    carsAt.set(people, byDay)
  }
  const vehicleFor = (seats: number, city: string | undefined): VehicleType =>
    getVehicleTypeByPax(seats, city, vehicleBands)

  // Where each transport line starts, and what it sees (docs/transport-zones
  // PLAN step 4): the pickup area is the area of the hotel the guests leave
  // from or arrive at in that city (lib/pricing/transport-zone); the sights
  // pick among cards that list theirs. One context for the lines AND the
  // per-group money below, so they always price the same card.
  const hotelZoneIn = (city: string) => hotelRatesMap.get(city)?.zone ?? null
  const lookupContext = (dayNumber: number, city: string) => ({
    zone: pickupZoneFor(itinerary, itinerary.findIndex(d => d.day === dayNumber), city, hotelZoneIn),
    sights: daySights.get(dayNumber) ?? [],
    card: itinerary.find(d => d.day === dayNumber)?.transport_card ?? null,
  })
  const cacheZones = (transportCache as TransportCache).zones ?? []

  /** cruiseCityCar for a day of this programme, its unnamed sights said once. */
  const cruiseCar = (dayNumber: number, city: string, serviceType: string, vehicleType: VehicleType, seats: number): TransportMatch | null => {
    const i = itinerary.findIndex(d => d.day === dayNumber)
    if (i < 0) return null
    const car = cruiseCityCar(transportCache, itinerary[i], groundedNeighbour(itinerary, i, -1),
      { city, serviceType, sights: lookupContext(dayNumber, city).sights, vehicleType, seats })
    if (!car) return null
    const { pick } = car
    if (pick.uncovered.length > 0) {
      const which = itinerary[i].accommodation_type === 'cruise' ? `the car aboard in ${city}` : `the car on leaving the ship in ${city}`
      const w = pick.how === 'sights'
        ? `Day ${dayNumber}: ${which} is "${pick.name}"; it does not name ${pick.uncovered.join(', ')} — check that they are reached another way (on foot, by boat).`
        : `Day ${dayNumber}: no ${city} route names ${pick.uncovered.join(', ')}; priced at "${pick.name}". Check it, or add the route in Rates → Transportation.`
      if (!warnings.includes(w)) warnings.push(w)
    }
    return { rate: car.rate, source: 'db' }
  }

  /**
   * A day's sightseeing car. A day aboard in Luxor or Aswan whose city has
   * no rate of the kind asked (a "day tour") takes the city route that names
   * the day's sights — the agency's "Hotel → Karnak + Luxor Temples → Hotel"
   * — else its full day in town (lib/pricing/cruise-day-route). The cruise
   * transport packages these days once took were removed 2026-12-05. The
   * day the party leaves the ship there is the same (2026-12-07).
   */
  const findDayTransport = (info: DayTransportInfo, vehicleType: VehicleType, seats: number): TransportMatch | null =>
    matchThatSeats(v => dayTransportIn(info, v, seats), { vehicleType, seats, bands: vehicleBands, asked: !!info.needs.useSpecialVehicle })
  const dayTransportIn = (info: DayTransportInfo, vehicleType: VehicleType, seats: number): TransportMatch | null => {
    const { needs } = info
    const match = findTransportRate(transportCache, {
      serviceType: needs.serviceType,
      city: info.city,
      duration: needs.duration,
      vehicleType,
      // Previous day city for intercity; a day trip names its own road.
      originCity: needs.originCity ?? itinerary[info.day - 2]?.city,
      destinationCity: needs.destinationCity ?? info.city,
      ...lookupContext(info.day, info.city),
    })
    // A price, or companies to choose between: the city's own answer.
    if (match && (match.source === 'db' || match.source === 'ambiguous')) return match
    return cruiseCar(info.day, info.city, String(needs.serviceType), vehicleType, seats) ?? match
  }
  /** " for West Bank hotels" when the line is in a non-default area — named in its gap. */
  const zoneText = (city: string, zone: string | null) =>
    zone && isNonDefaultZone(cacheZones, city, zone) ? ` for ${zoneLabel(cacheZones, city, zone)} hotels` : ''

  /** The rate for one of a day's extra transfers (dinner out, a local
   *  transfer), for a vehicle. One lookup, used by the lines AND the total. */
  // A lookup several cards answered (none starred): priced at the cheapest,
  // said once per day and lookup.
  const noteRouteChoice = (day: number, rate: TransportRate, what: string) => {
    const choice = (rate as TransportRate & { routeChoice?: RouteChoice }).routeChoice
    if (!choice) return
    const w = routeChoiceWarning(day, what, choice)
    if (!warnings.includes(w)) warnings.push(w)
  }

  const findExtraTransfer = (day: ItineraryDay, extra: ExtraTransfer, vehicleType: VehicleType, seats: number): TransportMatch | null =>
    matchThatSeats(v => extraTransferIn(day, extra, v, seats), { vehicleType, seats, bands: vehicleBands, asked: !!extra.vehicleType })
  const extraTransferIn = (day: ItineraryDay, extra: ExtraTransfer, vehicleType: VehicleType, seats: number): TransportMatch | null => {
    // No duration: `transportation_rates.duration` is NULL on all 2,040
    // production rows — the length of a journey is carried by the service
    // type itself (Half Day, Long Day Tour, Multi-Day). Asking for
    // 'one_way' here would miss every real row on the exact key and match it
    // as APPROXIMATE instead, turning a rate that exists into a gap.
    let match = null as ReturnType<typeof findTransportRate>
    for (const serviceType of [extra.serviceType, ...(extra.alsoTry ?? [])]) {
      match = findTransportRate(transportCache, {
        serviceType,
        city: extra.city ?? day.city,
        duration: '' as never,
        vehicleType,
        ...lookupContext(day.day, extra.city ?? day.city),
        ...(extra.originCity !== undefined ? { originCity: extra.originCity, destinationCity: extra.destinationCity } : {}),
      })
      if (match && match.source !== 'fuzzy') break
    }
    // The day's own list asks for a sightseeing car on a cruise's day: the
    // same city route the day's automatic car would take.
    if (match?.source !== 'db' && match?.source !== 'ambiguous') {
      return cruiseCar(day.day, extra.city ?? day.city, String(extra.serviceType), vehicleType, seats) ?? match
    }
    return match
  }

  for (const info of transportInfoByDay) {
    if (!info.requiresTransport) continue

    const { needs } = info

    // Determine vehicle type
    let vehicleType: VehicleType = vehicleFor(shownSeats, info.city)
    if (needs.useSpecialVehicle && needs.specialVehicleType) {
      vehicleType = needs.specialVehicleType
    }

    // Find transport rate
    const match = findDayTransport(info, vehicleType, shownSeats)

    if (match && match.source === 'db') {
      noteRouteChoice(info.day, match.rate, `${String(needs.serviceType).replace(/_/g, ' ')} · ${match.vehicle ?? vehicleType} · ${info.city}`)
      trace(`day${info.day}-transport`, 'transportation_rates', match.rate.id)
      const { cost, cars } = carCost(match.rate, shownSeats)
      services.push({
        id: `day${info.day}-transport`,
        dayNumber: info.day,
        serviceType: 'transportation',
        serviceName: match.rate.route_name || (needs.originCity ? `${match.vehicle ?? vehicleType} - ${needs.originCity} → ${needs.destinationCity} and back` : `${match.vehicle ?? vehicleType} - ${info.city}`),
        quantity: 1,
        quantityMode: 'fixed',
        unitCost: cost,
        lineTotal: cost,
        rateSource: 'transportation_rates',
        isPerPax: false,
        isOptional: false,
        notes: `${needs.serviceType} | ${needs.duration}${cars > 1 ? ` | ${cars} cars` : ''}`
      })
    } else {
      // No exact transport rate — record a hole, never substitute a default.
      addHole({
        kind: 'transport',
        reason: match?.source === 'fuzzy' ? 'fuzzy' : 'missing',
        tier,
        dayNumber: info.day,
        city: info.city,
        vehicleType,
        lookupAttempted: `${needs.serviceType}/${needs.duration} ${vehicleType} in ${info.city}`,
        message: transportHoleMessage(match, isIntercity(String(needs.serviceType))
          ? `${vehicleType} ${needs.originCity ?? itinerary[info.day - 2]?.city ?? '?'} → ${needs.destinationCity ?? info.city}`
          : `${vehicleType} ${String(needs.serviceType).replace(/_/g, ' ')} in ${info.city}${zoneText(info.city, lookupContext(info.day, info.city).zone)}`,
          isIntercity(String(needs.serviceType))
          ? `No ${String(needs.serviceType).replace(/_/g, ' ')} rate for ${vehicleType} ${needs.originCity ?? itinerary[info.day - 2]?.city ?? '?'} → ${needs.destinationCity ?? info.city}. Add that route, in that shape, in Rates → Transportation.`
          : `No exact transport rate for ${vehicleType} (${needs.serviceType}/${needs.duration}) in ${info.city}${zoneText(info.city, lookupContext(info.day, info.city).zone)}. Add it in Rates → Transportation${zoneText(info.city, lookupContext(info.day, info.city).zone) ? ', with that pickup area' : ''}.`),
      })
    }
  }

  // The transfers a day needs BESIDES its sightseeing: dinner out, and the
  // local transfer the operator ticked. Priced per day, at the day's city.
  for (let i = 0; i < itinerary.length; i++) {
    const day = itinerary[i]
    for (const extra of extraTransfersFor(day, groundedNeighbour(itinerary, i, -1), groundedNeighbour(itinerary, i, 1))) {
      const where = extra.city ?? day.city
      const extraVehicle = extra.vehicleType ?? vehicleFor(shownSeats, where)
      const match = findExtraTransfer(day, extra, extraVehicle, shownSeats)
      if (match && match.source === 'db') {
        noteRouteChoice(day.day, match.rate, `${extra.label.toLowerCase()} · ${match.vehicle ?? extraVehicle} · ${where}`)
        trace(`day${day.day}-${extra.slug}`, 'transportation_rates', match.rate.id)
        const { cost, cars } = carCost(match.rate, shownSeats)
        services.push({
          id: `day${day.day}-${extra.slug}`,
          dayNumber: day.day,
          serviceType: 'transportation',
          serviceName: match.rate.route_name || `${extra.label} - ${where}`,
          quantity: 1,
          quantityMode: 'fixed',
          unitCost: cost,
          lineTotal: cost,
          rateSource: 'transportation_rates',
          isPerPax: false,
          isOptional: false,
          notes: `${extra.serviceType} | one_way${cars > 1 ? ` | ${cars} cars` : ''}`,
        })
      } else {
        addHole({
          kind: 'transport',
          reason: match?.source === 'fuzzy' ? 'fuzzy' : 'missing',
          tier,
          dayNumber: day.day,
          city: where,
          vehicleType: extraVehicle,
          lookupAttempted: `${extra.serviceType}/one_way ${extraVehicle} in ${where}`,
          message: transportHoleMessage(match, `${extraVehicle} ${extra.label.toLowerCase()} in ${where || 'this day'}${zoneText(where, lookupContext(day.day, where).zone)}`, `No ${extra.label.toLowerCase()} rate for ${extraVehicle} in ${where || 'this day'}${zoneText(where, lookupContext(day.day, where).zone)}. Add it in Rates → Transportation.`),
        })
      }
    }
  }



  // Every line is priced by here; what follows also sizes vehicles for groups
  // nobody asked about, and records their gaps in the same list.
  const groupHoles = [...holes]

  // ============================================
  // STEP 10: Calculate for each pax count
  // ============================================

  // Transport is the only pax-dependent cost — the vehicle tier is re-selected
  // by group size. Factor it into a callback and feed the SHARED core primitive
  // (lib/pricing/pax-range.ts), the same engine the pricing grid feeds, so the
  // B2B rate sheet is ONE engine rather than a parallel inline copy. This is
  // behaviour-preserving: identical decomposition (fixedCosts + transport(pax) +
  // perPaxCosts×pax), identical margin/rounding, and the same tour-leader cost.
  // The core calls transportAtPax(pax) for +0 and transportAtPax(pax+1) for +1,
  // reproducing the original two inline loops (and their hole-recording) exactly.
  // A size with a route it has no vehicle for is on request on the sheet. A
  // vehicle too small for a size nobody asked about is only that: it is not a
  // gap in THIS tour's price.
  const onRequestSizes = new Set<number>()
  // A route with no price for the group itself is the gap its line says, at
  // every size; it is not a size too large for its vehicles.
  const pricedLines = new Set(services.map(s => s.id))
  const transportAtPax = (pax: number): number => {
    let transportCost = 0
    for (const info of transportInfoByDay) {
      if (!info.requiresTransport) continue

      const { needs } = info

      // Determine vehicle type for this pax count
      let vehicleType: VehicleType
      if (needs.useSpecialVehicle && needs.specialVehicleType) {
        vehicleType = needs.specialVehicleType
      } else {
        vehicleType = getVehicleTypeByPax(pax, info.city, vehicleBands)
      }

      const match = findDayTransport(info, vehicleType, pax)

      if (match && match.source === 'db') {
        const priced = carCost(match.rate, pax)
        transportCost += priced.cost
        noteCars(pax, info.day, priced.cars)
      } else if (match?.source === 'too_small' && pax !== shownSeats) {
        onRequestSizes.add(pax)
      } else {
        if (match?.source === 'too_small' || pricedLines.has(`day${info.day}-transport`)) onRequestSizes.add(pax)
        // No exact rate for THIS pax's vehicle size — record a hole, add nothing.
        addHole({
          kind: 'transport',
          reason: match?.source === 'fuzzy' ? 'fuzzy' : 'missing',
          tier,
          dayNumber: info.day,
          city: info.city,
          vehicleType,
          lookupAttempted: `${needs.serviceType}/${needs.duration} ${vehicleType} in ${info.city}`,
          message: transportHoleMessage(match, isIntercity(String(needs.serviceType))
            ? `${vehicleType} ${needs.originCity ?? itinerary[info.day - 2]?.city ?? '?'} → ${needs.destinationCity ?? info.city}`
            : `${vehicleType} ${String(needs.serviceType).replace(/_/g, ' ')} in ${info.city}${zoneText(info.city, lookupContext(info.day, info.city).zone)}`,
            isIntercity(String(needs.serviceType))
            ? `No ${String(needs.serviceType).replace(/_/g, ' ')} rate for ${vehicleType} ${needs.originCity ?? itinerary[info.day - 2]?.city ?? '?'} → ${needs.destinationCity ?? info.city}. Add that route, in that shape, in Rates → Transportation.`
            : `No exact transport rate for ${vehicleType} (${needs.serviceType}/${needs.duration}) in ${info.city}${zoneText(info.city, lookupContext(info.day, info.city).zone)}. Add it in Rates → Transportation${zoneText(info.city, lookupContext(info.day, info.city).zone) ? ', with that pickup area' : ''}.`),
        })
      }
    }
    // THE EXTRA TRANSFERS ARE PART OF THE PRICE. Dinner out and the local
    // transfer (#459) were pushed onto the breakdown as lines and added to a
    // running total that nothing ever read — so a quote SHOWED "Dinner
    // transfer 25.00" and charged nothing for it. Latent on production only
    // because no such rate matched yet; the operator is about to add them.
    for (let i = 0; i < itinerary.length; i++) {
      const day = itinerary[i]
      for (const extra of extraTransfersFor(day, groundedNeighbour(itinerary, i, -1), groundedNeighbour(itinerary, i, 1))) {
        const where = extra.city ?? day.city
        const vehicleType = extra.vehicleType ?? vehicleFor(pax, where)
        const match = findExtraTransfer(day, extra, vehicleType, pax)
        if (match && match.source === 'db') {
          const priced = carCost(match.rate, pax)
          transportCost += priced.cost
          noteCars(pax, day.day, priced.cars)
        } else if (match?.source === 'too_small' && pax !== shownSeats) {
          onRequestSizes.add(pax)
        } else {
          if (match?.source === 'too_small' || pricedLines.has(`day${day.day}-${extra.slug}`)) onRequestSizes.add(pax)
          addHole({
            kind: 'transport',
            reason: match?.source === 'fuzzy' ? 'fuzzy' : 'missing',
            tier,
            dayNumber: day.day,
            city: where,
            vehicleType,
            lookupAttempted: `${extra.serviceType}/one_way ${vehicleType} in ${where}`,
            message: transportHoleMessage(match, `${vehicleType} ${extra.label.toLowerCase()} in ${where || 'this day'}${zoneText(where, lookupContext(day.day, where).zone)}`, `No ${extra.label.toLowerCase()} rate for ${vehicleType} in ${where || 'this day'}${zoneText(where, lookupContext(day.day, where).zone)}. Add it in Rates → Transportation.`),
          })
        }
      }
    }
    return transportCost
  }

  // The tips of the second car's driver, and the third's. Asked after
  // transportAtPax has counted the cars for that many people.
  const extraDriverTips = (people: number): number => {
    const byDay = carsAt.get(people)
    if (!byDay) return 0
    return tipTotals(tipLinesForTour(tippingRows, tipDays.map(d => ({ ...d, vehicles: byDay.get(d.day) }))).lines).group - tipSums.group
  }

  // The whole group's cost by type at one size: the same parts as the total
  // below, sorted. The tour leader is one more person, in a single room, and
  // leaves no tips.
  const costByTypeAt = (pax: number, transport: number, groupSized: number, leader: boolean): Partial<Record<MarkupType, number>> => {
    const people = leader ? pax + 1 : pax
    return {
      stay: accommodationPPD * people + (leader ? singleSupplement : 0),
      transport: transport + (ticketFaresPerPax - flightFaresPerPax) * people,
      guide: guideFixed,
      tickets: entranceFeesPerPax * people,
      activities: activitiesFixed + groupSized - extraDriverTips(people) + (activitiesPerPax + landPackagesPerPax) * people,
      meals: externalMealsPerPax * people,
      flights: flightFaresPerPax * people,
      other: fixedCosts - guideFixed - activitiesFixed + extraDriverTips(people) + (waterPerPax + staffPerPax) * people + tipsPerPax * pax,
    }
  }

  const paxPricing: PaxPricingResult[] = priceAcrossPax({
    groupFixed: fixedCosts,
    perPerson: perPaxCosts,
    marginPercent,
    // Sized for the travellers; a tour leader is one, a guide is not.
    transportAt: transportAtPax,
    onRequestAt: people => onRequestSizes.has(people),
    groupSizedAt: (pax: number) => groupSizedActivities.reduce((sum, at) => sum + at(pax), extraDriverTips(pax)),
    markupAdjustmentAt: markupByType
      ? ({ pax, transport, groupSized, leader }) =>
          markupAdjustment(costByTypeAt(pax, transport, groupSized, leader), marginPercent, markupByType)
      : undefined,
    // Tour leader: single room (PPD + single supplement) + their own per-pax costs
    // The tour leader pays CUSTOMER fare on tickets (B-item 2).
    tourLeaderCost: accommodationPPD + singleSupplement + entranceFeesPerPax + externalMealsPerPax + waterPerPax + ticketFaresPerPax + activitiesPerPax + staffPerPax + landPackagesPerPax,
    paxFrom: PAX_COUNTS[0],
    // A group larger than the sheet is priced at its own size: 50 travellers
    // used to be priced as the 40-pax row and that total split 50 ways.
    paxTo: Math.max(PAX_COUNTS[PAX_COUNTS.length - 1], Math.floor(Number(requestedPax) || 0)),
  })

  // The drivers' tip lines as the group itself is charged them.
  tips.lines.forEach((tip, n) => {
    const drivers = tip.perPerson ? 1 : driversFor(tip.role, carsAt.get(shownSeats)?.get(tip.day))
    const line = drivers > 1 ? services.find(s => s.id === `day${tip.day}-tip-${n}`) : undefined
    if (!line) return
    line.quantity = tip.quantity * drivers
    line.lineTotal = tip.amount * line.quantity
    line.notes = `${tip.amount} × ${line.quantity}, one for each driver`
  })

  // ============================================
  // STEP 11: Every gap is listed where it happens, and the day reads in order
  // ============================================
  // A hole used to live only in a separate list the operator had to match back
  // to the programme by hand. Each one that stands for a service on a day is
  // also listed IN THAT DAY at 0, marked unpriced, with the reason on the
  // line. Totals are untouched: an unpriced line adds nothing.
  //
  // Derived from the holes rather than written at each of the 25 places that
  // record one, so a hole added later is listed too and the two can never
  // disagree about what is missing.
  for (const line of unpricedLinesForHoles(holes, itinerary, services)) services.push(line)

  // A price used outside its dates still counts, and says so on its line.
  if (travelDate && datedLines.size > 0) {
    try {
      const validity = await loadValidity(getSupabaseAdmin(), [...datedLines.values()])
      for (const s of services) {
        const rate = datedLines.get(s.id)
        const v = rate && validity.get(`${rate.table}:${rate.id}`)
        const note = validityNote(v, nightDate(travelDate, s.dayNumber))
        if (!rate || !v || !note || s.unpriced) continue
        s.expired = { key: validityKey(rate.table, rate.id, v), note }
        warnings.push(`Day ${s.dayNumber}: the price of ${s.serviceName} ${note}. It is used as it is.`)
      }
    } catch (e) {
      console.error('[tour pricing] price dates not read:', (e as Error).message)
      warnings.push('The dates of the guide, meal, ticket and activity prices could not be checked. Calculate again.')
    }
  }

  // One ordering rule, shared with the calculator page
  // (lib/pricing/breakdown-order.ts): day by day, each day in the order it
  // runs. The old sort put every fixed cost ahead of every per-person one, so
  // a day read as a shuffled list.
  const orderedServices = sortByItineraryFlow(services, s => ({
    id: s.id,
    category: s.serviceType,
    dayNumber: s.dayNumber,
  }))

  return {
    success: true,
    templateId,
    templateName: t.template_name,
    tier,
    totalDays,
    hotelNights,
    cruiseNights,
    singleSupplement: Math.round(singleSupplement * 100) / 100,
    tripleReduction: Math.round(tripleReduction * 100) / 100,
    services: orderedServices,
    paxPricing,
    complete: holes.length === 0,
    holes,
    // Every rate above was normalized into the tenant's run currency; the
    // result said 'EUR' whatever that was.
    currency: await getTenantRunCurrency(getSupabaseAdmin(), catalogScope.tenantId),
    marginPercent,
    warnings,
    ...(traceSources ? { lineSources, groupHoles } : {}),
  }
}

// ============================================
// CONVENIENCE FUNCTIONS
// ============================================

/**
 * Calculate pricing for a single pax count (for backward compatibility)
 */
export async function calculateSinglePaxPricing(
  params: DayPricingParams & { numPax: number; tourLeaderIncluded: boolean }
): Promise<{
  success: boolean
  totalCost: number
  tourLeaderCost: number
  marginAmount: number
  sellingPrice: number
  pricePerPerson: number
  singleSupplement: number
  tripleReduction: number
  services: PricedService[]
  warnings: string[]
}> {
  const result = await calculateDayBasedPricing(params)

  if (!result.success) {
    return {
      success: false,
      totalCost: 0,
      tourLeaderCost: 0,
      marginAmount: 0,
      sellingPrice: 0,
      pricePerPerson: 0,
      singleSupplement: 0,
      tripleReduction: 0,
      services: [],
      warnings: result.warnings
    }
  }

  const paxResult = result.paxPricing.find(p => p.numPax === params.numPax)

  if (!paxResult) {
    const closest = result.paxPricing.reduce((prev, curr) => 
      Math.abs(curr.numPax - params.numPax) < Math.abs(prev.numPax - params.numPax) ? curr : prev
    )

    const pricing = params.tourLeaderIncluded ? closest.withLeader : closest.withoutLeader

    return {
      success: true,
      totalCost: pricing.totalCost,
      tourLeaderCost: params.tourLeaderIncluded ? closest.withLeader.tourLeaderCost : 0,
      marginAmount: pricing.marginAmount,
      sellingPrice: pricing.sellingPrice,
      pricePerPerson: pricing.pricePerPerson,
      singleSupplement: result.singleSupplement,
      tripleReduction: result.tripleReduction,
      services: result.services,
      warnings: [...result.warnings, `Pax count ${params.numPax} not in standard list, using ${closest.numPax}`]
    }
  }

  const pricing = params.tourLeaderIncluded ? paxResult.withLeader : paxResult.withoutLeader

  return {
    success: true,
    totalCost: pricing.totalCost,
    tourLeaderCost: params.tourLeaderIncluded ? paxResult.withLeader.tourLeaderCost : 0,
    marginAmount: pricing.marginAmount,
    sellingPrice: pricing.sellingPrice,
    pricePerPerson: pricing.pricePerPerson,
    singleSupplement: result.singleSupplement,
    tripleReduction: result.tripleReduction,
    services: result.services,
    warnings: result.warnings
  }
}

/**
 * Get pricing table for CSV export
 */
export function formatPricingTable(result: DayPricingResult): string[][] {
  const headers = ['NO OF PAX', '+0 (Per Person DBL)', '+1 (Per Person DBL)', 'SINGLE SUPPLEMENT']

  const rows: string[][] = [headers]

  for (const pax of result.paxPricing) {
    rows.push([
      pax.numPax.toString(),
      `€${pax.withoutLeader.pricePerPerson.toFixed(0)}`,
      `€${pax.withLeader.pricePerPerson.toFixed(0)}`,
      pax.numPax === 2 ? `€${result.singleSupplement.toFixed(0)}` : ''
    ])
  }

  return rows
}

// ============================================
// BACKWARD COMPATIBILITY LAYER
// ============================================

// NOTE: this interface once declared numAdults/numChildren/mealPlan/
// includeAccommodation — accepted, forwarded nowhere, read by nothing. A
// parameter that looks like it selects a price and does not is worse than
// its absence (see getAirportServiceRate's tier note): the B2B route passed
// mealPlan/includeAccommodation for months believing they did something.
// The day-based engine decides meals and accommodation from the itinerary
// itself; do not re-add knobs here without wiring them into
// DayPricingParams and the core.
export interface PricingParams {
  templateId: string
  /** What the customer is buying (lib/package-types.ts). Templates carry no
   *  package column yet, so callers usually omit this — full-package, the
   *  historical assumption. */
  packageType?: string
  /** Whose rates to price from — see DayPricingParams.tenantId. */
  tenantId: string
  tier: ServiceTier
  numPax: number
  isEurPassport: boolean
  language?: string
  travelDate?: string
  marginPercent?: number
  /** See DayPricingParams.markupByType. */
  markupByType?: MarkupByType | null
  tourLeaderIncluded?: boolean
  /** Guide grade/mode (B-item 1) — see DayPricingParams. */
  guideGrade?: GuideGrade
  guideMode?: GuideMode
  /** Land-only price — see DayPricingParams.flightsNotIncluded. */
  flightsNotIncluded?: boolean
}

export interface PricingResult {
  success: boolean
  templateId: string
  templateName: string
  tier: ServiceTier
  numPax: number
  numPayingPax: number
  tourLeaderIncluded: boolean
  totalDays: number
  services: PricedService[]
  optionalServices: PricedService[]
  subtotalCost: number
  optionalTotal: number
  totalCost: number
  tourLeaderCost: number
  /** The general markup it was asked for, also when types have their own. */
  marginPercent: number
  marginAmount: number
  /** Cost + margin, BEFORE the operator's seasonal premium. Kept so a quote
   *  can show the premium as its own line rather than a price that silently
   *  differs from the rate sheet (C3.1). */
  sellingPriceBeforeSeason: number
  /** The operator's demand premium, already inside `sellingPrice`. Zero on
   *  an ordinary departure. */
  seasonUplift: number
  seasonName: string | null
  seasonPercent: number
  sellingPrice: number
  pricePerPerson: number
  currency: string
  ratesUsed: {
    vehicle?: { type: string; route: string; rate: number }
    guide?: { name: string; rate: number }
    hotel?: { name: string; rate: number }
    cruise?: { name: string; ppdNight: number; singleSuppNight: number }
  }
  warnings: string[]
  paxPricingTable?: PaxPricingResult[]
  singleSupplement?: number
  tripleReduction?: number
  // Harness Layer 1: deliverable ONLY when complete (no holes). See pricing-types.ts.
  complete: boolean
  holes: PricingHole[]
}

/** One rate-sheet block with the seasonal premium in its price and margin. */
export function withSeason<B extends { marginAmount: number; sellingPrice: number; pricePerPerson: number }>(
  block: B, numPax: number, season: Parameters<typeof computeUplift>[0]['season'],
): B {
  const amount = Math.round(computeUplift({ sellingPrice: block.sellingPrice, season }).amount * 100) / 100
  if (amount === 0) return block
  const sellingPrice = Math.round((block.sellingPrice + amount) * 100) / 100
  return {
    ...block,
    marginAmount: Math.round((block.marginAmount + amount) * 100) / 100,
    sellingPrice,
    pricePerPerson: numPax > 0 ? Math.round((sellingPrice / numPax) * 100) / 100 : 0,
  }
}

/**
 * BACKWARD COMPATIBLE FUNCTION
 */
export async function calculateAutoPricing(params: PricingParams): Promise<PricingResult> {
  const {
    templateId,
    tier,
    numPax,
    isEurPassport,
    language = 'English',
    marginPercent = 25,
    tourLeaderIncluded = false
  } = params





  // Forward EVERY core option explicitly — a wrapper that forwards only some
  // params is silent pricing corruption: packageType used to be dropped
  // right here, so no caller could ever override the tour_type inference.
  // (travelDate was dropped by the B2B route one layer up — same trap.)
  // If DayPricingParams gains an option, it must be forwarded here.
  const dayResult = await calculateDayBasedPricing({
    templateId,
    packageType: params.packageType,
    tenantId: params.tenantId,
    tier,
    isEurPassport,
    language,
    travelDate: params.travelDate,
    marginPercent,
    markupByType: params.markupByType,
    guideGrade: params.guideGrade,
    guideMode: params.guideMode,
    // The throughout guide's meal rule prices at the requested party size.
    requestedPax: numPax,
    flightsNotIncluded: params.flightsNotIncluded,
  })

  if (!dayResult.success) {
    return {
      success: false,
      templateId,
      templateName: 'Unknown',
      tier,
      numPax,
      numPayingPax: numPax,
      tourLeaderIncluded,
      totalDays: 0,
      services: [],
      optionalServices: [],
      subtotalCost: 0,
      optionalTotal: 0,
      totalCost: 0,
      tourLeaderCost: 0,
      marginPercent,
      marginAmount: 0,
      sellingPriceBeforeSeason: 0,
      seasonUplift: 0,
      seasonName: null,
      seasonPercent: 0,
      sellingPrice: 0,
      pricePerPerson: 0,
      currency: 'EUR',
      ratesUsed: {},
      warnings: dayResult.warnings,
      complete: false,
      holes: dayResult.holes,
    }
  }

  let paxResult = dayResult.paxPricing.find(p => p.numPax === numPax)

  if (!paxResult) {
    paxResult = dayResult.paxPricing.reduce((prev, curr) =>
      Math.abs(curr.numPax - numPax) < Math.abs(prev.numPax - numPax) ? curr : prev
    )
    dayResult.warnings.push(`Pax count ${numPax} not in standard list, using closest match ${paxResult.numPax}`)
  }

  const pricing = tourLeaderIncluded ? paxResult.withLeader : paxResult.withoutLeader

  // The vehicles that seat the group do not seat it with its tour leader: the
  // lines are the group's, so nothing above has said so.
  if (pricing.onRequest && dayResult.complete) {
    dayResult.complete = false
    dayResult.holes.push({
      kind: 'transport', reason: 'missing', tier: dayResult.tier, lookupAttempted: `a vehicle for ${numPax + 1} people`,
      message: `No vehicle seats ${numPax + 1} people (the group and its tour leader) on every route of this tour. Add a larger vehicle in Rates → Transportation, or price this group in the Quote Builder.`,
    })
  }

  const ratesUsed: PricingResult['ratesUsed'] = {}

  const vehicleService = dayResult.services.find(s => s.serviceType === 'transportation')
  if (vehicleService) {
    ratesUsed.vehicle = {
      type: vehicleService.serviceName.split(' - ')[0] || 'Vehicle',
      route: vehicleService.serviceName.split(' - ')[1] || '',
      rate: vehicleService.unitCost
    }
  }

  const guideService = dayResult.services.find(s => s.serviceType === 'guide')
  if (guideService) {
    ratesUsed.guide = {
      name: guideService.serviceName,
      rate: guideService.unitCost
    }
  }

  const hotelService = dayResult.services.find(s => s.serviceType === 'accommodation' && s.serviceName.toLowerCase().includes('hotel'))
  if (hotelService) {
    ratesUsed.hotel = {
      name: hotelService.serviceName,
      rate: hotelService.unitCost
    }
  }

  if (dayResult.cruiseNights > 0) {
    const cruiseService = dayResult.services.find(s => s.serviceType === 'cruise')
    ratesUsed.cruise = {
      name: cruiseService?.serviceName || 'Nile Cruise',
      ppdNight: 0,
      singleSuppNight: dayResult.singleSupplement / dayResult.cruiseNights
    }
  }

  // ---------- the operator's seasonal premium (C3.1) ----------
  // AFTER margin, on the selling price, never on supplier cost: the
  // supplier's own seasonality is already inside totalCost — it moved when
  // the hotel's high-season rate was picked up — so applying this to cost as
  // well would charge the customer twice for the same season.
  const seasonWindows = await loadSeasonWindows(params.tenantId, params.travelDate)
  const season = seasonForDate(seasonWindows, params.travelDate ?? null)
  const uplift = computeUplift({ sellingPrice: pricing.sellingPrice, season })
  const upliftAmount = Math.round(uplift.amount * 100) / 100
  const sellingWithSeason = Math.round((pricing.sellingPrice + upliftAmount) * 100) / 100
  const perPersonWithSeason = numPax > 0 ? Math.round((sellingWithSeason / numPax) * 100) / 100 : 0
  // The premium is ours, so it is margin; and the rate sheet carries it at
  // every group size. It used to be in the selling price alone — the margin
  // and the partner's price table read as if the departure were ordinary.
  const paxPricingTable = dayResult.paxPricing.map(row => ({
    ...row,
    withoutLeader: withSeason(row.withoutLeader, row.numPax, season),
    withLeader: withSeason(row.withLeader, row.numPax, season),
  }))

  return {
    success: true,
    templateId: dayResult.templateId,
    templateName: dayResult.templateName,
    tier: dayResult.tier,
    numPax,
    numPayingPax: numPax,
    tourLeaderIncluded,
    totalDays: dayResult.totalDays,
    services: dayResult.services
      .filter(s => !s.notes?.includes('optional'))
      .sort((a, b) => {
        if (a.isPerPax === b.isPerPax) {
          return a.dayNumber - b.dayNumber
        }
        return a.isPerPax ? 1 : -1
      }),
    optionalServices: dayResult.services.filter(s => s.notes?.includes('optional')),
    subtotalCost: pricing.totalCost - (tourLeaderIncluded ? paxResult.withLeader.tourLeaderCost : 0),
    optionalTotal: 0,
    totalCost: pricing.totalCost,
    tourLeaderCost: tourLeaderIncluded ? paxResult.withLeader.tourLeaderCost : 0,
    marginPercent: dayResult.marginPercent,
    marginAmount: Math.round((pricing.marginAmount + upliftAmount) * 100) / 100,
    sellingPriceBeforeSeason: pricing.sellingPrice,
    seasonUplift: upliftAmount,
    seasonName: uplift.seasonName,
    seasonPercent: uplift.percent,
    sellingPrice: sellingWithSeason,
    pricePerPerson: perPersonWithSeason,
    currency: dayResult.currency,
    ratesUsed,
    warnings: dayResult.warnings,
    paxPricingTable,
    singleSupplement: dayResult.singleSupplement,
    tripleReduction: dayResult.tripleReduction,
    complete: dayResult.complete,
    holes: dayResult.holes,
  }
}

/**
 * HELPER: Calculate for multiple tiers (backward compatible)
 */
export async function calculateMultiTierPricing(
  templateId: string,
  tenantId: string,
  tiers: ServiceTier[],
  numPax: number,
  isEurPassport: boolean,
  options?: Partial<PricingParams>
): Promise<Map<ServiceTier, PricingResult>> {
  // One memo scope around every tier, so the reads that do not depend on tier
  // — the programme, the transport rows, an entrance fee — happen once for the
  // whole set rather than once per tier. The tiers themselves are independent,
  // so they run together instead of queueing: measured on live data, the four
  // tiers of one tour card were 48 round trips and 6.8s.
  return withQueryMemo(async () => {
    const computed = await Promise.all(
      tiers.map(async tier => [
        tier,
        await calculateAutoPricing({
          templateId,
          tenantId,
          tier,
          numPax,
          isEurPassport,
          ...options
        }),
      ] as const)
    )
    return new Map<ServiceTier, PricingResult>(computed)
  })
}

/**
 * The tour card's "starting from" figure. Prices every tenant tier for two
 * travellers on a non-EU passport (the card basis, sibling #461), at the
 * company's own markup as a new quote would be (2026-12-07), and picks one
 * by pickStartingPrice: the cheapest COMPLETE tier, or — when none is complete
 * — the tier missing the fewest services, marked incomplete with that count.
 * Returns the figure in the tenant's run currency, or null when nothing priced.
 */
export async function getTemplateStartingPrice(
  templateId: string,
  tenantId: string,
  isEurPassport: boolean = false,
): Promise<{ minPrice: number; tier: ServiceTier; complete: boolean; gaps: number; currency: string } | null> {
  const [tiers, markup]: [ServiceTier[], Awaited<ReturnType<typeof houseMarkup>>] = await Promise.all([
    tenantTierLadder(tenantId),
    houseMarkup(getSupabaseAdmin(), tenantId),
  ])
  const results = await calculateMultiTierPricing(templateId, tenantId, tiers, 2, isEurPassport, markup)

  let currency = 'EUR'
  const tierPrices: TierPrice[] = []
  for (const [tier, r] of results) {
    if (r.success && r.currency) currency = r.currency
    tierPrices.push({ tier, price: r.pricePerPerson, complete: r.complete && r.success, gaps: r.holes.length })
  }

  const choice = pickStartingPrice(tierPrices)
  if (!choice) return null
  return { minPrice: choice.price, tier: choice.tier as ServiceTier, complete: choice.complete, gaps: choice.gaps, currency }
}

/**
 * HELPER: Get price range for browse display (backward compatible)
 */
export async function getTemplatePriceRange(
  templateId: string,
  tenantId: string,
  isEurPassport: boolean = true
): Promise<{ minPrice: number; maxPrice: number; tier: ServiceTier } | null> {
  const tiers: ServiceTier[] = await tenantTierLadder(tenantId)

  const results = await calculateMultiTierPricing(
    templateId,
    tenantId,
    tiers,
    2,
    isEurPassport
  )

  let minPrice = Infinity
  let minTier: ServiceTier = defaultTierKey(tiers)
  let maxPrice = 0

  for (const [tier, result] of results) {
    // Only definite (complete) prices feed the browse range — never an estimate
    // built on missing/fuzzy rates. Incomplete tiers are skipped.
    if (result.complete && result.success && result.pricePerPerson > 0) {
      if (result.pricePerPerson < minPrice) {
        minPrice = result.pricePerPerson
        minTier = tier
      }
      if (result.pricePerPerson > maxPrice) {
        maxPrice = result.pricePerPerson
      }
    }
  }

  // No tier is fully priced → "price unavailable" (caller shows that), never a guess.
  if (minPrice === Infinity) return null

  return { minPrice, maxPrice, tier: minTier }
}

export type MealPlan = 'none' | 'breakfast_only' | 'lunch_only' | 'dinner_only' | 'half_board' | 'full_board'

/**
 * The tenant's season windows that CONTAIN this departure date.
 *
 * Filtered in the query rather than in memory: the answer is at most a couple
 * of rows, and a pricing call should not drag a year of calendar across the
 * wire. A tenant without a calendar simply gets none, and the premium is
 * zero — which is also exactly what happens on a database that does not have
 * migration 304 yet.
 */
export async function loadSeasonWindows(
  tenantId: string | undefined,
  travelDate: string | undefined
): Promise<SeasonWindow[]> {
  if (!tenantId || !travelDate) return []
  const on = travelDate.slice(0, 10)

  // Two plain queries rather than a PostgREST embed: the join is trivial and
  // an embed needs a generated relationship this module's untyped admin
  // client cannot resolve. Dates are filtered in the query — a pricing call
  // should not drag a year of calendar across the wire.
  const { data: rawWindows, error } = await getSupabaseAdmin()
    .from('pricing_season_dates')
    .select('season_id, start_date, end_date')
    .eq('tenant_id', tenantId)
    .lte('start_date', on)
    .gte('end_date', on)

  // No calendar, or no migration 304 yet: no premium. Identical either way.
  if (error || !rawWindows || rawWindows.length === 0) return []

  const windows = rawWindows as unknown as Array<{
    season_id: string
    start_date: string
    end_date: string
  }>

  const seasonIds = [...new Set(windows.map(w => w.season_id))]
  const { data: rawSeasons } = await getSupabaseAdmin()
    .from('pricing_seasons')
    .select('id, name, uplift_percent, is_active')
    .in('id', seasonIds)
    .eq('tenant_id', tenantId)
    .eq('is_active', true)

  const seasons = (rawSeasons ?? []) as unknown as Array<{
    id: string
    name: string | null
    uplift_percent: number | string | null
  }>
  const byId = new Map(seasons.map(s => [s.id, s]))

  return windows.flatMap(w => {
    const season = byId.get(w.season_id)
    // An inactive season is a window the operator switched off, not a zero.
    if (!season) return []
    return [{
      seasonId: String(w.season_id),
      name: String(season.name ?? ''),
      upliftPercent: Number(season.uplift_percent) || 0,
      startDate: String(w.start_date),
      endDate: String(w.end_date),
    }]
  })
}
