import { unknownNationalityNote } from '@/lib/passport-basis'
import { gateRole } from '@/lib/api-role-gate'
import { gridDayFlags, gridOvernightCity } from '@/lib/itineraries/grid-day-flags'
// ============================================
// POST /api/pricing-grid/save
// Save grid to itinerary + services (B2C/B2B)
// ============================================
//
// Prices are the server's: every selected item is priced again from the
// tenant's rates as they are now (lib/pricing/grid-reprice), and the totals
// are the grid's own engine (calculateGrandTotals) run here on those prices —
// never the figures the browser sent. Group slots charged once, per-person
// slots × pax, typed amounts honoured. The tenant_id / client_id persistence model is the
// sibling's own and is preserved unchanged. A B2B quote is not made here — the
// grid asks /api/b2b/quote-from-itinerary for it after the save.

import { NextRequest, NextResponse } from 'next/server'
import { defaultCostMode } from '@/lib/itineraries/default-cost-mode'
import { packageTypeOf } from '@/lib/package-types'
import { savedChecklist } from '@/lib/requests/checklist'
import { gridDaySights } from '@/lib/itineraries/grid-day-sights'
import { quoteSeasonFor } from '@/lib/quotes/quote-season'
import { applySale, ownTour, tripCoupon } from '@/lib/promotions/server'
import { saleFields, withoutSale, type QuoteSale } from '@/lib/promotions/sale'
import { isOwnAddress, loadOwnAddresses } from '@/lib/email/own-address'
import { resolveMarginPercent } from '@/lib/pricing/resolve-margin'
import { cleanMarkupByType, markupFor, markupTypeOfSlot, overallMarkup } from '@/lib/pricing/markup'
import {
  childCosts, childParty, cleanChildAges, cleanChildRules, DEFAULT_CHILD_RULES, partyLineTotal, roomNeedsCheck,
} from '@/lib/pricing/child-price'
import { ratePin, currencySource } from '@/lib/pricing/rate-pin'
import { gridDayComponents } from '@/lib/pricing/grid-day-components'
import { gridOvernightCities } from '@/lib/itineraries/grid-overnight'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { resolveGridClient } from '@/lib/grid-client-link'
import { msg } from '@/lib/i18n/core'
import { serverWords } from '@/lib/i18n/server'
import { shipsWithNoSinglePrice } from '@/lib/pricing/single-price'
import { resaveStop } from '@/lib/pricing/resave-guard'
import { findOpenGridQuote, quotePriceFields } from '@/lib/pricing/grid-quote-sync'
import { ownHotelNights } from '@/app/pricing-grid/lib/own-hotels'
import { currentChoices, levelMissing, notAsNamed, variantRates } from '@/app/pricing-grid/lib/make-variant'
import { mainLinesFor, variantForSave } from '@/lib/pricing/variant-save'
import { holdGuideExtras, holdMainPrices, mainLineKey, type MainLine } from '@/lib/pricing/main-prices'
import { variantName } from '@/lib/quotes/variant-choices'
import { soldItems, customAmountSold } from '@/app/pricing-grid/lib/guide-rule'
import { fillTipRoles, type TipRoleReader } from '@/lib/pricing/tip-roles'
import { BASIS_SLOTS, itemCost } from '@/app/pricing-grid/lib/item-basis'
import { soldStayItems } from '@/app/pricing-grid/lib/single-supplement'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { repriceGridDays, repriceWarnings, unseatedWarning } from '@/lib/pricing/grid-reprice'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { repickVehicles } from '@/app/pricing-grid/lib/option-filters'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { recordSupplierCurrency, type CurrencySources } from '@/lib/pricing/line-supplier-currency'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from '@/app/pricing-grid/lib/throughout-guide'
import { DAY_GUIDE_MEAL, guideMealNote } from '@/app/pricing-grid/lib/guide-meals'
import type { GridConfig, GridDay, RateOption } from '@/app/pricing-grid/types'
import type { Json, TablesInsert } from '@/types/database.types'

function generateItineraryCode(): string {
  const year = new Date().getFullYear()
  const random = Math.floor(Math.random() * 9000) + 1000
  return `ITN-S-${year}-${random}`
}

// A selected rate as the grid sends it.
interface SavedGridItem {
  rateId: string; name?: string; rateEur?: number; rateNonEur?: number
  /** Per group / per person / per unit (item-basis.ts). */
  pricingBasis?: 'flat' | 'per_person' | 'per_unit'; unitCapacity?: number | null
  /** Tipping: who the tip is for (guide-rule.ts). */
  tipRole?: string | null
  /** Entrance fees: the ticket's child discount; and what staff typed per child. */
  childDiscountPercent?: number | null; childAmounts?: Array<number | null>
  /** Meals: the guide's portion is bought too (guide-meals.ts). */
  guideMeal?: boolean
}

// Group slots are charged once for the whole group; per-person slots scale by pax.
const GRID_GROUP_SLOTS = ['route', 'guide', 'airport_services', 'hotel_services', 'tipping', 'boat_rides', 'other_group']

// Passport-aware rate for one selected item (mirrors calculator.ts getRate).
function itemRate(item: any, passport: string): number {
  return passport === 'eu' ? (Number(item.rateEur) || 0) : (Number(item.rateNonEur) || 0)
}

// The slot's items the quote actually charges: guide off drops the guide
// (guide-rule.ts); a hotel's or ship's single supplement is sold only to a party
// of one (single-supplement.ts). Both are the calculator's own rules.
function slotSoldItems(slot: any, pax: number, withGuide: boolean): SavedGridItem[] {
  const sold = soldItems<SavedGridItem>(slot, withGuide)
  return soldStayItems(slot.slotId, sold, pax)
}

export async function POST(request: NextRequest) {
  // Viewers read; they do not change anything (lib/api-role-gate).
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const { supabase, tenant_id, user } = authResult
    if (!supabase || !tenant_id) {
      return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
    }

    const body = await request.json()
    const { config } = body
    // The staff member's words, for the notes below.
    const words = await serverWords(body.lang)
    const { t, tn } = words
    // The browser's totals and throughout-guide rows are no longer read: both
    // are worked out below from the rates.
    if (!config || typeof config !== 'object' || !Array.isArray(body.days)) {
      return NextResponse.json({ success: false, error: msg('Missing config or days') }, { status: 400 })
    }

    // Another version of a quote (lib/pricing/variant-save): checked before
    // anything is written.
    const found = await variantForSave(supabase as never, tenant_id, config, words)
    if ('refuse' in found) return NextResponse.json({ success: false, error: found.refuse }, { status: 409 })
    const { variant } = found

    // A booked trip keeps its costs, and a quote the customer has changes only
    // when staff say so (lib/pricing/resave-guard).
    if (config.itineraryId) {
      const stop = await resaveStop(supabase as never, tenant_id, { itineraryId: String(config.itineraryId), type: config.clientType === 'b2b' ? 'b2b' : 'b2c' }, body.updateSent === true, words)
      if (stop) return NextResponse.json({ success: false, ...stop }, { status: 409 })
    }
    // Saved apart from a quote already sent: said on the new one, and the
    // customer's coupon comes with it.
    const newVersionOf = !config.itineraryId && typeof body.newVersionOf === 'string'
      ? (await supabase.from('b2c_quotes').select('quote_number, itineraries ( coupon_code, client_id )').eq('id', body.newVersionOf).eq('tenant_id', tenant_id).maybeSingle()).data as { quote_number: string; itineraries: { coupon_code: string | null; client_id: string | null } | null } | null
      : null

    const pax = Math.max(Math.floor(Number(config.pax)) || 1, 1)
    const passport: 'eu' | 'non_eu' = config.passport === 'eu' ? 'eu' : 'non_eu'
    // Missing on older clients = the guide was on (the grid's default).
    const withGuide = config.withGuide !== false
    const itineraryCode = generateItineraryCode()

    // Calculate dates
    const startDate = config.startDate || new Date().toISOString().split('T')[0]
    const totalDays = body.days.length
    const endDate = new Date(new Date(startDate).getTime() + (totalDays - 1) * 86400000).toISOString().split('T')[0]

    // A tip that reached the save without its role (a grid tab opened before
    // tips carried one) gets it from its rate row, so switching the guide off
    // still leaves the guide's tips out of both the price and the lines.
    await fillTipRoles(supabase as unknown as TipRoleReader, body.days)

    // Every item priced from the rates as they are now (grid-reprice): the
    // same lists the grid's dropdowns read, for this trip's tier and date.
    // The grid's own date: none when the trip has none, as its dropdowns read them.
    const gridRates = await loadGridRates(supabase, tenant_id, { tier: config.tier, startDate: config.startDate || null })
    // The vehicle for the travellers saved, whatever the tab last showed: a
    // pax changed after the route was picked kept the old vehicle's price.
    const routeOptions = ((gridRates as Record<string, RateOption[]>).route) ?? []
    const sized = repickVehicles(body.days as GridDay[], routeOptions, pax)
    const repriced = repriceGridDays(sized, gridRates as Record<string, RateOption[]>, config.startDate || null)
    // Another version keeps the main quote's price on every line it shares
    // with it, so the difference is only what was changed (main-prices).
    const mainLines = variant ? await mainLinesFor(supabase as never, tenant_id, variant, startDate, pax) : null
    const isHeld = (l: { dayNumber: number; slotId: string; rateId?: string }) => !!mainLines?.has(mainLineKey(l.dayNumber, l.slotId, l.rateId))
    const priced = {
      days: mainLines ? holdMainPrices(repriced.days, mainLines) : repriced.days,
      repriced: repriced.repriced.filter(l => !isHeld(l)),
      kept: repriced.kept.filter(l => !isHeld(l)),
      unpriced: repriced.unpriced.filter(l => !isHeld(l)),
    }
    const days = priced.days

    // What is different, as the days are now. Where the version is not what its
    // name says (a guide, a hotel level), staff agreed to it and the customer
    // reads it.
    const choices = variant ? currentChoices(variant.choices, days, variantRates(gridRates), withGuide) : null
    const exceptions = choices ? notAsNamed(choices, words) : []
    if (variant?.making) {
      const missing = levelMissing(choices!, days, words)
      if (missing) return NextResponse.json({ success: false, error: missing }, { status: 409 })
      // A tab opened before hotel levels sends keptGuideDays.
      const kept = (config.keptDays ?? { guide: config.keptGuideDays }) as Record<string, unknown>
      const notAgreed = exceptions.filter(e => e.days.some(n => !(Array.isArray(kept[e.what]) && (kept[e.what] as unknown[]).includes(n))))
      if (notAgreed.length > 0) {
        return NextResponse.json({
          success: false,
          error: `${notAgreed.map(e => e.text).join(' ')} ${t('Choose another, or save again and agree to keep it.')}`,
        }, { status: 409 })
      }
    }
    const variantFields = variant
      ? { variant_choices: choices as unknown as Json, ...(variant.making ? { variant_of: variant.main.id, main_fingerprint: variant.fingerprint } : {}) }
      : {}

    // `resolveMarginPercent`, not `|| 25`: 0 is an at-cost grid, and `0 || 25`
    // resold it at 25%. Clamped as the grid's engine clamps it.
    const marginPct = Math.min(Math.max(resolveMarginPercent({ explicit: config.marginPercent }).marginPercent, 0), 200)
    const round2 = (n: number) => Math.round(n * 100) / 100
    // Types of service with a markup of their own (lib/pricing/markup).
    const markupByType = cleanMarkupByType(config.markupByType)
    // Children (lib/pricing/child-price): the trip's own rules when it has
    // them, so a re-save never moves to rules changed in Settings since.
    const childAges = cleanChildAges(config.childAges, pax)
    let childRules = cleanChildRules(config.childRules)
    if (childAges.length > 0 && !childRules) {
      const { data: company, error: rulesError } = await supabase
        .from('tenants').select('child_rules').eq('id', tenant_id).maybeSingle()
      if (rulesError) throw rulesError
      childRules = cleanChildRules(company?.child_rules) ?? DEFAULT_CHILD_RULES
    }
    const gridConfig = { ...config, pax, passport, withGuide, marginPercent: marginPct, markupByType, childAges, childRules } as GridConfig
    const party = childParty(gridConfig)
    // A per person line: adults at the rate, each child at their own cost.
    const perPersonLine = (slotId: string, unit: number, opts: Parameters<typeof childCosts>[3]) => {
      if (!party) return { total_cost: unit * pax }
      const costs = childCosts(party, markupTypeOfSlot(slotId), unit, opts)
      return { total_cost: partyLineTotal(unit, pax, costs), child_costs: costs }
    }
    // Each line keeps the markup it was sold at; with one markup for the trip
    // it carries none and follows margin_percent, as it always has.
    const lineMarkup = (slotId: string) =>
      markupByType ? { markup_percent: markupFor(markupTypeOfSlot(slotId), marginPct, markupByType) } : {}

    // The throughout guide's bed / meals / flight seats (B-item 3), from the
    // repriced picks and the rates' guide figures — the grid's own math.
    const guideExtras = computeThroughoutGuideExtras(days, gridConfig, buildGuideRateIndex(gridRates as Record<string, RateOption[]>, { days, startDate: config.startDate || null }))
    const throughout = mainLines ? holdGuideExtras(guideExtras, days, mainLines) : guideExtras
    const throughoutExtras = throughout.extras

    // The totals: the grid's engine on the server's prices, so what the
    // operator sees after the save is what was stored (the page previews the
    // same function). total_cost stores the CLIENT/selling price (how the
    // header, invoice and PDF consume it).
    const totals = calculateGrandTotals(days, gridConfig, { throughoutGroupExtraEur: throughout.totalEur })
    const finalSupplierTotal = totals.totalCost
    const finalSellingTotal = totals.sellingPriceTotal
    // What the record calls its margin: the overall markup on cost.
    const recordMargin = markupByType ? overallMarkup(finalSupplierTotal, finalSellingTotal, marginPct) : marginPct
    // Every figure above is in the tenant's run currency — the rates' own
    // (lib/rates/run-currency.ts). The grid's Currency is a display choice
    // only, so the record is labelled with the currency its amounts are in:
    // stamping config.currency saved a EUR 2,500 trip as "USD 2,500". The
    // itinerary page reprices its lines from the same rates, so it stays in
    // the run currency too.
    const recordCurrency = await getTenantRunCurrency(supabase, tenant_id)

    // The office's own address is never the client's: "Price in Grid" from a
    // message the office sent fills the client's email with the office's
    // (ITN-S-2026-8987 carried the admin's). Dropped — not saved on the trip,
    // not used to find or create the client — and said so.
    const warnings: string[] = repriceWarnings(priced.repriced, priced.kept, passport, priced.unpriced, words)
    const unseated = unseatedWarning(days, pax, words)
    if (unseated) warnings.push(unseated)
    warnings.push(...shipsWithNoSinglePrice(days, pax, words))
    if (variant && !variant.making && exceptions.length > 0) {
      warnings.push(`${exceptions.map(e => e.text).join(' ')} ${t('The quote tells the customer so.')}`)
    }
    if (party) {
      const unknown = party.ages.filter(age => age === null).length
      if (unknown > 0) {
        warnings.push(tn(unknown, { one: 'One child has no age, so they pay the adult price.', other: '{count} children have no age, so each pays the adult price.' }))
      }
      const hasStay = days.some(d => d.slots.some(s => (s.slotId === 'accommodation' || s.slotId === 'cruise') && (s.selectedItems.length > 0 || s.customAmount > 0)))
      if (hasStay && roomNeedsCheck(party.ages, pax, party.rules)) {
        warnings.push(t('There is more than one child per room. Many hotels and ships allow only one at the child price, so please check the rooms.'))
      }
    }
    let clientEmailDropped = false
    if (config.clientEmail && isOwnAddress(await loadOwnAddresses(supabase, tenant_id, user), config.clientEmail)) {
      warnings.push(t('{email} is your own office\'s address, so it was not saved as the client\'s email.', { email: String(config.clientEmail) }))
      config.clientEmail = ''
      clientEmailDropped = true
    }

    // 0. The CRM client this trip belongs to: the one the grid was opened for,
    //    else a match by email/phone, else (direct travellers) a new Lead.
    const clientLink = await resolveGridClient(supabase, tenant_id, {
      clientId: config.clientId,
      name: config.clientName,
      email: config.clientEmail,
      phone: config.clientPhone,
      source: config.clientSource === 'email' || config.clientSource === 'whatsapp' ? config.clientSource : null,
      allowCreate: config.clientType !== 'b2b',
    })
    const clientId = clientLink.clientId

    // Where each night is spent: the booked hotel's city, not the day's
    // sightseeing city (lib/itineraries/overnight-city.ts).
    const overnightByDay = await gridOvernightCities(supabase as unknown as Parameters<typeof gridOvernightCities>[0], days)

    // 1. Create/update itinerary record
    const itineraryData: TablesInsert<'itineraries'> = {
      tenant_id,
      itinerary_code: itineraryCode,
      client_id: clientId,
      client_name: config.clientName || null,
      client_email: config.clientEmail || null,
      client_phone: config.clientPhone || null,
      trip_name: config.tourName || `Tour ${itineraryCode}`,
      start_date: startDate,
      end_date: endDate,
      total_days: totalDays,
      num_adults: pax - childAges.length,
      num_children: childAges.length,
      child_ages: childAges.length > 0 ? childAges : null,
      // The rules that priced it; none for a partner's trip (adult prices).
      child_rules: party ? (party.rules as unknown as Json) : null,
      tier: config.tier || 'standard',
      // What the customer is buying, and the airport at either end of it
      // (lib/package-types); NULL = as the package usually has it.
      package_type: packageTypeOf(config.packageType),
      airport_pickup: typeof config.airportPickup === 'boolean' ? config.airportPickup : null,
      airport_dropoff: typeof config.airportDropoff === 'boolean' ? config.airportDropoff : null,
      // The request and its list. A tab opened before they existed sends
      // neither, and a re-save from it leaves what the trip has.
      ...('requestText' in config ? { source_conversation: typeof config.requestText === 'string' ? config.requestText.slice(0, 100_000) || null : null } : {}),
      ...(Array.isArray(body.requestChecklist) ? { request_checklist: (body.requestChecklist.length ? savedChecklist(body.requestChecklist) : null) as unknown as Json } : {}),
      // The tour it is (518), for a sale on that tour. Set when the trip is
      // made; after that only the quote page's Sale card changes it.
      ...(!config.itineraryId && config.tourTemplateId ? { tour_template_id: await ownTour(supabase as never, tenant_id, config.tourTemplateId) } : {}),
      ...(newVersionOf?.itineraries?.coupon_code && newVersionOf.itineraries.client_id === clientId ? { coupon_code: newVersionOf.itineraries.coupon_code } : {}),
      // The guides' language, which the customer's page names.
      ...(choices?.guide ? { language: choices.guide.language } : {}),
      // The nights the customer books themselves (514); none on any other trip.
      own_hotels: ownHotelNights(days, n => overnightByDay.get(n)) as unknown as Json,
      total_cost: finalSellingTotal,
      selling_price: finalSellingTotal,
      // The SAME resolved value the price was computed from above.
      // `config.marginPercent || 25` stored 25 for an at-cost grid whose
      // price had been calculated at 0 — the record then disagreed with
      // its own total.
      margin_percent: recordMargin,
      markup_rules: markupByType ? ({ general: marginPct, byType: markupByType } as unknown as Json) : null,
      profit: round2(finalSellingTotal - finalSupplierTotal),
      currency: recordCurrency,
      status: 'draft',
      notes: `Created via Pricing Grid | ${config.clientType?.toUpperCase()} | ${pax} pax`,
    }

    // Try with new columns, fallback without
    let itinerary: any
    if (config.itineraryId) {
      // Update existing. A re-save changes the trip and its price — it does
      // not rename it (a fresh random code on every save broke every
      // reference to it), re-open it as a draft, or overwrite its notes.
      // Re-saving never unlinks: with no client resolved, the itinerary keeps
      // whichever client it already had.
      const {
        client_id: _clientId, itinerary_code: _code, status: _status, notes: _notes, trip_name: _tripName,
        ...changes
      } = itineraryData
      const update = {
        ...changes,
        ...(clientId ? { client_id: clientId } : {}),
        ...(config.tourName ? { trip_name: config.tourName } : {}),
      }
      const { data, error } = await supabase
        .from('itineraries')
        .update(update)
        .eq('id', config.itineraryId)
        .select()
        .maybeSingle()
      if (error) throw error
      // Deleted while it was open in the grid. This said "Cannot coerce the
      // result to a single JSON object", and the pricing could not be saved.
      if (!data) {
        return NextResponse.json({ success: false, tripGone: true, error: msg('This itinerary was deleted. Reload the page to save your pricing as a new one.') }, { status: 404 })
      }
      itinerary = data
      // The old days are replaced inside save_pricing_grid_days (below), in
      // the same transaction as the new ones — deleting them here first
      // would leave an itinerary with no days if the save then failed.
    } else {
      // Create new
      try {
        const { data, error } = await supabase
          .from('itineraries')
          .insert({
            ...itineraryData,
            nationality: config.nationality || null,
            is_euro_passport: config.passport === 'eu',
            // A new trip starts in the saver's preferred cost mode.
            cost_mode: await defaultCostMode(supabase, authResult.tenant_id),
          })
          .select()
          .single()
        if (error) throw error
        itinerary = data
      } catch (colError: any) {
        // Fallback without new columns
        if (colError.message?.includes('Could not find')) {
          const { data, error } = await supabase
            .from('itineraries')
            .insert(itineraryData)
            .select()
            .single()
          if (error) throw error
          itinerary = data
        } else {
          throw colError
        }
      }
    }

    const itineraryId = itinerary.id
    // The client the saved itinerary actually carries (a re-save keeps its own).
    const linkedClientId: string | null = clientId ?? itinerary.client_id ?? null

    // 2. Days and their services — built here, written in ONE transaction by
    //    save_pricing_grid_days (migration 391). It used to delete the old
    //    days and insert day by day, only logging a failed day or service and
    //    carrying on: a failure part-way left the itinerary missing days or
    //    services while the save still answered success. Now any error rolls
    //    the whole write back and the previous days survive.
    const dayPayload: Array<Record<string, unknown>> = []
    // Lines priced from a rate row they are not pinned to (a transport
    // vehicle): the row their supplier currency is read from (rate-pin).
    const currencySources: CurrencySources = new Map()
    // Lines at the main quote's price: their supplier amount is its own too.
    const heldLines = new Map<Record<string, unknown>, MainLine>()
    for (const day of days) {
      const dayDate = new Date(new Date(startDate).getTime() + (day.dayNumber - 1) * 86400000)
        .toISOString().split('T')[0]

      // 3. Services from non-empty slots. One service row per selected
      //    item (passport-aware rate), plus custom-amount slots. Group slots are
      //    charged once; per-person slots × pax — identical to calculator.ts.
      const services: any[] = []
      for (const slot of day.slots) {
        // Only what the grid SOLD — guide off leaves the guide out, and a
        // party of more than one the single supplement, exactly as the price
        // does (slotSoldItems).
        const sold = slotSoldItems(slot, pax, withGuide)
        const hasItems = sold.length > 0
        const hasCustom = slot.customAmount && slot.customAmount > 0 && customAmountSold(slot.slotId, withGuide)
        if (!hasItems && !hasCustom) continue

        const isGroup = GRID_GROUP_SLOTS.includes(slot.slotId)
        const serviceType = getServiceType(slot.slotId)

        if (hasCustom) {
          const unit = slot.customAmount
          services.push({
            service_type: serviceType,
            service_name: slot.slotId === 'other_group' ? 'Other (Group)' : 'Other (Per Person)',
            description: `[pricing-grid:${slot.slotId}] custom`,
            quantity: isGroup ? 1 : pax,
            unit_cost: unit,
            ...(isGroup ? { total_cost: unit } : perPersonLine(slot.slotId, unit, { typed: slot.childAmounts })),
            is_included: true,
            ...lineMarkup(slot.slotId),
          })
          continue
        }

        for (const item of sold) {
          const rate = itemRate(item, passport)
          // The pin (migration 353): which rate row this line was priced
          // from, so a later re-price (B2B quote, single supplement) reads
          // THAT row instead of re-choosing one by tier. A rate with no
          // pinnable row (a transport vehicle, a supplement, water) keeps its
          // id in the description, where the reload (slot-mapping.ts) reads
          // it — so a re-save prices it from the rates again.
          const pin = ratePin(slot.slotId, item.rateId)
          // (A further meal of a several-meal price is pinned to its row AND
          // keeps its own entry id, so the reload shows the dinner as dinner.)
          const idNote = item.rateId && (!('rate_id' in pin) || pin.rate_id !== item.rateId) ? ` |rate_id:${item.rateId}` : ''
          // Airport / hotel services and activities: quantity and total by the
          // item's own basis (per group / per person / per unit).
          const byBasis = BASIS_SLOTS.has(slot.slotId) ? itemCost(slot.slotId, item, rate, pax) : null
          const line: Record<string, unknown> = {
            service_type: serviceType,
            service_name: item.name || slot.slotId.replace(/_/g, ' '),
            description: `[pricing-grid:${slot.slotId}] ${item.name || ''}${slot.slotId === 'meals' ? guideMealNote(item) : ''}${idNote}`,
            quantity: byBasis ? byBasis.quantity : isGroup ? 1 : pax,
            unit_cost: rate,
            ...((byBasis ? byBasis.basis === 'per_person' : !isGroup)
              ? perPersonLine(slot.slotId, rate, { ticketDiscount: item.childDiscountPercent, typed: item.childAmounts })
              : { total_cost: byBasis ? byBasis.lineTotal : rate }),
            is_included: true,
            ...lineMarkup(slot.slotId),
            ...pin,
          }
          const held = mainLines?.get(mainLineKey(day.dayNumber, slot.slotId, item.rateId))
          if (held) heldLines.set(line, held)
          if (!('rate_id' in pin)) {
            const src = currencySource(slot.slotId, item.rateId, routeOptions)
            if (src) currencySources.set(line, src)
          }
          services.push(line)
        }
      }

      // Throughout guide (B-item 3): synthetic GROUP rows carrying his
      // bed/meals/flight seats onto the saved itinerary — so any quote
      // built from it carries the money. Tagged so the reload parser skips
      // them (they are DERIVED from the slots; reloading must never double
      // them back in).
      for (const extra of throughoutExtras.filter((e: { dayNumber: number }) => e.dayNumber === day.dayNumber)) {
        const kind = String(extra.kind)
        services.push({
          service_type: kind === 'bed' ? 'accommodation' : kind === 'meal' ? 'meal' : 'flight',
          service_name: String(extra.label || 'Throughout Guide'),
          // A day guide's meal is told apart: the plain tag tells the reload
          // the trip had a guide throughout (pricing-grid/page.tsx).
          description: `[pricing-grid:throughout_guide] ${(extra as { dayGuide?: boolean }).dayGuide ? DAY_GUIDE_MEAL : kind}`,
          quantity: 1,
          unit_cost: Number(extra.amountEur) || 0,
          total_cost: Number(extra.amountEur) || 0,
          is_included: true,
          ...lineMarkup('throughout_guide'),
        })
      }

      dayPayload.push({
        day_number: day.dayNumber,
        date: dayDate,
        title: day.title || `Day ${day.dayNumber}`,
        description: day.description || '',
        city: day.city || '',
        overnight_city: gridOvernightCity(config.packageType, overnightByDay.get(day.dayNumber)),
        // Hotel, lunch and dinner as the day sold them (grid-day-flags.ts) —
        // never the columns' defaults ("Hotel included" on a day trip).
        // Its sights: the sites it pays entry to, then the stops asked for
        // that day (grid-day-sights.ts). Never stored before.
        attractions: gridDaySights(
          day.dayNumber,
          (day.slots?.find((x: { slotId?: string }) => x.slotId === 'entrance_fees')?.selectedItems ?? []).map((i: { name?: unknown }) => String(i.name ?? '')),
          Array.isArray(body.requestChecklist) ? savedChecklist(body.requestChecklist) : [],
        ),
        ...gridDayFlags(slotId => {
          const slot = day.slots?.find((x: { slotId?: string }) => x.slotId === slotId)
          return slot ? slotSoldItems(slot, pax, withGuide).map(i => String(i.name ?? '')) : []
        }),
        // The day's type and its per-part overrides (NULL = the type's
        // default). The grid's reload and completeness gate read these back;
        // they were never stored, so every reload reset every day to "tour".
        ...gridDayComponents(day),
        // The day block it was built from (405); an older database ignores it.
        block_code: typeof day.blockCode === 'string' && day.blockCode.trim() ? day.blockCode.trim().slice(0, 60) : null,
        services,
      })
    }

    // Each line priced from a rate row also records what the supplier is paid,
    // in their own currency, and the rate it was converted at (455).
    await recordSupplierCurrency(
      supabase as unknown as Parameters<typeof recordSupplierCurrency>[0], tenant_id, recordCurrency,
      dayPayload.flatMap(d => d.services as Array<Record<string, unknown>>),
      currencySources,
    )
    // Today's exchange rate is not the one a held price was worked out at.
    for (const [line, held] of heldLines) {
      for (const key of ['supplier_currency', 'supplier_cost_original', 'exchange_rate_used']) delete line[key]
      if (held.supplier) Object.assign(line, held.supplier)
    }

    const { data: saved, error: saveError } = await supabase
      .rpc('save_pricing_grid_days', { p_itinerary_id: itineraryId, p_days: dayPayload as unknown as Json })

    if (saveError) {
      console.error('[pricing-grid/save] saving days:', saveError.message)
      // A NEW itinerary's header was created just above; without its days it
      // is an empty shell, so it goes too. A re-saved itinerary keeps its
      // previous days — the transaction rolled back.
      if (!config.itineraryId) {
        const { error: cleanupError } = await supabase.from('itineraries').delete().eq('id', itineraryId)
        if (cleanupError) console.error('[pricing-grid/save] removing the empty itinerary:', cleanupError.message)
      }
      return NextResponse.json(
        {
          success: false,
          error: config.itineraryId
            ? msg('Could not save the itinerary days — nothing was changed')
            : msg('Could not save the itinerary days — nothing was saved'),
        },
        { status: 500 }
      )
    }

    const savedRow = Array.isArray(saved) ? saved[0] : saved
    const daysCreated: number = savedRow?.days_inserted ?? dayPayload.length
    const servicesCreated: number = savedRow?.services_inserted ?? 0

    // 4. B2B: the quote is made by /api/b2b/quote-from-itinerary, which the
    // grid calls next with its multi-size rate sheet (b2b-rate-sheet.ts). This
    // route used to make one too, so a save with a partner left two quotes.
    let quoteId: string | undefined
    let quoteNumber: string | undefined
    let redirectUrl: string | undefined

    // 5. B2C: the commercial-offer wrapper.
    // The priced itinerary is the trip; the b2c_quotes row is the offer with
    // the sales lifecycle (quote number, sent/viewed, versioning) and the
    // anchor bookings convert from (one booking per quote, migration 256).
    // A re-save REPRICES the itinerary's open quote (lib/pricing/
    // grid-quote-sync.ts) — it used to add a new draft every time, leaving
    // the quote the operator was working from at the old price.
    // The departure's seasonal premium goes on the B2C quote, after margin
    // (lib/quotes/quote-season) — the itinerary keeps the grid's own total.
    const quoteSeason = config.clientType === 'b2c' ? await quoteSeasonFor(tenant_id, config.startDate || null) : undefined
    let quoteAction: 'created' | 'updated' | undefined
    let previousSellingTotal: number | null = null
    const openQuote = config.clientType === 'b2c' && config.itineraryId
      ? await findOpenGridQuote(supabase, itineraryId).catch(err => {
          console.error('B2C quote lookup error:', err instanceof Error ? err.message : err)
          return null
        })
      : null
    const regularPrice = quotePriceFields({
      pax, tier: config.tier || 'standard', currency: recordCurrency,
      supplierTotal: finalSupplierTotal, sellingTotal: finalSellingTotal, marginPercent: recordMargin,
      adultPrice: totals.sellingPricePerPerson, children: totals.children?.map(c => ({ age: c.age, price: c.price })),
      season: quoteSeason,
    })
    // The quote without its sale: today's sale on the tour, if any, is put on
    // the new price. The trip keeps the regular total, as with the season's.
    const openRegular = openQuote ? withoutSale(openQuote) : null
    let quoteSale: QuoteSale | null = null
    let quotePrice: Record<string, unknown> & typeof regularPrice = regularPrice
    if (config.clientType === 'b2c') {
      const input = { ...regularPrice, child_prices: regularPrice.child_prices as never, valid_until: openRegular?.valid_until ?? null }
      const onSale = await applySale(
        supabase as never, tenant_id,
        { tourId: itinerary.partner_id ? null : itinerary.tour_template_id, departure: config.startDate || null, coupon: tripCoupon(itinerary) }, input,
      ).catch(err => {
        // The trip is saved by now: the quote gets its regular price, and staff are told.
        console.error('[pricing-grid/save] sales:', err instanceof Error ? err.message : err)
        return { ...saleFields(input, []), refused: t('Your sales could not be read, so the quote has its regular price. Save again to try once more.') }
      })
      quotePrice = { ...regularPrice, ...onSale.fields, child_prices: onSale.fields.child_prices as unknown as Json }
      quoteSale = onSale.fields.sale
      if (onSale.refused) warnings.push(onSale.refused)
      if (openQuote?.sale && !onSale.fields.sale) warnings.push(t('The quote is back at its regular price: no sale applies to it now.'))
    }
    if (openQuote) {
      const { data: updated, error: updateError } = await supabase
        .from('b2c_quotes')
        .update({
          ...quotePrice,
          ...(linkedClientId ? { client_id: linkedClientId } : {}),
          ...variantFields,
          updated_at: new Date().toISOString(),
        })
        .eq('id', openQuote.id)
        .select('id')
        .maybeSingle()
      if (updateError || !updated) {
        console.error('B2C quote update error:', updateError?.message ?? 'not visible')
      } else {
        quoteId = openQuote.id
        quoteNumber = openQuote.quote_number
        quoteAction = 'updated'
        previousSellingTotal = openRegular!.selling_price
        redirectUrl = `/quotes/b2c/${openQuote.id}`
        // The same version snapshot the quote editor records. The quote id
        // came from the caller's own (RLS) read and update just above.
        try {
          await createAdminClient().rpc('create_b2c_quote_version', {
            p_quote_id: openQuote.id,
            p_changed_by: authResult.user!.id,
            p_change_reason: 'Repriced from the Pricing Grid',
          })
        } catch (versionError) {
          console.error('Error creating quote version:', versionError instanceof Error ? versionError.message : versionError)
        }
      }
    } else if (config.clientType === 'b2c') {
      try {
        const adminClient = createAdminClient()
        // A closed version keeps its own history; the new one takes its place.
        if (variant?.unlink.length) {
          const { error } = await supabase.from('b2c_quotes').update({ variant_of: null }).in('id', variant.unlink)
          if (error) throw error
        }
        const { data: quoteNum } = await adminClient.rpc('generate_b2c_quote_number')
        const { data: quote, error: quoteError } = await supabase
          .from('b2c_quotes')
          .insert({
            tenant_id,
            itinerary_id: itineraryId,
            client_id: linkedClientId,
            // Attribution (mig 269): the staff member saving the quote.
            created_by: authResult.user!.id,
            quote_number: quoteNum || `B2C-${Date.now()}`,
            status: 'draft',
            // Rounded as the quote editor rounds (grid-quote-sync.ts).
            ...quotePrice,
            internal_notes: [variant ? `${variant.main.number}: ${variantName(variant.choices)}` : newVersionOf ? `New version of ${newVersionOf.quote_number}` : 'Created via Pricing Grid', config.passportAssumed ? unknownNationalityNote(passport) : null].filter(Boolean).join('\n'),
            ...variantFields,
          })
          .select()
          .single()

        if (!quoteError && quote) {
          quoteId = quote.id
          quoteNumber = quote.quote_number
          quoteAction = 'created'
          redirectUrl = `/quotes/b2c/${quote.id}`
        } else if (quoteError) {
          console.error('B2C quote creation error:', quoteError.message)
        }
      } catch (b2cError) {
        console.error('B2C quote creation error:', b2cError instanceof Error ? b2cError.message : b2cError)
        // Non-fatal: itinerary was still saved
      }
    }

    if (variant?.making && !quoteId) {
      warnings.push(t('The trip was saved, but its quote was not saved and is not linked to {number}. Open {number} and make the version again.', { number: variant.main.number }))
    }

    return NextResponse.json({
      success: true,
      ...(warnings.length ? { warnings } : {}),
      clientEmailDropped,
      // Items whose price moved to today's rate: the grid re-reads its rates.
      // Not for a version holding the main quote's prices: it would lose them.
      repricedLines: mainLines ? 0 : priced.repriced.length,
      itineraryId,
      // A re-save keeps the itinerary's own code.
      itineraryCode: itinerary.itinerary_code ?? itineraryCode,
      daysCreated,
      servicesCreated,
      quoteId,
      quoteNumber,
      quoteAction,
      previousSellingTotal,
      sellingTotal: finalSellingTotal,
      // The sale on the quote, when one applies; sellingTotal is before it.
      sale: quoteId && quoteSale ? { name: quoteSale.name, discount: quoteSale.discount } : null,
      currency: recordCurrency,
      clientId: linkedClientId,
      clientLinkedBy: clientLink.how,
      redirectUrl: redirectUrl || `/itineraries/${itineraryId}`,
    })

  } catch (error: any) {
    console.error('Pricing grid save error:', error)
    return NextResponse.json(
      { success: false, error: error.message || msg('Save failed') },
      { status: 500 }
    )
  }
}

function getServiceType(slotId: string): string {
  const map: Record<string, string> = {
    route: 'transportation',
    guide: 'guide',
    airport_services: 'transfer',
    hotel_services: 'other',
    tipping: 'tip',
    boat_rides: 'other',
    other_group: 'other',
    accommodation: 'accommodation',
    entrance_fees: 'entrance_fee',
    flights: 'flight',
    experiences: 'other',
    meals: 'meal',
    water: 'other',
    cruise: 'accommodation',
    sleeping_trains: 'transportation',
    other_pp: 'other',
  }
  return map[slotId] || 'other'
}
