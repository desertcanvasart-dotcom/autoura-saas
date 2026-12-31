'use client'

import { higherBasis, passportBasis } from '@/lib/passport-basis'
import { expiredNotes } from './lib/expired-notes'
import Link from 'next/link'
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react'
import { todayLocal } from '@/lib/today'
import { useSearchParams, useRouter } from 'next/navigation'
import type { GridConfig, GridDay, AllRates, SlotValue, GridTotals, RateOption } from './types'
import { SLOT_DEFINITIONS } from './types'
import { calculateGrandTotals, calculateDay, convertAmount, buildTransportTierIndex } from './lib/calculator'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from './lib/throughout-guide'
import { DAY_GUIDE_MEAL } from './lib/guide-meals'
import { mapServicesToSlots } from './lib/slot-mapping'
import { parsedDaysToGrid } from './lib/parsed-days'
import { hydrateDayRates, priceNights } from './lib/hydrate-rates'
import { ratesForNight } from '@/lib/rates/night-rates'
import { partText, stayNotes } from './lib/stay-periods'
import { repickVehicles } from './lib/option-filters'
import { optionItems, cruiseForTier, hotelForTier } from './lib/option-item'
import { linkParsedTransport, transportTypeWarnings } from './lib/parsed-transport'
import { applyPackageToDays, describeRemoved } from './lib/package-apply'
import { withOwnHotels } from './lib/own-hotels'
import { currentChoices, levelMissing, makeVariant, notAsNamed, readVariantAsk, variantRates, type VariantAsk } from './lib/make-variant'
import type { Level } from './lib/night-level'
import { optionsOfEveryTier } from './lib/rate-options'
import { fetchTrip } from './lib/fetch-trip'
import { Loader2 } from 'lucide-react'
import { variantKey, variantName, variantTripName, withStart, type VariantChoices } from '@/lib/quotes/variant-choices'
import type { QuoteGroup } from '@/lib/quotes/quote-variants'
import { airportChoice, packageConfig, packageSold, packageTypeOf, DEFAULT_PACKAGE, type AirportChoice, type PackageType } from '@/lib/package-types'
import { airportGaps, airportLegs, fitAirportLegs, fitTripAirport, joinDayAndAirport, legsWanted } from './lib/airport-legs'
import { checkRequest, cleanRequestItems, openItems, type RequestItem } from '@/lib/requests/checklist'
import RequestChecklist from './components/RequestChecklist'
import { applyBlockToGridDay, type GridBlock } from '@/lib/day-blocks/grid-apply'
import { fillStayServices } from './lib/stay-changes'
import { followTips, setTips } from './lib/day-tips'
import { carsBySights } from './lib/car-by-sights'
import type { DayMatch } from '@/lib/day-blocks/match'
import SaveAsBlockDialog from '@/components/day-blocks/SaveAsBlockDialog'
import { preParseRawItinerary } from '@/lib/ai/parsing-utils'
import type { BlockNote } from './components/DayRow'
import GridHeader from './components/GridHeader'
import ClientInfoBar from './components/ClientInfoBar'
import { alignGuideLanguage, guideLanguages, majorityGuideLanguage } from './lib/guide-language'
import InputPanel from './components/InputPanel'
import DayRow from './components/DayRow'
import GridSummary from './components/GridSummary'
import { VocabLabel } from '@/components/vocabulary'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useGridWords } from './useGridWords'
import { msg } from '@/lib/i18n/core'
import { childNotes, keepChildAmounts, pastedChildrenNote } from './lib/children'
import { showToast } from '@/app/contexts/ToastContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { useAuth } from '@/app/contexts/AuthContext'
import { draftKeys, settleLegacyDraft, belongsViaApi, type DraftKeys } from './lib/draft-storage'
import { useRole } from '@/hooks/useRole'
import { draftDecision, gridPath, type ServerTrip } from './lib/device-draft'
import type { ExchangeRate } from '@/lib/currency'
import { displayRate } from './lib/display-rate'
import { DEFAULT_MARGINS, applyLateDefaults, freshConfig, isUntouched, readCompanyDefaults, withCompanyChildRules, type CompanyDefaults } from './lib/starting-config'
import { resolveItineraryMargin } from '@/lib/itinerary-client-total'
import { readMarkupRules } from '@/lib/pricing/markup'
import { cleanChildRules, savedTravellers } from '@/lib/pricing/child-price'
import { stashConversation, takeConversation, toUrlBase64 } from '@/lib/grid-handoff'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { readbackDays, readbackText } from './lib/readback'
import { nightTextMismatches, fixNightText, mismatchLine, type NightProperty } from '@/lib/pricing/night-text'
import { cruiseDirectionMismatches, directionLine, type ShipSailing } from '@/lib/pricing/cruise-direction'
import { isStructuredItinerary, parseStructuredItinerary, readStructuredHeader, itineraryTemplate, namesList } from './lib/structured-itinerary'
import type { LibraryGap, WrittenSource } from './components/DayRow'
import type { QuoteStart } from '@/lib/publish/quote-from-enquiry'
import type { RequestQuoteStart } from '@/lib/request-card/quote-start'
import { fillCruiseDayCars } from './lib/cruise-day-car'
import { coverNewShips, coverShipDays, coveringShip } from './lib/ship-covers'
import { resolveComponents, nightsWithoutStay, dayList } from './lib/grid-completeness'
import { gridTickets, overnightCitiesFor } from '@/lib/itineraries/grid-overnight'
import { savedSheet, sheetOutOfDate, type SavedSheet } from './lib/sheet-status'
import { dayDrives } from '@/lib/maps/day-drives'
import { useRoadTimes } from '@/components/maps/useRoadTimes'

// ============================================
// LOCAL STORAGE PERSISTENCE
// ============================================

// Per company and per person (lib/draft-storage): one company's unsaved trip
// never opens in another.
function saveToStorage(key: string, data: any) {
  try { localStorage.setItem(key, JSON.stringify(data)) } catch (e) { /* ignore */ }
}

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key)
    if (stored) return JSON.parse(stored) as T
  } catch (e) { /* ignore */ }
  return fallback
}

function clearStorage(keys: DraftKeys) {
  try {
    localStorage.removeItem(keys.config)
    localStorage.removeItem(keys.days)
  } catch (e) { /* ignore */ }
}

// ============================================
// DEFAULT CONFIG
// ============================================

const DEFAULT_CONFIG: GridConfig = {
  pax: 2,
  passport: 'non_eu',
  tier: 'standard',
  clientType: 'b2c',
  packageType: DEFAULT_PACKAGE,
  airportPickup: null,
  airportDropoff: null,
  requestText: null,
  tourTemplateId: null,
  requestItems: [],
  withGuide: true,
  guideMode: 'spot',
  currency: 'EUR',
  marginPercent: DEFAULT_MARGINS.b2c,
  exchangeRate: null,
  startDate: todayLocal(),
  clientName: '',
  clientEmail: '',
  clientPhone: '',
  tourName: '',
  nationality: '',
  itineraryId: null,
  itineraryCode: null,
  partnerId: null,
  partnerName: '',
  clientId: null,
  clientSource: null,
}

// ============================================
// HELPERS
// ============================================

/** What the Content Library has no entry for. */
const LIBRARY_KIND: Record<string, string> = { site: msg('site'), hotel: msg('hotel'), cruise: msg('cruise'), experience: msg('experience') }

function createEmptyDay(dayNumber: number): GridDay {
  return {
    id: crypto.randomUUID(),
    dayNumber,
    title: `Day ${dayNumber}`,
    city: '',
    description: '',
    isExpanded: false,
    slots: SLOT_DEFINITIONS.map(def => ({
      slotId: def.slotId,
      selectedItems: [],
      customAmount: 0,
    })),
  }
}

// ============================================
// MAIN PAGE COMPONENT
// ============================================

export default function PricingGridPage() {
  const { t } = useI18n()
  const loadingView = <div className="max-w-7xl mx-auto p-6 text-center text-gray-500">{t('Loading...')}</div>
  return (
    <Suspense fallback={loadingView}>
      <PricingGridForCompany loadingView={loadingView} />
    </Suspense>
  )
}

// The grid opens only once the company and the person are known, with their
// own draft keys; a change of company opens a new grid (key) on that
// company's draft. An old shared draft is first moved here or dropped.
function PricingGridForCompany({ loadingView }: { loadingView: React.ReactElement }) {
  const { tenant } = useTenant()
  const { user } = useAuth()
  const tenantId = tenant?.id ?? null
  const userId = user?.id ?? null
  const keys = useMemo(() => (tenantId && userId ? draftKeys(tenantId, userId) : null), [tenantId, userId])
  const [settledFor, setSettledFor] = useState<string | null>(null)
  useEffect(() => {
    if (!keys || !userId) return
    let live = true
    settleLegacyDraft(localStorage, keys, userId, belongsViaApi)
      .catch(() => 'none')
      .finally(() => { if (live) setSettledFor(keys.config) })
    return () => { live = false }
  }, [keys, userId])
  if (!keys || settledFor !== keys.config) return loadingView
  return <PricingGridContent key={keys.config} draftKeys={keys} />
}

function PricingGridContent({ draftKeys: keys }: { draftKeys: DraftKeys }) {
  const router = useRouter()
  const { t, tn, language, longDay, money, gridPrice, shortPrice, partyOf, noteWords } = useGridWords()
  const [config, setConfig] = useState<GridConfig>(() => {
    const draft = loadFromStorage(keys.config, DEFAULT_CONFIG)
    return { ...draft, packageType: packageTypeOf(draft.packageType) }
  })
  const [days, setDays] = useState<GridDay[]>(() =>
    loadFromStorage(keys.days, [])
  )
  const [rates, setRates] = useState<AllRates | null>(null)
  // The latest rates, for a trip that finishes loading after they arrived.
  const ratesRef = useRef<AllRates | null>(null)
  useEffect(() => { ratesRef.current = rates }, [rates])
  const guideLanguageList = useMemo(() => guideLanguages(rates?.guide ?? []), [rates])
  // The agency's day blocks (Settings → Day blocks); empty until imported.
  const [blocks, setBlocks] = useState<GridBlock[]>([])
  // The block library has been asked for (it may be empty, or missing).
  const [blocksTried, setBlocksTried] = useState(false)
  // "Quote this tour": the request's tour days, waiting for rates and blocks.
  const [pendingTour, setPendingTour] = useState<QuoteStart | null>(null)
  // May this user add to the catalog ("Save as a block")?
  const [canWriteBlocks, setCanWriteBlocks] = useState(false)
  const [savingBlockDayId, setSavingBlockDayId] = useState<string | null>(null)
  // Per day: what the last block laid on it left for the operator to pick.
  const [blockNotes, setBlockNotes] = useState<Record<string, BlockNote>>({})
  const [loading, setLoading] = useState(true)
  const [isParsing, setIsParsing] = useState(false)
  const [isSaving, setIsSavingState] = useState(false)
  // A saved trip is being read. Refs too: Save and Open wait on each other
  // across dialogs and requests, where the state of an older render is stale.
  const [isOpening, setIsOpeningState] = useState(false)
  const savingRef = useRef(false)
  const openingRef = useRef(false)
  const setIsSaving = (on: boolean) => { savingRef.current = on; setIsSavingState(on) }
  const setOpening = (on: boolean) => { openingRef.current = on; setIsOpeningState(on) }
  const [saveNote, setSaveNote] = useState<{ text: string; warns: boolean } | null>(null)
  const setSaveMessage = (text: string | null, warns = false) => setSaveNote(text === null ? null : { text, warns })
  const [savedQuoteId, setSavedQuoteId] = useState<string | null>(null)
  // The selling total as last saved (or loaded), so the Update button can
  // show what a re-save changes. Only meaningful while config.itineraryId is set.
  const [savedSellingTotal, setSavedSellingTotal] = useState<number | null>(null)
  const [savedQuoteNumber, setSavedQuoteNumber] = useState<string | null>(null)

  /** Another version's name, as staff read it here. */
  const nameOf = (c: VariantChoices) => (language === 'en' ? variantName(c) : variantName(c, t, longDay))

  const isInitialLoad = useRef(true)

  // Persist to localStorage
  useEffect(() => {
    if (isInitialLoad.current) return
    saveToStorage(keys.config, config)
  }, [config, keys.config])

  useEffect(() => {
    if (isInitialLoad.current) return
    saveToStorage(keys.days, days)
  }, [days, keys.days])

  useEffect(() => {
    isInitialLoad.current = false
  }, [])

  // The company's pricing defaults (Settings › Pricing defaults and
  // Currencies, migration 456) start every fresh quote: tier, markup, currency
  // (lib/starting-config). Kept for the whole visit. A quote started before
  // they arrive takes them when they do.
  const [companyDefaults, setCompanyDefaults] = useState<CompanyDefaults | null>(null)
  const companyDefaultsRef = useRef<CompanyDefaults | null>(null)
  const takesLateDefaults = useRef(isUntouched(config, days.length))
  // The trip plan being priced ("Price this plan"), until its trip is saved.
  // Any other fresh start or opened trip is not that plan's.
  const pricingPlanId = useRef<string | null>(null)
  /** Which of the plan's options is being priced (529). */
  const pricingPlanOption = useRef<number | null>(null)
  const startFresh = (known: (prev: GridConfig) => Partial<GridConfig> = () => ({})) => {
    pricingPlanId.current = null
    pricingPlanOption.current = null
    const company = companyDefaultsRef.current
    takesLateDefaults.current = company === null
    setConfig(prev => freshConfig(DEFAULT_CONFIG, company, known(prev)))
  }
  useEffect(() => {
    fetch('/api/settings/pricing')
      .then(res => res.json())
      .then(json => {
        if (!json?.success || !json.data) return
        const company = readCompanyDefaults(json.data)
        companyDefaultsRef.current = company
        setCompanyDefaults(company)
        if (takesLateDefaults.current) setConfig(prev => applyLateDefaults(prev, DEFAULT_CONFIG, company))
        takesLateDefaults.current = false
        setConfig(prev => withCompanyChildRules(prev, company))
      })
      .catch(err => console.error('Failed to load the pricing defaults:', err))
  }, [])

  // Fetch rates. A tier or date change starts a new request while an older
  // one may still be in flight; only the latest may land — a late answer for
  // the old tier put that tier's hotels in the list (operator, 2026-10-10:
  // the budget hotel missing on one device). The tier the rates were fetched
  // for travels with them, so the hotel swap below never reads another tier's.
  const ratesRequestRef = useRef(0)
  const [ratesTier, setRatesTier] = useState<string | null>(null)
  // Every hotel and ship in Rates by name, every tier (lib/pricing/night-text).
  const [nightProperties, setNightProperties] = useState<NightProperty[]>([])
  const fetchRates = useCallback(async (tier: string, startDate: string, mode: 'missing' | 'all' = 'missing') => {
    const requestId = ++ratesRequestRef.current
    try {
      setLoading(true)
      const params = new URLSearchParams({ tier })
      if (startDate) params.set('date', startDate)
      const res = await fetch(`/api/pricing-grid/rates?${params}`)
      const data = await res.json()
      if (requestId !== ratesRequestRef.current) return
      if (data.success) {
        setRates(data.data)
        setRatesTier(tier)
        setNightProperties(Array.isArray(data.nightProperties) ? data.nightProperties : [])
        // A draft restored from this browser may hold items with no price, or
        // water as a hidden amount (hydrate-rates.ts) — fill them from the rates.
        // After a save that repriced ('all'), every item takes today's rate.
        setDays(prev => hydrateDayRates(prev, data.data, mode, startDate).days)
      }
    } catch (err) {
      console.error('Failed to fetch rates:', err)
    } finally {
      if (requestId === ratesRequestRef.current) setLoading(false)
    }
  }, [])

  // A new start date can fall in another rate period: the hotels and cruises
  // already picked take that period's rates ('all'), as the save would. They
  // kept the old period's price on screen until the save repriced them.
  const prevStartRef = useRef(config.startDate)
  useEffect(() => {
    const dateChanged = prevStartRef.current !== config.startDate
    prevStartRef.current = config.startDate
    fetchRates(config.tier, config.startDate, dateChanged ? 'all' : undefined)
  }, [config.tier, config.startDate, fetchRates])

  // Auto-swap accommodation and cruise when tier changes
  // Runs on the rates OF the new tier (ratesTier), never on a list still
  // held from the old one. A tier set by opening a saved itinerary is not a
  // change: that itinerary's hotels are its own (loadItinerary sets the ref).
  const prevTierRef = useRef(config.tier)
  useEffect(() => {
    if (!rates || !ratesTier || ratesTier !== config.tier) return
    // Only run when tier actually changed (not on initial load)
    if (prevTierRef.current === ratesTier) return
    prevTierRef.current = ratesTier
    if (days.length === 0) return

    setDays(prevDays => coverNewShips(prevDays, prevDays.map(day => {
      // Each night at its own date's price (lib/rates/night-rates).
      const night = ratesForNight(rates as AllRates, config.startDate, day.dayNumber)
      return {
      ...day,
      slots: day.slots.map(slot => {
        // Swap accommodation: match by city
        if (slot.slotId === 'accommodation' && slot.selectedItems.length > 0) {
          // The same hotel in the new tier when it has it (option-item.ts).
          const newHotel = hotelForTier(slot.selectedItems[0], day.city, night.accommodation)
          // With its single supplement, as a pick in the row makes it.
          if (newHotel) return { ...slot, selectedItems: optionItems('accommodation', newHotel) }
          // No hotel in new tier for this city — clear selection
          return { ...slot, selectedItems: [] }
        }

        // Swap cruise: the same ship in the new tier, else one from the
        // day's city, else the tier's first (option-item.ts).
        if (slot.slotId === 'cruise' && slot.selectedItems.length > 0) {
          const newCruise = cruiseForTier(slot.selectedItems[0], day.city, night.cruise)
          if (newCruise) return { ...slot, selectedItems: optionItems('cruise', newCruise) }
          return { ...slot, selectedItems: [] }
        }

        return slot
      }),
      }
    }), rates, { guideThroughout: config.guideMode === 'throughout' }).days)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rates, ratesTier])

  // The vehicle follows the group: a change of travellers moves every picked
  // route to the vehicle that seats them (option-filters.ts), as the list and
  // the B2B rate sheet already do. Nothing moves when nothing needs to.
  useEffect(() => {
    const routes = rates?.route
    if (!routes?.length) return
    setDays(prev => repickVehicles(prev, routes, config.pax))
  }, [config.pax, rates])

  // The rates, once; the display currency converts from the run currency
  // (display-rate.ts). A currency with no rate goes back to the run currency
  // rather than show its symbol on unconverted amounts.
  const { tenant } = useTenant()
  const runCurrency = (tenant as { rates_currency?: string | null } | null)?.rates_currency || 'EUR'
  const [fxRates, setFxRates] = useState<ExchangeRate[] | null>(null)
  useEffect(() => {
    fetch('/api/exchange-rates')
      .then(r => r.json())
      .then(d => setFxRates(d?.success && Array.isArray(d.data) ? d.data : []))
      .catch(() => setFxRates([]))
  }, [])
  useEffect(() => {
    const buffer = Number((tenant as { conversion_buffer_percent?: number | null } | null)?.conversion_buffer_percent ?? 0)
    const shown = displayRate(runCurrency, config.currency, fxRates, buffer, noteWords)
    if (shown.ok) {
      if (config.exchangeRate !== shown.rate) setConfig(prev => ({ ...prev, exchangeRate: shown.rate }))
    } else if (shown.reason !== 'loading') {
      showToast('error', shown.reason)
      setConfig(prev => ({ ...prev, currency: runCurrency, exchangeRate: null }))
    }
  }, [config.currency, config.exchangeRate, runCurrency, fxRates, tenant, noteWords])

  // --- URL Params: Auto-load conversation from inbox redirect ---
  const searchParams = useSearchParams()
  const hasProcessedParams = useRef(false)
  const pendingParseText = useRef<string | null>(null)

  // The client's name and contacts, into the trip.
  const loadClient = (clientId: string) => {
    fetch(`/api/clients/${clientId}`)
      .then(r => (r.ok ? r.json() : null))
      .then(c => {
        if (!c?.id) return
        setConfig(prev => ({
          ...prev,
          clientId: c.id,
          clientName: c.full_name || `${c.first_name || ''} ${c.last_name || ''}`.trim(),
          clientEmail: c.email || '',
          clientPhone: c.phone || '',
          nationality: c.nationality && c.nationality !== 'Unknown' ? c.nationality : prev.nationality,
          // This client's nationality sets EU or non-EU (below), not the last one's.
          passportByHand: passportBasis(c.nationality) ? false : prev.passportByHand,
        }))
      })
      .catch(() => showToast('error', t('Could not load the client')))
  }

  // "Quote this tour" (?enquiry=<id>, from a website request on the client's
  // page): a fresh trip for that client, date and party, and the tour's own
  // days — built from the day blocks once rates and blocks are in.
  // The address keeps ?enquiry= until the days are built: arriving from the
  // client's page, the grid can be mounted afresh mid-way, and the new page
  // must still find the request and start over, not keep half of it.
  const enquiryDone = () => {
    const q = new URLSearchParams(window.location.search)
    if (q.get('enquiry') || q.get('request') || q.get('plan')) {
      window.history.replaceState(window.history.state, '', '/pricing-grid')
    }
  }
  // "Plan first" on pasted text or an uploaded file: a trip plan (the days,
  // no price) is made from it instead, with the client already chosen here.
  const planFirst = (text: string) => {
    const handoff = stashConversation(text)
    const params = new URLSearchParams(handoff ? { handoff, source: 'manual' } : { conversation: toUrlBase64(text), encoded: 'base64', source: 'manual' })
    if (config.clientId) params.set('clientId', config.clientId)
    if (config.clientName) params.set('clientName', config.clientName)
    router.push(`/trip-plans/new?${params.toString()}`)
  }
  // "Price this plan" (?plan=<id>, docs/plans/TRIP-PLAN-FIRST.md): the plan's
  // client, date, travellers and days, built from the day blocks like "Quote
  // this tour". The trip saved from it is linked back to the plan.
  const openFromPlan = async (planId: string, option: string | null = null) => {
    setDays([])
    setBlockNotes({})
    setSaveMessage(null)
    setSavedQuoteId(null)
    setSavedQuoteNumber(null)
    clearStorage(keys)
    pricingPlanId.current = null
    pricingPlanOption.current = null
    try {
      const res = await fetch(`/api/trip-plans/${planId}/quote-start${option !== null ? `?option=${encodeURIComponent(option)}` : ''}`)
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) throw new Error(json?.error || msg('Could not read the plan'))
      const start = json.data as QuoteStart & { planId: string; hotelLevel: string | null; option?: number }
      startFresh(prev => ({
        currency: prev.currency,
        exchangeRate: prev.exchangeRate,
        clientId: start.clientId,
        // The plan's own name for the customer: all there is when the plan has
        // no client behind it, and shown until the client's details arrive.
        ...(start.clientName ? { clientName: start.clientName } : {}),
        ...(start.pax ? { pax: start.pax, childAges: start.childAges ?? [] } : {}),
        ...(start.startDate ? { startDate: start.startDate } : {}),
        // The plan's hotel level is the trip's tier; "No hotels" sells the tours only.
        ...(start.hotelLevel === 'none' ? { packageType: 'tours-only' as const } : start.hotelLevel ? { tier: start.hotelLevel } : {}),
        tourName: start.tourTitle ?? '',
      }))
      pricingPlanId.current = start.planId
      pricingPlanOption.current = typeof start.option === 'number' ? start.option : null
      if (start.clientId) loadClient(start.clientId)
      setPendingTour(start)
    } catch (err) {
      enquiryDone()
      showToast('error', t((err as Error).message || 'Could not read the plan'))
    }
  }
  // "Quote this request" (?request=<sales case>, from a chat): the same, with
  // the trip details a person confirmed on the request card.
  const openFromEnquiry = async (from: string) => {
    setDays([])
    setBlockNotes({})
    setSaveMessage(null)
    setSavedQuoteId(null)
    setSavedQuoteNumber(null)
    clearStorage(keys)
    try {
      const res = await fetch(from)
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) throw new Error(json?.error || msg('Could not read the request'))
      const start = json.data as QuoteStart & Partial<RequestQuoteStart>
      startFresh(prev => ({
        currency: prev.currency,
        exchangeRate: prev.exchangeRate,
        clientId: start.clientId,
        ...(start.pax ? { pax: start.pax, childAges: start.childAges ?? [] } : {}),
        ...(start.startDate ? { startDate: start.startDate } : {}),
        ...(start.packageType ? { packageType: start.packageType } : {}),
        tourName: start.tour?.name ?? start.tourTitle ?? '',
        tourTemplateId: start.tour?.id ?? null,
        ...(start.nationality ? { nationality: start.nationality, passportByHand: false } : {}),
        ...(start.requestText ? { requestText: start.requestText } : {}),
        ...(start.interests?.length ? { requestItems: cleanRequestItems(start.interests.map(i => ({ kind: /cruise/i.test(i) ? 'cruise' : 'stop', label: i, names: [i] }))) } : {}),
      }))
      if (start.clientId) loadClient(start.clientId)
      if (start.unconfirmed?.length) {
        showToast('warning', t('Not confirmed in the chat yet, so not filled in: {list}.', { list: start.unconfirmed.map(u => t(u)).join(', ') }))
      }
      if (start.days.length > 0) {
        setPendingTour(start)
      } else if (start.unconfirmed) {
        enquiryDone()
        if (start.dayCount) setDays(Array.from({ length: start.dayCount }, (_, i) => ({ ...createEmptyDay(i + 1), city: start.onlyCity ?? '' })))
        const known = !!start.requestText || !!start.enquiryId
        showToast('info', `${known ? t('The details of the request are filled in.') : t('The client is filled in. No trip details are confirmed yet.')}${start.startDate ? '' : ` ${t('No first day yet: set the start date.')}`} ${t('Add the days from your blocks.')}`)
      } else {
        enquiryDone()
        showToast('warning', start.tourTitle
          ? t('"{name}" is not one of your tours. The client, date and travellers are filled in; add the days from your blocks.', { name: start.tourTitle })
          : t('The request names no tour. The client, date and travellers are filled in; add the days from your blocks.'))
      }
    } catch (err) {
      enquiryDone()
      showToast('error', t((err as Error).message || 'Could not read the request'))
    }
  }

  // Effect 1: Decode URL params and store text for parsing
  useEffect(() => {
    if (hasProcessedParams.current) return
    // ?handoff=<id>: the conversation waits in sessionStorage (grid-handoff.ts);
    // ?conversation= (base64) is the older way, still read.
    const handoffParam = searchParams?.get('handoff')
    const handedOff = handoffParam ? takeConversation(handoffParam) : null
    const conversationParam = handedOff ?? searchParams?.get('conversation')
    if (!conversationParam) {
      // No conversation: "New booking" from a client's page (?clientId=) or
      // "New quote" from the quotes lists (?type=b2b|b2c) — a fresh grid for
      // that client / audience.
      const clientIdOnly = searchParams?.get('clientId')
      const typeParam = searchParams?.get('type')
      const enquiryParam = searchParams?.get('enquiry')
      const requestParam = searchParams?.get('request')
      const planParam = searchParams?.get('plan')
      if (planParam) {
        hasProcessedParams.current = true
        openFromPlan(planParam, searchParams?.get('option') ?? null)
        return
      }
      if (enquiryParam) {
        hasProcessedParams.current = true
        openFromEnquiry(`/api/enquiries/${encodeURIComponent(enquiryParam)}/quote-start`)
        return
      }
      if (requestParam) {
        hasProcessedParams.current = true
        openFromEnquiry(`/api/conversations/request-card/quote-start?request=${encodeURIComponent(requestParam)}`)
        return
      }
      if (!clientIdOnly && typeParam !== 'b2b' && typeParam !== 'b2c') return
      hasProcessedParams.current = true
      setDays([])
      setSaveMessage(null)
      setSavedQuoteId(null)
      setSavedQuoteNumber(null)
      clearStorage(keys)
      startFresh(prev => ({
        currency: prev.currency,
        exchangeRate: prev.exchangeRate,
        ...(typeParam === 'b2b' || typeParam === 'b2c' ? { clientType: typeParam } : {}),
        clientId: clientIdOnly || null,
      }))
      window.history.replaceState({}, '', '/pricing-grid')
      if (clientIdOnly) loadClient(clientIdOnly)
      return
    }
    hasProcessedParams.current = true

    // Decode conversation (handle both standard and URL-safe base64)
    const isBase64 = !handedOff && searchParams?.get('encoded') === 'base64'
    let decodedText = conversationParam

    if (isBase64) {
      try {
        // Convert URL-safe base64 back to standard base64
        let base64 = conversationParam.replace(/-/g, '+').replace(/_/g, '/')
        while (base64.length % 4) base64 += '='
        // Proper Unicode base64 decoding
        const binaryString = atob(base64)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        decodedText = new TextDecoder('utf-8').decode(bytes)
      } catch (e) {
        console.error('Failed to decode base64 conversation:', e)
        try { decodedText = decodeURIComponent(conversationParam) } catch { /* use raw */ }
      }
    }

    // Clear existing state — start fresh for this new conversation
    setDays([])
    setSaveMessage(null)
    setSavedQuoteId(null)
    setSavedQuoteNumber(null)

    // Pre-fill client info from URL params and reset itinerary link
    const emailParam = searchParams?.get('email')
    const phoneParam = searchParams?.get('phone')
    const clientNameParam = searchParams?.get('clientName')
    const clientIdParam = searchParams?.get('clientId')
    const sourceParam = searchParams?.get('source')
    // A fresh quote: the last one's markup, partner and travellers are not this client's.
    startFresh(prev => ({
      currency: prev.currency,
      exchangeRate: prev.exchangeRate,
      clientEmail: emailParam || '',
      clientPhone: phoneParam || '',
      clientName: clientNameParam || '',
      // The CRM client the inbox already knows this person as.
      clientId: clientIdParam || null,
      clientSource: sourceParam === 'email' || sourceParam === 'whatsapp' ? sourceParam : null,
    }))

    // Clear localStorage so reload doesn't bring back old data
    clearStorage(keys)

    // Clean URL (remove params without page reload)
    window.history.replaceState({}, '', '/pricing-grid')

    // Store decoded text — the rates effect will trigger parsing when ready
    if (decodedText.trim()) {
      pendingParseText.current = decodedText
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // Effect 2: Auto-parse once rates are loaded (fires immediately if rates already exist)
  useEffect(() => {
    if (!rates || !pendingParseText.current) return
    const text = pendingParseText.current
    pendingParseText.current = null // Clear to prevent re-firing
    handleParseDays(text)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rates])

  // "Quote this tour": the tour's days, each matched to a day block and priced.
  useEffect(() => {
    if (!rates || !blocksTried || !pendingTour) return
    const start = pendingTour
    setPendingTour(null)
    const built = start.days.map(d => ({ ...createEmptyDay(d.dayNumber), title: d.title, city: d.city, description: d.description, isExpanded: true }))
    setDays(built)
    enquiryDone()
    const draft = start.tour?.draft ? ` (${t('a draft tour')})` : ''
    const what = pricingPlanId.current ? t('The plan "{name}"', { name: start.tourTitle ?? t('trip') }) : `${start.tour?.name ?? t('The tour')}${draft}`
    showToast('info', t('{what}: {count} day(s) — matching them to your day blocks…', { what, count: built.length }))
    if (blocks.length > 0) matchParsedDaysToBlocks('', built, start.pax ?? config.pax, tripGuideLanguage())
    else showToast('warning', t('You have no day blocks yet: pick each day\'s services yourself.'))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rates, blocksTried, pendingTour])

  // --- Day Management ---
  // Our own guide who travels the whole trip is paid on the ship's days too.
  const shipCover = { guideThroughout: config.guideMode === 'throughout' }
  const addDay = () => setDays(prev => [...prev, createEmptyDay(prev.length + 1)])

  // --- Day blocks ---
  useEffect(() => {
    let live = true
    fetch('/api/day-blocks')
      .then(res => res.json())
      .then(json => {
        if (!live || !json?.success) return
        setBlocks((json.data.blocks as (GridBlock & { is_active: boolean })[]).filter(b => b.is_active))
        setCanWriteBlocks(json.data.canWrite === true)
      })
      // No library (or no table yet): the Grid simply offers no blocks.
      .catch(() => {})
      .finally(() => { if (live) setBlocksTried(true) })
    return () => { live = false }
  }, [])

  const blockSummary = (code: string, filled: string[], toPick: string[]) =>
    `${code}: ${filled.length ? filled.join(', ') : t('nothing priced')}${toPick.length ? ` — ${t('{count} to pick yourself', { count: toPick.length })}` : ''}`

  const addDayFromBlock = (block: GridBlock) => {
    if (!rates) return
    const fresh = createEmptyDay(days.length + 1)
    const { day: fromBlock, filled, toPick } = applyBlockToGridDay(fresh, block, ratesForNight(rates, config.startDate, fresh.dayNumber), config.pax, { guideLanguage: tripGuideLanguage(), words: noteWords })
    const { days: [day], notes: covered } = coverShipDays([fromBlock], rates, shipCover, undefined, noteWords)
    if (covered.length) showToast('info', covered.join(' '))
    setDays(prev => followTips(prev, [...prev, { ...day, dayNumber: prev.length + 1, isExpanded: true }], rates, tripGuideLanguage()))
    setBlockNotes(prev => ({ ...prev, [day.id]: { kind: 'applied', code: block.code, by: 'manual', toPick } }))
    showToast(toPick.length ? 'warning' : 'success', t('Day {n} from {block}', { n: days.length + 1, block: blockSummary(block.code, filled, toPick) }))
  }

  const applyBlockToDay = (dayId: string, block: GridBlock) => {
    const target = days.find(d => d.id === dayId)
    if (!rates || !target) return
    const { day: built, filled, toPick } = applyBlockToGridDay(target, block, ratesForNight(rates, config.startDate, target.dayNumber), config.pax, { guideLanguage: tripGuideLanguage(), words: noteWords })
    // A block knows nothing of this trip's airport: what the day had stays.
    const wanted = Math.min(legsWanted(target, days, airport), airportLegs(target, rates))
    const fitted = airportLegs(built, rates) < wanted ? fitAirportLegs(built, wanted, rates, config.pax, { text: config.requestText ?? '' }).day : built
    const { days: [day], notes: covered } = coverShipDays([fitted], rates, shipCover, undefined, noteWords)
    if (covered.length) showToast('info', covered.join(' '))
    setDays(prev => followTips(prev, prev.map(d => (d.id === dayId ? day : d)), rates, tripGuideLanguage()))
    setBlockNotes(prev => ({ ...prev, [dayId]: { kind: 'applied', code: block.code, by: 'manual', toPick } }))
    showToast(toPick.length ? 'warning' : 'success', `${t('Day {n}', { n: target.dayNumber })} ← ${blockSummary(block.code, filled, toPick)}`)
  }

  // A day kept as a new block: it joins the catalog, and the day is now from it.
  const blockSaved = (dayId: string, block: GridBlock) => {
    setBlocks(prev => [...prev.filter(b => b.code !== block.code), block].sort((a, b) => a.code.localeCompare(b.code)))
    setDays(prev => prev.map(d => (d.id === dayId ? { ...d, blockCode: block.code } : d)))
    setBlockNotes(prev => { const next = { ...prev }; delete next[dayId]; return next })
    setSavingBlockDayId(null)
    showToast('success', t('Saved to your catalog as day block {code}', { code: block.code }))
  }

  // The trip's guide language: the header's choice, else the one most days' guides speak.
  const tripGuideLanguage = () =>
    config.guideLanguage || (rates ? majorityGuideLanguage(days, rates.guide) : null)

  // The header's guide language changed: every day's guide moves to it.
  const changeConfig = (next: GridConfig, removedChild?: number) => {
    // A child left: what was typed for them goes, the others keep theirs.
    const had = config.childAges?.length ?? 0
    const left = next.childAges?.length ?? 0
    if (left < had) {
      const places = Array.from({ length: had }, (_, i) => i)
      const keep = removedChild === undefined ? places.slice(0, left) : places.filter(i => i !== removedChild)
      setDays(prev => keepChildAmounts(prev, keep))
    }
    if (rates && next.guideLanguage && next.guideLanguage !== config.guideLanguage) {
      const { days: aligned, changed, unmatched } = alignGuideLanguage(days, rates.guide, next.guideLanguage)
      // A tip for one guide language comes and goes with it.
      setDays(config.variantOf ? aligned : followTips(days, aligned, rates, next.guideLanguage, config.guideLanguage))
      if (unmatched.length) {
        showToast('warning', t('No {language} guide in the city of day {days} — those days keep their guide.', { language: next.guideLanguage, days: unmatched.join(', ') }))
      } else if (changed.length) {
        showToast('success', t('{language} guide on day {days}', { language: next.guideLanguage, days: changed.join(', ') }))
      }
    }
    setConfig(next)
  }

  const removeDay = (dayId: string) => {
    const removed = days.find(d => d.id === dayId)?.dayNumber ?? 1
    // The days after it are a day earlier: their hotels and ships cost what those dates do.
    setDays(prev => {
      const left = prev.filter(d => d.id !== dayId).map((d, i) => ({ ...d, dayNumber: i + 1 }))
      return rates ? priceNights(left, rates, config.startDate, removed) : left
    })
  }

  const toggleExpand = (dayId: string) => {
    setDays(prev => prev.map(d => d.id === dayId ? { ...d, isExpanded: !d.isExpanded } : d))
  }

  const expandAll = () => setDays(prev => prev.map(d => ({ ...d, isExpanded: true })))
  const collapseAll = () => setDays(prev => prev.map(d => ({ ...d, isExpanded: false })))

  // Jump to a day from the day bar: open it and bring it into view.
  const jumpToDay = (dayId: string) => {
    setDays(prev => prev.map(d => d.id === dayId ? { ...d, isExpanded: true } : d))
    requestAnimationFrame(() =>
      document.getElementById(`grid-day-${dayId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  // Copy one service to every day (offered on Water, a daily item).
  const applySlotToAllDays = (slotId: string, value: SlotValue) => {
    const copy = (): SlotValue => ({ ...value, slotId, selectedItems: value.selectedItems.map(i => ({ ...i })) })
    setDays(prev => prev.map(d => ({
      ...d,
      slots: d.slots.some(s => s.slotId === slotId)
        ? d.slots.map(s => (s.slotId === slotId ? copy() : s))
        : [...d.slots, copy()],
    })))
    showToast('success', t('Applied to all {count} days', { count: days.length }))
  }

  const updateDay = (dayId: string, partial: Partial<GridDay>) => {
    setDays(prev => prev.map(d => d.id === dayId ? { ...d, ...partial } : d))
  }

  // --- Write descriptions (lib/ai/day-writer.ts) ---
  // From what each day sells and the agency's Content Library, in its
  // Writing Rules. 'fill' writes only days with no description; 'rewrite'
  // replaces the days named. The text lands on the days; the save stores it.
  const dialog = useConfirmDialog()
  const [writing, setWriting] = useState<'all' | number | null>(null)
  const [writtenFrom, setWrittenFrom] = useState<Record<number, WrittenSource[]>>({})
  const [libraryMissing, setLibraryMissing] = useState<LibraryGap[]>([])
  // What the parser wants the operator to know (a named hotel saved under
  // another tier, a transport rate whose type contradicts its route …).
  const [parseNotes, setParseNotes] = useState<string[]>([])
  // After a parse: the grid read back as lines, to check the reading at a glance.
  const [showReadback, setShowReadback] = useState(false)
  const readback = useMemo(() => (showReadback ? readbackDays(days, config.withGuide, noteWords) : []), [showReadback, days, config.withGuide, noteWords])
  const [offerWrite, setOfferWrite] = useState(false)
  // What the customer asked for, against the days as they stand now.
  const checkedRequest = useMemo(
    () => checkRequest(config.requestItems ?? [], { days, withGuide: config.withGuide, airportLegs: d => airportLegs(d, rates),
      tickets: (rates?.entrance_fees ?? []).filter(f => f.rateEur > 0 || f.rateNonEur > 0).map(f => f.name), shipCovers: d => !!coveringShip(d, rates) }),
    [config.requestItems, config.withGuide, days, rates],
  )
  // A day whose text names a hotel or ship other than the one priced that
  // night: the PDF and the share page print both, so the quote contradicts
  // itself. Said here, with the priced name one click away.
  // A stay across two price periods, and a night with none (stay-periods.ts).
  const stays = useMemo(() => stayNotes(days, rates ?? {}, config.startDate, config.passport), [days, rates, config.startDate, config.passport])
  // Prices used outside their dates: used, and confirmed before sending.
  const outOfDate = useMemo(() => expiredNotes(days, rates ?? {}, config.startDate, config.withGuide, noteWords), [days, rates, config.startDate, config.withGuide, noteWords])
  const nightMismatches = useMemo(() => nightTextMismatches(days, nightProperties), [days, nightProperties])
  // A cruise day whose text sails the other way than the priced ship (or calls
  // a one-way sailing a round trip): said here and before saving
  // (lib/pricing/cruise-direction).
  const directionMismatches = useMemo(() => {
    const ships = new Map<string, ShipSailing>()
    for (const o of [...(rates?.cruise ?? []), ...(rates?.cruise_other_tiers ?? [])]) {
      ships.set(o.id, { name: String(o.name ?? '').replace(/\s*\(.*\)\s*$/, '') || t('The ship'), from: (o as { origin_city?: string }).origin_city ?? null, to: (o as { destination_city?: string }).destination_city ?? null })
    }
    return cruiseDirectionMismatches(days, ships)
  }, [days, rates, t])

  // Each day's time on the road (lib/maps/day-drives): a chip on the day, and
  // a warning on a long one — the AI generator's trips land here. The night is
  // where the picked hotel is (lib/itineraries/grid-overnight), so a day trip
  // to a hotel picked back in the stay city reads as out and back.
  const roadRows = useRoadTimes()
  const drives = useMemo(() => {
    const nights = overnightCitiesFor(days, {
      hotelCity: new Map(optionsOfEveryTier(rates ?? {}, 'accommodation').map(r => [r.id, r.city ?? null])),
      cruiseShip: new Map(optionsOfEveryTier(rates ?? {}, 'cruise').map(r => [r.id, r.name ?? null])),
    })
    return dayDrives(days.map(d => ({
      day_number: d.dayNumber,
      title: d.title,
      city: d.city,
      // The same nights the save stores, hotel picked or not.
      overnight_city: nights.get(d.dayNumber) ?? null,
      intercity: resolveComponents(d).intercity,
      // A flight moves the party, not the road.
      ticket: gridTickets(d).length > 0,
      day_type: d.dayType,
    })), roadRows)
  }, [days, rates, roadRows])
  const fixNightNames = (dayNumbers?: number[]) => setDays(prev => fixNightText(prev, nightProperties, dayNumbers))
  const writeDescriptions = async (mode: 'fill' | 'rewrite', dayNumbers?: number[]) => {
    if (writing !== null || days.length === 0) return
    setWriting(dayNumbers?.length === 1 ? dayNumbers[0] : 'all')
    setOfferWrite(false)
    try {
      const res = await fetch('/api/pricing-grid/write-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days, tier: config.tier, tourName: config.tourName, pax: config.pax, mode, dayNumbers }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) {
        showToast('error', t(data.error || 'Could not write the descriptions'))
        return
      }
      const written = (data.data?.written ?? []) as Array<{ dayNumber: number; title: string; description: string; sources: WrittenSource[] }>
      if (written.length === 0) {
        showToast('info', t(data.data?.note || 'Nothing to write'))
        return
      }
      const byDay = new Map(written.map(w => [w.dayNumber, w]))
      setDays(prev => prev.map(d => {
        const w = byDay.get(d.dayNumber)
        return w ? { ...d, title: w.title, description: w.description } : d
      }))
      setWrittenFrom(prev => ({ ...prev, ...Object.fromEntries(written.map(w => [w.dayNumber, w.sources])) }))
      const writtenDays = new Set(written.map(w => w.dayNumber))
      setLibraryMissing(prev => [
        ...prev.filter(m => !writtenDays.has(m.dayNumber)),
        ...((data.data?.missing ?? []) as LibraryGap[]),
      ])
      showToast('success', tn(written.length, { one: 'Wrote {count} day from your Content Library', other: 'Wrote {count} days from your Content Library' }))
    } catch {
      showToast('error', t('Could not write the descriptions'))
    } finally {
      setWriting(null)
    }
  }
  const rewriteDay = async (day: GridDay) => {
    if (day.description.trim() && !(await dialog.confirm({
      title: t('Rewrite day {n}?', { n: day.dayNumber }),
      message: t('Its title and description are replaced with new text from your Content Library.'),
      confirmText: t('Rewrite'),
    }))) return
    await writeDescriptions('rewrite', [day.dayNumber])
  }

  const updateSlot = (dayId: string, slotId: string, value: SlotValue) => {
    // A ship whose price includes the sightseeing: that day's tickets, guide
    // and car come off, and staff are told (ship-covers.ts).
    if (slotId === 'cruise') {
      const { notes } = coverNewShips(days, days.map(d => (d.id === dayId ? { ...d, slots: d.slots.map(s => (s.slotId === slotId ? value : s)) } : d)), rates, shipCover, noteWords)
      if (notes.length) showToast('info', notes.join(' '))
    }
    setDays(prev => {
    const changed = prev.map(d => {
      if (d.id !== dayId) return d
      let updatedSlots = d.slots.map(s => s.slotId === slotId ? value : s)

      // Reactive meal adjustment: when accommodation changes, update meals based on board basis
      // (a child's price typed under the same hotel leaves the meals alone,
      // and so does another version of a quote: its meals are the main quote's)
      const hotelId = value.selectedItems[0]?.rateId
      const hotelBefore = d.slots.find(s => s.slotId === 'accommodation')?.selectedItems[0]?.rateId
      if (slotId === 'accommodation' && rates && hotelId !== hotelBefore && !config.variantOf) {
        const hotelRate = (rates as AllRates).accommodation.find((r: any) => r.id === hotelId)
        const boardBasis = ((hotelRate as any)?.board_basis || 'BB').toUpperCase()
        const cityLower = d.city?.toLowerCase()?.trim()

        // Determine which outside meals are needed
        let needsLunch = false
        let needsDinner = false
        switch (boardBasis) {
          case 'FB': case 'AI': break // All meals included
          case 'HB': needsLunch = true; break // Dinner included, need lunch
          case 'BB': case 'RO': default: needsLunch = true; needsDinner = true; break
        }

        // Find meal rates for this city
        const cityMeals = (rates as AllRates).meals.filter(
          (m: any) => m.city?.toLowerCase()?.trim() === cityLower
        )
        const lunch = cityMeals.find((m: any) => /lunch/i.test(m.category || m.name || ''))
        const dinner = cityMeals.find((m: any) => /dinner/i.test(m.category || m.name || ''))

        const mealItems: typeof value.selectedItems = []
        if (needsLunch && lunch) {
          mealItems.push({ rateId: lunch.id, name: lunch.name, rateEur: lunch.rateEur, rateNonEur: lunch.rateNonEur })
        }
        if (needsDinner && dinner) {
          mealItems.push({ rateId: dinner.id, name: dinner.name, rateEur: dinner.rateEur, rateNonEur: dinner.rateNonEur })
        }

        updatedSlots = updatedSlots.map(s =>
          s.slotId === 'meals' ? { ...s, selectedItems: mealItems } : s
        )
      }

      return { ...d, slots: updatedSlots }
    })
    const next = slotId === 'cruise' ? coverNewShips(prev, changed, rates, shipCover).days : changed
    // A meal, a car or a guide added or taken off brings or takes its tip.
    return slotId === 'tipping' || config.variantOf ? next : followTips(prev, next, rates, config.guideLanguage)
    })
  }

  // --- Clear All ---
  const handleClearAll = () => {
    setDays([])
    setBlockNotes({})
    startFresh()
    clearStorage(keys)
    setSaveMessage(null)
  }

  // --- Day blocks for a parsed itinerary ---
  // `settle` puts the trip's airport back on the days a block rebuilt.
  const matchParsedDaysToBlocks = async (text: string, parsed: GridDay[], pax: number, guideLanguage: string | null, settle: (days: GridDay[]) => { days: GridDay[]; notes: string[] } = d => ({ days: d, notes: [] })) => {
    if (!rates) return
    try {
      // The day's own words, when the text is split into D1 / Day 1 parts.
      const segments = preParseRawItinerary(text)
      const rawFor = (n: number) => (segments.length > 1 ? segments.find(s => s.dayNumber === n)?.rawContent ?? null : null)
      const res = await fetch('/api/day-blocks/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          days: parsed.map(d => ({ dayNumber: d.dayNumber, title: d.title, city: d.city, description: d.description, raw: rawFor(d.dayNumber) })),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) throw new Error(json?.error || msg('matching failed'))
      const matches: DayMatch[] = json.data.matches
      const byCode = new Map(blocks.map(b => [b.code, b]))
      const byNumber = new Map(parsed.map(d => [d.dayNumber, d]))
      const applied = new Map<string, GridDay>()
      const notes: Record<string, BlockNote> = {}
      const coveredNotes: string[] = []
      for (const m of matches) {
        const day = byNumber.get(m.dayNumber)
        if (!day) continue
        const block = m.code ? byCode.get(m.code) : undefined
        if (block && m.confidence === 'high') {
          const result = applyBlockToGridDay(day, block, ratesForNight(rates, config.startDate, day.dayNumber), pax, { guideLanguage })
          const covered = coverShipDays([result.day], rates, shipCover, undefined, noteWords)
          coveredNotes.push(...covered.notes)
          applied.set(day.id, covered.days[0])
          notes[day.id] = { kind: 'applied', code: block.code, by: m.by === 'shorthand' ? 'shorthand' : 'ai', toPick: result.toPick, reason: m.reason }
        } else if (block) {
          notes[day.id] = { kind: 'suggested', code: block.code, toPick: [], reason: m.reason }
        } else {
          notes[day.id] = { kind: 'unmatched', code: null, toPick: [], reason: m.reason }
        }
      }
      // Only the days still there: the operator may have edited meanwhile.
      if (applied.size > 0) {
        // A block rebuilds its day: the stay's hotel services again (stay-changes.ts).
        const sellsHotels = packageConfig(config.packageType).includes.accommodation
        setDays(prev => followTips(prev, fillStayServices(settle(prev.map(d => applied.get(d.id) ?? d)).days, rates, { tier: config.tier, sellsHotels }).days, rates, guideLanguage))
        const said = [...coveredNotes, ...settle(parsed.map(d => applied.get(d.id) ?? d)).notes]
        if (said.length) setParseNotes(prev => [...new Set([...prev, ...said])])
      }
      setBlockNotes(prev => ({ ...prev, ...notes }))
      const count = (k: BlockNote['kind']) => Object.values(notes).filter(n => n.kind === k).length
      const unmatched = count('unmatched'), suggested = count('suggested')
      showToast(unmatched || suggested ? 'warning' : 'success',
        t('Day blocks: {count} of {total} day(s) built from your blocks', { count: count('applied'), total: parsed.length }) +
        (suggested ? `, ${t('{count} to confirm', { count: suggested })}` : '') +
        (unmatched ? `, ${t('{count} with no block (check the AI\'s reading)', { count: unmatched })}` : ''))
    } catch (err) {
      console.error('Matching days to blocks:', err)
      showToast('info', t("Couldn't match the days to your day blocks — the days show the AI's reading."))
    }
  }

  // --- Parse Text via AI ---
  // A package change applies to the days already built: what the new
  // package does not sell is removed, after the operator agrees to it
  // (package-apply.ts). It only used to steer the next parse.
  const airport = airportChoice(config)
  const changePackageType = async (p: PackageType) => {
    const next = airportChoice({ ...config, packageType: p })
    const pkg = packageSold(p, next)
    if (days.length > 0) {
      const result = applyPackageToDays(days, pkg)
      // A full-day car with the airport in it becomes a day tour again.
      const gone = { pickup: airport.pickup && !next.pickup, dropoff: airport.dropoff && !next.dropoff }
      if (rates && (gone.pickup || gone.dropoff)) {
        const legs = (ds: GridDay[]) => ds.reduce((n, d) => n + airportLegs(d, rates), 0)
        const fitted = fitTripAirport(result.days, next, rates, config.pax, { only: gone, text: config.requestText ?? '' }, noteWords).days
        result.removed.airport += Math.max(0, legs(result.days) - legs(fitted))
        result.days = fitted
      }
      const what = describeRemoved(result.removed, noteWords)
      if (what) {
        const ok = await dialog.confirm({
          title: t('Switch to {name}?', { name: t(pkg.name) }),
          message: t('{name} does not include them, so {what} will be removed from this trip.', { name: t(pkg.name), what }),
          confirmText: t('Switch and remove'),
          cancelText: t('Keep the current package'),
          variant: 'warning',
        })
        if (!ok) return
        setDays(followTips(days, result.days, rates, config.guideLanguage))
      }
    }
    setConfig(prev => ({ ...prev, packageType: p }))
  }

  // Airport pick-up / drop-off ticked or unticked: priced on the first and the
  // last day at once (airport-legs.ts), and what changed is said.
  const changeAirport = (end: keyof AirportChoice, on: boolean) => {
    const next = { ...airport, [end]: on }
    setConfig(prev => ({ ...prev, ...(end === 'pickup' ? { airportPickup: on } : { airportDropoff: on }) }))
    if (!rates || days.length === 0) return
    const fitted = fitTripAirport(days, next, rates, config.pax, {
      only: { pickup: end === 'pickup', dropoff: end === 'dropoff' }, text: config.requestText ?? '',
    }, noteWords)
    setDays(followTips(days, fitted.days, rates, config.guideLanguage))
    const short = airportGaps(fitted.days, { pickup: end === 'pickup' && on, dropoff: end === 'dropoff' && on }, rates, noteWords).length > 0
    for (const n of fitted.notes) showToast(short ? 'warning' : 'success', n)
  }

  // The format's text names this tier's rates: when it asks for another
  // tier, that tier's list is fetched first, and the tier switch is not
  // treated as a change (its hotels are already the ones written).
  const readStructuredText = async (text: string) => {
    const header = readStructuredHeader(text)
    let list = rates as AllRates
    const tier = header.tier && header.tier !== config.tier ? header.tier : null
    if (tier) {
      const params = new URLSearchParams({ tier })
      const startDate = header.startDate ?? config.startDate
      if (startDate) params.set('date', startDate)
      const data = await fetch(`/api/pricing-grid/rates?${params}`).then(r => r.json()).catch(() => null)
      if (!data?.success) { showToast('error', t('Could not load your {tier} rates', { tier })); return }
      list = data.data
      prevTierRef.current = tier
    }
    const { days: read, unmatched } = parseStructuredItinerary(text, list, header.pax ?? config.pax, () => crypto.randomUUID(), noteWords)
    const covered = coverShipDays(read, list, shipCover, undefined, noteWords)
    setDays(priceNights(covered.days, list, header.startDate ?? config.startDate))
    setShowReadback(read.length > 0)
    const childrenNote = pastedChildrenNote(text, !!header.pax && !!config.childAges?.length, noteWords)
    setParseNotes([...(childrenNote ? [childrenNote] : []), ...unmatched, ...covered.notes, ...transportTypeWarnings(covered.days, list.route, noteWords)])
    setWrittenFrom({})
    setLibraryMissing([])
    setOfferWrite(read.length > 0)
    setConfig(prev => ({
      ...prev,
      ...(header.packageType && { packageType: header.packageType }),
      ...(header.airportPickup !== undefined && { airportPickup: header.airportPickup, airportDropoff: header.airportDropoff }),
      ...(tier && { tier }),
      ...(header.pax && { pax: header.pax, childAges: [] }),
      ...(header.startDate && { startDate: header.startDate }),
    }))
    setSaveMessage(tn(read.length, { one: 'Read from your itinerary format — {count} day, matched by name, no AI used', other: 'Read from your itinerary format — {count} days, matched by name, no AI used' }))
  }

  const formatTemplate = () => {
    return itineraryTemplate(rates, { packageName: packageConfig(config.packageType).name, airport, tier: config.tier, pax: config.pax, startDate: config.startDate })
  }

  const handleParseDays = async (text: string) => {
    try {
      setIsParsing(true)
      setSaveMessage(null)
      // Clear old data immediately so the loading indicator shows
      // and the user knows a fresh parse is starting
      setDays([])
      setBlockNotes({})
      setParseNotes([])
      setShowReadback(false)
      setConfig(prev => ({ ...prev, itineraryId: null, itineraryCode: null, variantOf: null, requestText: null, requestItems: [], tourTemplateId: null }))
      // Written in the agency's format: read here, by name, without the AI
      // (structured-itinerary.ts) — exact, instant, and free.
      if (rates && isStructuredItinerary(text)) {
        await readStructuredText(text)
        return
      }
      const res = await fetch('/api/pricing-grid/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, tier: config.tier, pax: config.pax, package_type: config.packageType, airport_pickup: config.airportPickup ?? null, airport_dropoff: config.airportDropoff ?? null, start_date: config.startDate || null, lang: language })
      })
      const data = await res.json()
      if (data.success && data.days) {
        const parsedPax = Number(data.metadata?.pax) > 0 ? Number(data.metadata.pax) : config.pax
        // The parser picks transport ROWS; the grid lists routes by vehicle —
        // linked here, at the vehicle for the party (parsed-transport.ts).
        const parsedDays: GridDay[] = rates
          ? linkParsedTransport(parsedDaysToGrid(data.days, () => crypto.randomUUID()), rates.route, parsedPax)
          : parsedDaysToGrid(data.days, () => crypto.randomUUID())
        // The parser's prices are its own derivation (a seasonal hotel came in
        // at 0); the grid's rate list is the authority (hydrate-rates.ts).
        let hydrated = rates ? hydrateDayRates(parsedDays, rates, 'all', config.startDate).days : parsedDays
        // One guide language for the trip: the one set in the header, else
        // the one most days came back with (guide-language.ts).
        const guideLanguage = rates ? (config.guideLanguage || majorityGuideLanguage(hydrated, rates.guide)) : null
        if (rates && guideLanguage) {
          hydrated = alignGuideLanguage(hydrated, rates.guide, guideLanguage).days
          if (!config.guideLanguage) setConfig(prev => ({ ...prev, guideLanguage }))
        }
        // Days aboard in Luxor and Aswan: the car the parse leaves off
        // (cruise-day-car.ts), each named for the operator to check.
        let carNotes: string[] = []
        if (rates) {
          // First what a ship's price already covers: such a day takes no car.
          const covered = coverShipDays(hydrated, rates, shipCover, undefined, noteWords)
          hydrated = covered.days
          // The car that covers the day's sights, not the one whose name read best.
          hydrated = carsBySights(hydrated, rates, parsedPax)
          const cars = fillCruiseDayCars(hydrated, rates, parsedPax, noteWords)
          hydrated = cars.days
          carNotes = [...covered.notes, ...cars.notes]
        }
        // The airport as the request has it. What it does not say is as the
        // trip was ticked; a single day starts and ends there only if said.
        const request = data.request as { items?: unknown; airport?: { pickup: boolean | null; dropoff: boolean | null }; startCity?: string | null; endCity?: string | null } | null
        const requestItems: RequestItem[] = cleanRequestItems(request?.items)
        const asked = request?.airport ?? { pickup: null, dropoff: null }
        const oneDay = hydrated.length === 1
        const pickup = asked.pickup ?? config.airportPickup ?? (oneDay ? false : null)
        const dropoff = asked.dropoff ?? config.airportDropoff ?? (oneDay ? false : null)
        const tripAirport = airportChoice({ packageType: config.packageType, airportPickup: pickup, airportDropoff: dropoff })
        const settle = (ds: GridDay[]) => {
          if (!rates) return { days: ds, notes: [] }
          const ends = fitTripAirport(ds, tripAirport, rates, parsedPax, {
            only: { pickup: asked.pickup === true, dropoff: asked.dropoff === true },
            text, pickupCity: request?.startCity, dropoffCity: request?.endCity,
          }, noteWords)
          const joined = joinDayAndAirport(ends.days, rates, parsedPax, text, noteWords)
          return { days: joined.days, notes: [...ends.notes, ...joined.notes] }
        }
        const settled = settle(hydrated)
        hydrated = settled.days
        const sellsHotels = packageConfig(config.packageType).includes.accommodation
        // Check-out and check-in assistance wherever the stay changes, read
        // from the nights (stay-changes.ts), not left to the AI's reading.
        const stays = fillStayServices(hydrated, rates, { tier: config.tier, sellsHotels }, noteWords)
        // Tips by the agency's own rule, not the AI's guess (day-tips.ts).
        hydrated = setTips(stays.days, rates, guideLanguage)
        const fitNote = oneDay && sellsHotels && !hydrated[0].slots.some(s => (s.slotId === 'accommodation' || s.slotId === 'cruise') && s.selectedItems.length > 0)
          ? [t('This is one day with no hotel, but the package is {name}. Day Trips fits it better: choose it above.', { name: t(packageConfig(config.packageType).name) })] : []
        setDays(hydrated)
        setShowReadback(hydrated.length > 0)
        const childrenNote = pastedChildrenNote(text, data.metadata?.pax != null && !!config.childAges?.length, noteWords)
        setParseNotes([
          ...(childrenNote ? [childrenNote] : []),
          ...(Array.isArray(data.notes) ? data.notes.map(String) : []),
          ...carNotes,
          ...settled.notes,
          ...(stays.added.length ? [t('Hotel services added where the stay changes: {list}.', { list: stays.added.join('; ') })] : []),
          ...fitNote,
          ...(rates ? transportTypeWarnings(hydrated, rates.route, noteWords) : []),
        ])
        // The parse wrote its own brief descriptions: offer the library's.
        setWrittenFrom({})
        setLibraryMissing([])
        setOfferWrite(hydrated.length > 0)
        // Which of the agency's day blocks is each day? The blocks then supply
        // the services (lib/day-blocks/match.ts); the AI's reading stays only
        // where no block fits, and is flagged.
        if (rates && blocks.length > 0) {
          void matchParsedDaysToBlocks(text, hydrated, data.metadata?.pax ?? config.pax, guideLanguage, settle)
        }
        // Show indicator if itinerary was AI-generated (not parsed from detailed text)
        if (data.generationMode === 'generated') {
          setSaveMessage(t('AI-suggested itinerary based on inquiry — review and adjust as needed'))
        }
        // Apply AI-extracted metadata to config (URL params take precedence)
        const meta = data.metadata
        setConfig(prev => ({
          ...prev,
          itineraryId: null,
          itineraryCode: null,
          requestText: text,
          tourTemplateId: null,
          requestItems,
          airportPickup: pickup,
          airportDropoff: dropoff,
          // "Driver only, no guide": the guide is switched off, not priced.
          ...(requestItems.some(i => i.kind === 'no_guide') && !requestItems.some(i => i.kind === 'guide') ? { withGuide: false } : {}),
          // Only apply metadata fields if they exist and the field isn't already set
          // A number of people, not who is a child: staff add the children.
          ...(meta?.pax != null && { pax: meta.pax, childAges: [] }),
          ...(meta?.startDate && { startDate: meta.startDate }),
          // Set from the nationality (below). "EU passports" without one is kept.
          ...(passportBasis(meta?.nationality) ? { passportByHand: false } : meta?.passport === 'eu' ? { passport: 'eu' as const, passportByHand: true, passportAssumed: false } : {}),
          ...(meta?.tourName && { tourName: meta.tourName }),
          ...(meta?.nationality && { nationality: meta.nationality }),
          // Client name: URL param takes precedence, then AI-extracted
          ...(meta?.clientName && !prev.clientName && { clientName: meta.clientName }),
          // The email and phone the AI found (asked for, then dropped here).
          // The office's own address never comes back from the parse, and is
          // filtered again at the save (own-address).
          ...(meta?.clientEmail && !prev.clientEmail && { clientEmail: String(meta.clientEmail).trim() }),
          ...(meta?.clientPhone && !prev.clientPhone && { clientPhone: String(meta.clientPhone).trim() }),
        }))
      } else {
        showToast('error', t(data.error || 'Failed to parse text'))
      }
    } catch (err) {
      console.error('Parse error:', err)
      showToast('error', t('Failed to parse text'))
    } finally {
      setIsParsing(false)
    }
  }

  // --- Load from Existing Itinerary (full restore) ---
  // `from`: the trip of a main quote, opened to make another version of it.
  // The changes are made and the trip is let go of, so Save makes the version's
  // own trip (or saves over the one it has) and never the main one.
  // Resolves to whether the trip was opened. Nothing on the page changes until
  // all of it is read (lib/fetch-trip): its details and days go in together.
  const handleLoadItinerary = async (itineraryId: string, from?: { group: QuoteGroup; ask: VariantAsk; levels: Level[] }): Promise<boolean> => {
    pricingPlanId.current = null
    pricingPlanOption.current = null
    // A save still running would put its trip's number on the one opened here.
    if (savingRef.current) {
      showToast('warning', t('Wait for the save to finish, then open the trip.'))
      return false
    }
    setOpening(true)
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the API's rows, as they were read before
      const { trip: itn, days: savedDays } = await fetchTrip<any, any>(itineraryId)

      const loadedDays: GridDay[] = savedDays.map((dayData: any, idx: number) => {
        // Reverse-map services to slots
        const services = dayData.services || []
        const slots = services.length > 0
          ? mapServicesToSlots(services, savedTravellers(itn).pax)
          : SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 }))

        return {
          id: crypto.randomUUID(),
          dayNumber: dayData.day_number || idx + 1,
          title: dayData.title || `Day ${idx + 1}`,
          city: dayData.city || '',
          description: dayData.description || '',
          isExpanded: false,
          slots,
          // Consolidation Phase B: restore the day-type preset + component
          // overrides so the rich gridCompleteness gate has its inputs.
          // Columns may be undefined for pre-migration rows — that's fine,
          // resolveComponents() falls back to DAY_TYPE_DEFAULTS[DEFAULT_DAY_TYPE].
          dayType: dayData.day_type ?? undefined,
          blockCode: dayData.block_code ?? null,
          overnight: dayData.overnight ?? undefined,
          hasSightseeing: dayData.has_sightseeing ?? undefined,
          airportArrival: dayData.airport_arrival ?? undefined,
          airportDeparture: dayData.airport_departure ?? undefined,
          hotelCheckIn: dayData.hotel_check_in ?? undefined,
          hotelCheckOut: dayData.hotel_check_out ?? undefined,
          intercity: dayData.intercity ?? undefined,
        }
      })
      // A saved line with no price (rate_eur defaults to 0) takes the rate
      // list's; priced lines keep the price they were saved at.
      let rateList = ratesRef.current
      let properties = nightProperties
      // Another version picks from the rates of the trip's own date: the page
      // may still have those of the trip before it.
      // Another start date: that date's rates, for every line.
      const start: string | null = from?.ask.start || itn.start_date || null
      if (from) {
        const params = new URLSearchParams({ tier: from.ask.level || itn.tier || 'standard' })
        if (start) params.set('date', start)
        const list = await fetch(`/api/pricing-grid/rates?${params}`).then(r => r.json())
        if (!list?.success) throw new Error(list?.error || msg('Could not load the rates'))
        rateList = list.data as AllRates
        if (Array.isArray(list.nightProperties)) properties = list.nightProperties
      }
      const otherDate = !!from?.ask.start && from.ask.start !== itn.start_date
      const ready = withOwnHotels(rateList ? hydrateDayRates(loadedDays, rateList, otherDate ? 'all' : 'missing', start).days : loadedDays, itn.own_hotels)
      const main = from?.group.main
      const allServices = (savedDays as Array<{ services?: Array<{ description?: string | null }> }>).flatMap(d => d.services || [])
      // (A day guide's meal carries the same tag, told apart: guide-meals.ts.)
      const throughout = allServices.some(sv => {
        const d = String(sv.description ?? '')
        return d.includes('[pricing-grid:throughout_guide]') && !d.includes(DAY_GUIDE_MEAL)
      })
      const made = from ? makeVariant(ready, from.ask, { ...variantRates(rateList), guideThroughout: throughout, startDate: start, properties, levels: from.levels }, itn.start_date ?? null, noteWords) : null
      if (main && made && !made.ok) {
        showToast('warning', `${main.number}: ${made.error}`)
        router.push(`/quotes/b2c/${main.id}`)
        return false
      }
      const variant = made?.ok ? made : null
      // The same differences as a version it has: that one is made again.
      const again = variant ? from!.group.variants.find(v => variantKey(v.choices) === variantKey(variant.choices)) : undefined

      setParseNotes([])
      // The itinerary's tier comes with its own hotels: not a change to swap for.
      // A version at another level is a trip of that tier, its hotels already moved.
      const tier = (variant && !from?.ask.hotels && from?.ask.level) || itn.tier || 'standard'
      prevTierRef.current = tier
      // Nor is its date a change: its lines keep the prices they were saved at.
      const opensOn = (variant && start) || itn.start_date
      if (opensOn) prevStartRef.current = opensOn

      // Update config from itinerary
      takesLateDefaults.current = false
      const markupRules = readMarkupRules(itn.markup_rules)
      setConfig(prev => ({
        ...prev,
        clientName: itn.client_name || '',
        clientEmail: itn.client_email || '',
        clientPhone: itn.client_phone || '',
        // Keep the itinerary's CRM client, so a re-save stays linked.
        clientId: itn.client_id || null,
        clientSource: null,
        tourName: itn.trip_name || '',
        // Children are travellers too: leaving them out priced the trip without them.
        ...savedTravellers(itn),
        childRules: cleanChildRules(itn.child_rules) ?? companyDefaultsRef.current?.childRules ?? null,
        tier,
        currency: itn.currency || 'EUR',
        startDate: itn.start_date || prev.startDate,
        clientType: itn.source?.startsWith('b2b') ? 'b2b' : 'b2c',
        // The itinerary's declared product decides what the gate requires.
        // Grid saves used to stamp every trip 'land-package' regardless, so
        // a stored value may be that stamp rather than a choice — it is
        // still the best information available, and new saves are honest.
        packageType: packageTypeOf(itn.package_type),
        airportPickup: itn.airport_pickup ?? null,
        airportDropoff: itn.airport_dropoff ?? null,
        // The request it was made from, with what staff marked as dealt with.
        requestText: itn.source_conversation ?? null,
        tourTemplateId: itn.tour_template_id ?? null,
        requestItems: cleanRequestItems(itn.request_checklist),
        partnerId: itn.partner_id || null,
        // The trip's own pricing settings, so a re-save prices it as it was
        // priced — reopening reset the margin, passport and nationality to
        // whatever the last trip had.
        // None recorded: the markup the rest of the app prices it at.
        // Priced by type: its general markup and the types', not the overall one.
        marginPercent: markupRules?.general ?? resolveItineraryMargin(itn.margin_percent),
        markupByType: markupRules?.byType ?? null,
        ...(itn.is_euro_passport != null ? { passport: itn.is_euro_passport ? 'eu' as const : 'non_eu' as const, passportByHand: true, passportAssumed: false } : {}),
        ...(itn.nationality ? { nationality: itn.nationality } : {}),
        itineraryId: itn.id,
        itineraryCode: itn.itinerary_code,
        serverUpdatedAt: itn.updated_at ?? null,
        // A saved trip's guides are its own; the language follows them
        // (guide-language.ts), not the last trip's choice.
        guideLanguage: '',
        variantOf: null,
        ...(variant && main ? {
          tourName: variantTripName(itn.trip_name || 'Tour', variant.choices),
          itineraryId: again?.itineraryId ?? null,
          itineraryCode: again?.itineraryCode ?? null,
          serverUpdatedAt: null,
          guideLanguage: variant.choices.guide?.language ?? '',
          ...(variant.choices.dates ? { startDate: variant.choices.dates.start } : {}),
          variantOf: { quoteId: main.id, number: main.number, fingerprint: from!.group.fingerprint, total: main.total, currency: main.currency, mainStart: itn.start_date ?? null, choices: variant.choices },
        } : {}),
      }))
      setSavedSellingTotal(variant ? again?.total ?? null : typeof itn.total_cost === 'number' ? itn.total_cost : Number(itn.total_cost) || null)
      setSavedQuoteId(null)
      setSavedQuoteNumber(null)
      // The guide as it was saved: a priced trip with no guide line was
      // saved with No Guide, and the throughout guide leaves its tagged
      // bed / meal / seat lines. Reopening reset both to the defaults.
      if (allServices.length > 0) {
        const hasGuide = loadedDays.some(d => d.slots.some(sl => sl.slotId === 'guide' && (sl.selectedItems.length > 0 || sl.customAmount > 0)))
        setConfig(prev => ({ ...prev, withGuide: hasGuide || throughout, guideMode: throughout ? 'throughout' : 'spot' }))
      }
      setDays(variant?.days ?? ready)
      if (variant) setParseNotes(variant.notes)
      setSaveMessage(variant && main ? t('{name}: check it, then save', { name: `${main.number}, ${nameOf(variant.choices)}` }) : t('Loaded {code}', { code: itn.itinerary_code }))
      return true
    } catch (err) {
      console.error('Load error:', err)
      showToast('error', t('The trip could not be opened, so nothing here was changed. Try again.'))
      return false
    } finally {
      setOpening(false)
    }
  }

  // Auto-load an itinerary passed via ?itinerary=<id> (e.g. from the itinerary
  // editor's "Price in Grid"). The grid is the single pricing surface, so the
  // editor redirects here instead of calling the retired calculate-pricing route.
  const hasLoadedItineraryParam = useRef(false)
  useEffect(() => {
    if (hasLoadedItineraryParam.current) return
    const itineraryParam = searchParams?.get('itinerary')
    if (!itineraryParam) return
    // The same trip this browser already has open (a reload): the draft
    // check below decides, so unsaved edits survive unless a newer save exists.
    if (itineraryParam === config.itineraryId) return
    hasLoadedItineraryParam.current = true
    handleLoadItinerary(itineraryParam)
    // The id stays in the address: a reload, or the same link on another
    // computer, opens the trip as saved (lib/device-draft).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // "Make another version" (?variant_of=<main quote>&guide=Spanish…, from the
  // quote's page). The address keeps it until the trip is open, as ?enquiry=
  // does. Waits for the rates: they bring the guides and the hotels' names.
  const openedVariant = useRef(false)
  useEffect(() => {
    const quoteId = searchParams?.get('variant_of')
    if (!quoteId || !rates || openedVariant.current) return
    openedVariant.current = true
    const ask = readVariantAsk(searchParams!)
    void (async () => {
      try {
        const res = await fetch(`/api/quotes/b2c/${quoteId}/variants`)
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json?.success) throw new Error(json?.error || msg('Could not read the quote'))
        const group = json.group as QuoteGroup
        if (!group.canMake || !group.main.itineraryId) throw new Error(t('{number} is closed, so another version cannot be made from it.', { number: group.main.number }))
        await handleLoadItinerary(group.main.itineraryId, { group, ask, levels: (json.levels ?? []) as Level[] })
      } catch (err) {
        showToast('error', t((err as Error).message || 'Could not read the quote'))
      } finally {
        window.history.replaceState(window.history.state, '', '/pricing-grid')
      }
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, rates])

  // This browser's draft against the saved trip and the signed-in user
  // (lib/device-draft): another person's draft is cleared, a newer save made
  // on another computer is opened, an unsaved quote is kept.
  const { user } = useAuth()
  // Viewers see no costs (docs: Tours & rates), so they get no cost sheet.
  const { isViewer } = useRole()
  const canSeeCosts = !isViewer
  // The version being made, with the start date as it is now (it may be changed here).
  const variantNow = config.variantOf ? withStart(config.variantOf.choices, config.startDate, config.variantOf.mainStart) : null
  // "Save to Google Drive" shows once an admin has connected the company's Drive.
  const [driveConnected, setDriveConnected] = useState(false)
  const [driveSheet, setDriveSheet] = useState<SavedSheet | null>(null)
  useEffect(() => {
    if (!canSeeCosts) return
    fetch('/api/google-drive').then(r => r.json()).then(j => setDriveConnected(!!j?.data?.connected)).catch(() => {})
  }, [canSeeCosts])
  // The link belongs to the trip it was made from.
  useEffect(() => { setDriveSheet(null) }, [config.itineraryId, config.clientName, config.tourName])
  const draftChecked = useRef(false)
  // The address as the page was opened: the hand-off effect clears it.
  // From the router, not window.location: arriving from another page, the
  // address bar can still show that page's address on the first render.
  const openedWith = useRef(searchParams?.toString() ?? '')
  useEffect(() => {
    if (draftChecked.current || !user) return
    draftChecked.current = true
    const claim = () => setConfig(prev => (prev.ownerId === user.id ? prev : { ...prev, ownerId: user.id }))
    // A hand-off, a client's "New booking" or a trip opened by link sets its
    // own state; it is this user's from here.
    const opened = new URLSearchParams(openedWith.current)
    const flows = ['handoff', 'conversation', 'clientId', 'type', 'enquiry', 'plan', 'variant_of'].some(k => opened.get(k))
    if (flows || hasLoadedItineraryParam.current) { claim(); return }

    const local = { itineraryId: config.itineraryId, serverUpdatedAt: config.serverUpdatedAt, ownerId: config.ownerId }
    const decide = (server: ServerTrip | undefined) => {
      const decision = draftDecision(local, user.id, server)
      if (decision === 'clear') {
        clearStorage(keys)
        setDays([])
        setSaveMessage(null)
        setSavedQuoteId(null)
        setSavedQuoteNumber(null)
        startFresh(prev => ({ currency: prev.currency, exchangeRate: prev.exchangeRate, ownerId: user.id }))
        window.history.replaceState(window.history.state, '', gridPath(null))
        return
      }
      if (decision === 'detach') {
        setSavedQuoteId(null)
        setSavedQuoteNumber(null)
        setConfig(prev => ({ ...prev, itineraryId: null, itineraryCode: null, serverUpdatedAt: null, variantOf: null }))
        showToast('warning', t('This itinerary was deleted. Your pricing is still here: saving makes a new itinerary.'))
      }
      if (decision === 'reload' && local.itineraryId) {
        hasLoadedItineraryParam.current = true
        void handleLoadItinerary(local.itineraryId).then(opened => { if (opened) showToast('info', t('Opened the latest saved version of this trip.')) })
      }
      claim()
    }
    if (!local.itineraryId) { decide(undefined); return }
    fetch(`/api/itineraries/${local.itineraryId}`)
      .then(async r => {
        if (r.status === 404 || r.status === 403) return decide(null)
        const j = r.ok ? await r.json().catch(() => null) : null
        decide(j?.success && j.data ? { updated_at: j.data.updated_at ?? null } : undefined)
      })
      .catch(() => decide(undefined))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // The address follows the open trip: a saved one carries its id, so a
  // reload or the link on another computer opens it (lib/device-draft).
  useEffect(() => {
    const want = gridPath(config.itineraryId)
    if (window.location.pathname + window.location.search === want) return
    // Only a bare grid address or one naming a trip is ours to change; a
    // hand-off's parameters are read and cleared by their own effect.
    const params = new URLSearchParams(window.location.search)
    if ([...params.keys()].some(k => k !== 'itinerary')) return
    window.history.replaceState(window.history.state, '', want)
  }, [config.itineraryId])

  // --- Save to Database ---
  const handleSave = async () => {
    if (days.length === 0) {
      showToast('error', t('No days to save. Parse or add days first.'))
      return
    }

    // A night of the package with no hotel or cruise priced: the price leaves
    // it out. Asked, not refused — the operator may mean it (grid-completeness).
    const bareNights = nightsWithoutStay(days, config)
    if (bareNights.length > 0 && !(await dialog.confirm({
      title: t('Nights with no hotel or cruise'),
      message: tn(bareNights.length, {
        one: '{days} is a night of this package with no hotel or cruise priced, so the price leaves it out. Pick the hotel or ship on that day, or save anyway?',
        other: '{days} are nights of this package with no hotel or cruise priced, so the price leaves them out. Pick the hotel or ship on those days, or save anyway?',
      }, { days: dayList(bareNights, noteWords) }),
      confirmText: t('Save anyway'),
    }))) return

    // Asked for by the customer, or ticked above, and not in the price.
    const missing = [
      ...openItems(checkedRequest).map(i => `${i.label}${i.why ? ` (${t(i.why)})` : ''}`),
      ...(openItems(checkedRequest).some(i => i.kind === 'airport_pickup' || i.kind === 'airport_dropoff') ? [] : airportGaps(days, airport, rates, noteWords)),
    ]
    if (missing.length > 0 && !(await dialog.confirm({
      title: t('Not in the price yet'),
      message: tn(missing.length, {
        one: 'This is asked for, but not in the quote: {list}. Add it, or save anyway?',
        other: 'These are asked for, but not in the quote: {list}. Add them, or save anyway?',
      }, { list: missing.join('; ') }),
      confirmText: t('Save anyway'),
    }))) return

    if (nightMismatches.length > 0 && !(await dialog.confirm({
      title: t('The text names another hotel or ship'),
      message: `${nightMismatches.map(m => mismatchLine(m, noteWords)).join(' ')} ${t('The client reads both in the PDF. Save anyway?')}`,
      confirmText: t('Save anyway'),
    }))) return

    if (directionMismatches.length > 0 && !(await dialog.confirm({
      title: t('The text sails the other way'),
      message: `${directionMismatches.map(m => directionLine(m, noteWords)).join(' ')} ${t('The client reads the text in the PDF. Save anyway?')}`,
      confirmText: t('Save anyway'),
    }))) return

    // A version that is not what its name says on some days (a guide who does
    // not speak the language, a hotel of another level): kept only if staff say
    // so. The save refuses it otherwise.
    const choicesNow = config.variantOf ? currentChoices(config.variantOf.choices, days, variantRates(rates), config.withGuide) : null
    const noLevel = choicesNow && levelMissing(choicesNow, days, noteWords)
    if (noLevel) { showToast('warning', noLevel); return }
    const exceptions = choicesNow ? notAsNamed(choicesNow, noteWords) : []
    if (exceptions.length > 0 && !(await dialog.confirm({
      title: t('Not everything is {name}', { name: nameOf(choicesNow!) }),
      message: `${exceptions.map(e => e.text).join(' ')} ${exceptions.length === 1 && exceptions[0].days.length === 1 ? t('Choose another, or keep this one? The quote will tell the customer.') : t('Choose another, or keep these? The quote will tell the customer.')}`,
      confirmText: t('Keep and save'),
    }))) return
    const keptDays = Object.fromEntries(exceptions.map(e => [e.what, e.days]))

    // Not while another trip is being opened: its days are about to replace these.
    if (openingRef.current || savingRef.current) return

    try {
      setIsSaving(true)
      setSaveMessage(null)

      const send = (as: typeof config, extra: Record<string, unknown> = {}) => fetch('/api/pricing-grid/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The picks only: the save prices them from the rates as they are now
        // and works out the totals and the throughout guide itself.
        body: JSON.stringify({ config: { ...as, keptDays }, days, requestChecklist: checkedRequest, lang: language, ...extra })
      }).then(r => r.json())

      let data = await send(config)
      // Said yes to changing a quote the partner has: the B2B quote is made next.
      let updateSent = false
      // A new trip, with this one left as it is.
      const apart = { ...config, itineraryId: null, itineraryCode: null, serverUpdatedAt: null, variantOf: null }
      if (!data.success && data.reason === 'booked') {
        if (!(await dialog.confirm({
          title: t('{number} is booked', { number: data.number }),
          message: t('The booking keeps the costs it was made with, so this trip cannot be saved over. Save your changes as a new trip with its own quote?'),
          confirmText: t('Save as a new trip'),
        }))) return
        setSavedQuoteId(null)
        setSavedQuoteNumber(null)
        data = await send(apart)
      } else if (!data.success && data.reason === 'sent') {
        const answer = await dialog.choose({
          title: t('{number} was already sent', { number: data.number }),
          message: config.clientType === 'b2b'
            ? t('Make a new quote and leave the one the partner has as it is, or change theirs?')
            : `${t('Make a new quote and leave the one the customer has as it is, or change theirs?')} ${t('If you change it, the customer sees the new price on the same link.')}`,
          confirmText: t('Make a new quote'),
          otherText: t('Change {number}', { number: data.number }),
        })
        if (!answer) return
        updateSent = answer === 'other'
        if (updateSent) data = await send(config, { updateSent })
        else {
          setSavedQuoteId(null)
          setSavedQuoteNumber(null)
          data = await send(apart, config.clientType === 'b2b' ? {} : { newVersionOf: data.quoteId })
        }
      }
      // Deleted while it was open here: the work is kept, as a new trip.
      if (!data.success && data.tripGone) {
        if (!(await dialog.confirm({
          title: t('This itinerary was deleted'),
          message: t('{code} no longer exists, so it cannot be updated. Your pricing is still here. Save it as a new itinerary?', { code: config.itineraryCode ?? t('The itinerary') }),
          confirmText: t('Save as new'),
        }))) return
        setSavedQuoteId(null)
        setSavedQuoteNumber(null)
        data = await send({ ...config, itineraryId: null, itineraryCode: null, serverUpdatedAt: null })
      }

      if (data.success) {
        // What the save changed: an office address offered as the client's
        // was dropped; a rate changed since it was picked was saved at
        // today's figure; a line with no current rate kept its price.
        if (Array.isArray(data.warnings)) for (const w of data.warnings as string[]) showToast('error', t(w))
        // Priced from a trip plan: the plan now shows "Priced" and links here.
        const fromPlan = pricingPlanId.current
        const fromOption = pricingPlanOption.current
        if (fromPlan && data.itineraryId) {
          pricingPlanId.current = null
          pricingPlanOption.current = null
          fetch(`/api/trip-plans/${fromPlan}/priced`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ itinerary_id: data.itineraryId, option: fromOption }) })
            .then(r => (r.ok ? null : showToast('warning', t('Saved, but the trip plan could not be marked as priced.'))))
            .catch(() => {})
        }
        setConfig(prev => ({
          ...prev,
          itineraryId: data.itineraryId,
          itineraryCode: data.itineraryCode,
          clientId: data.clientId ?? prev.clientId,
          // Linked now: from here it is a trip like any other.
          ...(data.quoteId ? { variantOf: null } : {}),
          ...(data.clientEmailDropped ? { clientEmail: '' } : {}),
        }))
        // The trip was saved at today's rates: show them, so the grid's total
        // is the one stored.
        if (data.repricedLines > 0) fetchRates(config.tier, config.startDate, 'all')
        if (typeof data.sellingTotal === 'number') setSavedSellingTotal(data.sellingTotal)
        // When the server last saved it, so another computer's later save is
        // noticed here (lib/device-draft).
        fetch(`/api/itineraries/${data.itineraryId}`)
          .then(r => (r.ok ? r.json() : null))
          .then(j => { if (j?.success && j.data?.updated_at) setConfig(prev => prev.itineraryId === data.itineraryId ? { ...prev, serverUpdatedAt: j.data.updated_at } : prev) })
          .catch(() => {})

        // For B2B: create quote + template, then redirect to /tours/manage
        if (config.clientType === 'b2b') {
          try {
            // Step 1: Create B2B quote
            const quoteRes = await fetch('/api/b2b/quote-from-itinerary', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                itinerary_id: data.itineraryId,
                partner_id: config.partnerId || undefined,
                margin_percent: config.marginPercent,
                is_eur_passport: config.passport === 'eu',
                language: 'English',
                // Stored via B1's columns, non-default only.
                guide_mode: config.guideMode === 'throughout' ? 'throughout' : undefined,
                // The partner price list (b2b-rate-sheet.ts) is worked out by
                // the route from these picks, priced from today's rates.
                grid: { days, config },
                ...(updateSent ? { update_sent: true } : {}),
              })
            })
            const quoteData = await quoteRes.json()
            // Incomplete pricing is refused, not saved with holes (harness:
            // deliverable only when complete). Say what is missing and stop.
            if (!quoteData.success) {
              const holes: { message: string }[] = quoteData.holes || []
              setSavedQuoteId(null)
              setSavedQuoteNumber(null)
              setSaveMessage(
                t('Saved as {code} — B2B quote not created: {reason}', { code: data.itineraryCode, reason: t(quoteData.error || 'pricing failed') }) +
                (holes.length ? `\n• ${holes.map(h => t(h.message)).join('\n• ')}` : ''),
                true,
              )
              return
            }
            const quoteId = quoteData.data?.id || quoteData.id
            const quoteNum = quoteData.data?.quote_number || quoteData.quote_number
            if (quoteId) {
              setSavedQuoteId(quoteId)
              setSavedQuoteNumber(quoteNum || null)
            }

            // Step 2: Create tour template from itinerary
            const templateRes = await fetch('/api/b2b/create-template-from-itinerary', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                itinerary_id: data.itineraryId,
                tier: config.tier || 'standard',
              })
            })
            const templateData = await templateRes.json()

            if (templateData.success && templateData.data?.variation_id) {
              const saved = { code: data.itineraryCode, quote: quoteNum || '' }
              setSaveMessage(quoteData.data?.action === 'updated'
                ? t('Saved as {code} + B2B Quote updated {quote} — Redirecting to B2B Calculator...', saved)
                : t('Saved as {code} + B2B Quote {quote} — Redirecting to B2B Calculator...', saved))
              // Redirect to B2B calculator which has full Plus 0/Plus 1 pricing table
              setTimeout(() => {
                // On the quote just saved: the calculator's Save reprices it.
                router.push(`/b2b/calculator/${templateData.data.variation_id}${quoteId ? `?quote=${quoteId}` : ''}`)
              }, 1000)
            } else {
              setSaveMessage(t('Saved as {code} + B2B Quote {quote} (template creation: {reason})', { code: data.itineraryCode, quote: quoteNum || '', reason: t(templateData.error || 'failed') }))
            }
          } catch (quoteErr) {
            console.error('B2B quote/template creation error:', quoteErr)
            setSaveMessage(t('Saved as {code} (B2B processing failed)', { code: data.itineraryCode }))
          }
        } else {
          // B2C: the save repriced the itinerary's open quote, or created one.
          setSavedQuoteId(data.quoteId ?? null)
          setSavedQuoteNumber(data.quoteNumber ?? null)
          const shown = (n: number) => gridPrice(convertAmount(n, config.exchangeRate), config.currency)
          const sale = data.sale ? ` · ${t('“{name}” takes {amount} off', { name: data.sale.name, amount: shown(data.sale.discount) })}` : ''
          if (data.quoteAction === 'updated') {
            const before = typeof data.previousSellingTotal === 'number' ? data.previousSellingTotal : null
            setSaveMessage(
              t('Saved {code} · quote {quote} repriced', { code: data.itineraryCode, quote: data.quoteNumber }) +
              (before !== null && Math.abs(before - data.sellingTotal) >= 0.01 ? `: ${shown(before)} → ${shown(data.sellingTotal)}` : ` (${t('price unchanged')})`) + sale
            )
          } else if (data.quoteAction === 'created') {
            setSaveMessage(`${t('Saved as {code} + quote {quote}', { code: data.itineraryCode, quote: data.quoteNumber })}${sale}`)
          } else {
            setSaveMessage(t('Saved as {code}', { code: data.itineraryCode }))
          }
        }
      } else {
        showToast('error', t('Save failed: {reason}', { reason: t(String(data.error)) }))
      }
    } catch (err: any) {
      console.error('Save error:', err)
      showToast('error', t('Failed to save itinerary: {reason}', { reason: t(err?.message || 'Network error') }))
    } finally {
      setIsSaving(false)
    }
  }

  // --- Calculate Totals ---
  // Throughout guide (B-item 3): pure grid math from what the slots hold —
  // the option payloads carry the guide rates, nothing is fetched here.
  const throughoutGuide = computeThroughoutGuideExtras(
    days,
    config,
    buildGuideRateIndex(rates ?? {}, { days, startDate: config.startDate })
  )
  const totals: GridTotals = days.length > 0
    ? calculateGrandTotals(days, config, { throughoutGroupExtraEur: throughoutGuide.totalEur })
    : { costPerPerson: 0, totalCost: 0, marginAmount: 0, sellingPricePerPerson: 0, sellingPriceTotal: 0 }

  // EU or non-EU follows the nationality; not known, the dearer of the two
  // (owner, 2026-12-27). A saved trip, or one set by hand, keeps its own.
  const passportNow = (() => {
    if (config.passportByHand || config.itineraryId) return null
    const known = passportBasis(config.nationality)
    if (known) return { passport: known, assumed: false }
    const totalOn = (passport: 'eu' | 'non_eu') => {
      const c = { ...config, passport }
      return days.length ? calculateGrandTotals(days, c, { throughoutGroupExtraEur: computeThroughoutGuideExtras(days, c, buildGuideRateIndex(rates ?? {}, { days, startDate: config.startDate })).totalEur }).totalCost : 0
    }
    const eu = totalOn('eu'), nonEu = totalOn('non_eu')
    return { passport: higherBasis(eu, nonEu), assumed: Math.abs(eu - nonEu) > 0.005 }
  })()
  const wantPassport = passportNow?.passport, wantAssumed = passportNow?.assumed
  useEffect(() => {
    if (!wantPassport) return
    setConfig(prev => (prev.passport === wantPassport && Boolean(prev.passportAssumed) === wantAssumed ? prev : { ...prev, passport: wantPassport, passportAssumed: wantAssumed }))
  }, [wantPassport, wantAssumed])

  // The trip's net costs as an Excel file (docs/plans/COST-EXPORT.md): made
  // in the browser from what is on screen; the code loads only on click.
  const makeCostSheet = async () => {
    const [{ buildCostSheet, costSheetFileName }, { costSheetWorkbook }, { gridSheetCosts }] = await Promise.all([
      import('./lib/cost-sheet'), import('./lib/cost-sheet-xlsx'), import('./lib/b2b-rate-sheet'),
    ])
    const sizes = config.clientType === 'b2b'
      ? gridSheetCosts(
          days, config, buildTransportTierIndex((rates?.route ?? []) as RateOption[]),
          { groupExtraEur: throughoutGuide.totalEur },
          config.markupByType ? { general: config.marginPercent, byType: config.markupByType } : null,
        )
      : null
    const sheet = buildCostSheet({ days, config, totals, throughoutGroupExtraEur: throughoutGuide.totalEur, quoteNumber: savedQuoteNumber, sizes })
    return { sheet, blob: await costSheetWorkbook(sheet), fileName: costSheetFileName(sheet.tripName) }
  }
  const downloadCosts = async () => {
    try {
      const { blob, fileName } = await makeCostSheet()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      console.error('Cost sheet download failed', err)
      showToast('error', t('The cost sheet could not be made. Please try again.'))
    }
  }
  // The same file, kept in the company's Google Drive as a Google Sheet
  // (docs/plans/GOOGLE-DRIVE.md). Each save adds a new sheet.
  const saveCostsToDrive = async () => {
    setDriveSheet(null)
    try {
      const { sheet, blob, fileName } = await makeCostSheet()
      const form = new FormData()
      form.set('file', blob, fileName)
      form.set('tripName', sheet.tripName)
      form.set('clientName', sheet.clientName)
      form.set('startDate', sheet.startDate ?? '')
      form.set('itineraryId', config.itineraryId ?? '')
      const res = await fetch('/api/google-drive/cost-sheet', { method: 'POST', body: form })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        showToast('error', t(json?.error || 'The sheet was not saved to Google Drive. Please try again.'))
        return
      }
      // What was on screen when the sheet was made, not what it became meanwhile.
      setDriveSheet(savedSheet(json.data.url, days, config, totals))
      showToast('success', t('Saved to Google Drive.'))
    } catch (err) {
      console.error('Saving the cost sheet to Google Drive failed', err)
      showToast('error', t('The sheet was not saved to Google Drive. Please try again.'))
    }
  }

  // --- Render ---
  if (loading && !rates) {
    return (
      <div className="max-w-7xl mx-auto p-6">
        <div className="text-center py-20 text-gray-500">{t('Loading rates...')}</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-8 bg-gray-50 min-h-screen">
      {/* Not sticky: the price is always in the bottom bar, and the day tabs stick here instead (they slid under this one). Above both (z-20), which its markup list opens over */}
      <div className="relative z-[25] pt-4 pb-3">
        <GridHeader config={config} onChange={changeConfig} totals={totals} guideLanguages={guideLanguageList} companyDefaults={companyDefaults} />
      </div>

      {/* Client Info */}
      <ClientInfoBar config={config} onChange={setConfig} />

      {/* Input Panel */}
      <InputPanel
        onParseDays={handleParseDays}
        onPlanFirst={planFirst}
        formatTemplate={rates ? formatTemplate : undefined}
        namesList={rates ? () => namesList(rates) : undefined}
        onAddDay={addDay}
        blocks={rates ? blocks : []}
        onAddDayFromBlock={addDayFromBlock}
        onLoadItinerary={id => handleLoadItinerary(id)}
        isBusy={isOpening || isSaving}
        packageType={packageTypeOf(config.packageType)}
        airport={airport}
        onAirportChange={changeAirport}
        onPackageTypeChange={changePackageType}
        onClearAll={handleClearAll}
        isParsing={isParsing}
        hasDays={days.length > 0}
      />

      {/* Days Grid */}
      {isOpening ? (
        <div role="status" className="flex items-center justify-center gap-2 py-24 border border-gray-200 rounded-xl bg-white text-sm text-gray-600">
          <Loader2 className="w-4 h-4 animate-spin" /> {t('Opening the trip…')}
        </div>
      ) : days.length === 0 ? (
        isParsing ? (
          <div className="text-center py-24 border-2 border-dashed border-green-200 rounded-xl bg-white">
            <div className="inline-flex items-center justify-center w-16 h-16 mb-4 rounded-full bg-green-50">
              <svg className="w-8 h-8 text-green-600 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
            <p className="text-base font-semibold text-gray-700 mb-1">{t('Building your itinerary...')}</p>
            <p className="text-sm text-gray-500 mb-4">{t('Matching services to rates and filling in details')}</p>
            <div className="flex items-center justify-center gap-1.5">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-green-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        ) : (
          <div className="text-center py-24 text-gray-400 border-2 border-dashed border-gray-200 rounded-xl bg-white">
            {/* The plus was a decorative <div> — clicking it did nothing, so the
                "add days manually" hint pointed at a dead control. It is now the
                same addDay action as the toolbar button. */}
            <button
              type="button"
              onClick={addDay}
              className="inline-flex items-center justify-center w-14 h-14 mb-3 rounded-full border-2 border-dashed border-gray-300 text-gray-400 hover:border-green-400 hover:text-green-600 hover:bg-green-50 transition-colors"
              aria-label={t('Add a day')}
            >
              <svg className="w-7 h-7" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <p className="text-base mb-1 font-medium text-gray-500">{t('No days yet')}</p>
            <p className="text-sm text-gray-400">{t('Add a day, paste text, or load an itinerary')}</p>
          </div>
        )
      ) : (
        <>
          {/* Toolbar */}
          <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm text-gray-600">
              <span className="font-semibold text-gray-900">{tn(days.length, { one: '{count} day', other: '{count} days' })}</span>
              {' · '}{partyOf(config)}{' · '}<span className="capitalize">{language === 'en' ? config.tier : <VocabLabel kind="tier" value={config.tier} />}</span>
              {config.itineraryCode && <>{' · '}{config.itineraryCode}</>}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => writeDescriptions('fill')}
                disabled={writing !== null}
                title={t('Write the days that have no description, from your Content Library and Writing Rules')}
                className="rounded-md px-2.5 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                {writing === 'all' ? t('Writing…') : t('Write descriptions')}
              </button>
              <button type="button" onClick={days.every(d => d.isExpanded) ? collapseAll : expandAll} className="rounded-md px-2.5 py-1 text-sm font-medium text-gray-700 hover:bg-gray-100">
                {days.every(d => d.isExpanded) ? t('Close all days') : t('Open all days')}
              </button>
            </div>
          </div>

          {offerWrite && (
            <div className="mb-2 flex items-center justify-between gap-3 px-3 py-2 text-xs bg-[#556B2F]/5 border border-[#556B2F]/20 rounded-lg">
              <span className="text-gray-700">
                {t('The days have the parser\'s brief descriptions. Write them from your Content Library, in your house style?')}
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => writeDescriptions('rewrite', days.map(d => d.dayNumber))}
                  className="px-2.5 py-1 font-medium text-white bg-[#556B2F] rounded-md hover:bg-[#465a26]">
                  {t('Write descriptions')}
                </button>
                <button type="button" onClick={() => setOfferWrite(false)} className="text-gray-500 hover:underline">{t('Not now')}</button>
              </span>
            </div>
          )}
          {config.variantOf && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-[#556B2F]/5 border border-[#556B2F]/20 rounded-lg text-gray-800">
              <span className="font-medium">{t('Another version of')} <Link href={`/quotes/b2c/${config.variantOf.quoteId}`} className="underline">{config.variantOf.number}</Link>: {variantNow ? `${nameOf(variantNow)}.` : t('the same start date, and nothing else different. Choose another date before you save.')}</span>{' '}
              {t('The main quote is {price}. Nothing is saved or sent yet.', { price: money(config.variantOf.total, config.variantOf.currency) })}
            </div>
          )}
          {!config.variantOf && days.some(d => d.ownHotel) && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-[#556B2F]/5 border border-[#556B2F]/20 rounded-lg text-gray-800">
              <span className="font-medium">{t('Without hotels: the customer books their own.')}</span>{' '}
              {t('To put a night back in the price, pick its hotel on that day.')}
            </div>
          )}
          {(checkedRequest.length > 0 || config.requestText) && (
            <RequestChecklist
              items={checkedRequest}
              text={config.requestText ?? null}
              onDone={(index, done) => setConfig(prev => ({
                ...prev,
                requestItems: (prev.requestItems ?? []).map((it, i) => (i === index ? { ...it, done } : it)),
              }))}
            />
          )}
          {parseNotes.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
              <p className="font-medium mb-1">{t('Check before pricing')}</p>
              <ul className="space-y-0.5 list-disc pl-4">
                {parseNotes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </div>
          )}
          {nightMismatches.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
              <div className="flex items-center justify-between gap-3 mb-1">
                <p className="font-medium">{t('The text names a hotel or ship that is not the one priced')}</p>
                {nightMismatches.length > 1 && (
                  <button type="button" onClick={() => fixNightNames()}
                    className="shrink-0 px-2.5 py-1 font-medium text-white bg-[#556B2F] rounded-md hover:bg-[#465a26]">
                    {t('Use the priced names')}
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {nightMismatches.map(m => (
                  <li key={`${m.dayNumber}-${m.kind}-${m.named}`} className="flex items-center justify-between gap-3">
                    <span>{mismatchLine(m, noteWords)}</span>
                    <button type="button" onClick={() => fixNightNames([m.dayNumber])}
                      className="shrink-0 text-[#556B2F] font-medium hover:underline">
                      {t('Write {name} in the text', { name: m.priced })}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {stays.gaps.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
              <p className="font-medium mb-1">{t('No price for these nights')}</p>
              <ul className="space-y-1">
                {stays.gaps.map(g => (
                  <li key={g.name}>{dayList(g.days, noteWords)}: {t('{name} has no price period for {dates}. Add one in Rates, or choose another. The quote cannot be sent without it.', { name: g.name, dates: g.dates.map(d => (language === 'en' ? d : longDay(d))).join(', ') })}</li>
                ))}
              </ul>
            </div>
          )}
          {outOfDate.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
              <p className="font-medium mb-1">{t('Prices used outside their dates')}</p>
              <ul className="space-y-1">
                {outOfDate.map((e, i) => <li key={`${e.dayNumber}-${e.name}-${i}`}>{t('Day {n}', { n: e.dayNumber })}: {e.name}, {e.note}</li>)}
              </ul>
              <p className="mt-1">{t('They are still used. You will be asked to confirm them once before the quote goes out.')}</p>
            </div>
          )}
          {stays.crossing.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg text-gray-800">
              <p className="font-medium mb-1">{t('Stays with two prices: each night is priced at its own date')}</p>
              <ul className="space-y-1">
                {stays.crossing.map(c => (
                  <li key={`${c.name}-${c.parts[0].days[0]}`}>{c.name}. {c.parts.map(p => partText(p, n => money(convertAmount(n, config.exchangeRate), config.currency), noteWords)).join('; ')}, {t('per person')}</li>
                ))}
              </ul>
            </div>
          )}
          {directionMismatches.length > 0 && (
            <div role="status" className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
              <p className="font-medium mb-1">{t('The text sails the other way than the priced cruise')}</p>
              <ul className="space-y-1">
                {directionMismatches.map(m => (
                  <li key={`${m.dayNumber}-${m.kind}-${m.said}`}>{directionLine(m, noteWords)}</li>
                ))}
              </ul>
            </div>
          )}
          {showReadback && readback.length > 0 && (
            <details open className="mb-2 px-3 py-2 text-xs bg-white border border-gray-200 rounded-lg text-gray-800">
              <summary className="cursor-pointer font-medium select-none">
                {t('What I understood — check each day before pricing')}
              </summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {readback.map(d => (
                  <div key={d.title}>
                    <p className="font-semibold text-gray-900">{d.title}</p>
                    <ul className="text-gray-700">
                      {d.lines.map((l, i) => <li key={i}>{l}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  className="font-medium text-[#556B2F] hover:underline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(readbackText(days, { packageName: packageConfig(config.packageType).name, airport, tier: config.tier, pax: config.pax, startDate: config.startDate, withGuide: config.withGuide }))
                      .then(() => showToast('success', t('Copied')), () => showToast('error', t('Could not copy')))
                  }}
                >
                  {t('Copy as text')}
                </button>
                <button type="button" onClick={() => setShowReadback(false)} className="text-gray-500 hover:underline">{t('Hide')}</button>
              </div>
            </details>
          )}
          {libraryMissing.length > 0 && (
            <details className="mb-2 px-3 py-2 text-xs bg-amber-50 border border-amber-200 rounded-lg">
              <summary className="cursor-pointer text-amber-900 font-medium">
                {tn(libraryMissing.length, {
                  one: '{count} item not in your Content Library — the text for it is general',
                  other: '{count} items not in your Content Library — the text for them is general',
                })}
              </summary>
              <ul className="mt-1.5 space-y-0.5 text-amber-800">
                {libraryMissing.map((m, i) => (
                  <li key={`${m.dayNumber}-${m.kind}-${i}`}>{t('Day {n}', { n: m.dayNumber })}: {m.name} <span className="text-amber-600">({t(LIBRARY_KIND[m.kind] ?? m.kind)})</span></li>
                ))}
              </ul>
              <Link href="/settings/content-library" className="inline-block mt-1.5 text-amber-900 underline">{t('Add them in the Content Library')}</Link>
            </details>
          )}

          {/* Day bar: every day at a glance, one click to jump to it */}
          <div className="sticky top-0 z-20 -mx-1 mb-3 px-1 py-2 bg-gray-50/95 backdrop-blur border-b border-gray-200">
            <div className="flex gap-1.5 overflow-x-auto">
              {days.map(day => {
                const perPerson = calculateDay(day, config).dailyPerPerson
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => jumpToDay(day.id)}
                    className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full border transition-colors ${
                      day.isExpanded
                        ? 'bg-primary-100 text-primary-800 border-primary-300'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                    title={!day.title || (language !== 'en' && day.title === `Day ${day.dayNumber}`) ? t('Day {n}', { n: day.dayNumber }) : day.title}
                  >
                    <span className="font-semibold">{t('Day {n}', { n: day.dayNumber })}</span>
                    {day.city && <span className="opacity-80">{day.city}</span>}
                    <span className="tabular-nums opacity-80">
                      {shortPrice(convertAmount(perPerson, config.exchangeRate), config.currency)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Day Cards */}
          <div className="space-y-4">
            {days.map(day => (
              <DayRow
                key={day.id}
                day={day}
                allDays={days}
                config={config}
                rates={rates || {} as AllRates}
                onToggleExpand={() => toggleExpand(day.id)}
                onUpdateSlot={(slotId, value) => updateSlot(day.id, slotId, value)}
                onUpdateDay={(partial) => updateDay(day.id, partial)}
                onRemoveDay={() => removeDay(day.id)}
                onApplyToAllDays={applySlotToAllDays}
                blocks={rates ? blocks : []}
                onApplyBlock={(block) => applyBlockToDay(day.id, block)}
                blockNote={blockNotes[day.id]}
                onDismissBlockNote={() => setBlockNotes(prev => { const next = { ...prev }; delete next[day.id]; return next })}
                onSaveAsBlock={canWriteBlocks ? () => setSavingBlockDayId(day.id) : undefined}
                onRewriteDescription={() => rewriteDay(day)}
                rewriting={writing === day.dayNumber || writing === 'all'}
                writtenFrom={writtenFrom[day.dayNumber]}
                drive={drives.find(dr => dr.day_number === day.dayNumber)}
              />
            ))}
          </div>

          {/* Save a day to the catalog as a new block */}
          {(() => {
            const idx = savingBlockDayId ? days.findIndex(d => d.id === savingBlockDayId) : -1
            if (idx < 0) return null
            const target = days[idx]
            return (
              <SaveAsBlockDialog
                key={target.id}
                day={target}
                nextDay={days[idx + 1] ?? null}
                takenCodes={blocks.map(b => b.code)}
                onClose={() => setSavingBlockDayId(null)}
                onSaved={(block) => blockSaved(target.id, block)}
              />
            )
          })()}

          {/* Grand Summary + Save */}
          <GridSummary
            totals={totals}
            config={config}
            unpricedGuideBedDays={config.guideMode === 'throughout' ? throughoutGuide.unpricedBedDays : []}
            childNotes={childNotes(config, days, noteWords)}
            onSave={handleSave}
            onDownloadCosts={canSeeCosts && days.length > 0 ? downloadCosts : undefined}
            onSaveToDrive={canSeeCosts && driveConnected && days.length > 0 ? saveCostsToDrive : undefined}
            driveSheetUrl={driveSheet?.url}
            driveSheetNote={sheetOutOfDate(driveSheet, days, config, totals, noteWords)}
            isSaving={isSaving}
            savedItineraryId={config.itineraryId}
            savedQuoteId={savedQuoteId}
            savedQuoteNumber={savedQuoteNumber}
            saveMessage={saveNote?.text ?? null}
            saveWarns={saveNote?.warns}
            savedSellingTotal={config.itineraryId ? savedSellingTotal : null}
          />
        </>
      )}
    </div>
  )
}
