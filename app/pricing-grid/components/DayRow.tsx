'use client'

import { useState } from 'react'
import { AlertTriangle, BookmarkPlus, ChevronDown, ChevronUp, MoreVertical, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import type { GridDay, GridConfig, AllRates, SlotValue, DayCalc, SelectedItem, DayType, Intercity, SlotDefinition } from '../types'
import { GROUP_SLOTS, PP_SLOTS, DAY_TYPES, DAY_TYPE_LABELS, DEFAULT_DAY_TYPE, DAY_TYPE_DEFAULTS } from '../types'
import { calculateDay, convertAmount } from '../lib/calculator'
import SlotRow from './SlotRow'
import MoreMenu from './MoreMenu'
import ChildSlotPrices from './ChildSlotPrices'
import { useGridWords } from '../useGridWords'
import { durationIn, msg } from '@/lib/i18n/core'
import { childParty } from '@/lib/pricing/child-price'
import CitySelect from '@/components/CitySelect'
import { nearby } from '@/lib/maps/travel'
import BlockPicker from '@/components/day-blocks/BlockPicker'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { optionCities } from '../lib/option-filters'
import { routeCards } from '@/lib/pricing/route-vehicles'
import { optionsOfEveryTier } from '../lib/rate-options'
import { nightDate, ratesForNight } from '@/lib/rates/night-rates'
import { guideMealByDefault } from '../lib/guide-meals'
import { guideCitiesOfDay } from '../lib/two-guides'
import { longDriveMessage, type DayDrive } from '@/lib/maps/day-drives'
import { formatDriveTime } from '@/lib/maps/road-times'
import { docksideCruiseStop } from '@/lib/pricing/cruise-stops'
import { titleSaysAboard } from '@/lib/pricing/meal-cruise'
import { isAboard } from '../lib/cruise-day-car'
import { samePlace, stayChangeFor } from '../lib/stay-changes'
import { tipsHere } from '../lib/day-tips'
import { chargedBesideShip, coveringShip } from '../lib/ship-covers'

/** The transport a day aboard can take in its port city: the sightseeing kinds. */
const ON_BOARD_TRANSPORT = new Set(['day_tour', 'half_day', 'long_day_tour', 'sound_light', 'outside_dinner', 'transfer_within_city'])

/** A day block on a day: laid on it, suggested for it, or none fitting. */
export interface BlockNote {
  kind: 'applied' | 'suggested' | 'unmatched'
  code: string | null
  /** Who chose it: by hand, by the shorthand in the text, or by the AI. */
  by?: 'manual' | 'shorthand' | 'ai'
  /** What no rate answered: the operator picks it. */
  toPick: string[]
  reason?: string | null
}

interface DayRowProps {
  day: GridDay
  allDays: GridDay[]
  config: GridConfig
  rates: AllRates
  onToggleExpand: () => void
  onUpdateSlot: (slotId: string, value: SlotValue) => void
  onUpdateDay: (partial: Partial<GridDay>) => void
  onRemoveDay: () => void
  /** Copy one service to every day of the trip (offered on Water). */
  onApplyToAllDays?: (slotId: string, value: SlotValue) => void
  /** The agency's day blocks, to lay one onto this day. */
  blocks?: GridBlock[]
  onApplyBlock?: (block: GridBlock) => void
  /** What a day block did (or would do) for this day. */
  blockNote?: BlockNote
  onDismissBlockNote?: () => void
  /** Keep this day as a new block in the catalog; offered only on a day not
   *  already from it, and only to those who may change the catalog. */
  onSaveAsBlock?: () => void
  /** Write this day again from the Content Library (Write descriptions). */
  onRewriteDescription?: () => void
  rewriting?: boolean
  /** The library entries the day's text was written from. */
  writtenFrom?: WrittenSource[]
  /** The day's time on the road (lib/maps/day-drives), when it has any. */
  drive?: DayDrive
}

/** A Content Library entry a day's text was written from. */
export interface WrittenSource { name: string; kind: string; tier: string | null; otherTier: boolean }
/** A pick the Content Library has no entry for. */
export interface LibraryGap { dayNumber: number; kind: string; name: string }

/** Services offered "Apply to all days" — a daily item, not a one-off. */
const APPLY_TO_ALL_SLOTS = new Set(['water'])

/** Where a Nile cruise stops: its day offers these towns' sites when it names none. */
const NILE_STOPS = new Set(['luxor', 'esna', 'edfu', 'kom ombo', 'aswan'])

export default function DayRow({ day, allDays, config, rates: tripRates, onToggleExpand, onUpdateSlot, onUpdateDay, onRemoveDay, onApplyToAllDays, blocks, onApplyBlock, blockNote, onDismissBlockNote, onSaveAsBlock, onRewriteDescription, rewriting, writtenFrom, drive }: DayRowProps) {
  const { t, language, signed, shortPrice, partyOf, noteWords } = useGridWords()
  // Hotels and ships at the price of this night (lib/rates/night-rates).
  const rates = ratesForNight(tripRates, config.startDate, day.dayNumber)
  const calc: DayCalc = calculateDay(day, config)
  // Children with prices of their own: "per person" is then the adult's.
  const party = childParty(config)
  const each = party ? t('per adult') : t('per person')
  const cv = (n: number) => convertAmount(n, config.exchangeRate)

  // Day-type + component override panel — collapsed by default to keep the
  // day editor tight; operators who care about the rich completeness gate
  // expand it on the days that need overrides.
  const [showDayTypeOverrides, setShowDayTypeOverrides] = useState(false)
  const activeDayType: DayType = day.dayType ?? DEFAULT_DAY_TYPE
  const preset = DAY_TYPE_DEFAULTS[activeDayType]
  // Helper: each component flag uses the preset's default unless explicitly
  // overridden. Toggling sets the override; clicking "Reset" wipes it back
  // to the preset.
  const effective = (key: 'overnight' | 'hasSightseeing' | 'airportArrival' | 'airportDeparture' | 'hotelCheckIn' | 'hotelCheckOut'): boolean =>
    (day[key] ?? preset[key]) as boolean
  const effectiveIntercity: Intercity = day.intercity ?? preset.intercity

  const getSlotValue = (slotId: string): SlotValue => {
    return day.slots.find(s => s.slotId === slotId) || { slotId, selectedItems: [], customAmount: 0 }
  }

  const getSlotOptions = (slotId: string) => {
    const key = slotId as keyof AllRates
    return rates[key] || []
  }

  // Helper: read current slot state from the slots array
  const getSlotItems = (slotId: string): SelectedItem[] => {
    const slot = day.slots.find(s => s.slotId === slotId)
    return slot?.selectedItems || []
  }

  // An open day lists the services it HAS; the empty ones wait behind
  // "Add service" (or "Show all") instead of filling the page with
  // "— Select —" rows.
  const [showEmpty, setShowEmpty] = useState(false)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  // The service just added: its list opens by itself.
  const [justAdded, setJustAdded] = useState<string | null>(null)
  // The day's text shows one line until it is opened.
  const [textOpen, setTextOpen] = useState(false)
  const isFilled = (slotId: string) => {
    const slot = day.slots.find(s => s.slotId === slotId)
    return !!slot && (slot.selectedItems.length > 0 || slot.customAmount > 0)
  }
  const offered = (def: SlotDefinition) => def.slotId !== 'guide' || config.withGuide
  const shown = (def: SlotDefinition) =>
    offered(def) && (isFilled(def.slotId) || showEmpty || revealed.has(def.slotId))
  const addable = [...GROUP_SLOTS, ...PP_SLOTS].filter(def => offered(def) && !shown(def))

  // The collapsed day's services, as names.
  const chosen = [...GROUP_SLOTS, ...PP_SLOTS]
    .filter(offered)
    .flatMap(def => {
      const slot = day.slots.find(s => s.slotId === def.slotId)
      if (!slot) return []
      if (slot.customAmount > 0) return [`${t(def.label)} ${shortPrice(cv(slot.customAmount), config.currency)}`]
      return slot.selectedItems.map(i => i.name)
    })

  // Filter options by day city/context — show only relevant items
  const getFilteredOptions = (slotId: string) => {
    const allOptions = getSlotOptions(slotId)
    const city = day.city?.toLowerCase().trim()
    // On the ship: its day type or its ship says so, or its title does — but
    // not a dinner or sunset cruise, which is a meal (lib/pricing/meal-cruise).
    const isCruiseDay = isAboard(day) || titleSaysAboard(day.title || day.city || '')
    const isArrival = day.dayNumber === 1
    const overnightCity = ((day as any).overnight_city || day.city || '').toLowerCase().trim()

    const cityToAirport: Record<string, string> = {
      cairo: 'CAI', luxor: 'LXR', aswan: 'ASW', hurghada: 'HRG',
      'sharm el sheikh': 'SSH', sharm: 'SSH', giza: 'CAI',
    }

    if (slotId === 'airport_services') {
      // On flight/transfer days, show airport services for ALL relevant cities
      const isFlightDay = /flight|fly/i.test(day.title || day.description || '')
      const isTransferDay = /transfer/i.test(day.title || day.description || '')
      const codes = new Set<string>()
      if (city && cityToAirport[city]) codes.add(cityToAirport[city])
      if (overnightCity && cityToAirport[overnightCity]) codes.add(cityToAirport[overnightCity])
      // On flight days, include departure city airport (previous overnight city)
      if (isFlightDay || isTransferDay) {
        const dayIdx = allDays.findIndex(d => d.id === day.id)
        const prevDay = dayIdx > 0 ? allDays[dayIdx - 1] : null
        const prevCity = (prevDay?.city || '').toLowerCase().trim()
        if (prevCity && cityToAirport[prevCity]) codes.add(cityToAirport[prevCity])
      }
      if (codes.size > 0) return allOptions.filter(o => codes.has(o.city || ''))
      return []
    }

    if (slotId === 'entrance_fees') {
      // A cruise stops at temples: its day offers the sites where it is
      // (Edfu, Kom Ombo…), or every Nile stop when the day names no town.
      // These were hidden on every cruise day (operator, 2026-12-05).
      const here = city ? allOptions.filter(o => o.city?.toLowerCase().trim() === city) : []
      if (here.length > 0 || !isCruiseDay) return here
      return allOptions.filter(o => NILE_STOPS.has(o.city?.toLowerCase().trim() ?? ''))
    }

    // Meals: filter by city, hide on cruise days (meals included on board)
    // On hotel days, the auto-fill already respects board_basis — the dropdown
    // shows all city meals so user can manually add/remove if needed
    if (slotId === 'meals') {
      // Hide meals on cruise sailing days (all meals on board)
      // But show on embarkation (user might want to adjust) and disembarkation (need outside meals)
      if (isCruiseDay && !/embark|disembark|east bank|west bank/i.test(day.title || '')) return []
      // The day's town and where it sleeps (lunch in Luxor on the day the
      // party boards a ship), Giza counted as Cairo: the pyramid restaurants
      // were never offered on a Cairo day (ITN-S-2026-9396, 2026-12-19).
      const places = [city, overnightCity].filter((c): c is string => !!c)
      if (places.length === 0) return []
      return allOptions.filter(o => places.some(p => samePlace(p, o.city)))
    }

    // Activities and boat rides of the day's town — on a cruise day too: the
    // ship docks there (a horse carriage to Edfu temple, a felucca in Aswan).
    // They were hidden on every cruise day (ITN-S-2026-4295, 2026-12-09).
    if (['experiences', 'boat_rides'].includes(slotId)) {
      if (!city) return []
      return allOptions.filter(o => o.city?.toLowerCase().trim() === city)
    }

    if (slotId === 'accommodation') {
      if (isCruiseDay) return []
      const accCity = overnightCity || city
      if (!accCity) return []
      // Giza is Cairo: the pyramid hotels were missing from Cairo nights
      // (Steigenberger Pyramids, ITN-S-2026-9396, 2026-12-19).
      return allOptions.filter(o => samePlace(accCity, o.city))
    }

    // Transport (route): all transport types — day tours, airport, intercity
    // SYSTEMATIC RULE: Show routes relevant to ALL cities involved in this day
    // A day may involve multiple cities: departure city (previous overnight), current city, overnight city, next city
    if (slotId === 'route') {
      const selectedIds = new Set(getSlotItems('route').map(i => i.rateId))
      const isFlightDay = /flight|fly/i.test(day.title || day.description || '')
      const isTransferDay = /transfer/i.test(day.title || day.description || '')
      const isMultiCityDay = isFlightDay || isTransferDay || (overnightCity && overnightCity !== city)

      // Derive previous and next day cities from allDays
      const dayIdx = allDays.findIndex(d => d.id === day.id)
      const prevDay = dayIdx > 0 ? allDays[dayIdx - 1] : null
      const nextDay = dayIdx < allDays.length - 1 ? allDays[dayIdx + 1] : null
      const prevOvernightCity = (prevDay?.city || '').toLowerCase().trim()
      const nextCity = (nextDay?.city || '').toLowerCase().trim()

      // Build the set of ALL relevant cities for this day
      const relevantCities = new Set<string>()
      if (city && city !== 'cruise') relevantCities.add(city)
      if (overnightCity && overnightCity !== 'cruise') relevantCities.add(overnightCity)
      // On flight/transfer days, include the departure city (where we slept last night)
      if (isMultiCityDay && prevOvernightCity && prevOvernightCity !== 'cruise') {
        relevantCities.add(prevOvernightCity)
      }
      // If next day is in a different city (we might need onward transfer)
      if (nextCity && nextCity !== 'cruise' && nextCity !== city && nextCity !== overnightCity) {
        relevantCities.add(nextCity)
      }

      const cityMatches = (testCity: string) => {
        if (!testCity) return false
        const tc = testCity.toLowerCase().trim()
        for (const rc of relevantCities) {
          if (tc === rc || tc.includes(rc) || rc.includes(tc)) return true
        }
        return false
      }

      return allOptions.filter(o => {
        // Always show currently selected items
        if (selectedIds.has(o.id)) return true
        // A day aboard: the city's own sightseeing transport (Luxor, Aswan,
        // by pickup area). At Edfu, Kom Ombo and Esna the ship docks at the
        // temple, so nothing (lib/pricing/cruise-stops). The cruise transport
        // packages these days once took were removed 2026-12-05.
        if (isCruiseDay && !isFlightDay && !isTransferDay) {
          if (!city || docksideCruiseStop({ city, accommodation_type: 'cruise' })) return false
          const opt = o as { origin_city?: string | null; service_type?: string | null }
          const where = opt.origin_city?.toLowerCase().trim() || ''
          return ON_BOARD_TRANSPORT.has(String(opt.service_type || '')) && where === city
        }
        if (relevantCities.size === 0) return false
        const originCity = (o as any).origin_city?.toLowerCase().trim() || ''
        const destCity = (o as any).destination_city?.toLowerCase().trim() || ''
        // A sightseeing car filed under the city next door (Giza for a Cairo day).
        if (['day_tour', 'half_day'].includes(o.service_type ?? '') && !destCity && nearby(originCity, city)) return true
        // Day tours: match by origin_city (the city where the tour happens)
        if ((o as any).service_type === 'day_tour') {
          return !originCity || cityMatches(originCity)
        }
        // Airport/intercity transfers: match if EITHER origin OR destination is a relevant city
        return cityMatches(originCity) || cityMatches(destCity)
      })
    }

    if (slotId === 'hotel_services') {
      // Where the stay changes, from the nights (lib/stay-changes): the day
      // the party leaves a hotel and boards a ship offers both cities. Only a
      // day in the middle of a cruise has nothing to check into or out of.
      const change = stayChangeFor(allDays, day, rates)
      if (isCruiseDay && !change.checkIn && !change.checkOut) return []
      const places = [city, overnightCity, change.checkOutCity, change.checkInCity].filter((c): c is string => !!c)
      const selectedIds = new Set(getSlotItems('hotel_services').map(i => i.rateId))
      // A room supplement belongs to one hotel: offered only on a night that
      // hotel is the one picked.
      const nightHotel = getSlotItems('accommodation')[0]?.rateId
      return allOptions.filter(o => {
        if (selectedIds.has(o.id)) return true
        const hotelId = (o as { hotel_id?: string }).hotel_id
        if (hotelId) return hotelId === nightHotel
        const tierOk = (o as any).category === config.tier || (o as any).category === 'all'
        if (!tierOk) return false
        if (!o.city || places.length === 0) return true
        return places.some(p => samePlace(p, o.city))
      })
    }

    if (slotId === 'tipping') {
      // By city, never by the wording of the tip's name: an airport driver tip
      // matched none of the words and could not be picked (2026-12-15).
      const carCities = getSlotItems('route').flatMap(i => {
        const car = routeCards(rates.route).get(i.rateId)
        return car ? optionCities(car) : []
      })
      return tipsHere(allOptions, [city, overnightCity, ...carCities])
    }

    if (slotId === 'flights') {
      if (!/flight|fly|domestic/i.test(day.title || day.description || '')) return []
      if (!city) return allOptions
      const matched = allOptions.filter(o => {
        const from = ((o as any).route_from || '').toLowerCase().trim()
        const to = ((o as any).route_to || '').toLowerCase().trim()
        return from === city || to === city
      })
      return matched.length > 0 ? matched : allOptions
    }

    // Guides: the day's cities (and guides with no city), the chosen one
    // kept; every guide when none is local. The dropdown's own city filter
    // reaches the rest.
    if (slotId === 'guide') {
      const selectedIds = new Set(getSlotItems('guide').map(i => i.rateId))
      const here = new Set([city, overnightCity].filter(Boolean))
      const local = allOptions.filter(o => selectedIds.has(o.id) || !o.city || optionCities(o).some(c => here.has(c.toLowerCase().trim())))
      return local.length > 0 ? local : allOptions
    }

    if (slotId === 'cruise') return allOptions

    return allOptions
  }

  // The cruise search looks in every tier, the trip's own first: a ship of
  // another tier could not be found at all (M/S A SARA, Budget — 2026-12-05).
  const getAllOptions = (slotId: string) =>
    slotId === 'cruise' ? [...getSlotOptions(slotId), ...(rates.cruise_other_tiers ?? [])]
      // The hotel search too, the trip's own tier first: a hotel of another
      // tier could not be found at all (Steigenberger Pyramids, deluxe, on a
      // standard trip — 2026-12-19). Its tier is in its name.
      : slotId === 'accommodation' ? optionsOfEveryTier(rates, slotId)
      : getSlotOptions(slotId)

  // The day's ship when its price includes the sightseeing: a ticket, a guide
  // or a sightseeing car here is charged on top of it (ship-covers.ts).
  const shipThatCovers = coveringShip(day, rates)
  const besideShip = chargedBesideShip(day, rates, { guideThroughout: config.guideMode === 'throughout' }).slotIds

  const renderSlot = (def: SlotDefinition) => (
    <div key={def.slotId} className="relative">
    <SlotRow
      key={def.slotId}
      definition={def}
      value={getSlotValue(def.slotId)}
      options={getFilteredOptions(def.slotId)}
      allOptions={getAllOptions(def.slotId)}
      passport={config.passport}
      pax={config.pax}
      date={nightDate(config.startDate, day.dayNumber)}
      guideCities={def.slotId === 'guide' ? guideCitiesOfDay(allDays, day.id) : undefined}
      guideMealDefault={def.slotId === 'meals' && config.withGuide !== false ? guideMealByDefault(config) : undefined}
      startOpen={justAdded === def.slotId}
      onChange={(val) => onUpdateSlot(def.slotId, val)}
      onApplyToAllDays={onApplyToAllDays && APPLY_TO_ALL_SLOTS.has(def.slotId) && allDays.length > 1
        ? () => onApplyToAllDays(def.slotId, getSlotValue(def.slotId))
        : undefined}
    />
    {party && <ChildSlotPrices slot={getSlotValue(def.slotId)} label={t(def.label)} config={config} party={party} onChange={(val) => onUpdateSlot(def.slotId, val)} />}
    {shipThatCovers && (besideShip.includes(def.slotId) || (def.slotId === 'entrance_fees' && besideShip.length === 0)) && (
      <p className="px-5 pb-2 text-xs text-amber-700 sm:pl-[9.25rem]">
        {besideShip.length === 0
          ? t('{ship} includes the sightseeing: tickets, guide and transport are in its price. Add one only if the ship doesn\'t cover it.', { ship: shipThatCovers })
          : t('Charged on top of {ship}, whose price includes the sightseeing. Keep it only if the ship doesn\'t cover it.', { ship: shipThatCovers })}
      </p>
    )}
    </div>
  )

  // Said differently from what this kind of day usually holds.
  const adjusted = (['overnight', 'hasSightseeing', 'airportArrival', 'airportDeparture', 'hotelCheckIn', 'hotelCheckOut', 'intercity'] as const).some(k => day[k] !== undefined && day[k] !== null)
  const fmt = (n: number) => signed(cv(n), config.currency)
  // A day built from a block in the catalog says which one — it is already a
  // catalog day, so no "use a block" offer (operator, 2026-10-10). A code the
  // catalog no longer holds (block renamed or deleted since) reads as a new
  // day again.
  const fromBlock = day.blockCode ? blocks?.find(b => b.code === day.blockCode) : undefined
  const text = (day.description ?? '').trim()
  const rewriteButton = onRewriteDescription && (
    <button type="button" onClick={() => { setTextOpen(true); onRewriteDescription() }} disabled={rewriting}
      title={t('Write this day from your Content Library and Writing Rules')}
      className="shrink-0 text-xs font-medium text-primary-700 hover:underline disabled:opacity-50">
      {rewriting ? t('Writing…') : text ? t('Rewrite from library') : t('Write from library')}
    </button>
  )
  // The two halves of a day's cost, each a small sheet: a coloured title bar
  // with its total, and a shaded column behind the names of the services.
  const section = (part: 'group' | 'per-person', label: string, hint: string, total: string, slots: SlotDefinition[]) => {
    const look = part === 'group'
      ? { bar: 'border-primary-500 bg-primary-100 text-primary-800', column: 'sm:before:bg-primary-50' }
      : { bar: 'border-secondary-600 bg-secondary-200 text-secondary-900', column: 'sm:before:bg-secondary-100' }
    return (
      <section data-day-part={part} aria-label={label}>
        <div className={`flex items-baseline justify-between gap-4 border-t-2 px-5 py-2 text-xs ${look.bar}`}>
          <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
            <span className="font-semibold uppercase tracking-wide">{label}</span>
            {hint && <span className="text-xs font-normal">{hint}</span>}
          </div>
          <span className="shrink-0 text-[13px] font-semibold tabular-nums">{total}</span>
        </div>
        <div className={`relative py-1 sm:before:absolute sm:before:inset-y-0 sm:before:left-0 sm:before:w-[8.75rem] sm:before:content-[''] ${look.column}`}>
          {slots.filter(shown).map(def => renderSlot(def))}
          {!slots.some(shown) && <p className="relative px-5 py-2 text-sm text-gray-500 sm:pl-[9.25rem]">{t('Nothing yet')}</p>}
        </div>
      </section>
    )
  }

  return (
    <div id={`grid-day-${day.id}`} className={`scroll-mt-16 rounded-xl border bg-white transition-colors ${day.isExpanded ? 'border-gray-300' : 'border-gray-200 hover:border-gray-300'}`}>
      {/* Always there: what the day is, and its price */}
      <div className="flex cursor-pointer items-start gap-3 px-5 py-3.5" onClick={onToggleExpand}>
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-sm font-semibold text-primary-700">{day.dayNumber}</span>

        <div className="min-w-0 flex-1">
          <input
            type="text"
            // A day nobody named is kept as "Day 3": shown in the reader's words.
            value={language !== 'en' && day.title === `Day ${day.dayNumber}` ? '' : day.title}
            onChange={(e) => onUpdateDay({ title: e.target.value })}
            onClick={(e) => e.stopPropagation()}
            aria-label={t('Title of day {n}', { n: day.dayNumber })}
            className={`-ml-1.5 w-full max-w-xl truncate rounded-md border !border-transparent bg-transparent px-1.5 py-0.5 font-semibold text-gray-900 hover:!border-gray-200 focus:!border-gray-300 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary-200 ${day.isExpanded ? 'text-base' : 'text-sm'}`}
            placeholder={t('Day {n}', { n: day.dayNumber })}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500">
            <CitySelect
              value={day.city}
              onChange={(city) => onUpdateDay({ city })}
              onClick={(e) => e.stopPropagation()}
              placeholder={t('City')}
              aria-label={t('City')}
              className="-ml-1 w-28 rounded border-none bg-transparent px-1 text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-primary-200"
            />
            {day.isExpanded && (
              <select
                value={activeDayType}
                onChange={(e) => onUpdateDay({ dayType: e.target.value as DayType })}
                onClick={(e) => e.stopPropagation()}
                aria-label={t('Kind of day')}
                title={t('What happens on this day: saved with the itinerary')}
                className="max-w-full rounded border-none bg-transparent px-1 text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-primary-200"
              >
                {DAY_TYPES.map(kind => (
                  <option key={kind} value={kind}>{t(DAY_TYPE_LABELS[kind])}</option>
                ))}
              </select>
            )}
            {day.isExpanded && adjusted && !showDayTypeOverrides && (
              <button type="button" onClick={(e) => { e.stopPropagation(); setShowDayTypeOverrides(true) }} className="font-medium text-primary-700 hover:underline">{t('Adjusted')}</button>
            )}
            {drive && !(drive.long && day.isExpanded) && (
              <span
                className={`flex items-center gap-1 ${drive.long ? 'font-medium text-amber-700' : ''}`}
                title={drive.long ? longDriveMessage(drive, noteWords) : `${drive.kind === 'day-trip' ? t('{from} ↔ {to}, there and back', { from: drive.from, to: drive.to }) : drive.legs.map(l => l.from).concat(drive.to).join(' → ')}${drive.estimate ? ` (${t('rough estimate')})` : ''}`}
              >
                {drive.long && <AlertTriangle className="h-3 w-3" aria-hidden />}
                {t('{time} by road', { time: durationIn(formatDriveTime(drive.minutes), language) })}
              </span>
            )}
          </div>
          {drive?.long && day.isExpanded && (
            <p className="mt-1 flex items-start gap-1 text-xs text-amber-700"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />{longDriveMessage(drive, noteWords)}</p>
          )}
          {!day.isExpanded && (
            <p className="mt-0.5 truncate text-xs text-gray-500" title={chosen.join(' · ')}>{chosen.length === 0 ? t('No services yet') : chosen.join(' · ')}</p>
          )}
        </div>

        <div className="shrink-0 text-right tabular-nums">
          <div className={`font-semibold ${day.isExpanded ? 'text-lg leading-6' : 'text-sm'} ${calc.dailyPerPerson > 0 ? 'text-gray-900' : 'text-gray-400'}`}>{fmt(calc.dailyPerPerson)}</div>
          <div className="text-xs text-gray-500">{each}</div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {blocks && onApplyBlock && (
            <BlockPicker
              blocks={blocks}
              onPick={onApplyBlock}
              label={t('Use a block')}
              current={fromBlock?.code}
              title={fromBlock ? t('Built from your day block {code} — {name}. Click to switch to another block.', { code: fromBlock.code, name: fromBlock.name }) : t('Use a day block for this day')}
              compact
            />
          )}
          <MoreMenu
            label={t('More for day {n}', { n: day.dayNumber })}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"
            items={[
              ...(onSaveAsBlock && blocks && onApplyBlock && !fromBlock ? [{ label: t('Save as a day block'), hint: t('Keep this day in your catalog'), icon: <BookmarkPlus className="h-4 w-4" />, onClick: onSaveAsBlock }] : []),
              ...(day.isExpanded ? [{ label: showDayTypeOverrides ? t('Hide what happens this day') : t('What happens this day'), hint: t('Check-in, airport, sightseeing, road or flight'), icon: <SlidersHorizontal className="h-4 w-4" />, onClick: () => setShowDayTypeOverrides(v => !v) }] : []),
              { label: t('Remove day'), icon: <Trash2 className="h-4 w-4" />, onClick: onRemoveDay, red: true },
            ]}
          >
            <MoreVertical className="h-4 w-4" aria-hidden />
          </MoreMenu>
          <button type="button" onClick={(e) => { e.stopPropagation(); onToggleExpand() }} aria-expanded={day.isExpanded} aria-label={day.isExpanded ? t('Close day {n}', { n: day.dayNumber }) : t('Open day {n}', { n: day.dayNumber })}
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100">
            {day.isExpanded ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </div>

      {/* What a day block did here, or why none did. */}
      {blockNote && (() => {
        const suggested = blockNote.kind === 'suggested' && blockNote.code ? blocks?.find(b => b.code === blockNote.code) : undefined
        const tone = blockNote.kind === 'applied' && blockNote.toPick.length === 0
          ? 'bg-green-50 border-green-100 text-green-900'
          : 'bg-amber-50 border-amber-100 text-amber-900'
        const by = blockNote.by === 'shorthand' ? ` (${t('your shorthand')})` : blockNote.by === 'ai' ? ` (${t('matched by AI')})` : ''
        return (
          <div className={`px-5 py-2 border-t text-xs flex items-start justify-between gap-2 ${tone}`} onClick={(e) => e.stopPropagation()}>
            <span>
              {blockNote.kind === 'applied' && (
                <>
                  {t('From day block {code}', { code: blockNote.code ?? '' })}{by}{t('.')}
                  {blockNote.toPick.length > 0 && ` ${t('No rate found — pick these yourself: {list}.', { list: blockNote.toPick.join('; ') })}`}
                </>
              )}
              {blockNote.kind === 'suggested' && (
                <>
                  {t('Looks like day block {code}. Not applied: confirm it.', { code: `${blockNote.code}${blockNote.reason ? ` — ${blockNote.reason}` : ''}` })}
                  {suggested && onApplyBlock && (
                    <button type="button" onClick={() => onApplyBlock(suggested)} className="ml-2 font-medium underline">
                      {t('Use {name}', { name: suggested.code })}
                    </button>
                  )}
                </>
              )}
              {blockNote.kind === 'unmatched' && (
                <>{t('No day block fits this day')}{blockNote.reason ? ` (${blockNote.reason})` : ''}: {t('its services are the AI’s reading of your text — check them.')}</>
              )}
            </span>
            {onDismissBlockNote && (
              <button type="button" onClick={onDismissBlockNote} className="shrink-0 hover:underline">{t('Dismiss')}</button>
            )}
          </div>
        )
      })()}

      {day.isExpanded && (
        <div>
          {/* The day's text: one line, opened to read and edit */}
          <div className="px-5 pb-3 sm:pl-[3.75rem]">
            {textOpen ? (
              <>
                <textarea
                  value={day.description}
                  onChange={(e) => onUpdateDay({ description: e.target.value })}
                  rows={5}
                  autoFocus
                  aria-label={t('Description of day {n}', { n: day.dayNumber })}
                  className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-2 text-sm leading-6 text-gray-700 focus:outline-none focus:ring-1 focus:ring-primary-200"
                  placeholder={t('What the customer reads about this day')}
                />
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="truncate text-xs text-gray-500">
                    {writtenFrom && (writtenFrom.length > 0
                      ? t('From your library: {list}', { list: writtenFrom.map(s => `${s.name}${s.otherTier ? ` (${t('{tier} text', { tier: s.tier ?? '' })})` : ''}`).join(' · ') })
                      : t('Nothing for this day in your library — written from the day’s services'))}
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    {rewriteButton}
                    <button type="button" onClick={() => setTextOpen(false)} className="text-xs font-medium text-gray-600 hover:underline">{t('Close')}</button>
                  </span>
                </div>
              </>
            ) : text ? (
              <button type="button" onClick={() => setTextOpen(true)} className="group/text flex w-full items-baseline gap-2 text-left">
                <span className="min-w-0 flex-1 truncate text-sm text-gray-600">{text}</span>
                <span className="shrink-0 text-xs font-medium text-primary-700 group-hover/text:underline">{t('Read and edit')}</span>
              </button>
            ) : (
              <div className="flex items-center gap-4">
                <button type="button" onClick={() => setTextOpen(true)} className="text-xs font-medium text-primary-700 hover:underline">{t('Add a description')}</button>
                {rewriteButton}
              </div>
            )}
          </div>

          {showDayTypeOverrides && (
            <div className="border-t border-gray-100 bg-gray-50 px-5 py-3 sm:pl-[3.75rem]">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-sm">
                {([
                  ['overnight', msg('Overnight')],
                  ['hasSightseeing', msg('Sightseeing')],
                  ['airportArrival', msg('Airport arrival')],
                  ['airportDeparture', msg('Airport departure')],
                  ['hotelCheckIn', msg('Hotel check-in')],
                  ['hotelCheckOut', msg('Hotel check-out')],
                ] as const).map(([key, label]) => {
                  const isOverridden = day[key] !== undefined && day[key] !== null
                  const eff = effective(key)
                  return (
                    <label key={key} className="flex items-center gap-1.5 cursor-pointer text-gray-700">
                      <input
                        type="checkbox"
                        checked={eff}
                        onChange={(e) => onUpdateDay({ [key]: e.target.checked } as Partial<GridDay>)}
                        className="h-3 w-3 rounded border-gray-300 text-primary-600 focus:ring-primary-400"
                      />
                      <span className={isOverridden ? 'font-semibold text-primary-700' : ''}>{t(label)}</span>
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); onUpdateDay({ [key]: undefined } as Partial<GridDay>) }}
                          className="text-xs text-primary-400 hover:text-primary-700"
                          title={t("Clear override (use the preset's default)")}
                        >
                          ⨯
                        </button>
                      )}
                    </label>
                  )
                })}
                <label className="flex items-center gap-1.5 col-span-2 sm:col-span-3 text-gray-700">
                  <span>{t('Intercity:')}</span>
                  <select
                    value={effectiveIntercity}
                    onChange={(e) => onUpdateDay({ intercity: e.target.value as Intercity })}
                    className="text-xs border border-gray-200 rounded px-2 py-0.5"
                  >
                    <option value="none">{t('none', undefined, 'intercity')}</option>
                    <option value="road">{t('road', undefined, 'intercity')}</option>
                    <option value="flight">{t('flight')}</option>
                  </select>
                  {day.intercity !== undefined && day.intercity !== null && (
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); onUpdateDay({ intercity: undefined } as Partial<GridDay>) }}
                      className="text-xs text-primary-400 hover:text-primary-700"
                      title={t('Clear override')}
                    >
                      {t('reset')}
                    </button>
                  )}
                </label>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {section('group', t('Shared by the group'), config.pax > 1 ? t('split between {count} people', { count: config.pax }) : '', t('{price} in total', { price: fmt(calc.groupTotal) }), GROUP_SLOTS)}
            {section('per-person', party ? t('For each adult') : t('For each person'), party ? t('children’s prices are under each service') : config.pax > 1 ? t('every traveller pays this') : '', t('{price} each', { price: fmt(calc.perPersonTotal) }), PP_SLOTS)}
          </div>

          {/* Add what the day does not have yet, and how its price is made */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-gray-100 px-5 py-3">
            <MoreMenu
              label={t('Add a service to day {n}', { n: day.dayNumber })}
              up
              align="left"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-300 hover:bg-gray-50"
              items={[
                ...addable.map(def => ({
                  label: t(def.label),
                  onClick: () => { setRevealed(prev => new Set(prev).add(def.slotId)); setJustAdded(def.slotId) },
                })),
                { label: showEmpty ? t('Hide empty services') : t('Show all services'), apart: addable.length > 0, onClick: () => { setShowEmpty(v => !v); setRevealed(new Set()); setJustAdded(null) } },
              ]}
            >
              <Plus className="h-4 w-4" aria-hidden /> {t('Add a service')}
            </MoreMenu>
            <p className="text-xs tabular-nums text-gray-500">
              {t('Group share {group} + own {own}', { group: fmt(calc.groupPerPerson), own: fmt(calc.perPersonTotal) })} = <span className="text-sm font-semibold text-gray-900">{fmt(calc.dailyPerPerson)}</span> {each}
              <span className="mx-1.5" aria-hidden>·</span>{partyOf(config)}: {fmt(calc.dailyTotal)}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
