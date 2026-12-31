import { msg } from '@/lib/i18n/core'
import type { NightPrices } from '@/lib/rates/night-rates'
import type { PricingBasis } from '@/lib/pricing/pricing-basis'
import type { PackageType } from '@/lib/package-types'
import type { RequestItem } from '@/lib/requests/checklist'
import type { MarkupByType } from '@/lib/pricing/markup'
import type { ChildAge, ChildRules } from '@/lib/pricing/child-price'

// ============================================
// PRICING GRID — Type Definitions
// ============================================

// --- Grid Configuration (header controls) ---

/** A key from the tenant's tier vocabulary (Settings → Your vocabulary). */
export type Tier = string
export type ClientType = 'b2b' | 'b2c'
export type PassportType = 'eu' | 'non_eu'

export interface GridConfig {
  /** Everyone travelling, children included: each one is a seat. */
  pax: number
  /** The children among them, by age (null = not known, pays as an adult).
   *  Unset or empty = adults only (lib/pricing/child-price). */
  childAges?: ChildAge[]
  /** The child rules this quote uses; unset = the company's. */
  childRules?: ChildRules | null
  passport: PassportType
  /** Chosen with the button (or in the request): the nationality no longer sets it. */
  passportByHand?: boolean
  /** Nationality not known, and it changes the price: `passport` is the dearer
   *  one (lib/passport-basis). The header and the quote say so. */
  passportAssumed?: boolean
  tier: Tier
  clientType: ClientType
  /** What the customer is buying — decides which day components the grid
   *  requires (lib/package-types.ts). Unset on older configs = Land Package. */
  packageType?: PackageType
  /** The trip starts at / ends at the airport, on any package. Unset = as
   *  the package usually does (lib/package-types: airportChoice). */
  airportPickup?: boolean | null
  airportDropoff?: boolean | null
  /** The customer's request, as it came in, and what it asks for
   *  (lib/requests/checklist). Kept with the trip. */
  requestText?: string | null
  requestItems?: RequestItem[]
  withGuide: boolean
  /** Spot (default): the per-day guide slots as picked. Throughout (B-item
   *  3): ONE guide travels the whole trip — his bed from each night's
   *  chosen property's guide rate, meals when pax ≤ 3, a seat on every
   *  flight pick. He is never counted when a vehicle is chosen. Pure grid
   *  math from what the slots already hold; nothing is fetched. Grade
   *  needs no control — the guide slot's dropdown lists every guide-rate
   *  row (senior and Meet & Assist included). */
  guideMode?: 'spot' | 'throughout'
  /** The trip's guide language (a guide rate's language, in the agency's
   *  word). Every guide pick follows it; '' or unset = taken from the guides
   *  most days already have (lib/guide-language.ts). */
  guideLanguage?: string
  currency: string
  marginPercent: number
  /** Types of service with a markup of their own (lib/pricing/markup); the
   *  rest sell at marginPercent. Unset = one markup for everything. */
  markupByType?: MarkupByType | null
  exchangeRate: number | null  // EUR → target currency
  startDate: string  // ISO date string (YYYY-MM-DD) — for seasonality pricing
  // Client & trip info (maps to itineraries table)
  clientName: string
  clientEmail: string
  clientPhone: string
  tourName: string
  nationality: string
  /** The tour this trip is, when it was opened from a request for one: a
   *  sale on that tour goes on the quote (lib/promotions/sale). */
  tourTemplateId?: string | null
  // Linked itinerary (set after save or load)
  itineraryId: string | null
  itineraryCode: string | null
  /** The server's updated_at for that trip when this browser last loaded or
   *  saved it: a newer save elsewhere is opened instead (lib/device-draft). */
  serverUpdatedAt?: string | null
  /** The signed-in user this browser draft belongs to (lib/device-draft). */
  ownerId?: string | null
  // B2B partner (when clientType === 'b2b')
  partnerId: string | null
  partnerName: string
  // Linked CRM client (multi-tenant): the itinerary/quote is stamped with this
  // client_id on save. Null for ad-hoc quotes not tied to a CRM client — the
  // save then matches one by email/phone or creates a Lead (grid-client-link).
  clientId: string | null
  /** Set until the first save of another version of a quote: the main quote
   *  it is made from, as it was when it was opened, and what is different
   *  (lib/quotes/quote-variants). */
  variantOf?: {
    quoteId: string; number: string; fingerprint: string; total: number | null; currency: string
    /** The main quote's start date: another one here is a difference. */
    mainStart?: string | null
    choices: import('@/lib/quotes/variant-choices').VariantChoices
  } | null
  // Where the request came in (inbox hand-off); stamped on a new Lead.
  clientSource?: 'email' | 'whatsapp' | null
}

// --- Day Type Preset + Component Model (consolidation Phase B / rich gate) ---
//
// Each day in the grid carries a `dayType` preset that fills the component
// flags via DAY_TYPE_DEFAULTS. Per-day boolean overrides on GridDay take
// precedence when set, so a "transfer day that also sightsees" is just a
// transfer preset with hasSightseeing = true.
//
// The rich completeness gate (grid-completeness.ts) reads these via
// resolveComponents(day) to decide what each day requires and what's
// missing. The 6 day_type values map 1:1 to the DB CHECK constraint added
// in migrations/20260627_itinerary_days_day_type_components.sql.

export type DayType = 'arrival' | 'tour' | 'transfer' | 'cruise' | 'free' | 'departure'

export const DAY_TYPES: DayType[] = ['arrival', 'tour', 'transfer', 'cruise', 'free', 'departure']

// What the day IS, for the completeness gate — never a transport route. The
// words keep clear of the transport service types (an "Intercity Overnight"
// is a rate; a day that ends in a hotel is "hotel tonight"), so the two
// lists are not read as one (operator, 2026-10-07).
export const DAY_TYPE_LABELS: Record<DayType, string> = {
  arrival:   msg('Arrival day (airport in + hotel check-in)'),
  tour:      msg('Sightseeing day (hotel tonight)'),
  transfer:  msg('Travel day (move to another city)'),
  cruise:    msg('Cruise day (on board)'),
  free:      msg('Free day (hotel tonight, no sightseeing)'),
  departure: msg('Departure day (hotel check-out + airport out)'),
}

export const DEFAULT_DAY_TYPE: DayType = 'tour'

export type Intercity = 'none' | 'road' | 'flight'

export interface DayComponents {
  overnight: boolean
  hasSightseeing: boolean
  airportArrival: boolean
  airportDeparture: boolean
  hotelCheckIn: boolean
  hotelCheckOut: boolean
  intercity: Intercity
}

export const DAY_TYPE_DEFAULTS: Record<DayType, DayComponents> = {
  arrival:   { overnight: true,  hasSightseeing: false, airportArrival: true,  airportDeparture: false, hotelCheckIn: true,  hotelCheckOut: false, intercity: 'none' },
  tour:      { overnight: true,  hasSightseeing: true,  airportArrival: false, airportDeparture: false, hotelCheckIn: false, hotelCheckOut: false, intercity: 'none' },
  transfer:  { overnight: true,  hasSightseeing: false, airportArrival: false, airportDeparture: false, hotelCheckIn: true,  hotelCheckOut: true,  intercity: 'road' },
  cruise:    { overnight: true,  hasSightseeing: false, airportArrival: false, airportDeparture: false, hotelCheckIn: false, hotelCheckOut: false, intercity: 'none' },
  free:      { overnight: true,  hasSightseeing: false, airportArrival: false, airportDeparture: false, hotelCheckIn: false, hotelCheckOut: false, intercity: 'none' },
  departure: { overnight: false, hasSightseeing: false, airportArrival: false, airportDeparture: true,  hotelCheckIn: false, hotelCheckOut: true,  intercity: 'none' },
}

// Entrance-fee class — used by the rich gate so a `mandatory` fee that's
// not priced blocks save, while `optional` / `free` are never required.
// Selections that carry this attribute are gate-aware; ones that don't
// fall through to the count-based fallback path.
export type PricingClass = 'mandatory' | 'optional' | 'free'

// --- Slot Definitions (fixed structure) ---

export type SlotBucket = 'group' | 'per_person'
export type SelectionMode = 'single' | 'multi' | 'custom' | 'auto'

export interface SlotDefinition {
  slotId: string
  label: string
  bucket: SlotBucket
  selectionMode: SelectionMode
  icon: string
  rateTable: string | null  // null = manual entry
}

// All 16 fixed slots
export const SLOT_DEFINITIONS: SlotDefinition[] = [
  // GROUP SERVICES (charged once, divided by pax)
  { slotId: 'route',            label: msg('Transport'),        bucket: 'group',      selectionMode: 'multi',  icon: '🚗', rateTable: 'transportation_rates' },
  // One guide, or two on a day in two cities (lib/two-guides).
  { slotId: 'guide',            label: msg('Guide'),            bucket: 'group',      selectionMode: 'single', icon: '👨‍🏫', rateTable: 'guide_rates' },
  { slotId: 'airport_services', label: msg('Airport Services'), bucket: 'group',      selectionMode: 'multi',  icon: '✈️', rateTable: 'airport_staff_rates' },
  { slotId: 'hotel_services',   label: msg('Hotel Services'),   bucket: 'group',      selectionMode: 'multi',  icon: '🏨', rateTable: 'hotel_staff_rates' },
  { slotId: 'tipping',          label: msg('Tipping'),          bucket: 'group',      selectionMode: 'multi',  icon: '💰', rateTable: 'tipping_rates' },
  { slotId: 'boat_rides',       label: msg('Boat Rides'),       bucket: 'group',      selectionMode: 'multi',  icon: '⛵', rateTable: 'activity_rates' },
  { slotId: 'other_group',      label: msg('Other (Group)'),    bucket: 'group',      selectionMode: 'custom', icon: '📋', rateTable: null },
  // PER-PERSON SERVICES (multiplied by pax)
  { slotId: 'accommodation',    label: msg('Accommodation'),    bucket: 'per_person', selectionMode: 'single', icon: '🛏️', rateTable: 'accommodation_rates' },
  { slotId: 'entrance_fees',    label: msg('Entrance Fees'),    bucket: 'per_person', selectionMode: 'multi',  icon: '🎫', rateTable: 'entrance_fees' },
  { slotId: 'flights',          label: msg('Flights'),          bucket: 'per_person', selectionMode: 'multi',  icon: '🛩️', rateTable: null },
  { slotId: 'experiences',      label: msg('Activities'),       bucket: 'per_person', selectionMode: 'multi',  icon: '🎈', rateTable: 'activity_rates' },
  { slotId: 'meals',            label: msg('Meals'),            bucket: 'per_person', selectionMode: 'multi',  icon: '🍽️', rateTable: 'meal_rates' },
  { slotId: 'water',            label: msg('Water'),            bucket: 'per_person', selectionMode: 'single', icon: '💧', rateTable: null },
  { slotId: 'cruise',           label: msg('Cruise'),           bucket: 'per_person', selectionMode: 'single', icon: '🚢', rateTable: 'cruise_rates' },
  { slotId: 'other_pp',         label: msg('Other (PP)'),       bucket: 'per_person', selectionMode: 'custom', icon: '📋', rateTable: null },
]

export const GROUP_SLOTS = SLOT_DEFINITIONS.filter(s => s.bucket === 'group')
export const PP_SLOTS = SLOT_DEFINITIONS.filter(s => s.bucket === 'per_person')

// --- Runtime Slot Values ---

export interface SelectedItem {
  rateId: string
  name: string
  rateEur: number
  rateNonEur: number
  // Optional metadata attached at selection time so the rich gate can do
  // type/class-aware checks. Slot pickers populate these from the rate row;
  // legacy selections without them fall through to the gate's count-based
  // path. See app/pricing-grid/lib/grid-completeness.ts.
  serviceType?: string         // e.g. 'airport_transfer' / 'day_tour' / 'intercity_transfer' on route slot
  pricingClass?: PricingClass  // 'mandatory' / 'optional' / 'free' on entrance_fees
  /** How the rate applies to the group — per group (flat), per person or per
   *  unit (lib/pricing/pricing-basis.ts). Set on airport / hotel services and
   *  activities (boat rides, experiences); absent = the slot's own bucket. */
  pricingBasis?: PricingBasis
  /** per_unit only: people per unit. */
  unitCapacity?: number | null
  /** Tipping only: who the tip is for (tipping_rates.role_type — 'guide',
   *  'driver' …). Switching the guide off drops the guide's tips by it. */
  tipRole?: string | null
  /** Entrance fees only: the ticket's own child discount, in percent. */
  childDiscountPercent?: number | null
  /** What each child costs for this item, where staff typed it (by the
   *  child's place in GridConfig.childAges; null = the rules). */
  childAmounts?: Array<number | null>
  /** Meals only: the guide's portion is bought too (lib/guide-meals.ts).
   *  Absent = the default (a travelling guide with a party of 3 or fewer). */
  guideMeal?: boolean
}

export interface SlotValue {
  slotId: string
  selectedItems: SelectedItem[]
  customAmount: number  // For 'custom' slots (Other Group / Other PP)
  /** As SelectedItem.childAmounts, for a typed per person amount. */
  childAmounts?: Array<number | null>
}

// --- Day State ---

export interface GridDay {
  id: string
  dayNumber: number
  title: string
  city: string
  description: string
  isExpanded: boolean
  slots: SlotValue[]
  // Day-type preset + per-component overrides (consolidation Phase B rich).
  // dayType picks a preset from DAY_TYPE_DEFAULTS; the override fields below
  // (each nullable / undefined = "use the preset's default") let operators
  // build combined days like "transfer + sightseeing". resolveComponents()
  // in grid-completeness.ts merges the two.
  dayType?: DayType
  overnight?: boolean
  hasSightseeing?: boolean
  airportArrival?: boolean
  airportDeparture?: boolean
  hotelCheckIn?: boolean
  hotelCheckOut?: boolean
  intercity?: Intercity
  /** The code of the day block this day was built from (migration 405);
   *  null/undefined = not built from one. Saved with the itinerary, so a
   *  reload or another device still knows the day is from the catalog. */
  blockCode?: string | null
  /** The customer books this night themselves: the hotel the main quote has
   *  here. It still says where the night is, and prices a travelling guide's bed. */
  ownHotel?: { rateId: string | null }
}

// --- Rate Options (fetched from DB, used in dropdowns) ---

export interface RateOption {
  id: string
  /** Experiences only: a land package (migration 462) — priced per person,
   *  and on its days what it includes is left off (lib/pricing/land-package). */
  land_package?: import('@/lib/pricing/land-package').LandPackageRow
  name: string
  rateEur: number
  rateNonEur: number
  city?: string
  category?: string
  details?: string  // e.g., "4★", "Standard cabin", "Aswan → Luxor"
  /** Cruises: the rate already includes the sightseeing: tickets, guide and transport. */
  sightseeing_included?: boolean
  /** Hotels and cruises: their tier. Cruises: the trip's own first; other tiers are offered after it. */
  tier?: string
  /** Guides: the language, in the agency's word (a dropdown filter). */
  language?: string
  /** Guides: every city one price covers (migration 463); empty = any city. */
  cities?: string[]
  /** Guides: every language one price covers, in the agency's words. */
  languages?: string[]
  /** Hotels: the board basis (BB, HB …) — a dropdown filter. */
  board_basis?: string
  // Optional metadata used by the rich gate. Transport rates carry
  // service_type (airport_transfer / day_tour / intercity_transfer / etc.);
  // entrance fees carry pricing_class (mandatory / optional / free). Slot
  // pickers pass these through to SelectedItem so the gate can do
  // type-/class-aware checks.
  service_type?: string
  pricing_class?: PricingClass
  // Vehicle-tier capacity (transport rates only). The rates route expands each
  // transportation_rates row into one option per vehicle tier (sedan/minivan/
  // van/minibus/bus), each carrying its capacity band. The multi-pax engine
  // (calculator.ts → buildTransportTierIndex) uses these to re-select the right
  // vehicle as group size grows — the one cost that is non-linear in pax.
  capacity_min?: number
  capacity_max?: number
  /** Guides, meals, tickets, activities: the dates the price holds for. */
  valid_from?: string
  valid_to?: string
  /** Transport only: a jeep, there for the day that asks for it. Nothing
   *  picks it by itself (lib/pricing/people-prices). */
  on_request?: boolean
  /** Transport only: the vehicle's own transportation_rates row (the option
   *  id is the route's keeper row + the vehicle). */
  row_id?: string
  /** Transport only: the table row_id is in (transportation_rates) — where the line's
   *  supplier currency is read (lib/pricing/rate-pin currencySource). */
  row_table?: string
  /** Transport only: the route's own name, the sights it lists and whether
   *  it picks up in its city's default area — a day aboard picks its car by
   *  them (lib/pricing/cruise-day-route). */
  route_name?: string
  covers_sights?: string[]
  default_area?: boolean
  /** Transport, hotels and cruises: marked preferred in Rates. */
  starred?: boolean
  /** The throughout guide's rate on this option (B-item 3): a hotel/cruise
   *  option's FIRST-period guide bed (null = no concession — an amber
   *  unpriced night, never a silent zero), or a flight's negotiated guide
   *  fare (null = customer fare, 0 = rides free). */
  guide_rate_eur?: number | null
  /** The rate's pricing basis and, for per_unit, people per unit
   *  (airport / hotel services, activities). */
  pricing_basis?: PricingBasis
  unit_capacity?: number | null
  /** Hotels and ships: the single supplement, added as a second item when
   *  it is picked (single-supplement.ts). */
  single_supp_eur?: number | null
  single_supp_non_eur?: number | null
  /** Hotels, ships and room supplements: the price by date, when it changes
   *  (lib/rates/night-rates). `rateEur` is the trip's first day's. */
  nights?: NightPrices
  /** No period covers this date, so there is no price for it. */
  gap_date?: string | null
  /** Tipping only: who the tip is for (tipping_rates.role_type). */
  tip_role?: string | null
  /** Tipping only: the occasion and how it is counted (lib/pricing/tipping). */
  tip_context?: string | null
  tip_unit?: string | null
  /** Tipping only: for guides of this language alone (the language's label); none = any guide. */
  tip_language?: string | null
  /** Entrance fees only: the ticket's child discount, in percent. */
  child_discount_percent?: number | null
}

export interface AllRates {
  route: RateOption[]
  guide: RateOption[]
  airport_services: RateOption[]
  hotel_services: RateOption[]
  tipping: RateOption[]
  boat_rides: RateOption[]
  accommodation: RateOption[]
  entrance_fees: RateOption[]
  flights: RateOption[]
  experiences: RateOption[]
  meals: RateOption[]
  water: RateOption[]
  cruise: RateOption[]
  /** Hotels of the other tiers: a night at one is priced, and a version of a quote can move to one. */
  accommodation_other_tiers?: RateOption[]
  /** Cruises of the other tiers: found by the cruise search, listed after the trip's own. */
  cruise_other_tiers?: RateOption[]
}

// --- Calculation Results ---

export interface DayCalc {
  groupTotal: number
  perPersonTotal: number
  groupPerPerson: number
  /** An adult's. */
  dailyPerPerson: number
  dailyTotal: number
}

export interface GridTotals {
  costPerPerson: number
  totalCost: number
  marginAmount: number
  /** An adult's, when there are children. */
  sellingPricePerPerson: number
  sellingPriceTotal: number
  /** Each child's cost and price; only when there are children. */
  children?: Array<{ age: ChildAge; cost: number; price: number }>
}

// --- Multi-Pax Rate Sheet (B2B shape of the one grid engine) ---
//
// The grid produces a single quote per GridConfig.pax. The B2B "shape" is the
// same trip priced across a pax RANGE, with the vehicle tier re-selected per
// pax count. The per-pax row shape lives in the canonical core primitive
// (lib/pricing/pax-range.ts) so both shapes — grid and auto-pricing — share it.
import type { PaxPricingRow } from '@/lib/pricing/pax-range'
export type { PaxPriceCell, PaxPricingRow } from '@/lib/pricing/pax-range'

export interface PaxRangeResult {
  paxPricing: PaxPricingRow[]
  // One number for the whole tour (single-room add-on), summed from
  // accommodation single-supplement selections + cruise single rates.
  singleSupplement: number
  currency: string
}
