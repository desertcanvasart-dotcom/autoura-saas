// The pricing grid's rate options, by slot — what its dropdowns offer and
// what a grid save prices from (lib/pricing/grid-reprice): the save reads
// them again, so a saved price is the rate as it is in the database then,
// never the figure the browser carried.
//
// Multi-tenant: read through the caller's RLS-scoped client, so every table
// read is filtered to the authenticated user's tenant.

import { perMealEntries, type MealRateMeals } from '@/lib/meals/meal-rate-meals'
import { validityOf } from '@/lib/pricing/expired-prices'
import { gridCruiseRate } from '@/lib/rates/grid-cruise-rate'
import { normalizeRateRows } from '@/lib/rates/rate-currency'
import { gridHotelRate } from '@/lib/rates/grid-hotel-rate'
import { nightPrices, type NightPrice } from '@/lib/rates/night-rates'
import { priceSupplements, supplementSeason } from '@/lib/rates/hotel-supplements'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { DEFAULT_WATER_PER_PERSON_PER_DAY, isWaterCostType } from '@/lib/fixed-costs'
import { pricingBasisLabel, toPricingBasis } from '@/lib/pricing/pricing-basis'
import { loadVocabulary } from '@/lib/vocabulary-server'
import { labelFor } from '@/lib/vocabulary'
import { fetchEveryRow } from '@/lib/db/fetch-all-pages'
import { rateCities, rateLanguages } from '@/lib/guides/guide-language'
import type { RateOption } from '@/app/pricing-grid/types'
import { LAND_PACKAGE_COLS } from '@/lib/rates/land-package-input'
import { isNonDefaultZone } from '@/lib/rates/city-zones'
import { carCost, onRequestIn, parsePeoplePrices } from '@/lib/pricing/people-prices'
import { landPackageOptionId, packageInclusions, packageLength, packageLineName, packagePricePerPerson, type LandPackageRow } from '@/lib/pricing/land-package'

// The caller's RLS-scoped client (requireAuth's).
type GridRatesClient = any

export type GridRates = Record<string, any[]>

export async function loadGridRates(
  supabase: GridRatesClient,
  tenantId: string,
  opts: { tier?: string | null; startDate?: string | null },
): Promise<GridRates> {
  // Guide rows store the language KEY (346); the grid shows the agency's word.
  const guideLanguages = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'guide_language')
  const guideLanguageLabel = (key: string | null | undefined) => (key ? labelFor(guideLanguages, key) : '')
  const airlines = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'airline')
  const airlineLabel = (key: string | null | undefined) => (key ? labelFor(airlines, key) : '')
  const directions = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'airport_direction')
  const directionLabel = (key: string | null | undefined) => labelFor(directions, key || 'both')
  const pricingTypes = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'activity_pricing_type')
  const pricingTypeLabel = (key: string | null | undefined) => (key ? labelFor(pricingTypes, key) : '')
  const transportTypes = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'transport_service_type')
  const transportTypeLabel = (key: string | null | undefined) => {
    const label = key ? labelFor(transportTypes, key) : ''
    // A key the agency's list does not hold reads as words, not a code.
    return label === key ? label.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()) : label
  }
  // A transport rate files its vehicle under a vocabulary KEY; the agency
  // may since have renamed it (key "minivan" now reads "Coach"), so the
  // option names the vehicle in today's word, never the stored slug.
  const supplementTypes = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'hotel_supplement')
  const supplementLabel = (key: string) => labelFor(supplementTypes, key)
  const vehicleTypes = await loadVocabulary(supabase as Parameters<typeof loadVocabulary>[0], 'vehicle_type')
  const vehicleTypeLabel = (key: string) => {
    const item = vehicleTypes.find(i => i.key === key || normLower(i.key) === normLower(key))
    return item?.label ?? ''
  }

  const tier = opts.tier || 'standard'
  // The trip's start date: a hotel is priced from the period covering it.
  const startDate = opts.startDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.startDate) ? opts.startDate : null

  // Fetch all rate tables in parallel — every row, not the first 1000
  // (PostgREST's silent cap). A failed read throws (RowReadError) instead of
  // reading as "no rates": every caller answers it with an error, never an
  // empty grid. The filters are today's, unchanged; none of these reads has
  // an order, so a table under 1000 rows comes back exactly as before.
  const [
    rawTransportRates,
    rawGuideRates,
    rawAirportRates,
    rawHotelServiceRates,
    rawTippingRates,
    rawActivityRates,
    rawAccommodationRates,
    rawEntranceFees,
    rawMealRates,
    rawCruiseRates,
    rawFlightRates,
    rawFixedCosts,
  ] = await Promise.all([
    fetchEveryRow('transportation_rates', () => supabase.from('transportation_rates').select('*').eq('is_active', true)),
    fetchEveryRow('guide_rates', () => supabase.from('guide_rates').select('*').eq('is_active', true)),
    fetchEveryRow('airport_staff_rates', () => supabase.from('airport_staff_rates').select('*').eq('is_active', true)),
    fetchEveryRow('hotel_staff_rates', () => supabase.from('hotel_staff_rates').select('*').eq('is_active', true)),
    fetchEveryRow('tipping_rates', () => supabase.from('tipping_rates').select('*').eq('is_active', true)),
    fetchEveryRow('activity_rates', () => supabase.from('activity_rates').select('*').eq('is_active', true)),
    fetchEveryRow('accommodation_rates', () => supabase.from('accommodation_rates').select('*').eq('is_active', true)),
    fetchEveryRow('entrance_fees', () => supabase.from('entrance_fees').select('*').eq('is_active', true)),
    fetchEveryRow('meal_rates', () => supabase.from('meal_rates').select('*').eq('is_active', true)),
    // Every tier: the trip's tier is the list, the others are found by search
    // (M/S A SARA is Budget; a Standard trip could not find it — 2026-12-05).
    fetchEveryRow('nile_cruises', () => supabase.from('nile_cruises').select('*').eq('is_active', true)),
    fetchEveryRow('flight_rates', () => supabase.from('flight_rates').select('*').eq('is_active', true)),
    // Water is priced from the company's "Water Bottle" fixed cost (Rates →
    // Fixed costs), the same rate the pricing engine uses — the grid used a
    // hardcoded 0.50 of its own. rate_currency lets normalizeRateRows convert it.
    fetchEveryRow('fixed_daily_costs', () => supabase.from('fixed_daily_costs').select('cost_type, cost_per_person_per_day, rate_currency, tenant_id').eq('is_active', true)),
  ])

  // Per-rate currency (P3): rows priced in a contract currency are
  // converted into the run currency on a copy at this fetch boundary.
  // The run currency itself is the tenant's (C3.4), EUR by default.
  const runCurrency = await getTenantRunCurrency(supabase, tenantId)
  const [
    transportRates, guideRates, airportRates, hotelServiceRates,
    tippingRates, activityRates, accommodationRates, entranceFees,
    mealRates, cruiseRates, flightRates, fixedCosts,
  ] = await Promise.all([
    normalizeRateRows(supabase, 'transportation_rates', rawTransportRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'guide_rates', rawGuideRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'airport_staff_rates', rawAirportRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'hotel_staff_rates', rawHotelServiceRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'tipping_rates', rawTippingRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'activity_rates', rawActivityRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'accommodation_rates', rawAccommodationRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'entrance_fees', rawEntranceFees as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'meal_rates', rawMealRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'nile_cruises', rawCruiseRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'flight_rates', rawFlightRates as Record<string, unknown>[], runCurrency, tenantId),
    normalizeRateRows(supabase, 'fixed_daily_costs', rawFixedCosts as Record<string, unknown>[], runCurrency, tenantId),
  ])

  // Land packages (migration 462): offered in Activities, priced per person.
  const landPackages = (await normalizeRateRows(
    supabase, 'land_packages',
    (await fetchEveryRow('land_packages', () => supabase.from('land_packages').select(LAND_PACKAGE_COLS).eq('is_active', true))) as Record<string, unknown>[],
    runCurrency, tenantId,
  )) as unknown as LandPackageRow[]
  // The company's own row wins over a shared (tenant-less) one.
  const waterRows = (fixedCosts || []).filter(r => isWaterCostType(r.cost_type))
  const waterRow = waterRows.find(r => r.tenant_id === tenantId) ?? waterRows[0]

  // Transport companies, by id — named on a route that several companies
  // price (migration 460), so the operator can tell the options apart.
  const transportSupplierIds = [...new Set((transportRates || []).map(r => (r as { supplier_id?: string | null }).supplier_id).filter(Boolean))] as string[]
  const transportSupplierNames = new Map<string, string>()
  if (transportSupplierIds.length) {
    const { data } = await supabase.from('suppliers').select('id, company_name, name').in('id', transportSupplierIds)
    for (const s of (data ?? []) as Array<{ id: string; company_name: string | null; name: string | null }>) {
      transportSupplierNames.set(s.id, s.company_name || s.name || '')
    }
  }
  // The pickup areas (migration 469): a day aboard takes a car from the
  // city's default area, where the ship docks (lib/pricing/cruise-day-route).
  const { data: zoneRows } = await supabase.from('city_zones').select('city, key, is_default').eq('tenant_id', tenantId)
  const cityZones = (zoneRows ?? []) as Array<{ city: string; key: string; is_default: boolean }>
  const waterRate = waterRow ? toNum(waterRow.cost_per_person_per_day) : DEFAULT_WATER_PER_PERSON_PER_DAY

  // Map to RateOption format per slot. Transport tiering is built by
  // groupVehicleRowsToTiers() at module scope (see below).
  const rates = {
    route: [
      // All transport in one slot. This app stores transportation_rates as ONE
      // ROW PER VEHICLE; group them into per-route tier sets so the grid's
      // buildTransportTierIndex can re-select the vehicle as group size grows.
      // Read-only — no schema change; uses the same grouping key as
      // travel-ops-pro migration 20260205_transportation_rates_restructure.
      ...groupVehicleRowsToTiers((transportRates || []).map(r => ({ ...r, on_request: onRequestIn(vehicleTypes, (r as { vehicle_type?: unknown }).vehicle_type) })), transportTypeLabel, vehicleTypeLabel, id => transportSupplierNames.get(id) || null,
        (city, zone) => !isNonDefaultZone(cityZones, city, zone)),
    ],

    guide: (guideRates || []).map((r: any) => ({
      id: r.id,
      name: `${rateLanguages(r).length ? rateLanguages(r).map(guideLanguageLabel).join(' / ') : 'Guide'} (${r.guide_type || 'Egyptologist'})`,
      rateEur: toNum(r.base_rate_eur || r.rate_eur),
      rateNonEur: toNum(r.base_rate_non_eur || r.rate_non_eur || r.base_rate_eur || r.rate_eur),
      city: r.city,
      // One price may cover several cities and languages (migration 463).
      cities: rateCities(r),
      languages: rateLanguages(r).map(guideLanguageLabel),
      details: rateLanguages(r).map(guideLanguageLabel).join(', '),
      // The dropdown filters by language and by kind of guide.
      language: r.guide_language ? guideLanguageLabel(r.guide_language) : undefined,
      category: r.guide_type || 'Egyptologist',
      ...datesOf(r),
    })),

    airport_services: (airportRates || []).map((r: any) => ({
      id: r.id,
      name: `${r.airport_code} — ${directionLabel(r.direction)} (${r.airport_code})`,
      rateEur: toNum(r.rate_eur),
      rateNonEur: toNum(r.rate_eur),
      city: r.airport_code,
      details: `${directionLabel(r.direction)} | ${pricingBasisLabel(toPricingBasis(r.pricing_type), r.max_capacity)}${r.description ? ` | ${r.description}` : ''}`,
      ...basisOf(r),
    })),

    hotel_services: (hotelServiceRates || []).map((r: any) => {
      // Build a readable name from service_type + category + destination
      const typeLabel = (r.service_type || 'service').replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
      const catLabel = r.hotel_category && r.hotel_category !== 'all' ? ` (${r.hotel_category})` : ''
      const where = r.city || r.destination
      const destLabel = where ? ` — ${where}` : ''
      return {
        id: r.id,
        name: `${typeLabel}${catLabel}${destLabel}`,
        rateEur: toNum(r.rate_eur),
        rateNonEur: toNum(r.rate_eur),
        category: r.hotel_category,
        // The rate's city (migration 473); `destination` is the older field.
        city: r.city || r.destination,
        details: `${pricingBasisLabel(toPricingBasis(r.pricing_type), r.max_capacity)} | ${r.description || `${typeLabel} | ${r.hotel_category || 'all'}`}`,
        ...basisOf(r),
      }
    }).concat(
      // Each hotel's room supplements (a view, a floor, a meal plan), priced
      // for the season of its period on the trip date, per person per night.
      // Offered only on a night that hotel is picked (DayRow), never added on
      // their own (lib/rates/hotel-supplements.ts).
      (accommodationRates || []).flatMap((r: any) => {
        const on = (date: string | null) => {
          const price = gridHotelRate(r, date)
          return price.gapDate ? [] : priceSupplements(r.supplements, supplementSeason(price.seasonKey, price.periodName), supplementLabel)
        }
        // Every season's, each once: which one a night takes is `nights`.
        const today = on(startDate)
        const every = [...today, ...SUPPLEMENT_SEASONS.flatMap(season => priceSupplements(r.supplements, season, supplementLabel))]
          .filter((s, i, all) => all.findIndex(x => x.type === s.type) === i)
        return every.flatMap(sup => {
          const nights = nightPrices(r, 'accommodation', date => {
            const s = on(date).find(x => x.type === sup.type)
            return s ? { rateEur: s.eur, rateNonEur: s.nonEur } : null
          })
          // With no dates to choose by, only what the trip's own season sells.
          if (!today.includes(sup) && !(startDate && nights?.dated.length)) return []
          return [{
            id: `${r.id}__rsupp_${sup.type}`,
            name: `${sup.label} supplement — ${r.property_name}`,
            rateEur: sup.eur,
            rateNonEur: sup.nonEur,
            category: 'all',
            city: r.city,
            details: `Room supplement | per person per night | ${sup.season.replace('_', ' ')}`,
            pricing_basis: 'per_person',
            unit_capacity: null,
            service_type: 'room_supplement',
            hotel_id: r.id,
            ...(nights ? { nights } : {}),
          }]
        })
      }),
    ),

    tipping: (tippingRates || []).map((r: any) => ({
      id: r.id,
      // `r.role` is not a column: every tip without a service code was
      // listed as just "Tip". The description says whose it is.
      name: r.description || r.service_code || [r.role_type, r.context].filter(Boolean).join(' – ') || 'Tip',
      // Whose tip — the guide's are dropped when the guide is off (guide-rule.ts).
      tip_role: r.role_type ?? null,
      // When it is charged, how often and where (app/pricing-grid/lib/day-tips).
      tip_context: r.context ?? null,
      tip_unit: r.rate_unit ?? null,
      tip_language: r.guide_language ? guideLanguageLabel(r.guide_language) : null,
      city: r.city || undefined,
      rateEur: toNum(r.rate_eur || r.amount_eur),
      rateNonEur: toNum(r.rate_eur || r.amount_eur),
      details: r.description,
    })),

    boat_rides: (activityRates || [])
      .filter((r: any) => /boat|felucca|motor/i.test(r.activity_name || r.category || ''))
      .map((r: any) => ({
        id: r.id,
        name: r.activity_name,
        rateEur: toNum(r.rate_eur || r.base_rate_eur),
        rateNonEur: toNum(r.rate_non_eur || r.base_rate_non_eur || r.rate_eur || r.base_rate_eur),
        city: r.city,
        details: pricingTypeLabel(r.pricing_type),
        ...basisOf(r),
        ...datesOf(r),
      })),

    accommodation: (accommodationRates || []).filter((r: { tier?: string | null }) => r.tier === tier).map(r => hotelOption(r, startDate)),
    // Not listed, but a night can be at one (app/pricing-grid/lib/rate-options).
    accommodation_other_tiers: (accommodationRates || []).filter((r: { tier?: string | null }) => r.tier !== tier).map(r => hotelOption(r, startDate)),

    entrance_fees: (entranceFees || []).map((r: any) => ({
      id: r.id,
      name: r.attraction_name,
      rateEur: toNum(r.eur_rate),
      rateNonEur: toNum(r.non_eur_rate),
      city: r.city,
      category: r.category,
      // Empty = no child discount, never assumed (lib/pricing/child-price).
      child_discount_percent: r.child_discount_percent == null ? null : toNum(r.child_discount_percent),
      ...datesOf(r),
    })),

    flights: (flightRates || []).map((r: any) => ({
      id: r.id,
      name: `${airlineLabel(r.airline)} ${r.route_from}→${r.route_to} (${r.cabin_class})`,
      rateEur: toNum(r.base_rate_eur) + toNum(r.tax_eur),
      rateNonEur: toNum(r.base_rate_non_eur || r.base_rate_eur) + toNum(r.tax_non_eur || r.tax_eur),
      city: r.route_from,
      details: `${airlineLabel(r.airline)} | ${r.flight_number || ''} | ${r.cabin_class}`,
      route_from: r.route_from,
      route_to: r.route_to,
      // Guide fare on the ticket: null = he pays the customer fare,
      // 0 = rides free (B-items 1/3).
      guide_rate_eur: typeof r.guide_rate === 'number' ? r.guide_rate : null,
    })),

    experiences: [...((activityRates || [])
      .filter((r: any) => !/boat|felucca|motor/i.test(r.activity_name || r.category || ''))
      .map((r: any) => ({
        id: r.id,
        name: r.activity_name,
        rateEur: toNum(r.rate_eur || r.base_rate_eur),
        rateNonEur: toNum(r.rate_non_eur || r.base_rate_non_eur || r.rate_eur || r.base_rate_eur),
        city: r.city,
        details: pricingTypeLabel(r.pricing_type),
        ...basisOf(r),
        ...datesOf(r),
      })) as RateOption[]),
      ...landPackages.map((p): RateOption => {
        const pp = packagePricePerPerson(p) ?? 0
        return {
          id: landPackageOptionId(p.id),
          name: packageLineName(p),
          rateEur: pp,
          rateNonEur: packagePricePerPerson(p, false) ?? pp,
          city: p.city ?? undefined,
          details: `Land package · ${packageLength(p)} · ${packageInclusions(p).join(' · ')}`,
          pricing_basis: 'per_person',
          land_package: p,
        }
      })],

    // A price that covers several meals (migration 467) is listed once per
    // meal, so a day can take lunch AND dinner from it. The first meal keeps
    // the row's id; a further meal's entry is `<row id>~<meal>`.
    meals: ((mealRates || []) as unknown as Array<MealRateMeals & { id: string }>).flatMap(row => perMealEntries(row)).map((r: any) => ({
      id: r.id,
      name: `${r.meal_type} - ${r.restaurant_name || 'Restaurant'} (${r.city})`,
      rateEur: toNum(r.base_rate_eur || r.rate_eur),
      rateNonEur: toNum(r.base_rate_non_eur || r.rate_non_eur || r.base_rate_eur || r.rate_eur),
      city: r.city,
      category: r.meal_type,
      details: r.restaurant_name,
      ...datesOf(r),
    })),

    water: [
      {
        id: 'water-standard', name: 'Water Bottles', rateEur: waterRate, rateNonEur: waterRate,
        details: !waterRow
          ? 'Per person per day (default — set it in Rates → Fixed costs)'
          : waterRate > 0
            ? 'Per person per day'
            : 'rate is 0 — set it in Rates → Fixed costs',
      }
    ],

    cruise: (cruiseRates || []).filter((r: { tier?: string | null }) => (r.tier || 'standard') === tier).map(r => cruiseOption(r, startDate)),
    cruise_other_tiers: (cruiseRates || []).filter((r: { tier?: string | null }) => (r.tier || 'standard') !== tier).map(r => cruiseOption(r, startDate)),
  }
  return rates
}

const SUPPLEMENT_SEASONS = ['low_season', 'high_season', 'peak_season'] as const

type StayPrice = ReturnType<typeof gridHotelRate> | ReturnType<typeof gridCruiseRate>
const nightOf = (p: StayPrice): NightPrice | null => (p.gapDate ? null : {
  rateEur: p.ppdEur, rateNonEur: p.ppdNonEur, suppEur: p.singleSuppEur, suppNonEur: p.singleSuppNonEur,
  guideEur: p.guideRateEur, name: p.periodName,
})

/** A hotel rate row as a grid option, priced for the trip's start date, with
 *  its price by date for the other nights (lib/rates/night-rates). */
function hotelOption(r: any, startDate: string | null): RateOption {
  // Priced from the hotel's periods, whichever column family it was
  // saved in (lib/rates/grid-hotel-rate.ts).
  const price = gridHotelRate(r, startDate)
  const board = r.board_basis || 'BB'
  const note = price.gapDate ? ` | no rate period covers ${price.gapDate}` : price.periodName ? ` | ${price.periodName}` : ''
  return {
    id: r.id,
    name: `${r.property_name} ${r.city} (${r.tier} | ${board})`,
    rateEur: price.ppdEur,
    rateNonEur: price.ppdNonEur,
    city: r.city,
    details: `${r.tier} | ${board}${note}`,
    board_basis: board,
    single_supp_eur: price.singleSuppEur,
    single_supp_non_eur: price.singleSuppNonEur,
    // The throughout guide's bed, from the same period as the price.
    // Null = no concession on file; the grid shows an amber unpriced night.
    guide_rate_eur: price.guideRateEur,
    ...withNights(nightPrices(r, 'accommodation', date => nightOf(gridHotelRate(r, date))), price.gapDate),
    tier: r.tier || undefined,
    ...(r.is_preferred === true ? { starred: true } : {}),
  }
}

/** A cruise rate row as a grid option, priced for the trip's start date
 *  (lib/rates/grid-cruise-rate.ts): the period covering it, not the first. */
function cruiseOption(r: any, startDate: string | null): RateOption & Record<string, unknown> {
  const price = gridCruiseRate(r, startDate)
  const note = price.gapDate ? ` | no rate period covers ${price.gapDate}` : price.periodName ? ` | ${price.periodName}` : ''
  return ({
      id: r.id,
      name: `${r.ship_name} (${r.duration_nights}N, ${r.cabin_type})`,
      // PER PERSON PER NIGHT — the one cruise basis. The slot is picked on
      // each cruise night, so a 3-night cruise multiplies by 3 naturally.
      // This used to expose the legacy whole-trip DOUBLE-CABIN rate, so a
      // cruise picked across its nights charged nights x trip x cabin.
      rateEur: price.ppdEur,
      rateNonEur: price.ppdNonEur,
      details: `${r.route_name || ''} | ${r.tier || ''} | ${r.cabin_type || 'Standard'} | per person/night${note}`,
      single_rate_eur: price.singleSuppEur,
      single_rate_non_eur: price.singleSuppNonEur,
      // One guest in a cabin pays it, as in a hotel room.
      single_supp_eur: price.singleSuppEur,
      single_supp_non_eur: price.singleSuppNonEur,
      ...withNights(nightPrices(r, 'cruise', date => nightOf(gridCruiseRate(r, date))), price.gapDate),
      duration_nights: r.duration_nights,
      ship_category: r.ship_category,
      // The dropdown filters by the ports and the cabin.
      origin_city: r.embark_city || undefined,
      destination_city: r.disembark_city || undefined,
      category: r.cabin_type || undefined,
      // The throughout guide's cabin per night, from the same period (B3).
      guide_rate_eur: price.guideRateEur,
      sightseeing_included: r.sightseeing_included === true,
      tier: r.tier || undefined,
      ...(r.is_preferred === true ? { starred: true } : {}),
  })
}

const withNights = (nights: ReturnType<typeof nightPrices>, gapDate: string | null) => ({
  ...(nights ? { nights } : {}),
  ...(gapDate ? { gap_date: gapDate } : {}),
})

/** The dates a rate says it holds for, when it says (lib/pricing/expired-prices). */
function datesOf(r: object) {
  const { from, to } = validityOf(r)
  return { ...(from ? { valid_from: from } : {}), ...(to ? { valid_to: to } : {}) }
}

/** A rate row's pricing basis for the grid (lib/pricing/pricing-basis.ts). */
function basisOf(r: { pricing_type?: unknown; max_capacity?: unknown }) {
  const basis = toPricingBasis(r.pricing_type)
  const capacity = typeof r.max_capacity === 'number' && r.max_capacity > 0 ? r.max_capacity : null
  return basis ? { pricing_basis: basis, unit_capacity: capacity } : {}
}

function toNum(v: any): number {
  const n = parseFloat(v)
  return isNaN(n) ? 0 : n
}

// ============================================================================
// Transport tiering (Option B) — read the one-row-per-vehicle
// transportation_rates model and synthesize the tier set the grid expects.
// ============================================================================
// The grid calculator (buildTransportTierIndex / resolveTransportRate) expects
// each transport SERVICE to expose its vehicle tiers as options whose id is
// `${rowId}__${tier}` carrying a capacity band, so the right vehicle is
// re-selected as group size grows. travel-ops-pro stores those tiers as columns
// on ONE row; this app stores ONE ROW PER VEHICLE. We group the rows here — by
// the same key travel-ops-pro migration 20260205 used — and emit the same option
// shape. Pure and read-only: the table is never modified.

interface VehicleTierDef { key: string; capMin: number; capMax: number; aliases: string[] }
const VEHICLE_TIER_DEFS: VehicleTierDef[] = [
  { key: 'sedan',   capMin: 1,  capMax: 2,  aliases: ['sedan', 'car', 'saloon'] },
  { key: 'minivan', capMin: 3,  capMax: 7,  aliases: ['minivan', 'mini van', 'mpv'] },
  { key: 'van',     capMin: 8,  capMax: 12, aliases: ['van', 'h1', 'hiace'] },
  { key: 'minibus', capMin: 13, capMax: 20, aliases: ['minibus', 'mini bus', 'coaster'] },
  { key: 'bus',     capMin: 21, capMax: 45, aliases: ['bus', 'coach'] },
]
const TIER_BY_ALIAS = new Map<string, VehicleTierDef>()
for (const t of VEHICLE_TIER_DEFS) for (const a of t.aliases) TIER_BY_ALIAS.set(a, t)

/** The largest group a jeep is priced for in the Quote Builder. */
const MAX_GROUP = 40

function normLower(v: any): string {
  return String(v ?? '').toLowerCase().trim()
}

function vehicleSlug(v: any): string {
  return normLower(v).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'vehicle'
}

/**
 * Group per-vehicle transportation_rates rows into the grid's tiered option
 * shape. Rows are grouped by (service_type, city, origin_city, destination_city,
 * route_name, supplier_id); each group's stable keeper id (earliest created_at, then lowest
 * id) becomes the option rowId, so all of a route's vehicles share one
 * `${keeperId}__${tier}` family and buildTransportTierIndex re-selects by pax.
 * Each vehicle row keeps its own rate + capacity band (falling back to the
 * canonical tier band when the row's capacity columns are null).
 */
export function groupVehicleRowsToTiers(
  rows: any[],
  typeLabel?: (serviceType: string) => string,
  vehicleLabel?: (vehicleType: string) => string,
  supplierName?: (supplierId: string) => string | null,
  /** Is a card's pickup area its city's default one? Unknown: only a card with no area is. */
  defaultArea?: (city: string | null | undefined, zone: string | null | undefined) => boolean,
): any[] {
  const asked = (r: { on_request?: unknown; people_prices?: unknown }) => r.on_request === true || parsePeoplePrices(r.people_prices) !== null
  // One row per (route, vehicle) since migration 337 — nothing to expand.
  // The company is part of the route (migration 460): two companies pricing
  // Alexandria → Cairo are two options, never one option mixing their prices.
  const routeKey = (r: { service_type?: unknown; city?: unknown; origin_city?: unknown; destination_city?: unknown; route_name?: unknown }) =>
    [normLower(r.service_type), normLower(r.city), normLower(r.origin_city),
     normLower(r.destination_city), normLower(r.route_name)].join('|')
  // A jeep is its own option beside the route's ordinary cars, never one of
  // the sizes they are picked from: it is there for the day that asks for it.
  const groupKey = (r: { id?: unknown; supplier_id?: unknown; on_request?: unknown; people_prices?: unknown } & Parameters<typeof routeKey>[0]) =>
    `${routeKey(r)}|${normLower(r.supplier_id)}${asked(r) ? `|${r.id}` : ''}`
  // Routes several companies price — only there does the option name its company.
  const companiesByRoute = new Map<string, Set<string>>()
  for (const r of rows) {
    const set = companiesByRoute.get(routeKey(r)) ?? new Set<string>()
    set.add(normLower(r.supplier_id))
    companiesByRoute.set(routeKey(r), set)
  }

  const groups = new Map<string, any[]>()
  for (const r of rows) {
    const k = groupKey(r)
    const arr = groups.get(k)
    if (arr) arr.push(r)
    else groups.set(k, [r])
  }

  const options: any[] = []
  for (const groupRows of groups.values()) {
    const sorted = [...groupRows].sort((a, b) => {
      const ca = String(a.created_at ?? ''), cb = String(b.created_at ?? '')
      if (ca !== cb) return ca < cb ? -1 : 1
      return String(a.id) < String(b.id) ? -1 : 1
    })
    const keeper = sorted[0]
    const routeLabel =
      keeper.route_name ||
      `${keeper.origin_city || keeper.city || ''}${keeper.destination_city ? ' → ' + keeper.destination_city : ''}`.trim() ||
      keeper.service_code ||
      `${keeper.city || ''} ${keeper.service_type || 'Transport'}`.trim()
    // The kind of journey, in the agency's words (Day Tour, Intercity Day
    // Trip …): two routes on the same road differ only by it, and without it
    // an "Intercity Overnight" chip read like the day's whole programme.
    const kind = keeper.service_type && typeLabel ? typeLabel(String(keeper.service_type)) : ''
    const routeWithKind = kind && !normLower(routeLabel).includes(normLower(kind)) ? `${routeLabel} · ${kind}` : routeLabel
    const shared = (companiesByRoute.get(routeKey(keeper))?.size ?? 0) > 1
    const company = shared
      ? (keeper.supplier_id ? (supplierName?.(String(keeper.supplier_id)) || 'Supplier') : 'No supplier')
      : ''
    const starred = shared && groupRows.some(r => r.is_preferred === true)
    const label = company ? `${routeWithKind} · ${company}${starred ? ' ★' : ''}` : routeWithKind

    const usedTierKeys = new Map<string, number>()
    for (const r of sorted) {
      const rate = toNum(r.base_rate_eur)
      if (rate <= 0) continue // no usable rate for this vehicle row — skip
      // The tier IS the row's vehicle (a key from the tenant's vocabulary since
      // 334/337): an agency's "coaster" is its own option, never folded into a
      // built-in class. The alias table only supplies a capacity band when the
      // row has none.
      const tier = TIER_BY_ALIAS.get(normLower(r.vehicle_type))
      let tierKey = vehicleSlug(r.vehicle_type)
      // Disambiguate if two rows map to the same tier within a group (keeps option
      // ids unique; buildTransportTierIndex still groups by the `${keeperId}` prefix).
      const seen = usedTierKeys.get(tierKey) ?? 0
      usedTierKeys.set(tierKey, seen + 1)
      if (seen > 0) tierKey = `${tierKey}_${seen + 1}`

      const capMin = r.capacity_min != null ? Number(r.capacity_min) : (tier ? tier.capMin : 1)
      const capMax = r.capacity_max != null ? Number(r.capacity_max) : (tier ? tier.capMax : 99)
      // The agency's word for the vehicle; a key its list no longer holds
      // reads as words, not a slug.
      const vlabel = (r.vehicle_type && vehicleLabel ? vehicleLabel(String(r.vehicle_type)) : '') ||
        String(r.vehicle_type || 'Vehicle').replace(/_/g, ' ').replace(/\b\w/g, (ch: string) => ch.toUpperCase())

      const option = {
        id: `${keeper.id}__${tierKey}`,
        // The vehicle's own row: a line priced from it by its row id (the AI
        // parser's) is found again when a save re-reads the rates.
        row_id: r.id,
        row_table: 'transportation_rates',
        name: `${vlabel} (${capMin}-${capMax} pax) — ${label}`,
        rateEur: rate,
        // A car has one price, whatever the guests' passports. The old non-EU
        // column is not on the form, so it kept figures nobody could see or
        // correct (20 EGP beside a 1,500 EGP transfer, 2026-12-15).
        rateNonEur: rate,
        city: r.origin_city || r.city,
        details: `${vlabel} | ${r.service_type || ''}`.trim(),
        capacity_min: capMin,
        capacity_max: capMax,
        service_type: r.service_type,
        origin_city: r.origin_city || r.city,
        destination_city: r.destination_city,
        // The route alone, its sights and its area: a day aboard picks by
        // them (lib/pricing/cruise-day-route).
        route_name: keeper.route_name || routeLabel,
        covers_sights: Array.isArray(keeper.covers_sights) ? keeper.covers_sights : [],
        ...(groupRows.some(x => x.is_preferred === true) ? { starred: true } : {}),
        default_area: defaultArea ? defaultArea(keeper.origin_city || keeper.city, keeper.zone) : !keeper.zone,
      }
      if (!asked(r)) { options.push(option); continue }
      // One entry per number of people, so whatever re-picks a vehicle by
      // group size — the list, the live price, the save, the group table —
      // lands on that number's price and cars (lib/pricing/people-prices).
      for (let people = 1; people <= MAX_GROUP; people++) {
        const { cost, cars } = carCost(r, people)
        options.push({
          ...option,
          id: `${keeper.id}__${tierKey}-p${people}`,
          name: `${cars > 1 ? `${cars} × ` : ''}${vlabel} (${people} pax) — ${label}`,
          rateEur: cost,
          rateNonEur: cost,
          capacity_min: people,
          capacity_max: people,
          on_request: true,
          ...(cars > 1 ? { cars } : {}),
        })
      }
    }
  }
  return options
}
