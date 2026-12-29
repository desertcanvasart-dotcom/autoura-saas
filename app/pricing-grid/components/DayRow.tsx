'use client'

import { useState } from 'react'
import { AlertTriangle, BookmarkPlus, Car, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react'
import type { GridDay, GridConfig, AllRates, SlotValue, DayCalc, SelectedItem, DayType, Intercity, SlotDefinition } from '../types'
import { GROUP_SLOTS, PP_SLOTS, DAY_TYPES, DAY_TYPE_LABELS, DEFAULT_DAY_TYPE, DAY_TYPE_DEFAULTS } from '../types'
import { calculateDay, convertAmount } from '../lib/calculator'
import SlotRow from './SlotRow'
import ChildSlotPrices from './ChildSlotPrices'
import { gridPartyText } from '../lib/children'
import { childParty } from '@/lib/pricing/child-price'
import CitySelect from '@/components/CitySelect'
import { nearby } from '@/lib/maps/travel'
import BlockPicker from '@/components/day-blocks/BlockPicker'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { getCurrencySymbol } from '@/lib/currency'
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
  // Hotels and ships at the price of this night (lib/rates/night-rates).
  const rates = ratesForNight(tripRates, config.startDate, day.dayNumber)
  const calc: DayCalc = calculateDay(day, config)
  // Children with prices of their own: "per person" is then the adult's.
  const party = childParty(config)
  const each = party ? '/adult' : '/pp'
  const cv = (n: number) => convertAmount(n, config.exchangeRate)
  // The app's own symbols for all 12 currencies (it knew three).
  const sym = getCurrencySymbol(config.currency)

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
      if (slot.customAmount > 0) return [`${def.label} ${sym}${cv(slot.customAmount).toFixed(0)}`]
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

  // The cruise picked on this day, when its rate already includes the
  // sightseeing: entrance fees added here would be charged twice.
  const cruisePick = getSlotValue('cruise').selectedItems[0]
  const cruiseCoversSites = !!cruisePick && [...(rates.cruise ?? []), ...(rates.cruise_other_tiers ?? [])].some(o => o.id === cruisePick.rateId && o.sightseeing_included === true)

  const renderSlot = (def: SlotDefinition) => (
    <div key={def.slotId}>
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
      onChange={(val) => onUpdateSlot(def.slotId, val)}
      onApplyToAllDays={onApplyToAllDays && APPLY_TO_ALL_SLOTS.has(def.slotId) && allDays.length > 1
        ? () => onApplyToAllDays(def.slotId, getSlotValue(def.slotId))
        : undefined}
    />
    {party && <ChildSlotPrices slot={getSlotValue(def.slotId)} label={def.label} config={config} party={party} onChange={(val) => onUpdateSlot(def.slotId, val)} />}
    {def.slotId === 'entrance_fees' && cruiseCoversSites && (
      <p className="px-3 pb-2 text-xs text-amber-700">
        {cruisePick?.name} includes sightseeing: its entrance fees are in the cruise price. Add a site here only if the cruise doesn&apos;t cover it.
      </p>
    )}
    </div>
  )

  return (
    <div id={`grid-day-${day.id}`} className={`scroll-mt-24 bg-white border rounded-xl shadow-sm overflow-hidden transition-shadow ${
      day.isExpanded ? 'shadow-md ring-1 ring-gray-200' : 'hover:shadow-md'
    }`}>
      {/* Day Header — always visible, acts as collapsed summary card */}
      <div
        className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
          day.isExpanded ? 'bg-white border-b border-gray-100' : 'hover:bg-gray-50/80'
        }`}
        onClick={onToggleExpand}
      >
        {/* Day Number Badge */}
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0"
          style={{ backgroundColor: '#556B2F' }}
        >
          {day.dayNumber}
        </div>

        {/* Title + City + Collapsed Mini Summary */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={day.title}
              onChange={(e) => onUpdateDay({ title: e.target.value })}
              onClick={(e) => e.stopPropagation()}
              className="text-sm font-semibold text-gray-900 bg-white border border-gray-200 focus:outline-none focus:ring-1 focus:ring-blue-300 rounded-lg px-2 py-1.5 w-full max-w-md"
              placeholder={`Day ${day.dayNumber}`}
            />
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <CitySelect
              value={day.city}
              onChange={(city) => onUpdateDay({ city })}
              onClick={(e) => e.stopPropagation()}
              placeholder="City"
              aria-label="City"
              className="text-xs text-gray-500 bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-blue-300 rounded px-1 w-28"
            />
            {drive && (
              <span
                className={`flex items-center gap-1 text-xs ${drive.long ? 'text-amber-700 font-medium' : 'text-gray-500'}`}
                title={drive.long ? longDriveMessage(drive) : `${drive.kind === 'day-trip' ? `${drive.from} ↔ ${drive.to}, there and back` : drive.legs.map(l => l.from).concat(drive.to).join(' → ')}${drive.estimate ? ' (rough estimate)' : ''}`}
              >
                {drive.long ? <AlertTriangle className="w-3 h-3" /> : <Car className="w-3 h-3" />}
                {formatDriveTime(drive.minutes)} by road
              </span>
            )}
          </div>
          {drive?.long && day.isExpanded && (
            <p className="mt-1 text-xs text-amber-700">{longDriveMessage(drive)}</p>
          )}
          {/* Collapsed: what the day has, at a glance */}
          {!day.isExpanded && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {chosen.length === 0 ? (
                <span className="text-xs text-gray-400 italic">No services yet</span>
              ) : (
                <>
                  {chosen.slice(0, 6).map((name, i) => (
                    <span key={i} className="max-w-[220px] truncate px-1.5 py-0.5 text-xs bg-gray-100 text-gray-600 rounded">
                      {name}
                    </span>
                  ))}
                  {chosen.length > 6 && (
                    <span className="text-xs text-gray-400">+{chosen.length - 6} more</span>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Price */}
        <div className="text-right shrink-0 mr-2">
          <div className={`text-sm font-bold ${calc.dailyPerPerson > 0 ? 'text-gray-900' : 'text-gray-300'}`}>
            {sym}{cv(calc.dailyPerPerson).toFixed(2)}{each}
          </div>
          <div className="text-xs text-gray-400">
            {sym}{cv(calc.dailyTotal).toFixed(2)} total
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {blocks && onApplyBlock && (() => {
            // A day built from a block in the catalog says which one — it is
            // already a catalog day, so no "use a block" offer (operator,
            // 2026-10-10). A code the catalog no longer holds (block renamed
            // or deleted since) reads as a new day again.
            const fromBlock = day.blockCode ? blocks.find(b => b.code === day.blockCode) : undefined
            return fromBlock ? (
              <BlockPicker
                blocks={blocks}
                onPick={onApplyBlock}
                label="Use a block"
                current={fromBlock.code}
                title={`Built from your day block ${fromBlock.code} — ${fromBlock.name}. Click to switch to another block.`}
                compact
              />
            ) : (
              <>
                <BlockPicker blocks={blocks} onPick={onApplyBlock} label="Use a block" title="Use a day block for this day" compact />
                {onSaveAsBlock && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onSaveAsBlock() }}
                    className="p-1.5 text-gray-400 hover:text-green-700 rounded-md hover:bg-green-50 transition-colors"
                    title="New day: save it to your catalog as a day block"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )
          })()}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onRemoveDay() }}
            className="p-1.5 text-gray-300 hover:text-red-500 rounded-md hover:bg-red-50 transition-colors"
            title="Remove day"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <div className="p-1">
            {day.isExpanded
              ? <ChevronUp className="w-4 h-4 text-gray-400" />
              : <ChevronDown className="w-4 h-4 text-gray-400" />
            }
          </div>
        </div>
      </div>

      {/* What a day block did here, or why none did. */}
      {blockNote && (() => {
        const suggested = blockNote.kind === 'suggested' && blockNote.code ? blocks?.find(b => b.code === blockNote.code) : undefined
        const tone = blockNote.kind === 'applied' && blockNote.toPick.length === 0
          ? 'bg-green-50 border-green-100 text-green-900'
          : 'bg-amber-50 border-amber-100 text-amber-900'
        const by = blockNote.by === 'shorthand' ? ' (your shorthand)' : blockNote.by === 'ai' ? ' (matched by AI)' : ''
        return (
          <div className={`px-4 py-2 border-t text-xs flex items-start justify-between gap-2 ${tone}`} onClick={(e) => e.stopPropagation()}>
            <span>
              {blockNote.kind === 'applied' && (
                <>
                  From day block {blockNote.code}{by}.
                  {blockNote.toPick.length > 0 && <> No rate found &mdash; pick these yourself: {blockNote.toPick.join('; ')}.</>}
                </>
              )}
              {blockNote.kind === 'suggested' && (
                <>
                  Looks like day block {blockNote.code}{blockNote.reason ? ` — ${blockNote.reason}` : ''}. Not applied: confirm it.
                  {suggested && onApplyBlock && (
                    <button type="button" onClick={() => onApplyBlock(suggested)} className="ml-2 font-medium underline">
                      Use {suggested.code}
                    </button>
                  )}
                </>
              )}
              {blockNote.kind === 'unmatched' && (
                <>No day block fits this day{blockNote.reason ? ` (${blockNote.reason})` : ''}: its services are the AI&rsquo;s reading of your text &mdash; check them.</>
              )}
            </span>
            {onDismissBlockNote && (
              <button type="button" onClick={onDismissBlockNote} className="shrink-0 hover:underline">Dismiss</button>
            )}
          </div>
        )
      })()}

      {/* Expanded Grid */}
      {day.isExpanded && (
        <div>
          {/* Description */}
          {(day.description || day.isExpanded) && (
            <div className="px-4 py-2 bg-gray-50/50 border-b border-gray-100">
              <textarea
                value={day.description}
                onChange={(e) => onUpdateDay({ description: e.target.value })}
                rows={2}
                className="w-full text-xs leading-5 text-gray-600 bg-transparent border-none focus:outline-none focus:ring-1 focus:ring-blue-300 rounded px-1 resize-none"
                placeholder="Day description / activities..."
              />
              <div className="flex items-center justify-between gap-2 mt-0.5 px-1">
                <span className="text-xs text-gray-400 truncate">
                  {writtenFrom && (writtenFrom.length > 0
                    ? <>From your library: {writtenFrom.map(s => `${s.name}${s.otherTier ? ` (${s.tier} text)` : ''}`).join(' · ')}</>
                    : 'Nothing for this day in your library — written from the day’s services')}
                </span>
                {onRewriteDescription && (
                  <button type="button" onClick={onRewriteDescription} disabled={rewriting}
                    title="Write this day from your Content Library and Writing Rules"
                    className="shrink-0 text-xs text-[#556B2F] hover:underline disabled:opacity-50">
                    {rewriting ? 'Writing…' : day.description.trim() ? 'Rewrite from library' : 'Write from library'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Day Type + Component Overrides (rich gate inputs) */}
          <div className="px-4 py-2 bg-primary-50/40 border-b border-primary-100/40">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="text-xs font-semibold text-primary-700 uppercase tracking-wider">Day Type</label>
              <select
                value={activeDayType}
                onChange={(e) => onUpdateDay({ dayType: e.target.value as DayType })}
                className="text-xs border border-primary-200 bg-white rounded px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-primary-400"
              >
                {DAY_TYPES.map(t => (
                  <option key={t} value={t}>{DAY_TYPE_LABELS[t]}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowDayTypeOverrides(s => !s)}
                className="text-xs text-primary-600 hover:text-primary-800 underline-offset-2 hover:underline"
              >
                {showDayTypeOverrides ? 'hide overrides' : 'override components'}
              </button>
              <span className="text-xs text-primary-500/80 ml-auto">
                What happens on this day — saved with the itinerary.
              </span>
            </div>

            {showDayTypeOverrides && (
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                {([
                  ['overnight', 'Overnight'],
                  ['hasSightseeing', 'Sightseeing'],
                  ['airportArrival', 'Airport arrival'],
                  ['airportDeparture', 'Airport departure'],
                  ['hotelCheckIn', 'Hotel check-in'],
                  ['hotelCheckOut', 'Hotel check-out'],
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
                      <span className={isOverridden ? 'font-semibold text-primary-700' : ''}>{label}</span>
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); onUpdateDay({ [key]: undefined } as Partial<GridDay>) }}
                          className="text-xs text-primary-400 hover:text-primary-700"
                          title="Clear override (use the preset's default)"
                        >
                          ⨯
                        </button>
                      )}
                    </label>
                  )
                })}
                <label className="flex items-center gap-1.5 col-span-2 sm:col-span-3 text-gray-700">
                  <span>Intercity:</span>
                  <select
                    value={effectiveIntercity}
                    onChange={(e) => onUpdateDay({ intercity: e.target.value as Intercity })}
                    className="text-xs border border-gray-200 rounded px-2 py-0.5"
                  >
                    <option value="none">none</option>
                    <option value="road">road</option>
                    <option value="flight">flight</option>
                  </select>
                  {day.intercity !== undefined && day.intercity !== null && (
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); onUpdateDay({ intercity: undefined } as Partial<GridDay>) }}
                      className="text-xs text-primary-400 hover:text-primary-700"
                      title="Clear override"
                    >
                      reset
                    </button>
                  )}
                </label>
              </div>
            )}
          </div>

          {/* GROUP SERVICES */}
          <div className="border-b border-gray-100">
            <div className="px-4 py-1.5 bg-amber-50/70 border-b border-amber-100/50 flex items-center justify-between">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider">Group Services</span>
              <span className="text-xs text-amber-600 font-medium">
                {sym}{cv(calc.groupTotal).toFixed(2)} ÷ {config.pax} pax = <strong>{sym}{cv(calc.groupPerPerson).toFixed(2)}/pp</strong>
              </span>
            </div>
            {GROUP_SLOTS.filter(shown).map(def => renderSlot(def))}
            {!GROUP_SLOTS.some(shown) && (
              <div className="px-4 py-2 text-xs text-gray-400 italic">No group services</div>
            )}
          </div>

          {/* PER-PERSON SERVICES — a line and a gap above: the same day, in two parts */}
          <div data-day-part="per-person" className="mt-3 border-t-2 border-primary-600">
            <div className="px-4 py-1.5 bg-primary-50/70 border-b border-primary-100/50 flex items-center justify-between">
              <span className="text-xs font-bold text-primary-700 uppercase tracking-wider">Per-Person Services</span>
              <span className="text-xs text-primary-600 font-medium">
                <strong>{sym}{cv(calc.perPersonTotal).toFixed(2)}{each}</strong>
              </span>
            </div>
            {PP_SLOTS.filter(shown).map(def => renderSlot(def))}
            {!PP_SLOTS.some(shown) && (
              <div className="px-4 py-2 text-xs text-gray-400 italic">No per-person services</div>
            )}
          </div>

          {/* Add a service this day does not have yet */}
          <div className="px-4 py-2 border-t border-gray-100 flex flex-wrap items-center gap-1.5">
            {addable.length > 0 && (
              <>
                <span className="text-xs font-medium text-gray-500 mr-1">Add service:</span>
                {addable.map(def => (
                  <button
                    key={def.slotId}
                    type="button"
                    onClick={() => setRevealed(prev => new Set(prev).add(def.slotId))}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-xs text-gray-600 bg-white border border-gray-200 rounded-full hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50"
                  >
                    <Plus className="w-3 h-3" />
                    {def.label}
                  </button>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => { setShowEmpty(v => !v); setRevealed(new Set()) }}
              className="ml-auto text-xs text-gray-400 hover:text-gray-700 underline-offset-2 hover:underline"
            >
              {showEmpty ? 'Hide empty services' : 'Show all services'}
            </button>
          </div>

          {/* DAY TOTAL */}
          <div className="px-4 py-2.5 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Day {day.dayNumber} Total</span>
            <div className="text-right flex items-center gap-4">
              <span className="text-xs text-gray-400">{party ? `${gridPartyText(config)}:` : `× ${config.pax} pax =`} {sym}{cv(calc.dailyTotal).toFixed(2)}</span>
              <span className="text-sm font-bold text-gray-900">{sym}{cv(calc.dailyPerPerson).toFixed(2)}{each}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
