'use client'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { cityOptionsFor } from '@/components/CitySelect'

import { useRateRowFormat } from '@/hooks/useRateCurrencySymbol'

export const dynamic = 'force-dynamic'

import React, { useEffect, useMemo, useState, useRef } from 'react'
import Link from 'next/link'
import ToolbarMenu from '@/components/ToolbarMenu'
import { sampleTemplateCsv } from '@/lib/tours/template-csv'
import { sampleDaysCsv } from '@/lib/tours/itinerary-csv'
import { readDayMeals, summarizeMeals, mealStatusLabel, MEAL_SLOTS, type DayMeals, type DayMealStatus, type MealSlot } from '@/lib/tours/day-meals'
import BlockPicker from '@/components/day-blocks/BlockPicker'
import type { GridBlock } from '@/lib/day-blocks/grid-apply'
import { blockToTourDay } from '@/lib/day-blocks/tour-form'
import {
  Map,
  Plus,
  Download,
  Upload,
  FileText,
  Edit,
  Trash2,
  X,
  Check,
  LayoutGrid,
  List,
  Table2,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  Calendar,
  Users,
  Star,
  Layers,
  MapPin,
  Calculator,
  Loader2,
  Landmark,
  Moon,
  Timer,
  Bus,
  CornerUpLeft,
  Ship,
  Hotel,
  Utensils,
  Lock,
  Sparkles,
  Lightbulb
} from 'lucide-react'

import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useTierConfigs, useVocabulary } from '@/components/vocabulary'
import { isOnRequestVehicle } from '@/lib/pricing/people-prices'
import { suggestTourType, durationForType, isSingleDayType } from '@/lib/tours/tour-type'
import { namesSeveralPlaces, severalPlacesReason } from '@/lib/tours/day-city'
import { applyDayForm, wordedAttractions } from '@/lib/tours/day-edit'
import { legRoute, legAssistance, arrivalDayIndex, routeAirportCode, sanitizeLegAssist, type LegAssist } from '@/lib/pricing/flight-leg'
import { sanitizeTransportLines, isIntercityType, withSightseeingLength, type TransportLine } from '@/lib/pricing/transport-lines'
import { sightseeingStatement, isDayTourProgramme, dayTourNamesNoAttractions, SIGHTSEEING_NOT_STATED, SIGHTSEEING_HOW_TO_STATE, DAY_TOUR_NO_ATTRACTIONS } from '@/lib/tours/day-sightseeing'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

// ============================================
// INTERFACES
// ============================================

interface TourVariation {
  id: string
  template_id: string
  variation_code: string
  variation_name: string
  tier: string
  group_type: 'private' | 'shared'
  min_pax: number
  max_pax: number
  optimal_pax?: number
  inclusions: string[]
  exclusions: string[]
  optional_extras?: string[]
  guide_type?: string
  guide_languages?: string[]
  vehicle_type?: string
  accommodation_standard?: string
  meal_quality?: string
  is_active: boolean
}

interface TourTemplate {
  id: string
  template_code: string
  default_transportation_service?: string | null
  transportation_city?: string | null
  template_name: string
  tour_theme?: string
  tour_type: string
  duration_days: number
  duration_nights?: number
  duration_hours?: number | null
  cities_covered?: string[]
  short_description?: string
  long_description?: string
  highlights?: string[]
  main_attractions?: string[]
  best_for?: string[]
  physical_level?: string
  image_url?: string
  is_featured: boolean
  is_active: boolean
  created_at: string
  variations?: TourVariation[]
  itinerary?: ItineraryDay[]
  meals_included?: string[]
  pickup_required?: boolean
  age_suitability?: string
  inclusions?: string[]   // NEW: What's included
  exclusions?: string[]   // NEW: What's not included
}

// NEW: Itinerary Day interface
interface ItineraryDay {
  /** "No guided sightseeing on this day" — lib/tours/day-sightseeing.ts. */
  sightseeing?: 'none'
  day: number
  title: string
  description: string
  /** Where the day IS. Stored, not read out of the title: an unplaced day
   *  used to be priced as Cairo, and now records a gap instead. */
  city?: string
  /** Where the night is spent. Stored, not guessed from the words: one day
   *  saying "cruise" used to make every night in the programme a cruise
   *  night (11 of 12 on a live 12-day tour). */
  accommodation_type?: 'hotel' | 'cruise' | 'none'
  meals: DayMeals
  /** Names, for display and for the engine's text fallback. */
  attractions?: string[]
  /** Explicit entrance_fees ids — the engine prices THESE and ignores
   *  wording when present (A-item 13). */
  attraction_ids?: string[]
  activity_ids?: string[]
  /** A land package starts on this day (migration 462). */
  land_package_id?: string
  /** How this day travels (B-item 2). Absent = road. flight/train = the
   *  previous day's city → this day's; sleeping train = this day's city →
   *  the next day's (board tonight, wake there — no hotel that night). */
  transport_type?: 'flight' | 'train' | 'sleeping_train'
  /** The EXACT ticket row when several serve the route ("Auto" = resolve
   *  by route at pricing time; ambiguity becomes a named hole). */
  transport_rate_id?: string
  /** The leg's own route, when it is not "yesterday's city → today's", and a
   *  flight's airport assistance (lib/pricing/flight-leg.ts). */
  leg_from?: string
  leg_to?: string
  leg_assist?: LegAssist
  /** The whole day is spent in the air — nothing on it is sold. */
  in_transit?: boolean
  /** Road beside a ticket, or no vehicle on a road day; absent = as always. */
  road_transfers?: boolean
  /** The day's own transport list; absent = the rules decide. */
  transport_lines?: TransportLine[]
  /** Airport, hotel and (cruise_embark / cruise_disembark) boarding flags. */
  services?: Record<string, unknown>
  /** The hotel for this night, chosen per tier — the engine pins to it. */
  property_by_tier?: Record<string, string>
  /** A non-sightseeing transfer in town: sound & light, the market, dinner. */
  city_transfer?: boolean
  /** A day trip: where the party stays tonight, the sightseeing being in
   *  `city` (lib/pricing/day-trip). */
  day_trip_from?: string
  /** Four hours, eight, or twelve — the agency prices those as different
   *  transport routes. */
  sightseeing_length?: 'half_day' | 'day_tour' | 'long_day_tour'
}

/** A ticket row the Travel picker can name (B-item 2). */
interface TicketOption {
  id: string
  label: string
}
/** A ticket rate row as the rates APIs return it. */
type TicketRow = Record<string, unknown>

interface Toast {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

// NEW: Attraction interface from entrance_fees
interface Attraction {
  rate_currency?: string | null
  id: string
  attraction_name: string
  city: string
  eur_rate: number
  non_eur_rate: number
}

/** An activity the operator can add to a day (the motorboat at Philae). */
interface LandPackageOption {
  id: string
  package_name: string
  duration_days: number
  is_active: boolean
}

interface ActivityOption {
  id: string
  activity_name: string
  city?: string | null
  pricing_type?: string | null
  unit_label?: string | null
}

type ViewMode = 'table' | 'cards' | 'compact'

// ============================================
// CONSTANTS
// ============================================
// Cities come from the company's own destinations (useDestinationCities) —
// a fixed list of Egyptian cities offered nothing to an agency elsewhere.

// The WORDS for tour types, physical levels, "best for" and themes are the
// agency's own now — Settings → Your vocabulary (migration 358). The KEYS
// below are still the app's: day_tour and stopover are what make a tour
// measured in hours instead of days, so that logic stays keyed, not worded.
// Which types are measured in HOURS is the agency's own answer now: a type
// whose vocabulary entry says it covers at most one day (migration 363). The
// hardcoded list this replaced treated Sawa Tours' "OverDay Trip" — a day
// trip — as multi-day, and held it to 2 days and a night.
const isSingleDayTourType = (tourType: string | null | undefined, singleDayKeys: ReadonlySet<string>) =>
  !!tourType && singleDayKeys.has(tourType)

// Human-readable duration: hours for a single-day tour that has them, else the
// classic "days/nights" shorthand.
const formatTourDuration = (t: {
  tour_type?: string | null
  duration_days?: number | null
  duration_nights?: number | null
  duration_hours?: number | null
}, singleDayKeys: ReadonlySet<string>): string => {
  if (t.duration_hours && isSingleDayTourType(t.tour_type, singleDayKeys)) {
    return `${t.duration_hours}h`
  }
  const days = t.duration_days || 0
  const nights = t.duration_nights || 0
  return `${days}D${nights ? `/${nights}N` : ''}`
}

// ============================================
// TOAST COMPONENT
// ============================================
function ToastNotification({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  useEffect(() => {
    // Anything that is not a plain success now carries something to act on —
    // an instruction, a refusal reason, a list of columns that were not read.
    // Four seconds is not long enough to read one, and a toast that vanishes
    // mid-sentence is the same as no message at all.
    const timer = setTimeout(onClose, toast.type === 'success' ? 4000 : 12000)
    return () => clearTimeout(timer)
  }, [onClose, toast.type])

  const bgColor = toast.type === 'success' ? 'bg-green-50 border-green-200' :
                  toast.type === 'error' ? 'bg-red-50 border-red-200' :
                  'bg-blue-50 border-blue-200'
  
  const iconColor = toast.type === 'success' ? 'text-green-600' :
                    toast.type === 'error' ? 'text-red-600' :
                    'text-blue-600'
  
  const textColor = toast.type === 'success' ? 'text-green-800' :
                    toast.type === 'error' ? 'text-red-800' :
                    'text-blue-800'

  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-lg border shadow-lg max-w-xl ${bgColor} animate-slide-in`}>
      {toast.type === 'success' ? (
        <CheckCircle2 className={`w-5 h-5 flex-shrink-0 mt-0.5 ${iconColor}`} />
      ) : (
        <AlertCircle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${iconColor}`} />
      )}
      <span className={`text-sm font-medium ${textColor}`}>{toast.message}</span>
      <button onClick={onClose} className={`ml-2 flex-shrink-0 ${iconColor} hover:opacity-70`}>
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

// ============================================
// ATTRACTION SEARCH DROPDOWN COMPONENT
// ============================================
interface AttractionDropdownProps {
  attractions: Attraction[]
  selectedAttractions: string[]
  onSelect: (attractionName: string) => void
  onRemove: (index: number) => void
}

function AttractionDropdown({ attractions, selectedAttractions, onSelect, onRemove }: AttractionDropdownProps) {
  const { fmtRate } = useRateRowFormat()
  const [searchTerm, setSearchTerm] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Filter attractions based on search term and exclude already selected
  const filteredAttractions = attractions.filter(a => 
    a.attraction_name.toLowerCase().includes(searchTerm.toLowerCase()) &&
    !selectedAttractions.includes(a.attraction_name)
  )

  // Group by city
  const groupedAttractions = filteredAttractions.reduce((acc, attr) => {
    const city = attr.city || 'Other'
    if (!acc[city]) acc[city] = []
    acc[city].push(attr)
    return acc
  }, {} as Record<string, Attraction[]>)

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelect = (attractionName: string) => {
    onSelect(attractionName)
    // Keep the dropdown OPEN so the operator can add several attractions in a
    // row without reopening after each pick. Clear the search so the full
    // remaining list is scrollable, and keep focus on the input.
    setSearchTerm('')
    setIsOpen(true)
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-2">
      {/* Search Input with Dropdown */}
      <div className="relative" ref={dropdownRef}>
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setIsOpen(true)
            }}
            onFocus={() => setIsOpen(true)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent"
            placeholder="Search attractions to add..."
          />
        </div>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
            {Object.keys(groupedAttractions).length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-500">
                {searchTerm ? 'No attractions found' : 'Type to search attractions...'}
              </div>
            ) : (
              Object.entries(groupedAttractions).map(([city, cityAttractions]) => (
                <div key={city}>
                  <div className="px-3 py-1.5 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {city}
                  </div>
                  {cityAttractions.map(attr => (
                    <button
                      key={attr.id}
                      type="button"
                      onClick={() => handleSelect(attr.attraction_name)}
                      className="w-full px-4 py-2 text-left hover:bg-green-50 transition-colors flex items-center justify-between group"
                    >
                      <div>
                        <p className="text-sm text-gray-900">{attr.attraction_name}</p>
                        <p className="text-xs text-gray-500">
                          EUR passport: {fmtRate(attr.eur_rate, attr, 0)} / Non-EUR: {fmtRate(attr.non_eur_rate, attr, 0)}
                        </p>
                      </div>
                      <Plus className="w-4 h-4 text-gray-400 group-hover:text-green-600" />
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Selected Attractions Tags */}
      <div className="flex flex-wrap gap-2">
        {selectedAttractions.map((attraction, index) => (
          <span 
            key={index} 
            className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-xs border border-green-200"
          >
            <Landmark className="w-3 h-3" />{attraction}
            <button 
              type="button" 
              onClick={() => onRemove(index)} 
              className="text-green-500 hover:text-green-700 ml-1"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        {selectedAttractions.length === 0 && (
          <span className="text-xs text-gray-400 italic">No attractions selected</span>
        )}
      </div>
    </div>
  )
}

// ============================================
// ITINERARY EDITOR - Add one day at a time (like Highlights)
// ============================================
interface ItineraryEditorProps {
  itinerary: ItineraryDay[]
  onChange: (itinerary: ItineraryDay[]) => void
  /** The entrance-fee catalogue, for picking attractions BY ID. */
  attractionOptions: Attraction[]
  /** The activities catalogue, for adding an activity to a day BY ID. */
  activityOptions: ActivityOption[]
  /** Rates → Land packages, for starting a package on a day (migration 462). */
  landPackageOptions?: LandPackageOption[]
  /** Ticket catalogues for the Travel picker (B-item 2). */
  ticketOptions: Record<'flight' | 'train' | 'sleeping_train', TicketOption[]>
  /** The tiers this template is sold at: a night is chosen PER TIER, because
   *  the same programme at two tiers is two different hotels. */
  tiers: Array<{ key: string; label: string }>
  /** The tour's type. A day tour is priced as sightseeing whatever its days
   *  say, and has no night — so the editor asks different questions of it. */
  tourType?: string | null
}

function ItineraryEditor({ itinerary, onChange, attractionOptions, activityOptions, landPackageOptions = [], ticketOptions, tiers, tourType }: ItineraryEditorProps) {
  const { cities: destinationCities } = useDestinationCities()
  // The same test the engine applies. `+ 1` while adding: a first day being
  // written into an empty programme is about to be a one-day tour.
  const isDayTour = isDayTourProgramme(tourType, Math.max(itinerary.length, 1))
  const [dayTitle, setDayTitle] = useState('')
  const [dayDescription, setDayDescription] = useState('')
  // Tri-state per meal. The checkboxes could only say included-or-nothing,
  // so a restaurant lunch the operator prices separately had no way to be
  // recorded here, only via the days sheet.
  // '' = not yet stated. THE RULE: a day is not added until all three meals are
  // stated — hotel, restaurant, or not provided. A cost line is never defaulted.
  const [dayMeals, setDayMeals] = useState<Record<MealSlot, DayMealStatus | ''>>({ breakfast: '', lunch: '', dinner: '' })
  const [dayMealsError, setDayMealsError] = useState<string | null>(null)
  // Picked BY ID from the entrance-fee catalogue: the engine prices these
  // rows exactly and ignores the title's wording (A-item 13).
  const [dayAttractions, setDayAttractions] = useState<Array<{ id: string; name: string }>>([])
  // Activities added to this day, BY ID from the activities catalogue (the
  // motorboat at Philae). The engine prices them; a cruise day skips them.
  const [dayActivities, setDayActivities] = useState<Array<{ id: string; name: string }>>([])
  const [dayLandPackage, setDayLandPackage] = useState('')
  // Travel mode + optional exact row (B-item 2). '' = road, as before.
  const [dayTransportType, setDayTransportType] = useState<'' | 'flight' | 'train' | 'sleeping_train'>('')
  const [dayTransportRateId, setDayTransportRateId] = useState('')
  const [dayLegFrom, setDayLegFrom] = useState('')
  const [dayLegTo, setDayLegTo] = useState('')
  // Only the ends the operator SET; an end left alone keeps the day's default.
  const [dayLegAssist, setDayLegAssist] = useState<LegAssist>({})
  // Where the day is, and where the night is spent. Both were guessed from
  // the title before: an unplaced day priced as Cairo, and one mention of a
  // cruise made every night a cruise night.
  const [dayCity, setDayCity] = useState('')
  /** The hotel chosen for this night, per tier. Empty = the engine picks. */
  const [dayProperties, setDayProperties] = useState<Record<string, string>>({})
  /** A transfer to somewhere else in town that is not sightseeing. */
  const [dayCityTransfer, setDayCityTransfer] = useState(false)
  /** A day trip: where the party stays tonight; '' = an ordinary day. */
  const [dayTripFromCity, setDayTripFromCity] = useState('')
  // Road beside a ticket / no vehicle on a road day. '' = not stated.
  const [dayRoad, setDayRoad] = useState<'' | 'on' | 'off'>('')
  // The day's own transport list; null = automatic (the rules decide).
  const [dayTransportLines, setDayTransportLines] = useState<TransportLine[] | null>(null)
  const [transportPreview, setTransportPreview] = useState<Array<{ serviceType: string; city: string; route?: { from: string; to: string }; vehicleType: string; label: string; cost: number | null; reason?: string; rateName?: string; derived: boolean }> | null>(null)
  const { items: transportTypeItems, labelFor: transportTypeLabel } = useVocabulary('transport_service_type')
  // The vehicles a day has to ask for (a 4x4): offered on each transport line.
  const { items: vehicleTypeItems } = useVocabulary('vehicle_type')
  const jeeps = vehicleTypeItems.filter(isOnRequestVehicle)
  /** The day's lines as the rules set them, to change from there. */
  const automaticLines = (): TransportLine[] => (transportPreview ?? []).map(l => ({ service_type: l.serviceType, ...(l.route ? { from: l.route.from, to: l.route.to } : { city: l.city }) }))
  const vehicleChoice = (value: string | undefined, onPick: (v: string | undefined) => void) => (jeeps.length === 0 && !value ? null : (
    <select value={value ?? ''} onChange={e => onPick(e.target.value || undefined)} aria-label="Vehicle" className="px-1.5 py-1 border border-gray-300 rounded bg-white">
      <option value="">Car for the group</option>
      {jeeps.map(j => <option key={j.key} value={j.key}>{j.label}</option>)}
      {value && !jeeps.some(j => j.key === value) && <option value={value}>{value}</option>}
    </select>
  ))
  // Boarding / leaving the ship: only what the operator set.
  const [dayCruiseAssist, setDayCruiseAssist] = useState<{ embark?: boolean; disembark?: boolean }>({})
  const [dayNoSightseeing, setDayNoSightseeing] = useState(false)
  /** How long the sightseeing runs: four hours, eight, or twelve. */
  const [dayLength, setDayLength] = useState<'' | 'half_day' | 'day_tour' | 'long_day_tour'>('')
  /** What is on file for this day's city, per tier, for the pickers. */
  const [cityHotels, setCityHotels] = useState<Record<string, Array<{ id: string; name: string }>>>({})
  const [dayNight, setDayNight] = useState<'' | 'hotel' | 'cruise' | 'none' | 'in_transit'>('')
  /** The day being edited, or null when the form is adding a new one. */
  const [editingDayIndex, setEditingDayIndex] = useState<number | null>(null)

  // The agency's day blocks (Settings → Day blocks): "Fill from a block"
  // fills this form; the operator reviews it and adds the day as always.
  const [blocks, setBlocks] = useState<GridBlock[]>([])
  const [blockFill, setBlockFill] = useState<{ code: string; notes: string[] } | null>(null)
  useEffect(() => {
    let live = true
    fetch('/api/day-blocks')
      .then(r => r.json())
      .then(j => { if (live && j?.success) setBlocks((j.data.blocks as (GridBlock & { is_active: boolean })[]).filter(b => b.is_active)) })
      .catch(() => undefined)
    return () => { live = false }
  }, [])

  const fillFromBlock = (block: GridBlock) => {
    const fill = blockToTourDay(block, attractionOptions, { dayTour: isDayTour })
    setDayTitle(fill.title)
    setDayDescription(fill.description)
    setDayCity(fill.city)
    setDayNight(fill.night)
    setDayMeals(fill.meals)
    setDayMealsError(null)
    setDayAttractions(fill.picked)
    setDayTransportType(fill.transportType)
    setDayTransportRateId('')
    setDayLegFrom(fill.legFrom)
    setDayLegTo(fill.legTo)
    setDayTripFromCity(fill.dayTripFrom)
    setDayLength(fill.length)
    setDayNoSightseeing(fill.noSightseeing)
    setDayCruiseAssist(fill.cruiseAssist)
    setBlockFill({ code: block.code, notes: fill.notes })
  }

  // What this city has on file, per tier. Loaded only when a city is named:
  // the picker is an offer to be exact, not a requirement.
  useEffect(() => {
    // A day trip's night is where the party stays, not where it sightsees.
    const city = (dayTransportType ? '' : dayTripFromCity.trim()) || dayCity.trim()
    if (!city || tiers.length === 0) {
      setCityHotels({})
      return
    }
    let cancelled = false
    ;(async () => {
      const next: Record<string, Array<{ id: string; name: string }>> = {}
      await Promise.all(
        tiers.map(async t => {
          try {
            // A cruise night is chosen from the SHIPS, a hotel night from the
            // hotels in that city. Same idea, different catalogue.
            const url =
              dayNight === 'cruise'
                ? `/api/rates/cruises?tier=${encodeURIComponent(t.key)}&active_only=true`
                : `/api/rates/hotels?city=${encodeURIComponent(city)}&tier=${encodeURIComponent(t.key)}&active_only=true`
            const res = await fetch(url)
            const data = await res.json()
            const rows = (data?.data ?? data?.rates ?? data?.cruises ?? []) as Array<Record<string, unknown>>
            next[t.key] = rows.map(r => ({
              id: String(r.id),
              name: String(r.property_name ?? r.ship_name ?? r.name ?? 'Unnamed'),
            }))
          } catch {
            next[t.key] = []
          }
        })
      )
      if (!cancelled) setCityHotels(next)
    })()
    return () => { cancelled = true }
  }, [dayCity, dayTripFromCity, dayTransportType, dayNight, tiers])

  const setMeal = (slot: MealSlot, status: DayMealStatus | '') => {
    setDayMealsError(null)
    setDayMeals(prev => ({ ...prev, [slot]: status }))
  }

  const addDayAttraction = (id: string) => {
    if (!id) return
    const attr = attractionOptions.find(a => a.id === id)
    if (!attr || dayAttractions.some(a => a.id === id)) return
    setDayAttractions(prev => [...prev, { id: attr.id, name: attr.attraction_name }])
  }

  const addDayActivity = (id: string) => {
    if (!id) return
    const act = activityOptions.find(a => a.id === id)
    if (!act || dayActivities.some(a => a.id === id)) return
    setDayActivities(prev => [...prev, { id: act.id, name: act.activity_name }])
  }

  const resetDayForm = () => {
    setBlockFill(null)
    setDayTitle('')
    setDayDescription('')
    setDayMeals({ breakfast: '', lunch: '', dinner: '' })
    setDayAttractions([])
    setDayActivities([])
    setDayLandPackage('')
    setDayTransportType('')
    setDayTransportRateId('')
    setDayLegFrom('')
    setDayLegTo('')
    setDayLegAssist({})
    setDayCity('')
    setDayNight('')
    setDayProperties({})
    setDayCityTransfer(false)
    setDayTripFromCity('')
    setDayRoad('')
    setDayCruiseAssist({})
    setDayTransportLines(null)
    setDayNoSightseeing(false)
    setDayLength('')
    setEditingDayIndex(null)
  }

  /** The add/edit form. A twelve-day programme is taller than the modal, so
   *  editing day 9 used to change a form the operator could not see. */
  const dayFormRef = useRef<HTMLDivElement>(null)

  /** Load a day back into the form to change it. Until now a day could only
   *  be added or removed, so correcting a typo meant rebuilding it. */
  const editDay = (index: number) => {
    const day = itinerary[index]
    if (!day) return
    dayFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const meals = readDayMeals(day.meals)
    setEditingDayIndex(index)
    setDayTitle(day.title || '')
    setDayDescription(day.description || '')
    setDayMeals({ breakfast: meals.breakfast, lunch: meals.lunch, dinner: meals.dinner } as typeof dayMeals)
    setDayAttractions((day.attraction_ids || []).map((id, i) => ({ id, name: (day.attractions || [])[i] || id })))
    setDayActivities((day.activity_ids || []).map((id: string) => ({ id, name: activityOptions.find(a => a.id === id)?.activity_name || id })))
    setDayLandPackage(day.land_package_id || '')
    setDayTransportType((day.transport_type as typeof dayTransportType) || '')
    setDayTransportRateId(day.transport_rate_id || '')
    setDayLegFrom(day.leg_from || '')
    setDayLegTo(day.leg_to || '')
    setDayLegAssist(sanitizeLegAssist(day.leg_assist) ?? {})
    setDayCity(day.city || '')
    setDayProperties((day.property_by_tier as Record<string, string>) || {})
    setDayCityTransfer(day.city_transfer === true)
    setDayTripFromCity(day.day_trip_from || '')
    setDayRoad(day.road_transfers === true ? 'on' : day.road_transfers === false ? 'off' : '')
    setDayTransportLines(sanitizeTransportLines(day.transport_lines) ?? null)
    const svc = (day.services ?? {}) as Record<string, unknown>
    setDayCruiseAssist({
      ...(typeof svc.cruise_embark === 'boolean' ? { embark: svc.cruise_embark } : {}),
      ...(typeof svc.cruise_disembark === 'boolean' ? { disembark: svc.cruise_disembark } : {}),
    })
    setDayNoSightseeing(day.sightseeing === 'none')
    setDayLength((day.sightseeing_length as typeof dayLength) || '')
    setDayNight(day.in_transit === true ? 'in_transit' : ((day.accommodation_type as typeof dayNight) || ''))
    setDayMealsError(null)
  }

  // The leg this day's ticket runs, and its airport assistance, exactly as
  // pricing reads them (lib/pricing/flight-leg.ts) — so the greyed route and
  // the ticked boxes ARE what will be priced.
  const formDayIndex = editingDayIndex ?? itinerary.length
  const isArrivalDayForm = formDayIndex === (itinerary.length === 0 ? 0 : arrivalDayIndex(itinerary))
  const usualLeg = dayTransportType
    ? legRoute(dayTransportType, { city: dayCity }, itinerary[formDayIndex - 1], itinerary[formDayIndex + 1])
    : { from: '', to: '' }
  const shownAssist = legAssistance(dayLegAssist, isArrivalDayForm)
  const legFromCode = routeAirportCode(dayLegFrom.trim() || usualLeg.from)
  const legToCode = routeAirportCode(dayLegTo.trim() || usualLeg.to)

  // What the road choice prices for THIS travel mode — the engine's rule
  // (lib/auto-pricing-service extraTransfersFor), said in words.
  const roadSentence = (() => {
    const mode = dayTransportType
    if (!mode) return dayRoad === 'off' ? 'No vehicle this day — a walking day, or one the hotel\u2019s own shuttle covers.' : 'A road day has its vehicle: the day tour, the intercity move, the airport run.'
    if (dayRoad !== 'on') return 'The ticket only, as always. Switch road On to add the transfers at each end.'
    if (mode === 'flight') return 'The ticket, plus the transfer to the airport it leaves from and from the airport it lands at (unless the day already has a vehicle there).'
    if (mode === 'train') return 'The ticket, plus the transfer to the station and from the station at the other end.'
    return 'The ticket, plus the transfer to the station tonight and from the station on arrival tomorrow.'
  })()
  // Boarding / leaving the ship, as pricing derives them when not stated.
  const cruiseAssistDefaults = (() => {
    const idx = editingDayIndex ?? itinerary.length
    const prev = itinerary[idx - 1]
    const aboard = dayNight === 'cruise'
    const wasAboard = prev?.accommodation_type === 'cruise'
    return { embark: aboard && !wasAboard, disembark: !aboard && wasAboard }
  })()

  // The preview reads the day AS THE FORM HAS IT — built exactly the way Save
  // builds it — so what is shown is what will be priced once saved.
  const formDayForPreview = useMemo(() => {
    const existing = editingDayIndex === null ? null : (itinerary[editingDayIndex] as unknown as Record<string, unknown>)
    return applyDayForm(existing, {
      title: dayTitle || 'Day', description: dayDescription, meals: { ...dayMeals }, picked: dayAttractions,
      transportType: dayTransportType, transportRateId: dayTransportRateId, legFrom: dayLegFrom, legTo: dayLegTo, legAssist: dayLegAssist,
      city: dayCity, night: dayNight, cityTransfer: dayCityTransfer, dayTripFrom: dayTransportType || dayNight === 'cruise' || dayNight === 'in_transit' ? '' : dayTripFromCity, roadTransfers: dayRoad === '' ? undefined : dayRoad === 'on',
      cruiseAssist: dayCruiseAssist, transportLines: dayTransportLines ?? undefined,
      length: dayLength, propertiesByTier: dayProperties, noSightseeing: dayNoSightseeing,
      activityIds: dayActivities.map(a => a.id),
      landPackageId: dayLandPackage,
    }, editingDayIndex === null ? itinerary.length + 1 : itinerary[editingDayIndex].day)
  }, [editingDayIndex, itinerary, dayTitle, dayDescription, dayMeals, dayAttractions, dayActivities, dayLandPackage, dayTransportType, dayTransportRateId, dayLegFrom, dayLegTo, dayLegAssist, dayCity, dayNight, dayCityTransfer, dayTripFromCity, dayRoad, dayCruiseAssist, dayTransportLines, dayLength, dayProperties, dayNoSightseeing])
  useEffect(() => {
    const idx = editingDayIndex ?? itinerary.length
    const days = itinerary.map((d, i) => (i === idx ? formDayForPreview : d))
    if (idx === itinerary.length) days.push(formDayForPreview as unknown as ItineraryDay)
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetch('/api/tours/transport-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ itinerary: days, tour_type: tourType, pax: 2 }) })
        .then(r => r.json())
        .then(j => { if (j?.success) setTransportPreview((j.data as Array<{ day: number; lines: typeof transportPreview }>)[idx]?.lines ?? []) })
        .catch(() => undefined)
    }, 400)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [formDayForPreview, itinerary, editingDayIndex, tourType])

  const addDay = () => {
    const unstated = MEAL_SLOTS.filter(k => dayMeals[k] === '')
    if (unstated.length) {
      setDayMealsError(`State ${unstated.join(', ')} for this day — hotel, restaurant, or not provided. A meal is a cost line and part of the agreement with the customer.`)
      return
    }
    if (!dayTitle.trim()) return
    // A day is in ONE city — every rate for it is looked up by that city. The
    // field below already says why; saving a list would only hide it again.
    if (namesSeveralPlaces(dayCity)) return
    
    // Built ON the day being edited, not in place of it: the form shows only
    // part of a day, and everything it does not show — the services block,
    // worded attractions, a city left blank here — used to be deleted on Save
    // (lib/tours/day-edit.ts).
    const existing = editingDayIndex === null ? null : (itinerary[editingDayIndex] as unknown as Record<string, unknown>)
    const newDay = applyDayForm(existing, {
      title: dayTitle,
      description: dayDescription,
      // The object shape, not the legacy array: it is what the pricing engine
      // calls the new format, what the days CSV round-trips, and the only one
      // that can say 'external'.
      meals: { ...dayMeals },
      picked: dayAttractions,
      transportType: dayTransportType,
      transportRateId: dayTransportRateId,
      legFrom: dayLegFrom,
      legTo: dayLegTo,
      legAssist: dayLegAssist,
      city: dayCity,
      night: dayNight,
      cityTransfer: dayCityTransfer,
      dayTripFrom: dayTransportType || dayNight === 'cruise' || dayNight === 'in_transit' ? '' : dayTripFromCity,
      roadTransfers: dayRoad === '' ? undefined : dayRoad === 'on',
      transportLines: dayTransportLines ?? undefined,
      cruiseAssist: dayCruiseAssist,
      length: dayLength,
      propertiesByTier: dayProperties,
      noSightseeing: dayNoSightseeing,
      activityIds: dayActivities.map(a => a.id),
      landPackageId: dayLandPackage,
    }, editingDayIndex === null ? itinerary.length + 1 : itinerary[editingDayIndex].day) as unknown as ItineraryDay

    if (editingDayIndex === null) {
      onChange([...itinerary, newDay])
    } else {
      onChange(itinerary.map((d, i) => (i === editingDayIndex ? newDay : d)))
    }

    resetDayForm()
  }

  const removeDay = (index: number) => {
    const newItinerary = itinerary
      .filter((_, i) => i !== index)
      .map((day, i) => ({ ...day, day: i + 1 })) // Re-number days
    onChange(newItinerary)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      addDay()
    }
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium text-gray-600">
        Day-by-Day Itinerary
        <span className="ml-2 text-gray-400 font-normal">({itinerary.length} day{itinerary.length !== 1 ? 's' : ''} added)</span>
        {itinerary.length > 0 && (
          <span className="ml-2 text-gray-400 font-normal">
            — every day below can be changed: press Edit on it.
          </span>
        )}
      </label>

      {/* Add / edit a day */}
      <div
        ref={dayFormRef}
        className={`border rounded-lg p-4 space-y-3 ${editingDayIndex === null ? 'border-gray-200 bg-gray-50' : 'border-amber-300 bg-amber-50'}`}
      >
        <div className="flex items-center gap-2 mb-2">
          <span className={`flex items-center justify-center w-7 h-7 rounded-full text-sm font-bold ${
            editingDayIndex === null ? 'bg-green-100 text-green-700' : 'bg-amber-200 text-amber-800'
          }`}>
            {editingDayIndex === null ? itinerary.length + 1 : itinerary[editingDayIndex]?.day}
          </span>
          <span className="text-sm font-medium text-gray-600">
            {editingDayIndex === null
              ? `Day ${itinerary.length + 1}`
              : `Editing day ${itinerary[editingDayIndex]?.day}`}
          </span>
          <div className="ml-auto flex items-center gap-3">
            {blocks.length > 0 && (
              <BlockPicker blocks={blocks} onPick={fillFromBlock} label="Fill from a block" title="Fill this day from one of your day blocks" />
            )}
            {editingDayIndex !== null && (
              <button
                type="button"
                onClick={resetDayForm}
                className="text-xs text-gray-500 hover:text-gray-800 underline"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
        {blockFill && (
          <div className="text-xs rounded-md border border-green-200 bg-green-50 text-green-900 px-3 py-2 space-y-0.5">
            <p>Filled from day block {blockFill.code}. Check it, then {editingDayIndex === null ? 'add the day' : 'save the day'} below.</p>
            {blockFill.notes.map(n => <p key={n} className="text-amber-900">{n}</p>)}
          </div>
        )}

        {/* Where the day is, and where the night is spent. Both used to be
            read out of the title: an unplaced day was priced as Cairo, and a
            single mention of a cruise made every night a cruise night. */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">City</label>
            <input
              list="tour-day-cities"
              value={dayCity}
              onChange={(e) => setDayCity(e.target.value)}
              placeholder="Where this day is"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
            <datalist id="tour-day-cities">
              {destinationCities.map(c => <option key={c} value={c} />)}
            </datalist>
            {namesSeveralPlaces(dayCity) ? (
              <p className="text-xs text-red-600 mt-1" role="alert">
                {severalPlacesReason(dayCity)}. Choose one to save this day.
              </p>
            ) : (
              <p className="text-xs text-gray-500 mt-1">
                Left blank, pricing reads the title — and a day it cannot place is a gap, not Cairo.
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Night</label>
            <select
              value={dayNight}
              onChange={(e) => setDayNight(e.target.value as typeof dayNight)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
            >
              <option value="">Not stated — read from the title</option>
              <option value="hotel">Hotel</option>
              <option value="cruise">On board</option>
              <option value="none">No night (departure, or a day tour)</option>
              <option value="in_transit">In the air (overnight flight) — nothing is sold this day</option>
            </select>
            {dayNight === 'in_transit' && (
              <p className="mt-1 text-xs text-primary-700">
                The whole day is the flight out: no hotel, vehicle, guide, meal or airport help is priced on it, whatever else the day says. The arrival — its transfer and meet &amp; greet — moves to the next day on the ground.
              </p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              Say it here and the words in the title stop deciding it.
            </p>
          </div>
        </div>

        {/* A day trip: the sightseeing is in the City above, the night back
            where the party stays (lib/pricing/day-trip). Without it, a day in
            Alexandria from a Cairo hotel was priced as a move to Alexandria
            and back the next day. Only a road day can be one. */}
        {!dayTransportType && dayNight !== 'cruise' && dayNight !== 'in_transit' && (
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Day trip from <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              list="tour-day-cities"
              value={dayTripFromCity}
              onChange={(e) => setDayTripFromCity(e.target.value)}
              placeholder="Where they stay tonight — e.g. Cairo, for a day in Alexandria"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
            <p className="text-xs text-gray-500 mt-1">
              {dayTripFromCity.trim() && dayCity.trim() && dayTripFromCity.trim().toLowerCase() !== dayCity.trim().toLowerCase()
                ? `Out from ${dayTripFromCity.trim()} to ${dayCity.trim()} and back the same day: priced at the Intercity Day Trip rate, with the night in ${dayTripFromCity.trim()}.`
                : 'Leave blank when the party sleeps in this day’s city.'}
            </p>
          </div>
        )}

        {/* Four hours, eight, or twelve: the agency prices those as different
            transport routes, so the length is a choice on the day. */}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Sightseeing length</label>
          <select
            value={dayLength}
            onChange={(e) => {
              const length = e.target.value as typeof dayLength
              setDayLength(length)
              // A car line set by hand follows the length: it IS the route priced.
              setDayTransportLines(prev => (prev ? withSightseeingLength(prev, length) : prev))
            }}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
          >
            <option value="">Full day (8 hours) — the default</option>
            <option value="half_day">Half day (4 hours)</option>
            <option value="day_tour">Full day (8 hours)</option>
            <option value="long_day_tour">Long day (12 hours)</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">
            The transport for the day is priced from the matching route. A sightseeing car line set by hand below follows this length.
          </p>
        </div>

        {/* TRANSPORT THIS DAY (sibling #454): what pricing will charge, from the
            engine's own steps over the day AS IT IS IN THE FORM. Change a line,
            remove it, add one — the day then carries its own list and the
            rules stay out of it. "Reset to automatic" hands it back. */}
        <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/60">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-700">
              Transport this day{dayTransportLines ? <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-xs">Changed on this day</span> : <span className="ml-2 text-xs text-gray-500">automatic</span>}
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setDayTransportLines(prev => [...(prev ?? automaticLines()), { service_type: transportTypeItems[0]?.key ?? 'day_tour', city: dayCity.trim() || undefined }])}
                className="px-2 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50">+ Add a line</button>
              {dayTransportLines && (
                <button type="button" onClick={() => setDayTransportLines(null)} className="px-2 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50">Reset to automatic</button>
              )}
            </div>
          </div>
          {dayTransportLines ? (
            <div className="mt-2 space-y-1">
              {dayTransportLines.length === 0 && <p className="text-xs text-gray-500">No transport this day.</p>}
              {dayTransportLines.map((line, n) => {
                const shown = transportPreview?.[n]
                return (
                  <div key={n} className="flex items-center gap-1 flex-wrap text-xs">
                    <select value={line.service_type} onChange={e => setDayTransportLines(prev => (prev ?? []).map((l, i) => (i === n ? { service_type: e.target.value, ...(isIntercityType(e.target.value) ? { from: l.from, to: l.to } : { city: l.city }), ...(l.vehicle_type ? { vehicle_type: l.vehicle_type } : {}) } : l)))}
                      className="px-1.5 py-1 border border-gray-300 rounded bg-white">
                      {transportTypeItems.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                    </select>
                    {isIntercityType(line.service_type) ? (
                      <>
                        <input value={line.from ?? ''} placeholder="from" aria-label="Route from" onChange={e => setDayTransportLines(prev => (prev ?? []).map((l, i) => (i === n ? { ...l, from: e.target.value } : l)))} className="w-24 px-1.5 py-1 border border-gray-300 rounded" />
                        <span className="text-gray-400">→</span>
                        <input value={line.to ?? ''} placeholder="to" aria-label="Route to" onChange={e => setDayTransportLines(prev => (prev ?? []).map((l, i) => (i === n ? { ...l, to: e.target.value } : l)))} className="w-24 px-1.5 py-1 border border-gray-300 rounded" />
                      </>
                    ) : (
                      <input value={line.city ?? ''} placeholder={dayCity.trim() || 'city'} aria-label="City" onChange={e => setDayTransportLines(prev => (prev ?? []).map((l, i) => (i === n ? { ...l, city: e.target.value } : l)))} className="w-28 px-1.5 py-1 border border-gray-300 rounded" />
                    )}
                    {vehicleChoice(line.vehicle_type, v => setDayTransportLines(prev => (prev ?? []).map((l, i) => (i === n ? { ...l, vehicle_type: v } : l))))}
                    <span className={shown?.cost != null ? 'text-gray-700' : 'text-red-600'}>
                      {shown ? (shown.cost != null ? `${shown.cost.toFixed(2)} (${shown.vehicleType}${shown.rateName ? `, ${shown.rateName}` : ''})` : `No rate — ${shown.reason}`) : '…'}
                    </span>
                    <button type="button" onClick={() => setDayTransportLines(prev => (prev ?? []).filter((_, i) => i !== n))} className="ml-auto text-gray-400 hover:text-red-600" aria-label="Remove line">✕</button>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="mt-2 space-y-1">
              {transportPreview === null && <p className="text-xs text-gray-500">Working out this day’s transport…</p>}
              {transportPreview?.length === 0 && <p className="text-xs text-gray-500">No transport this day, by the rules.</p>}
              {transportPreview?.map((l, n) => (
                <div key={n} className="flex items-center gap-2 text-xs">
                  <span className="text-gray-700">{transportTypeLabel(l.serviceType) || l.label}</span>
                  <span className="text-gray-500">{l.route ? `${l.route.from} → ${l.route.to}` : l.city}</span>
                  {vehicleChoice(undefined, v => setDayTransportLines(automaticLines().map((x, i) => (i === n ? { ...x, vehicle_type: v } : x))))}
                  <span className={l.cost != null ? 'text-gray-700' : 'text-red-600'}>{l.cost != null ? `${l.cost.toFixed(2)} (${l.vehicleType}${l.rateName ? `, ${l.rateName}` : ''})` : `No rate — ${l.reason}`}</span>
                </div>
              ))}
              <p className="text-xs text-gray-500">Decided by the rules from the day’s city, sightseeing and travel. Add or change a line to set it yourself{jeeps.length > 0 ? `: for a ${jeeps.map(j => j.label).join(' or ')} day, choose it on the line, or add a line for it beside the car` : ''}.</p>
            </div>
          )}
        </div>

        {/* Road beside the ticket — or no vehicle on a road day (sibling #447).
            Not stated keeps the day priced exactly as it always was. */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500">Road transfers:</span>
            {([['', 'As usual'], ['on', 'On'], ['off', 'Off']] as const).map(([value, label]) => (
              <button key={label} type="button" onClick={() => setDayRoad(value)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${dayRoad === value ? 'bg-primary-600 text-white border-green-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-1">{roadSentence}</p>
        </div>

        {(dayNight === 'cruise' || cruiseAssistDefaults.disembark) && (
          <div className="space-y-1">
            {([['embark', 'Boarding assistance at the quay'], ['disembark', 'Assistance leaving the ship']] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-xs text-gray-700">
                <input type="checkbox" className="rounded border-gray-300"
                  checked={dayCruiseAssist[k] ?? cruiseAssistDefaults[k]}
                  onChange={e => setDayCruiseAssist(prev => ({ ...prev, [k]: e.target.checked }))} />
                {label}
              </label>
            ))}
            <p className="text-xs text-gray-500">Priced from your hotel check-in / check-out assistance rates. Ticked by itself on the first night aboard and the first day ashore; untick to leave it out.</p>
          </div>
        )}

        {/* A day tour is the sightseeing. This is getting somewhere else in
            town — the sound & light show, the market in Luxor or Aswan, an
            evening out. Different rates, and a day can need both. */}
        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={dayCityTransfer}
            onChange={(e) => setDayCityTransfer(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Local transfer this day
            <span className="block text-xs text-gray-500">
              Somewhere else in town that is not sightseeing — the sound &amp; light show, the
              market, an evening out. Dinner at a restaurant already adds its own transfer.
            </span>
          </span>
        </label>

        {/* Which hotel, per tier. The same programme at two tiers is two
            different hotels, so the choice cannot be one value. Left on
            Automatic, pricing picks as it always has — and refuses when the
            city holds several it cannot choose between. */}
        {dayNight !== 'none' && dayNight !== 'in_transit' && dayCity.trim() && tiers.length > 0 && (
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              {dayNight === 'cruise' ? 'Ship for this night' : 'Hotel for this night'}{' '}
              <span className="text-gray-400 font-normal">(optional, per tier)</span>
            </label>
            <div className="space-y-2">
              {tiers.map(tier => {
                const options = cityHotels[tier.key] ?? []
                return (
                  <div key={tier.key} className="flex items-center gap-2">
                    <span className="text-xs text-gray-500 w-24 shrink-0">{tier.label}</span>
                    <select
                      value={dayProperties[tier.key] ?? ''}
                      onChange={(e) =>
                        setDayProperties(prev => ({ ...prev, [tier.key]: e.target.value }))
                      }
                      className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                    >
                      <option value="">
                        {dayNight === 'cruise'
                          ? `Automatic — whatever this tier sails`
                          : `Automatic — whatever this tier has in ${(!dayTransportType && dayTripFromCity.trim()) || dayCity.trim()}`}
                      </option>
                      {options.map(o => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                    </select>
                    {options.length === 0 && (
                      <span className="text-xs text-amber-700 shrink-0">none on file</span>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              A named hotel is priced exactly. If it is later switched off or deleted, the quote
              shows a gap rather than quietly using a different one.
            </p>
          </div>
        )}

        {/* Title */}
        <div>
          <input
            type="text"
            value={dayTitle}
            onChange={(e) => setDayTitle(e.target.value)}
            onKeyPress={handleKeyPress}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent"
            placeholder="Day title (e.g., Cairo - Pyramids & Sphinx)"
          />
        </div>

        {/* Description */}
        <div>
          <textarea
            value={dayDescription}
            onChange={(e) => setDayDescription(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent resize-none"
            placeholder="Day description (optional)"
          />
        </div>

        {/* Meals — per day, per meal, three states, named by what the pricing
            engine does with them: in the hotel rate, at a restaurant we price
            separately, or not provided. A cost line and part of the agreement
            with the customer, so it lives on the day. */}
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-xs text-gray-500">Meals:</span>
          {MEAL_SLOTS.map(slot => (
            <label key={slot} className="flex items-center gap-1.5">
              <span className="text-xs text-gray-700 capitalize">{slot}</span>
              <select
                value={dayMeals[slot]}
                onChange={(e) => setMeal(slot, e.target.value as DayMealStatus)}
                className="px-2 py-1 text-xs border border-gray-300 rounded-md bg-white"
              >
                <option value="" disabled>Choose…</option>
                <option value="included">In hotel rate</option>
                <option value="external">Restaurant (priced)</option>
                <option value="none">Not provided</option>
              </select>
            </label>
          ))}
        </div>
        {dayMealsError && <p className="text-xs text-red-600">{dayMealsError}</p>}

        {/* Attractions — picked BY ID so the engine prices the exact fee
            rows and ignores the title's wording (A-item 13). */}
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Attractions:</span>
            <select
              value=""
              onChange={(e) => addDayAttraction(e.target.value)}
              className="px-2 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">Pick from entrance fees…</option>
              {attractionOptions
                .filter(a => !dayAttractions.some(d => d.id === a.id))
                .map(a => (
                  <option key={a.id} value={a.id}>{a.attraction_name}{a.city ? ` — ${a.city}` : ''}</option>
                ))}
            </select>
          </div>
          {dayAttractions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {dayAttractions.map(a => (
                <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs">
                  {a.name}
                  <button
                    type="button"
                    aria-label={`Remove ${a.name}`}
                    onClick={() => setDayAttractions(prev => prev.filter(x => x.id !== a.id))}
                    className="text-green-700 hover:text-green-900"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {/* Attractions that arrived as WORDS (a days sheet, the AI builder).
              The picker cannot show them, so say they are there — and kept. */}
          {dayAttractions.length === 0 && editingDayIndex !== null && wordedAttractions(itinerary[editingDayIndex] as unknown as Record<string, unknown>).length > 0 && (
            <p className="text-xs text-gray-500 mt-1.5">
              This day already names, in words: <span className="text-gray-700">{wordedAttractions(itinerary[editingDayIndex] as unknown as Record<string, unknown>).join(', ')}</span>.
              They are kept as they are, and priced by name. Pick from the list only to replace them with exact fees.
            </p>
          )}
          {/* A day must SAY whether it has sightseeing: everything a
              sightseeing day costs — entrance fees, guide, vehicle, tips —
              follows from its attractions, so a day that names none and says
              nothing was priced as a free day without anyone deciding that. */}
          {isDayTour && (
            <p className="text-xs text-gray-500 mt-2">
              This is a day tour: its guide, vehicle and tips are always included in the price, and it has no night.
              Pick the attractions above so their entrance fees are priced too.
            </p>
          )}
          <label className={`${isDayTour ? 'hidden' : 'flex'} items-start gap-2 text-sm mt-2 ${dayAttractions.length > 0 ? 'text-gray-400' : 'text-gray-700'}`}>
            <input
              type="checkbox"
              checked={dayNoSightseeing && dayAttractions.length === 0}
              disabled={dayAttractions.length > 0}
              onChange={(e) => setDayNoSightseeing(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              No guided sightseeing on this day
              <span className="block text-xs text-gray-500">
                An arrival or departure day, a day at leisure, a day of travel. Without this tick or an attraction,
                pricing cannot tell a free day from a day nobody finished describing — and records a gap.
              </span>
            </span>
          </label>
        </div>

        {/* Activities added to this day (the motorboat at Philae, a felucca).
            Priced from Rates → Activities; skipped on a cruise day, where they
            ride in the cruise sightseeing package. */}
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Activities:</span>
            <select
              value=""
              onChange={(e) => addDayActivity(e.target.value)}
              className="px-2 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
            >
              <option value="">Add an activity…</option>
              {activityOptions
                .filter(a => !dayActivities.some(d => d.id === a.id))
                .map(a => (
                  <option key={a.id} value={a.id}>{a.activity_name}{a.city ? ` — ${a.city}` : ''}</option>
                ))}
            </select>
          </div>
          {dayActivities.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {dayActivities.map(a => (
                <span key={a.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs">
                  {a.name}
                  <button
                    type="button"
                    aria-label={`Remove ${a.name}`}
                    onClick={() => setDayActivities(prev => prev.filter(x => x.id !== a.id))}
                    className="text-amber-700 hover:text-amber-900"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          {activityOptions.length === 0 && (
            <p className="text-xs text-gray-500 mt-1.5">
              No activities yet. Add them in Rates → Activities &amp; Add-ons (e.g. the Philae motorboat), then they appear here.
            </p>
          )}
          {dayActivities.length > 0 && dayNight === 'cruise' && (
            <p className="text-xs text-amber-700 mt-1.5">
              This is a cruise night — activities here are treated as included in the cruise sightseeing package and are not charged again.
            </p>
          )}
        </div>

        {/* A land package starting on this day (migration 462): priced once per
            person, it covers this day and the next ones, and what it includes
            is not charged again on them. */}
        {(landPackageOptions.length > 0 || dayLandPackage) && (
          <div>
            <label className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              Land package starting this day:
              <select
                value={dayLandPackage}
                onChange={(e) => setDayLandPackage(e.target.value)}
                className="px-2 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">None</option>
                {landPackageOptions.filter(p => p.is_active || p.id === dayLandPackage).map(p => (
                  <option key={p.id} value={p.id}>{p.package_name} ({p.duration_days} day{p.duration_days === 1 ? '' : 's'})</option>
                ))}
              </select>
            </label>
            {dayLandPackage && (
              <p className="text-xs text-gray-500 mt-1.5">
                Covers this day and the next {Math.max(0, (landPackageOptions.find(p => p.id === dayLandPackage)?.duration_days ?? 1) - 1)}: the car, guide, meals, nights and tickets it includes are not charged on them.
              </p>
            )}
          </div>
        )}

        {/* Travel picker (B-item 2): how this day travels. Road is the
            default; flights/day trains run previous-day city → this day's,
            a sleeper runs this day's city → the next day's (no hotel that
            night — the ticket IS the bed). Naming the exact row beats
            "Auto" when several serve the route. */}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500">Travel:</span>
            {([['', 'Road (no ticket)'], ['flight', 'Flight'], ['train', 'Day train'], ['sleeping_train', 'Sleeping train']] as const).map(([value, label]) => (
              <button
                key={label}
                type="button"
                // Pressing the chosen ticket again takes it off (back to road):
                // a flight could only be removed by picking another mode.
                aria-pressed={dayTransportType === value}
                onClick={() => {
                  const next = value !== '' && dayTransportType === value ? '' : value
                  setDayTransportType(next as typeof dayTransportType)
                  setDayTransportRateId('')
                  if (!next) { setDayLegFrom(''); setDayLegTo('') }
                  // Assistance belongs to a flight leg: no flight, no assistance.
                  if (next !== 'flight') setDayLegAssist({})
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  dayTransportType === value
                    ? 'bg-primary-600 text-white border-green-600'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {dayTransportType && (
            <div className="mt-2">
              <select
                value={dayTransportRateId}
                onChange={(e) => setDayTransportRateId(e.target.value)}
                className="w-full px-2 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">
                  {ticketOptions[dayTransportType].length === 0
                    ? 'No rates in the catalogue yet — pricing will show a hole for this route'
                    : 'Auto — resolve by route at pricing time'}
                </option>
                {ticketOptions[dayTransportType].map(o => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {dayTransportType === 'sleeping_train'
                  ? 'Board tonight, wake in the next day\u2019s city \u2014 no hotel bed this night.'
                  : 'The leg runs from the previous day\u2019s city to this one; several matching rates become a pick-the-exact-one hole unless named here.'}
              </p>

              {/* The leg's OWN route (lib/pricing/flight-leg.ts). Left blank it
                  is the usual one, shown greyed; typed, it wins — which is how
                  a CONNECTION on the arrival day is said: Cairo → Luxor on day
                  1, where there is no "previous day's city" to leave from. */}
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-gray-500 shrink-0">Route:</span>
                <input
                  type="text" value={dayLegFrom} onChange={e => setDayLegFrom(e.target.value)} maxLength={80}
                  aria-label="Leg from"
                  placeholder={usualLeg.from || 'From \u2014 a city, or an airport code (NRT)'}
                  className="flex-1 min-w-0 px-2 py-1.5 text-xs border border-gray-300 rounded-lg"
                />
                <span className="text-xs text-gray-400">\u2192</span>
                <input
                  type="text" value={dayLegTo} onChange={e => setDayLegTo(e.target.value)} maxLength={80}
                  aria-label="Leg to"
                  placeholder={usualLeg.to || 'To'}
                  className="flex-1 min-w-0 px-2 py-1.5 text-xs border border-gray-300 rounded-lg"
                />
              </div>
              {!usualLeg.from && !dayLegFrom.trim() && dayTransportType !== 'sleeping_train' && (
                <p className="text-xs text-amber-700 mt-1">
                  This is the first day, so there is no previous city to leave from \u2014 without a From, no ticket is priced. Type where the flight leaves from (Cairo for a connection after landing).
                </p>
              )}

              {dayTransportType === 'flight' && (
                <div className="mt-2 space-y-1">
                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox" checked={shownAssist.from}
                      onChange={e => setDayLegAssist(prev => ({ ...prev, from: e.target.checked }))}
                      className="rounded border-gray-300"
                    />
                    {isArrivalDayForm
                      ? `Meet & greet on landing${legFromCode ? ` at ${legFromCode}` : ''}`
                      : `Departure assistance${legFromCode ? ` at ${legFromCode}` : ''}`}
                  </label>
                  <label className="flex items-center gap-2 text-xs text-gray-700">
                    <input
                      type="checkbox" checked={shownAssist.to}
                      onChange={e => setDayLegAssist(prev => ({ ...prev, to: e.target.checked }))}
                      className="rounded border-gray-300"
                    />
                    {`Arrival assistance${legToCode ? ` at ${legToCode}` : ''}`}
                  </label>
                  <p className="text-xs text-gray-500">
                    {isArrivalDayForm
                      ? 'On the arrival day both are on unless you untick them: the party is met where the international flight lands, and again where the connection lands.'
                      : 'Off unless you tick them \u2014 a flight in the middle of a trip is priced as its ticket alone, as before.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Add Button */}
        <button
          type="button"
          onClick={addDay}
          disabled={!dayTitle.trim()}
          className="px-4 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {editingDayIndex === null ? `+ Add Day ${itinerary.length + 1}` : 'Save this day'}
        </button>
      </div>

      {/* Added Days List */}
      {itinerary.length > 0 && (
        <div className="space-y-2">
          {itinerary.map((day, index) => (
            <div 
              key={index}
              className="flex items-start gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg group"
            >
              <span className="flex items-center justify-center w-6 h-6 bg-blue-200 text-blue-800 rounded-full text-xs font-bold flex-shrink-0 mt-0.5">
                {day.day}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900">{day.title}</p>
                {day.description && (
                  <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{day.description}</p>
                )}
                <p className="text-xs text-gray-500 mt-0.5">
                  <MapPin className="w-3 h-3 inline -mt-0.5 mr-0.5" />{day.city || <span className="italic">city not stated — read from the title</span>}
                  {isDayTour && dayTourNamesNoAttractions(day as unknown as Record<string, unknown>) && (
                    <span className="block font-medium text-red-600">
                      This day {DAY_TOUR_NO_ATTRACTIONS}. Press Edit and pick them.
                    </span>
                  )}
                  {!isDayTour && sightseeingStatement(day as unknown as Record<string, unknown>) === 'unstated' && (
                    <span className="block font-medium text-red-600">
                      This day {SIGHTSEEING_NOT_STATED}. Press Edit and {SIGHTSEEING_HOW_TO_STATE}.
                    </span>
                  )}
                  {namesSeveralPlaces(day.city) && (
                    <span className="ml-1 font-medium text-red-600">
                      — more than one place, so this day cannot be priced. Press Edit and choose one.
                    </span>
                  )}
                  {' · '}<Moon className="w-3 h-3 inline -mt-0.5 mr-0.5" />
                  {day.in_transit === true
                    ? 'In the air — nothing sold'
                    : day.accommodation_type === 'cruise'
                    ? 'On board'
                    : day.accommodation_type === 'hotel'
                    ? 'Hotel'
                    : day.accommodation_type === 'none'
                    ? 'No night'
                    : <span className="italic">night not stated — read from the title</span>}
                </p>
                {day.sightseeing_length && day.sightseeing_length !== 'day_tour' && (
                  <p className="text-xs text-primary-700 mt-0.5">
                    <Timer className="w-3 h-3 inline -mt-0.5 mr-0.5" />{day.sightseeing_length === 'half_day' ? 'Half day (4 hours)' : 'Long day (12 hours)'}
                  </p>
                )}
                {day.city_transfer && (
                  <p className="text-xs text-primary-700 mt-0.5"><Bus className="w-3 h-3 inline -mt-0.5 mr-0.5" />Local transfer</p>
                )}
                {day.day_trip_from && (
                  <p className="text-xs text-primary-700 mt-0.5"><CornerUpLeft className="w-3 h-3 inline -mt-0.5 mr-0.5" />Day trip from {day.day_trip_from} — the night is there</p>
                )}
                {day.property_by_tier && Object.values(day.property_by_tier).some(Boolean) && (
                  <p className="text-xs text-primary-700 mt-0.5">
                    {day.accommodation_type === 'cruise' ? <><Ship className="w-3 h-3 inline -mt-0.5 mr-0.5" />Named ship</> : <><Hotel className="w-3 h-3 inline -mt-0.5 mr-0.5" />Named hotel</>} for{' '}
                    {Object.values(day.property_by_tier).filter(Boolean).length} tier
                    {Object.values(day.property_by_tier).filter(Boolean).length === 1 ? '' : 's'}
                  </p>
                )}
                {day.attraction_ids && day.attraction_ids.length > 0 && (
                  <p className="text-xs text-green-700 mt-0.5">
                    Attractions (priced by pick): {(day.attractions || []).join(', ')}
                  </p>
                )}
                {day.transport_type && (
                  <p className="text-xs text-primary-700 mt-0.5">
                    Travel: {day.transport_type === 'sleeping_train' ? 'Sleeping train' : day.transport_type === 'train' ? 'Day train' : 'Flight'}
                    {day.transport_rate_id ? ' (named rate)' : ' (auto by route)'}
                    {(day.leg_from || day.leg_to) && ` · ${day.leg_from || '…'} → ${day.leg_to || '…'}`}
                  </p>
                )}
                {(() => {
                  // Both shapes, one reader (lib/tours/day-meals.ts). ALL
                  // THREE, always: "not provided" is a stated decision and a
                  // cost line, and hiding it made a day that said so look the
                  // same as a day that had never said anything.
                  const m = readDayMeals(day.meals)
                  return (
                    <p className="text-xs text-blue-600 mt-1">
                      <Utensils className="w-3 h-3 inline -mt-0.5 mr-0.5" />{MEAL_SLOTS.map(k => `${k[0].toUpperCase() + k.slice(1)}: ${mealStatusLabel(m[k], day.accommodation_type)}`).join(' · ')}
                    </p>
                  )
                })()}
              </div>
              {/* Named and always visible. These were icons that appeared on
                  hover, so an imported programme read as something that could
                  not be changed at all — and on a touch screen there is no
                  hover, which made it true. */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => editDay(index)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-white border border-blue-300 rounded-lg hover:bg-blue-50"
                  title={`Edit day ${day.day}`}
                >
                  <Edit className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => removeDay(index)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                  title={`Remove day ${day.day}`}
                >
                  <X className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {itinerary.length === 0 && (
        <p className="text-xs text-gray-400 italic">No days added yet. Add your first day above.</p>
      )}
    </div>
  )
}

// ============================================
// EDIT VARIATION MODAL
// ============================================
// A variation could be added but never changed or removed anywhere: a wrong
// passenger range or a tier sold by mistake stayed for good. The tier itself
// is what the variation is, so it is shown, not edited.
interface EditVariationModalProps {
  variation: TourVariation
  tierLabel: string
  onClose: () => void
  onSaved: () => void
  showToast: (type: 'success' | 'error' | 'info', message: string) => void
}

function EditVariationModal({ variation, tierLabel, onClose, onSaved, showToast }: EditVariationModalProps) {
  const dialog = useConfirmDialog()
  const [name, setName] = useState(variation.variation_name)
  const [groupType, setGroupType] = useState<'private' | 'shared'>(variation.group_type)
  const [minPax, setMinPax] = useState(String(variation.min_pax ?? 1))
  const [maxPax, setMaxPax] = useState(String(variation.max_pax ?? 1))
  const [active, setActive] = useState(variation.is_active !== false)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/api/tours/variations/${variation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variation_name: name, group_type: groupType, min_pax: Number(minPax), max_pax: Number(maxPax), is_active: active }),
      })
      const data = await res.json()
      if (!data.success) { showToast('error', data.error || 'Failed to save the variation'); return }
      showToast('success', 'Variation saved')
      onSaved()
      onClose()
    } catch {
      showToast('error', 'Failed to save the variation')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!(await dialog.confirmDelete(variation.variation_name, `Delete "${variation.variation_name}"? Its options and pricing are deleted with it.`))) return
    setBusy(true)
    try {
      let res = await fetch(`/api/tours/variations/${variation.id}`, { method: 'DELETE' })
      let data = await res.json()
      if (res.status === 409 && data.in_use) {
        const { quotes, departures } = data.in_use as { quotes: number; departures: number }
        const uses = [quotes ? `${quotes} B2B quote(s)` : '', departures ? `${departures} departure(s)` : ''].filter(Boolean).join(' and ')
        const ok = await dialog.confirm({
          title: 'This variation is in use',
          message: `${uses} were made from it. They keep their own prices but will no longer link to it. Delete anyway?`,
          confirmText: 'Delete anyway',
          cancelText: 'Keep it',
          variant: 'danger',
        })
        if (!ok) return
        res = await fetch(`/api/tours/variations/${variation.id}?confirm_in_use=1`, { method: 'DELETE' })
        data = await res.json()
      }
      if (!data.success) { showToast('error', data.error || 'Failed to delete the variation'); return }
      showToast('success', 'Variation deleted')
      onSaved()
      onClose()
    } catch {
      showToast('error', 'Failed to delete the variation')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-lg max-w-md w-full">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Edit Variation</h2>
            <p className="text-xs text-gray-500 mt-0.5">{tierLabel} · {variation.variation_code}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        <div className="p-4 space-y-3">
          <label className="block">
            <span className="block text-sm font-medium text-gray-700 mb-1">Name</span>
            <input value={name} onChange={e => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
          </label>
          <div className="flex gap-4">
            {(['private', 'shared'] as const).map(g => (
              <label key={g} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input type="radio" name="edit-group-type" checked={groupType === g} onChange={() => setGroupType(g)} />
                {g === 'private' ? 'Private' : 'Shared'}
              </label>
            ))}
          </div>
          <div className="flex gap-3">
            <label className="flex-1">
              <span className="block text-sm font-medium text-gray-700 mb-1">Min travellers</span>
              <input type="number" min={1} value={minPax} onChange={e => setMinPax(e.target.value)} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </label>
            <label className="flex-1">
              <span className="block text-sm font-medium text-gray-700 mb-1">Max travellers</span>
              <input type="number" min={1} value={maxPax} onChange={e => setMaxPax(e.target.value)} className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />
            Active
          </label>
        </div>
        <div className="px-4 py-3 border-t flex items-center justify-between">
          <button type="button" onClick={remove} disabled={busy} className="inline-flex items-center gap-1 px-3 py-2 text-sm text-red-700 hover:bg-red-50 rounded-lg disabled:opacity-60">
            <Trash2 className="w-4 h-4" /> Delete
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg">Cancel</button>
            <button type="button" onClick={save} disabled={busy} className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-60">Save</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================
// ADD VARIATION MODAL COMPONENT
// ============================================
interface AddVariationModalProps {
  template: TourTemplate
  onClose: () => void
  onSuccess: () => void
  showToast: (type: 'success' | 'error' | 'info', message: string) => void
}

function AddVariationModal({ template, onClose, onSuccess, showToast }: AddVariationModalProps) {
  // The agency's tiers, configured for variations (Settings → Your vocabulary).
  const { entries: tierEntries, byKey: tierConfigs } = useTierConfigs()
  const [selectedTiers, setSelectedTiers] = useState<Set<string>>(new Set(['standard']))
  const [groupTypes, setGroupTypes] = useState<Record<string, 'private' | 'shared'>>({})
  const [saving, setSaving] = useState(false)
  // Only tiers the agency has: 'standard' is preselected, and an agency
  // without it saw "1 tier selected" and got "No variations provided".
  const chosenTiers = Array.from(selectedTiers).filter(tier => tierConfigs[tier])

  const toggleTier = (tier: string) => {
    const newSet = new Set(selectedTiers)
    if (newSet.has(tier)) {
      newSet.delete(tier)
    } else {
      newSet.add(tier)
    }
    setSelectedTiers(newSet)
  }

  const handleCreate = async () => {
    if (chosenTiers.length === 0) {
      showToast('error', 'Please select at least one tier')
      return
    }

    setSaving(true)
    
    const variations = chosenTiers.map(tier => {
      const config = tierConfigs[tier]
      const groupType = groupTypes[tier] ?? config.defaults.group_type
      
      return {
        template_id: template.id,
        variation_name: `${template.template_name} - ${config.label}`,
        tier: tier,
        group_type: groupType,
        min_pax: config.defaults.min_pax,
        max_pax: config.defaults.max_pax,
        vehicle_type: config.defaults.vehicle_type,
        accommodation_standard: config.defaults.accommodation_standard,
        meal_quality: config.defaults.meal_quality
      }
    })

    try {
      const response = await fetch('/api/tours/variations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(variations)
      })

      const data = await response.json()

      if (data.success) {
        // A tier the tour already has is skipped, not added twice; say so
        // rather than reporting the existing rows as created.
        const created = data.deduplicated ? 0 : (Array.isArray(data.data) ? data.data.length : 1)
        const skipped = Array.isArray(data.skippedTiers) ? data.skippedTiers.length : 0
        if (created === 0) {
          showToast('info', `${template.template_name} already has ${chosenTiers.length === 1 ? 'that tier' : 'those tiers'} — nothing was added`)
        } else {
          showToast(skipped ? 'info' : 'success',
            `Created ${created} variation(s) for ${template.template_name}` +
            (skipped ? ` — ${skipped} tier(s) it already had were skipped` : ''))
        }
        onSuccess()
        onClose()
      } else {
        showToast('error', data.error || 'Failed to create variations')
      }
    } catch (error) {
      showToast('error', 'Failed to create variations')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg max-w-lg w-full">
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Add Variations</h2>
            <p className="text-xs text-gray-500 mt-0.5">{template.template_name}</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4">
          <p className="text-sm text-gray-600 mb-4">
            Select the pricing tiers you want to offer for this tour:
          </p>

          <div className="space-y-3">
            {tierEntries.map(config => [config.key, config] as const).map(([tier, config]) => (
              <div
                key={tier}
                className={`border rounded-lg p-4 cursor-pointer transition-all ${
                  selectedTiers.has(tier)
                    ? `${config.borderColor} ${config.bgColor}`
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => toggleTier(tier)}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={selectedTiers.has(tier)}
                    onChange={() => toggleTier(tier)}
                    className="mt-1 w-4 h-4 text-green-600 border-gray-300 rounded"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{config.icon}</span>
                      <span className={`font-medium ${selectedTiers.has(tier) ? config.textColor : 'text-gray-900'}`}>
                        {config.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">{config.description}</p>
                    
                    {selectedTiers.has(tier) && (
                      <div className="mt-3 pt-3 border-t border-gray-200" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name={`group-${tier}`}
                              checked={(groupTypes[tier] ?? config.defaults.group_type) === 'private'}
                              onChange={() => setGroupTypes(prev => ({ ...prev, [tier]: 'private' }))}
                              className="w-4 h-4 text-green-600"
                            />
                            <span className="text-sm text-gray-700 inline-flex items-center gap-1"><Lock className="w-4 h-4 text-gray-500" />Private</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name={`group-${tier}`}
                              checked={(groupTypes[tier] ?? config.defaults.group_type) === 'shared'}
                              onChange={() => setGroupTypes(prev => ({ ...prev, [tier]: 'shared' }))}
                              className="w-4 h-4 text-green-600"
                            />
                            <span className="text-sm text-gray-700 inline-flex items-center gap-1"><Users className="w-4 h-4 text-gray-500" />Shared</span>
                          </label>
                        </div>
                        <div className="mt-2 text-xs text-gray-500">
                          Pax: {config.defaults.min_pax}-{config.defaults.max_pax} • 
                          Vehicle: {config.defaults.vehicle_type.replace('_', ' ')}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-4 py-3 border-t bg-gray-50 flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {chosenTiers.length} tier{chosenTiers.length !== 1 ? 's' : ''} selected
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 font-medium hover:bg-gray-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={saving || chosenTiers.length === 0}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Create Variations
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================
// DAY BUILDER MODAL COMPONENT
// ============================================
// ============================================
// MAIN COMPONENT
// ============================================

export default function TourManagerContent() {
  const { cities: destinationCities } = useDestinationCities()
  // The agency's tiers, configured for variations (Settings → Your vocabulary).
  const { entries: tierEntries, byKey: tierConfigs } = useTierConfigs()
  const dialog = useConfirmDialog()
  const { submitting, guard } = useSubmitGuard()
  const [templates, setTemplates] = useState<TourTemplate[]>([])
  // All four tour dropdowns come from the tenant's vocabulary. Themes used to
  // be tour_categories — a table nothing seeded and no screen could add to, so
  // the dropdown was empty for everyone (retired in 359).
  const { items: tourTypeItems, labelFor: tourTypeLabel } = useVocabulary('tour_type')
  // The types this agency measures in hours, from their own ranges.
  const singleDayKeys = useMemo(
    () => new Set(tourTypeItems.filter(i => isSingleDayType(i)).map(i => i.key)),
    [tourTypeItems]
  )
  // The agency's tiers, for choosing a night's hotel per tier: the same
  // programme at two tiers is two different hotels.
  const { entries: templateTierEntries } = useTierConfigs()
  const { items: physicalLevelItems } = useVocabulary('tour_physical_level')
  const { items: bestForItems } = useVocabulary('tour_best_for')
  const { items: themeItems } = useVocabulary('tour_theme')
  const [attractions, setAttractions] = useState<Attraction[]>([])  // NEW: Attractions from DB
  const [landPackages, setLandPackages] = useState<LandPackageOption[]>([])  // Rates → Land packages (migration 462)
  const [activities, setActivities] = useState<ActivityOption[]>([])  // Activities the operator can add to a day
  // Ticket catalogues for the Travel picker (B-item 2), labelled
  // operator/class/route so the operator can name THE train or flight.
  const [ticketRows, setTicketRows] = useState<Record<'flight' | 'train' | 'sleeping_train', TicketRow[]>>({
    flight: [], train: [], sleeping_train: [],
  })
  const { labelFor: trainClassLabel } = useVocabulary('train_class')
  const { labelFor: sleeperCabinLabel } = useVocabulary('sleeper_cabin')
  const { labelFor: airlineLabel } = useVocabulary('airline')
  const ticketOptions = useMemo<Record<'flight' | 'train' | 'sleeping_train', TicketOption[]>>(() => {
    const opt = (rows: TicketRow[], label: (r: TicketRow) => string) => rows.map(r => ({ id: String(r.id), label: label(r) }))
    const str = (v: unknown) => (v == null ? '' : String(v))
    return {
      flight: opt(ticketRows.flight, r => `${airlineLabel(str(r.airline))}${r.flight_number ? ` ${str(r.flight_number)}` : ''} ${str(r.route_from)} → ${str(r.route_to)}${r.cabin_class ? ` (${str(r.cabin_class)})` : ''}`),
      train: opt(ticketRows.train, r => `${str(r.operator_name) || 'Train'}${r.class_type ? ` ${trainClassLabel(str(r.class_type))}` : ''} ${str(r.origin_city)} → ${str(r.destination_city)}`),
      sleeping_train: opt(ticketRows.sleeping_train, r => `${str(r.operator_name) || 'Sleeper'} ${sleeperCabinLabel(str(r.cabin_type))} ${str(r.origin_city)} → ${str(r.destination_city)}`),
    }
  }, [ticketRows, trainClassLabel, sleeperCabinLabel, airlineLabel])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedTheme, setSelectedTheme] = useState('all')  // Renamed from selectedCategory
  const [selectedType, setSelectedType] = useState('all')
  const [showInactive, setShowInactive] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<TourTemplate | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [expandedTemplate, setExpandedTemplate] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'basic' | 'details' | 'variations'>('basic')
  
  // ADD VARIATION MODAL STATE
  const [addVariationTemplate, setAddVariationTemplate] = useState<TourTemplate | null>(null)
  const [editVariation, setEditVariation] = useState<TourVariation | null>(null)
  
  // DAY BUILDER MODAL STATE
  
  // NEW TEMPLATE VARIATIONS STATE (for creating with template)
  const [newTemplateVariations, setNewTemplateVariations] = useState<Set<string>>(new Set(['standard']))
  const [newTemplateGroupTypes, setNewTemplateGroupTypes] = useState<Record<string, 'private' | 'shared'>>({})
  
  const [formData, setFormData] = useState({
    template_code: '',
    template_name: '',
    tour_theme: '',
    tour_type: 'day_tour',
    duration_days: 1,
    duration_nights: 0,
    duration_hours: 8 as number | null,  // Day tours are measured in hours, not days
    cities_covered: [] as string[],
    short_description: '',
    long_description: '',
    highlights: [] as string[],
    main_attractions: [] as string[],
    best_for: [] as string[],
    physical_level: 'moderate',
    age_suitability: 'all_ages',
    pickup_required: true,
    meals_included: [] as string[],
    image_url: '',
    is_featured: false,
    is_active: true,
    default_transportation_service: 'day_tour',
    transportation_city: 'Cairo',
    itinerary: [] as ItineraryDay[],
    inclusions: [] as string[],   // NEW: What's included
    exclusions: [] as string[]    // NEW: What's not included
  })

  const [highlightInput, setHighlightInput] = useState('')
  const [inclusionInput, setInclusionInput] = useState('')   // NEW
  const [exclusionInput, setExclusionInput] = useState('')   // NEW

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
  }

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/tours/templates')
      if (!response.ok) {
        console.error('Templates API error:', response.status)
        return
      }
      const data = await response.json()
      if (data.success) {
        setTemplates(data.data)
      }
    } catch (error) {
      console.error('Error fetching templates:', error)
      showToast('error', 'Failed to load tour templates')
    }
  }

  // NEW: Fetch attractions from entrance_fees table
  const fetchAttractions = async () => {
    try {
      const response = await fetch('/api/rates/entrance-fees?limit=500')
      if (!response.ok) {
        console.error('Entrance fees API error:', response.status)
        return
      }
      const data = await response.json()
      if (data.success && data.data) {
        // Filter out add-ons, keep only main attractions
        const mainAttractions = data.data.filter((a: any) => !a.is_addon)
        setAttractions(mainAttractions)
      }
    } catch (error) {
      console.error('Error fetching attractions:', error)
    }
  }

  // Activities (Rates → Activities & Add-ons) the operator can add to a day —
  // the motorboat at Philae, a felucca. The engine prices them per day.
  const fetchLandPackages = async () => {
    try {
      const response = await fetch('/api/rates/land-packages')
      if (!response.ok) return
      const data = await response.json()
      if (data.success && Array.isArray(data.data)) setLandPackages(data.data as LandPackageOption[])
    } catch (error) {
      console.error('Error fetching land packages:', error)
    }
  }

  const fetchActivities = async () => {
    try {
      const response = await fetch('/api/rates/activities?limit=500')
      if (!response.ok) return
      const data = await response.json()
      if (data.success && Array.isArray(data.data)) setActivities(data.data as ActivityOption[])
    } catch (error) {
      console.error('Error fetching activities:', error)
    }
  }

  // Rows are kept raw and labelled at render, so the train class and sleeper
  // cabin read in the agency's words (Settings → Your vocabulary) even when
  // the vocabulary finishes loading after the rates do.
  const fetchTicketOptions = async () => {
    const load = async (url: string): Promise<TicketRow[]> => {
      try {
        const res = await fetch(url)
        if (!res.ok) return []
        const body = await res.json()
        return ((body.data || []) as TicketRow[]).filter(r => r.is_active !== false)
      } catch {
        return []
      }
    }
    const [flight, train, sleeping_train] = await Promise.all([
      load('/api/rates/flights'),
      load('/api/rates/trains'),
      load('/api/rates/sleeping-trains'),
    ])
    setTicketRows({ flight, train, sleeping_train })
  }

  useEffect(() => {
    // Set a timeout to prevent infinite loading
    const loadingTimeout = setTimeout(() => {
      setLoading(false)
      console.warn('Tour manager loading timeout reached')
    }, 10000) // 10 second timeout

    Promise.all([
      fetchTemplates(),
      fetchAttractions(),  // NEW: Fetch attractions on load
      fetchActivities(),   // Activities the operator can add to a day
      fetchLandPackages(), // Land packages a day can start
      fetchTicketOptions()  // Ticket catalogues for the Travel picker (B2)
    ]).finally(() => {
      clearTimeout(loadingTimeout)
      setLoading(false)
    })

    return () => clearTimeout(loadingTimeout)
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    const parsedValue = type === 'number' ? parseInt(value) || 0 : value
    
    setFormData(prev => {
      const updated = {
        ...prev,
        [name]: parsedValue
      }
      
      // Suggest a tour type from the duration — from the agency's OWN types and
      // the days each covers (Settings → Your vocabulary, migration 363), never
      // from hardcoded keys. This used to set multi_day on any 2+ day tour,
      // which wiped an agency's own type: a Package tour became a Multi-Day
      // Tour the moment someone edited its duration. A type with no range set
      // is the operator's decision and is left alone (lib/tours/tour-type.ts).
      if (name === 'duration_days' && typeof parsedValue === 'number') {
        const suggested = suggestTourType(parsedValue, prev.tour_type, tourTypeItems)
        if (suggested) updated.tour_type = suggested
      }

      // Keep the duration coherent when the TYPE is switched, again from its
      // own range: a type measured in hours holds the tour to its one day.
      if (name === 'tour_type' && typeof parsedValue === 'string') {
        const item = tourTypeItems.find(i => i.key === parsedValue)
        const duration = durationForType(item, prev.duration_days)
        if (duration) {
          updated.duration_days = duration.duration_days
          updated.duration_nights = duration.duration_nights
        }
        if (isSingleDayType(item) && !updated.duration_hours) updated.duration_hours = 8
      }

      return updated
    })
  }

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: checked
    }))
  }

  const toggleCity = (city: string) => {
    setFormData(prev => ({
      ...prev,
      cities_covered: prev.cities_covered.includes(city)
        ? prev.cities_covered.filter(c => c !== city)
        : [...prev.cities_covered, city]
    }))
  }

  const toggleBestFor = (item: string) => {
    setFormData(prev => ({
      ...prev,
      best_for: prev.best_for.includes(item)
        ? prev.best_for.filter(b => b !== item)
        : [...prev.best_for, item]
    }))
  }

  const addHighlight = () => {
    if (highlightInput.trim()) {
      setFormData(prev => ({
        ...prev,
        highlights: [...prev.highlights, highlightInput.trim()]
      }))
      setHighlightInput('')
    }
  }

  const removeHighlight = (index: number) => {
    setFormData(prev => ({
      ...prev,
      highlights: prev.highlights.filter((_, i) => i !== index)
    }))
  }

  // NEW: Inclusions functions
  const addInclusion = () => {
    if (inclusionInput.trim()) {
      setFormData(prev => ({
        ...prev,
        inclusions: [...prev.inclusions, inclusionInput.trim()]
      }))
      setInclusionInput('')
    }
  }

  const removeInclusion = (index: number) => {
    setFormData(prev => ({
      ...prev,
      inclusions: prev.inclusions.filter((_, i) => i !== index)
    }))
  }

  // NEW: Exclusions functions
  const addExclusion = () => {
    if (exclusionInput.trim()) {
      setFormData(prev => ({
        ...prev,
        exclusions: [...prev.exclusions, exclusionInput.trim()]
      }))
      setExclusionInput('')
    }
  }

  const removeExclusion = (index: number) => {
    setFormData(prev => ({
      ...prev,
      exclusions: prev.exclusions.filter((_, i) => i !== index)
    }))
  }

  // NEW: Add attraction from dropdown
  const addAttraction = (attractionName: string) => {
    setFormData(prev => ({
      ...prev,
      main_attractions: [...prev.main_attractions, attractionName]
    }))
  }

  const removeAttraction = (index: number) => {
    setFormData(prev => ({
      ...prev,
      main_attractions: prev.main_attractions.filter((_, i) => i !== index)
    }))
  }

  // NEW: Handle itinerary changes
  const handleItineraryChange = (itinerary: ItineraryDay[]) => {
    setFormData(prev => ({
      ...prev,
      itinerary
    }))
  }

  const generateTemplateCode = () => {
    const city = formData.cities_covered[0] || 'EGYPT'
    const type = formData.tour_type.toUpperCase().replace('_', '-')
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0')
    return `${city.substring(0, 3).toUpperCase()}-${type.substring(0, 3)}-${random}`
  }

  const bulkFileRef = useRef<HTMLInputElement>(null)
  const daysFileRef = useRef<HTMLInputElement>(null)

  // The sheet to start a bulk upload from: headers + one example row.
  const handleSampleCsv = () => {
    const blob = new Blob([sampleTemplateCsv()], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'tour-templates-sample.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // The days sheet: one row per itinerary day. Separate from the template
  // sheet because a day is a nested record and a flat row cannot hold one —
  // the same split as the supplier properties sheet.
  const handleSampleDaysCsv = () => {
    const blob = new Blob([sampleDaysCsv()], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'tour-days-sample.csv'
    a.click()
  }

  // Fetched, not navigated to: window.location.href on a route that answers
  // JSON on failure replaced the page with raw JSON (or, with a download
  // header, did nothing at all and left the operator staring at the screen).
  // A failure is reported in place, with the reason the route gives.
  const downloadCsv = async (url: string, filename: string, what: string) => {
    try {
      const res = await fetch(url)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || `${what} export failed (${res.status})`)
      }
      const blob = await res.blob()
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(href)
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : `${what} export failed`)
    }
  }

  const handleExportDays = () => {
    void downloadCsv(
      '/api/tours/bulk/export-days',
      `tour-days-${new Date().toISOString().split('T')[0]}.csv`,
      'Day'
    )
  }

  const handleImportDays = async (file: File) => {
    try {
      const text = await file.text()

      // This REPLACES the whole itinerary of every tour the file names, so it
      // says what it is about to do first — counted by the server from the
      // real file, not guessed. The endpoint has always had the dry run; the
      // button just never used it.
      const dry = await fetch('/api/tours/bulk/import-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData: text, dryRun: true }),
      }).then(r => r.json()).catch(() => null)

      // No preview, no import: a failed dry run went straight on to the real,
      // destructive one without asking.
      if (!dry || !dry.success) {
        showToast('error', dry?.error || 'Could not check the file before importing — nothing was changed')
        return
      }
      {
        const skipped = dry.refusedRows
          ? `\n\n${dry.refusedRows} row(s) will be skipped — ${dry.refused?.[0]?.reason ?? 'see the result message'}.`
          : ''
        const ignoredCols = Array.isArray(dry.ignoredHeaders) && dry.ignoredHeaders.length
          ? `\n\nColumns not imported: ${dry.ignoredHeaders.join(', ')}.`
          : ''
        const ok = await dialog.confirm({
          title: 'Replace these itineraries?',
          message:
            `${dry.templates} tour(s) named in this file will lose their current days and take the ${dry.days} day(s) in the sheet. ` +
            `Tours the file does not name are untouched.${skipped}${ignoredCols}`,
          confirmText: `Replace ${dry.templates} itinerary(ies)`,
          cancelText: 'Cancel',
          variant: 'danger',
        })
        if (!ok) {
          if (daysFileRef.current) daysFileRef.current.value = ''
          return
        }
      }

      const res = await fetch('/api/tours/bulk/import-days', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData: text, dryRun: false }),
      })
      const json = await res.json()
      const firstReason = Array.isArray(json.refused) && json.refused.length
        ? ` — ${json.refused[0].reason}` : ''
      const landed = (json.updated || 0)
      const counts =
        `${json.days || 0} day(s) across ${json.updated || 0} tour(s)` +
        (json.refusedRows ? `, ${json.refusedRows} skipped${firstReason}` : '')
      if (json.success) {
        showToast(json.refusedRows ? 'info' : 'success', `Itineraries updated: ${counts}`)
      } else {
        showToast(
          'error',
          (json.error || 'Day import failed') + (landed ? ` — ${counts} before it stopped` : '')
        )
      }
      if (landed > 0 || json.success) fetchTemplates()
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Day import failed')
    } finally {
      if (daysFileRef.current) daysFileRef.current.value = ''
    }
  }

  // Flat CSV of the portable template metadata (this tenant). Server builds it.
  const handleExportTemplates = () => {
    void downloadCsv(
      '/api/tours/bulk/export',
      `tour-templates-${new Date().toISOString().split('T')[0]}.csv`,
      'Template'
    )
  }

  // Import that CSV: upserts by template_code (portable fields only, never the
  // itinerary) — used to receive the other install's template export.
  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text()
      const res = await fetch('/api/tours/bulk/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData: text, dryRun: false }),
      })
      const json = await res.json()
      // The server names WHICH row failed and why. Dropping that on the floor
      // left every failed import as a bare "Import failed" — the reasons were
      // being computed and then thrown away.
      const firstReason = Array.isArray(json.refused) && json.refused.length
        ? ` — ${json.refused[0].reason}`
        : ''
      // Columns the sheet carried that this importer does not read. Saying so
      // is the difference between "my inclusions did not import" and knowing
      // the column was never read.
      const ignored = Array.isArray(json.ignoredHeaders) && json.ignoredHeaders.length
        ? ` — columns not imported: ${json.ignoredHeaders.join(', ')}`
        : ''
      // What LANDED is said even when some rows failed: the route imports row
      // by row, so a partial failure still created and updated tours. Showing
      // only the error hid that, and skipping the refresh left the screen
      // claiming those tours did not exist.
      const landed = (json.created || 0) + (json.updated || 0)
      const counts =
        `${json.created || 0} created, ${json.updated || 0} updated` +
        (json.refusedRows ? `, ${json.refusedRows} skipped${firstReason}` : '') +
        ignored
      if (json.success) {
        showToast(json.refusedRows || ignored ? 'info' : 'success', `Imported: ${counts}`)
      } else {
        showToast(
          'error',
          (json.error || 'Import failed') + (json.error ? '' : firstReason) +
          (landed ? ` — ${counts} before it stopped` : '')
        )
      }
      if (landed > 0 || json.success) fetchTemplates()
    } catch (e: any) {
      showToast('error', e?.message || 'Import failed')
    } finally {
      if (bulkFileRef.current) bulkFileRef.current.value = ''
    }
  }

  const handleAddNew = () => {
    setEditingTemplate(null)
    setFormData({
      template_code: '',
      template_name: '',
      tour_theme: themeItems[0]?.key || '',
      tour_type: 'day_tour',
      duration_days: 1,
      duration_nights: 0,
      duration_hours: 8,
      cities_covered: [],
      short_description: '',
      long_description: '',
      highlights: [],
      main_attractions: [],
      best_for: [],
      physical_level: 'moderate',
      age_suitability: 'all_ages',
      pickup_required: true,
      meals_included: [],
      image_url: '',
      is_featured: false,
      is_active: true,
      default_transportation_service: 'day_tour',
      transportation_city: 'Cairo',
      itinerary: [],
      inclusions: [],   // NEW: Reset inclusions
      exclusions: []    // NEW: Reset exclusions
    })
    setNewTemplateVariations(new Set(['standard']))
    setNewTemplateGroupTypes({
      budget: 'shared',
      standard: 'private',
      deluxe: 'private',
      luxury: 'private'
    })
    setActiveTab('basic')
    setShowModal(true)
  }

  const handleEdit = (template: TourTemplate) => {
    setEditingTemplate(template)
    setFormData({
      template_code: template.template_code,
      template_name: template.template_name,
      tour_theme: template.tour_theme || '',
      tour_type: template.tour_type,
      duration_days: template.duration_days,
      duration_nights: template.duration_nights || 0,
      duration_hours: template.duration_hours ?? 8,
      cities_covered: template.cities_covered || [],
      short_description: template.short_description || '',
      long_description: template.long_description || '',
      highlights: template.highlights || [],
      main_attractions: template.main_attractions || [],
      best_for: template.best_for || [],
      physical_level: template.physical_level || 'moderate',
      // These three were hard-coded here while every neighbour read the
      // template, so opening a tour and pressing Update silently reset them.
      age_suitability: template.age_suitability || 'all_ages',
      pickup_required: template.pickup_required ?? true,
      meals_included: template.meals_included || [],
      image_url: template.image_url || '',
      is_featured: template.is_featured,
      is_active: template.is_active,
      // Read from the template too: a value set by the CSV import was reset to
      // day_tour / Cairo by any Update.
      default_transportation_service: template.default_transportation_service || 'day_tour',
      transportation_city: template.transportation_city || 'Cairo',
      itinerary: template.itinerary || [],
      inclusions: template.inclusions || [],   // NEW: Load inclusions
      exclusions: template.exclusions || []    // NEW: Load exclusions
    })
    setActiveTab('basic')
    setShowModal(true)
  }

  // The days are edited on the form's Details tab (Day-by-Day Itinerary).
  // The calendar buttons opened a "Day Builder" modal that rendered nothing.
  const editDays = (template: TourTemplate) => {
    handleEdit(template)
    setActiveTab('details')
  }

  const handleDuplicate = async (template: TourTemplate) => {
    try {
      const response = await fetch('/api/tours/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...template,
          id: undefined,
          template_code: generateTemplateCode(),
          template_name: `${template.template_name} (Copy)`,
          created_at: undefined,
          updated_at: undefined
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        showToast('success', `Duplicated: ${template.template_name}`)
        fetchTemplates()
      } else {
        showToast('error', data.error || 'Failed to duplicate')
      }
    } catch (error) {
      showToast('error', 'Failed to duplicate template')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // A tour template's code is generated per-submit and no unique constraint
    // dedupes it, so a double-fired submit created TWO templates 1-2s apart
    // (operator, 1 Sep — confirmed in the data). The guard drops the second
    // call synchronously and disables the button while the first is in flight.
    await guard(async () => {
    const singleDay = isSingleDayTourType(formData.tour_type, singleDayKeys)
    const dataToSubmit = {
      ...formData,
      template_code: formData.template_code || generateTemplateCode(),
      // Only one duration model applies at a time: a day tour carries hours
      // (locked to 1 day / 0 nights); a multi-day tour carries days/nights and
      // no hours. Null out the other side so stale values never persist.
      duration_days: singleDay ? 1 : formData.duration_days,
      duration_nights: singleDay ? 0 : formData.duration_nights,
      duration_hours: singleDay ? (formData.duration_hours || null) : null,
      // Derived from the days, never typed: stated BY DAY, and unable to
      // disagree with the itinerary it summarises (lib/tours/day-meals.ts).
      meals_included: summarizeMeals(formData.itinerary),
    }
    
    try {
      const url = editingTemplate 
        ? `/api/tours/templates/${editingTemplate.id}`
        : '/api/tours/templates'
      
      const method = editingTemplate ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataToSubmit)
      })
      
      const data = await response.json()
      
      if (data.success) {
        // If creating new template AND variations are selected, create them
        const chosenNewTiers = Array.from(newTemplateVariations).filter(tier => tierConfigs[tier])
        if (!editingTemplate && chosenNewTiers.length > 0 && data.data?.id) {
          const variations = chosenNewTiers.map(tier => {
            const config = tierConfigs[tier]
            return {
              template_id: data.data.id,
              variation_name: `${formData.template_name} - ${config.label}`,
              tier: tier,
              group_type: newTemplateGroupTypes[tier] ?? config.defaults.group_type,
              min_pax: config.defaults.min_pax,
              max_pax: config.defaults.max_pax,
              vehicle_type: config.defaults.vehicle_type,
              accommodation_standard: config.defaults.accommodation_standard,
              meal_quality: config.defaults.meal_quality
            }
          })

          const varResponse = await fetch('/api/tours/variations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(variations)
          })
          
          const varData = await varResponse.json()
          
          if (varData.success) {
            showToast('success', `${formData.template_name} created with ${varData.data.length} variation(s)!`)
            // The days were entered on the form's Details tab; nothing more to open.
          } else {
            showToast('info', `Template created, but failed to create variations: ${varData.error}`)
          }
        } else {
          showToast('success', editingTemplate 
            ? `${formData.template_name} updated!` 
            : `${formData.template_name} created!`)
        }
        
        setShowModal(false)
        fetchTemplates()
      } else {
        showToast('error', data.error || 'Failed to save')
      }
    } catch (error) {
      showToast('error', 'Failed to save template')
    }
    })
  }

  const handleDelete = async (id: string, name: string) => {
    if (!(await dialog.confirmDelete(name, `Delete "${name}"? This will also delete all variations and days.`))) return
    
    try {
      const response = await fetch(`/api/tours/templates/${id}`, {
        method: 'DELETE'
      })
      
      const data = await response.json()
      
      if (data.success) {
        showToast('success', `${name} deleted!`)
        fetchTemplates()
      } else {
        showToast('error', data.error || 'Failed to delete')
      }
    } catch (error) {
      showToast('error', 'Failed to delete template')
    }
  }

  const filteredTemplates = templates.filter(template => {
    const matchesSearch = searchTerm === '' || 
      template.template_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      template.template_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      template.cities_covered?.some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
    
    const matchesTheme = selectedTheme === 'all' || template.tour_theme === selectedTheme
    const matchesType = selectedType === 'all' || template.tour_type === selectedType
    const matchesActive = showInactive || template.is_active
    
    return matchesSearch && matchesTheme && matchesType && matchesActive
  })

  const activeTemplates = templates.filter(t => t.is_active).length
  const totalVariations = templates.reduce((sum, t) => sum + (t.variations?.length || 0), 0)
  const featuredCount = templates.filter(t => t.is_featured).length

  const getTierBadge = (tier: string) => {
    const config = tierConfigs[tier]
    if (!config) return { style: 'bg-gray-50 text-gray-700', icon: '' }
    return { 
      style: `${config.bgColor} ${config.textColor} ${config.borderColor}`, 
      icon: config.icon 
    }
  }

  const toggleNewVariationTier = (tier: string) => {
    const newSet = new Set(newTemplateVariations)
    if (newSet.has(tier)) {
      newSet.delete(tier)
    } else {
      newSet.add(tier)
    }
    setNewTemplateVariations(newSet)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">Loading tour templates...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Toast Container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map(toast => (
          <ToastNotification key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </div>

      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="container mx-auto px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Map className="w-5 h-5 text-green-600" />
              <h1 className="text-2xl font-semibold text-gray-900">Tour Programs Manager</h1>
              <div className="w-1.5 h-1.5 rounded-full bg-green-600" />
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleAddNew} className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium">
                <Plus className="w-4 h-4" />
                Add Template
              </button>
              <input
                ref={bulkFileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImportFile(f) }}
              />
              <input
                ref={daysFileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImportDays(f) }}
              />
              {/* Six grey lookalikes became one menu. Two sheets, because a
                  tour and a day are different rows — that part is the data
                  model, not clutter — but each item now has room to say what
                  it does, and the one that REPLACES itineraries reads like it.
              */}
              <ToolbarMenu
                label="Import / Export"
                icon={<FileText className="w-4 h-4" />}
                groups={[
                  {
                    label: 'Tours — one row per tour',
                    items: [
                      {
                        label: 'Sample sheet',
                        description: 'The columns, with one example row showing the allowed values.',
                        icon: <FileText className="w-4 h-4" />,
                        onSelect: handleSampleCsv,
                      },
                      {
                        label: 'Export tours',
                        description: 'Code, name, type, duration, cities, status. Re-imports as it stands.',
                        icon: <Download className="w-4 h-4" />,
                        onSelect: handleExportTemplates,
                      },
                      {
                        label: 'Import tours',
                        description: 'Adds new tours and updates existing ones by code. Days and variations are left alone.',
                        icon: <Upload className="w-4 h-4" />,
                        onSelect: () => bulkFileRef.current?.click(),
                      },
                    ],
                  },
                  {
                    label: 'Days — one row per day (what pricing reads)',
                    items: [
                      {
                        label: 'Sample days sheet',
                        description: 'One row per itinerary day, keyed by tour code.',
                        icon: <FileText className="w-4 h-4" />,
                        onSelect: handleSampleDaysCsv,
                      },
                      {
                        label: 'Export days',
                        description: "Every tour's day-by-day programme, one row per day.",
                        icon: <Download className="w-4 h-4" />,
                        onSelect: handleExportDays,
                      },
                      {
                        label: 'Import days — replaces itineraries',
                        description: 'Every tour named in the file loses its current days and takes the ones in the sheet. You see what it will do before it happens.',
                        icon: <Upload className="w-4 h-4" />,
                        danger: true,
                        onSelect: () => daysFileRef.current?.click(),
                      },
                    ],
                  },
                ]}
              />
              <Link href="/tours" className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium">
                <Eye className="w-4 h-4" />
                Browse Tours
              </Link>
              <Link href="/rates" className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium">
                ← Rates Hub
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 lg:px-6 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <div className="bg-white p-3 rounded-lg shadow-md border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Map className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
            </div>
            <p className="text-xs text-gray-600">Templates</p>
            <p className="text-2xl font-bold text-gray-900">{templates.length}</p>
          </div>
          <div className="bg-white p-3 rounded-lg shadow-md border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Layers className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full bg-primary-600" />
            </div>
            <p className="text-xs text-gray-600">Variations</p>
            <p className="text-2xl font-bold text-gray-900">{totalVariations}</p>
          </div>
          <div className="bg-white p-3 rounded-lg shadow-md border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Check className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full bg-green-600" />
            </div>
            <p className="text-xs text-gray-600">Active</p>
            <p className="text-2xl font-bold text-gray-900">{activeTemplates}</p>
          </div>
          <div className="bg-white p-3 rounded-lg shadow-md border border-gray-200">
            <div className="flex items-center gap-2 mb-2">
              <Star className="w-4 h-4 text-gray-400" />
              <div className="w-1.5 h-1.5 rounded-full bg-amber-600" />
            </div>
            <p className="text-xs text-gray-600">Featured</p>
            <p className="text-2xl font-bold text-gray-900">{featuredCount}</p>
          </div>
        </div>

        {/* Search, Filters & View Toggle */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-3 mb-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Search by name, code, or city..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent shadow-sm"
              />
            </div>
            <div className="md:w-48 relative">
              <select
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent shadow-sm appearance-none"
              >
                <option value="all">All Themes</option>
                {themeItems.map(theme => (
                  <option key={theme.key} value={theme.key}>{theme.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
            <div className="md:w-40 relative">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent shadow-sm appearance-none"
              >
                <option value="all">All Types</option>
                {tourTypeItems.map(type => (
                  <option key={type.key} value={type.key}>{type.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
            <button
              onClick={() => setShowInactive(!showInactive)}
              className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
                showInactive
                  ? 'bg-gray-100 border border-gray-300 text-gray-700'
                  : 'bg-white border border-green-300 text-green-700'
              }`}
            >
              {showInactive ? 'Show All' : 'Active Only'}
            </button>
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-white shadow text-green-600' : 'text-gray-500 hover:text-gray-700'}`}
                title="Table View"
              >
                <Table2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded ${viewMode === 'cards' ? 'bg-white shadow text-green-600' : 'text-gray-500 hover:text-gray-700'}`}
                title="Card View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('compact')}
                className={`p-1.5 rounded ${viewMode === 'compact' ? 'bg-white shadow text-green-600' : 'text-gray-500 hover:text-gray-700'}`}
                title="Compact View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-600">
              Showing <span className="font-bold text-gray-900">{filteredTemplates.length}</span> of {templates.length} templates
              {attractions.length > 0 && (
                <span className="ml-2 text-gray-400">• {attractions.length} attractions loaded</span>
              )}
            </p>
          </div>
        </div>

        {/* Table View */}
        {viewMode === 'table' && (
          <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Template</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Type</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Duration</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">Cities</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Variations</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Status</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredTemplates.map((template, index) => (
                    <React.Fragment key={template.id}>
                      <tr
                        className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-gray-100 transition-colors cursor-pointer`}
                        onClick={() => setExpandedTemplate(expandedTemplate === template.id ? null : template.id)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <ChevronRight className={`w-4 h-4 text-gray-400 transition-transform ${expandedTemplate === template.id ? 'rotate-90' : ''}`} />
                            <div>
                              <p className="text-sm font-medium text-gray-900">{template.template_name}</p>
                              <p className="text-xs text-gray-500 font-mono">{template.template_code}</p>
                            </div>
                            {template.is_featured && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                            {tourTypeLabel(template.tour_type)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="text-sm text-gray-900">
                            {formatTourDuration(template, singleDayKeys)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {template.cities_covered?.slice(0, 3).map(city => (
                              <span key={city} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{city}</span>
                            ))}
                            {(template.cities_covered?.length || 0) > 3 && (
                              <span className="px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">
                                +{(template.cities_covered?.length || 0) - 3}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {(template.variations?.length || 0) > 0 ? (
                            <span className="text-sm font-medium text-primary-600">{template.variations?.length || 0}</span>
                          ) : (
                            <button
                              onClick={(e) => { e.stopPropagation(); setAddVariationTemplate(template) }}
                              className="text-xs text-amber-600 hover:text-amber-800 font-medium flex items-center gap-1 mx-auto"
                            >
                              <Plus className="w-3 h-3" />
                              Add
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            template.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {template.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => editDays(template)}
                              className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded transition-colors"
                              title="Edit days"
                            >
                              <Calendar className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEdit(template)}
                              className="p-1.5 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDuplicate(template)}
                              className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                              title="Duplicate"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(template.id, template.template_name)}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {/* Expanded Row - Variations */}
                      {expandedTemplate === template.id && (
                        <tr className="bg-gray-50">
                          <td colSpan={7} className="px-8 py-3">
                            <div className="flex items-center gap-2 mb-2">
                              <Layers className="w-4 h-4 text-primary-600" />
                              <span className="text-sm font-medium text-gray-700">Variations</span>
                              <button
                                onClick={() => setAddVariationTemplate(template)}
                                className="ml-2 text-xs text-green-600 hover:text-green-800 font-medium flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Add Variation
                              </button>
                              <button
                                onClick={() => editDays(template)}
                                className="ml-2 text-xs text-primary-600 hover:text-primary-800 font-medium flex items-center gap-1"
                              >
                                <Calendar className="w-3 h-3" />
                                Edit Days
                              </button>
                            </div>
                            {template.variations && template.variations.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {template.variations.map(variation => {
                                  const { style, icon } = getTierBadge(variation.tier)
                                  return (
                                    <div key={variation.id} className={`px-3 py-2 rounded-lg border ${style} flex items-center gap-2`}>
                                      <span>{icon}</span>
                                      <div className="flex-1">
                                        <p className="text-xs font-medium">{variation.variation_name}</p>
                                        <p className="text-xs opacity-75">{variation.group_type} • {variation.min_pax}-{variation.max_pax} pax</p>
                                      </div>
                                      <div className="flex items-center gap-1 ml-2">
                                        <button
                                          type="button"
                                          onClick={(e) => { e.stopPropagation(); setEditVariation(variation) }}
                                          className="p-1.5 text-gray-600 hover:bg-gray-100 rounded transition-colors"
                                          title="Edit or delete this variation"
                                        >
                                          <Edit className="w-4 h-4" />
                                        </button>
                                        <Link
                                          href={`/b2b/calculator/${variation.id}`}
                                          className="p-1.5 text-green-600 hover:bg-green-100 rounded transition-colors"
                                          title="Calculate Price"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <Calculator className="w-4 h-4" />
                                        </Link>
                                        {/* The options this variation sells: optional
                                            service lines with a cost and, when set, a
                                            price (the sibling app's model, migration 320).
                                            LABELLED, not a bare icon — the operator could
                                            not find where options are authored otherwise. */}
                                        <Link
                                          href={`/tours/variations/${variation.id}/options`}
                                          className="inline-flex items-center px-2 py-1 text-xs font-semibold text-primary-500 border border-[#b8c9a8] hover:bg-[#e8ede3] rounded transition-colors whitespace-nowrap"
                                          title="Options and upgrades this programme sells"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          Options
                                        </Link>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            ) : (
                              <div className="text-center py-4 border-2 border-dashed border-gray-200 rounded-lg">
                                <p className="text-sm text-gray-500 mb-2">No variations yet</p>
                                <button
                                  onClick={() => setAddVariationTemplate(template)}
                                  className="text-sm text-green-600 hover:text-green-800 font-medium flex items-center gap-1 mx-auto"
                                >
                                  <Plus className="w-4 h-4" />
                                  Add Variations
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                  {filteredTemplates.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-gray-500">
                        <Map className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-sm font-medium">No tour templates found</p>
                        <button onClick={handleAddNew} className="mt-3 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                          Create Your First Template
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Card View */}
        {viewMode === 'cards' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTemplates.map((template) => (
              <div key={template.id} className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-base font-semibold text-gray-900">{template.template_name}</h3>
                      <p className="text-xs text-gray-500 font-mono">{template.template_code}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {template.is_featured && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        template.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {template.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm mb-4">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Calendar className="w-4 h-4" />
                      <span>{isSingleDayTourType(template.tour_type, singleDayKeys) && template.duration_hours
                        ? `${template.duration_hours} hours`
                        : `${template.duration_days} day${template.duration_days > 1 ? 's' : ''}`}</span>
                      <span className="px-2 py-0.5 bg-gray-100 rounded text-xs">
                        {tourTypeLabel(template.tour_type)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-4 h-4" />
                      <span>{template.cities_covered?.join(', ') || 'No cities set'}</span>
                    </div>
                    {/* Meals by day, derived LIVE from the days rather than read
                        from meals_included: that column only refreshes on save,
                        and a summary that can lag its own itinerary is a second
                        source of truth. */}
                    {(template.itinerary?.length ?? 0) > 0 && (
                      <div className="flex items-start gap-2 text-gray-600">
                        <Utensils className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span className="text-xs leading-5">
                          {summarizeMeals(template.itinerary).join(' · ') || 'No meals provided on any day'}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-gray-600">
                      <Layers className="w-4 h-4" />
                      <span>{template.variations?.length || 0} variations</span>
                      {(template.variations?.length || 0) === 0 && (
                        <button
                          onClick={() => setAddVariationTemplate(template)}
                          className="text-xs text-green-600 hover:text-green-800 font-medium"
                        >
                          + Add
                        </button>
                      )}
                    </div>
                  </div>
                  {template.variations && template.variations.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {template.variations.map(v => {
                        const { style, icon } = getTierBadge(v.tier)
                        return (
                          <span key={v.id} className={`px-2 py-0.5 rounded text-xs border ${style}`}>
                            {icon} {v.tier}
                          </span>
                        )
                      })}
                    </div>
                  )}
                  {template.short_description && (
                    <p className="text-xs text-gray-500 line-clamp-2">{template.short_description}</p>
                  )}
                </div>
                <div className="flex border-t border-gray-200 divide-x divide-gray-200">
                  <button
                    onClick={() => editDays(template)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-primary-600 hover:bg-primary-50 transition-colors"
                  >
                    <Calendar className="w-4 h-4" />Days
                  </button>
                  <button
                    onClick={() => handleEdit(template)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                  >
                    <Edit className="w-4 h-4" />Edit
                  </button>
                  <button
                    onClick={() => handleDuplicate(template)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-blue-600 hover:bg-blue-50 transition-colors"
                  >
                    <Copy className="w-4 h-4" />Copy
                  </button>
                  <button
                    onClick={() => handleDelete(template.id, template.template_name)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />Delete
                  </button>
                </div>
              </div>
            ))}
            {filteredTemplates.length === 0 && (
              <div className="col-span-full bg-white rounded-lg shadow-md border border-gray-200 p-12 text-center">
                <Map className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-gray-500">No tour templates found</p>
                <button onClick={handleAddNew} className="mt-3 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                  Create Your First Template
                </button>
              </div>
            )}
          </div>
        )}

        {/* Compact View */}
        {viewMode === 'compact' && (
          <div className="bg-white rounded-lg shadow-md border border-gray-200 divide-y divide-gray-100">
            {filteredTemplates.map((template) => (
              <div key={template.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="flex-shrink-0">
                    <span className={`w-2 h-2 rounded-full inline-block ${template.is_active ? 'bg-green-500' : 'bg-gray-300'}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-sm font-medium text-gray-900 truncate block">{template.template_name}</span>
                  </div>
                  <div className="hidden md:block">
                    <span className="text-xs text-gray-500 font-mono">{template.template_code}</span>
                  </div>
                  <div className="hidden md:block">
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{formatTourDuration(template, singleDayKeys)}</span>
                  </div>
                  <div className="hidden md:flex items-center gap-1">
                    {(template.variations?.length || 0) > 0 ? (
                      <span className="text-xs text-primary-600 font-medium">{template.variations?.length || 0} var</span>
                    ) : (
                      <button
                        onClick={() => setAddVariationTemplate(template)}
                        className="text-xs text-amber-600 hover:text-amber-800"
                      >
                        + Add var
                      </button>
                    )}
                  </div>
                  {template.is_featured && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
                </div>
                <div className="flex items-center gap-1 ml-4">
                  <button onClick={() => editDays(template)} className="p-1 text-gray-400 hover:text-primary-600 transition-colors">
                    <Calendar className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleEdit(template)} className="p-1 text-gray-400 hover:text-green-600 transition-colors">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDuplicate(template)} className="p-1 text-gray-400 hover:text-blue-600 transition-colors">
                    <Copy className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(template.id, template.template_name)} className="p-1 text-gray-400 hover:text-red-600 transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {filteredTemplates.length === 0 && (
              <div className="p-12 text-center">
                <Map className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-gray-500">No tour templates found</p>
                <button onClick={handleAddNew} className="mt-3 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                  Create Your First Template
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add/Edit Template Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between z-10">
              <h2 className="text-lg font-bold text-gray-900">
                {editingTemplate ? 'Edit Tour Template' : 'Add New Tour Template'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="px-4 pt-3 border-b">
              <div className="flex gap-4">
                <button
                  onClick={() => setActiveTab('basic')}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'basic'
                      ? 'border-green-600 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  1. Basic Info
                </button>
                <button
                  onClick={() => setActiveTab('details')}
                  className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === 'details'
                      ? 'border-green-600 text-green-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  2. Details
                </button>
                {!editingTemplate && (
                  <button
                    onClick={() => setActiveTab('variations')}
                    className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === 'variations'
                        ? 'border-green-600 text-green-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    3. Variations
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-4">
              {/* Basic Information Tab */}
              {activeTab === 'basic' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Template Name *</label>
                      <input
                        type="text"
                        name="template_name"
                        value={formData.template_name}
                        onChange={handleChange}
                        required
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent"
                        placeholder="e.g., Memphis, Sakkara & Dahshur Day Trip"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Template Code</label>
                      <input
                        type="text"
                        name="template_code"
                        value={formData.template_code}
                        onChange={handleChange}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg font-mono"
                        placeholder="Auto-generated if empty"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Theme</label>
                      <select
                        name="tour_theme"
                        value={formData.tour_theme}
                        onChange={handleChange}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                      >
                        <option value="">Select Theme...</option>
                        {themeItems.map(theme => (
                          <option key={theme.key} value={theme.key}>{theme.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Tour Type *</label>
                      <select
                        name="tour_type"
                        value={formData.tour_type}
                        onChange={handleChange}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                      >
                        {tourTypeItems.map(type => (
                          <option key={type.key} value={type.key}>{type.label}</option>
                        ))}
                      </select>
                    </div>
                    {isSingleDayTourType(formData.tour_type, singleDayKeys) ? (
                      // A one-day tour is measured in HOURS, not days/nights.
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Duration (Hours) *</label>
                        <input
                          type="number"
                          name="duration_hours"
                          value={formData.duration_hours ?? ''}
                          onChange={handleChange}
                          min="1"
                          max="24"
                          required
                          placeholder="e.g. 8"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                        />
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Duration (Days) *</label>
                          <input
                            type="number"
                            name="duration_days"
                            value={formData.duration_days}
                            onChange={handleChange}
                            min="1"
                            required
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">Duration (Nights)</label>
                          <input
                            type="number"
                            name="duration_nights"
                            value={formData.duration_nights}
                            onChange={handleChange}
                            min="0"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                          />
                        </div>
                      </>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Physical Level</label>
                      <select
                        name="physical_level"
                        value={formData.physical_level}
                        onChange={handleChange}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                      >
                        {physicalLevelItems.map(level => (
                          <option key={level.key} value={level.key}>
                            {level.description ? `${level.label} — ${level.description}` : level.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Cities */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-2">Cities Covered</label>
                    <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
                      {cityOptionsFor(destinationCities, '').concat(formData.cities_covered.filter(c => !destinationCities.includes(c))).map(city => (
                        <label key={city} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.cities_covered.includes(city)}
                            onChange={() => toggleCity(city)}
                            className="w-4 h-4 text-green-600 border-gray-300 rounded"
                          />
                          <span className="text-xs text-gray-700">{city}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Descriptions */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Short Description</label>
                    <input
                      type="text"
                      name="short_description"
                      value={formData.short_description}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                      placeholder="Brief summary for cards and listings"
                    />
                  </div>

                  <div>
                    {/* The long description was the one imported field with no
                        editor at all: carried in form state, loaded from the
                        template and saved back, but never shown. A CSV import
                        filled it in and the tour looked as though it had
                        arrived empty. */}
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Long Description
                      <span className="ml-2 text-gray-400 font-normal">(the write-up travellers read)</span>
                    </label>
                    <textarea
                      name="long_description"
                      value={formData.long_description}
                      onChange={handleChange}
                      rows={8}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg font-normal"
                      placeholder="The full write-up — what the trip is, what is included, who it suits. Line breaks are kept."
                    />
                    {/* The two read alike when this field holds "Day 1 … Day 2 …",
                        which is what a CSV import produces. Prose here is not the
                        day structure, and only the structure can be priced. */}
                    <p className="mt-1 text-xs text-gray-500">
                      Prose only. Writing &ldquo;Day 1…&rdquo; here does not build the itinerary —
                      the day structure lives under <strong>Details → Day-by-Day Itinerary</strong>,
                      and that is what Auto-Pricing reads.
                    </p>
                  </div>

                  {/* Options Row */}
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_featured"
                        checked={formData.is_featured}
                        onChange={handleCheckboxChange}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded"
                      />
                      <span className="text-xs text-gray-700 inline-flex items-center gap-1"><Star className="w-3.5 h-3.5 text-amber-500" />Featured Tour</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={formData.is_active}
                        onChange={handleCheckboxChange}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded"
                      />
                      <span className="text-xs text-gray-700">Active</span>
                    </label>
                    {/* There was an "Auto-Pricing (Day Builder)" tick here. It set
                        `uses_day_builder`, which the tours page used to require before
                        pricing a tour at all — and which every imported tour had OFF.
                        A tour is priced from its days; there is nothing to switch on. */}
                  </div>
                </div>
              )}

              {/* Details Tab */}
              {activeTab === 'details' && (
                <div className="space-y-6">
                  {/* 1. Highlights */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-2">Highlights</label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={highlightInput}
                        onChange={(e) => setHighlightInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addHighlight())}
                        className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg"
                        placeholder="Add a highlight and press Enter"
                      />
                      <button type="button" onClick={addHighlight} className="px-3 py-2 bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 text-sm font-medium">
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {formData.highlights.map((h, i) => (
                        <span key={i} className="flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 rounded text-xs border border-amber-200">
                          <Sparkles className="w-3 h-3" />{h}
                          <button type="button" onClick={() => removeHighlight(i)} className="text-amber-500 hover:text-amber-700">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 2. Attractions Dropdown */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-2">
                      Main Attractions
                      <span className="ml-2 text-gray-400 font-normal">({attractions.length} available)</span>
                    </label>
                    <AttractionDropdown
                      attractions={attractions}
                      selectedAttractions={formData.main_attractions}
                      onSelect={addAttraction}
                      onRemove={removeAttraction}
                    />
                    {/* Where these are PRICED — lib/tours/day-attractions.
                        A one-day tour's single day takes them; a longer tour's
                        days each name their own, because this list does not
                        say which day visits what. */}
                    <p className="mt-2 text-xs text-gray-500">
                      {formData.itinerary.length <= 1
                        ? 'On a one-day tour these are the entrance fees the day is priced for — unless the day names its own.'
                        : 'These describe the tour. Entrance fees are priced from each DAY\'s attractions: press Edit on a day and pick what that day visits.'}
                    </p>
                  </div>

                  {/* 3. Day-by-Day Itinerary (with meals per day) */}
                  <div className="border-t pt-6">
                    {/* Nights, meals and transport are counted from THESE days,
                        never from Duration (Nights) — so an empty structure is
                        a tour the day builder cannot price. */}
                    <p className="mb-3 text-xs text-gray-500">
                      The structured days. Nights, meals and transport are counted from here —
                      not from the Duration fields — so <strong>Auto-Pricing needs these days</strong>.
                      The narrative travellers read is the Long Description, on the Basic tab.
                    </p>
                    <ItineraryEditor
                      itinerary={formData.itinerary}
                      onChange={handleItineraryChange}
                      attractionOptions={attractions}
                      activityOptions={activities}
                      landPackageOptions={landPackages}
                      ticketOptions={ticketOptions}
                      tiers={templateTierEntries.map(t => ({ key: t.key, label: t.label }))}
                      tourType={formData.tour_type}
                    />
                  </div>

                  {/* 4. Inclusions - What's included */}
                  <div className="border-t pt-6">
                    <label className="block text-xs font-medium text-gray-600 mb-2">
                      Inclusions
                      <span className="ml-2 text-gray-400 font-normal">(What's included in the rate)</span>
                    </label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={inclusionInput}
                        onChange={(e) => setInclusionInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addInclusion())}
                        className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg"
                        placeholder="e.g., Private air-conditioned vehicle"
                      />
                      <button type="button" onClick={addInclusion} className="px-3 py-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 text-sm font-medium">
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {formData.inclusions.map((item, i) => (
                        <span key={i} className="flex items-center gap-1 px-2 py-1 bg-green-50 text-green-700 rounded text-xs border border-green-200">
                          ✓ {item}
                          <button type="button" onClick={() => removeInclusion(i)} className="text-green-500 hover:text-green-700">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {formData.inclusions.length === 0 && (
                        <span className="text-xs text-gray-400 italic">No inclusions added yet</span>
                      )}
                    </div>
                  </div>

                  {/* 5. Exclusions - What's not included */}
                  <div className="border-t pt-6">
                    <label className="block text-xs font-medium text-gray-600 mb-2">
                      Exclusions
                      <span className="ml-2 text-gray-400 font-normal">(What's not included)</span>
                    </label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        value={exclusionInput}
                        onChange={(e) => setExclusionInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addExclusion())}
                        className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg"
                        placeholder="e.g., International flights"
                      />
                      <button type="button" onClick={addExclusion} className="px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 text-sm font-medium">
                        Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {formData.exclusions.map((item, i) => (
                        <span key={i} className="flex items-center gap-1 px-2 py-1 bg-red-50 text-red-700 rounded text-xs border border-red-200">
                          ✗ {item}
                          <button type="button" onClick={() => removeExclusion(i)} className="text-red-500 hover:text-red-700">
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      {formData.exclusions.length === 0 && (
                        <span className="text-xs text-gray-400 italic">No exclusions added yet</span>
                      )}
                    </div>
                  </div>

                  {/* 6. Best For (at the end) */}
                  <div className="border-t pt-6">
                    <label className="block text-xs font-medium text-gray-600 mb-2">Best For</label>
                    <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                      {bestForItems.map(option => (
                        <label key={option.key} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.best_for.includes(option.key)}
                            onChange={() => toggleBestFor(option.key)}
                            className="w-4 h-4 text-green-600 border-gray-300 rounded"
                          />
                          <span className="text-xs text-gray-700">{option.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Variations Tab (only for new templates) */}
              {activeTab === 'variations' && !editingTemplate && (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                    <p className="text-sm text-blue-800">
                      <Lightbulb className="w-4 h-4 inline -mt-0.5 mr-1" /><strong>Tip:</strong> Select the pricing tiers you want to offer. The days themselves are on the Details tab; edit them later with the calendar button on the tour list.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {tierEntries.map(config => [config.key, config] as const).map(([tier, config]) => (
                      <div
                        key={tier}
                        className={`border rounded-lg p-4 cursor-pointer transition-all ${
                          newTemplateVariations.has(tier)
                            ? `${config.borderColor} ${config.bgColor}`
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => toggleNewVariationTier(tier)}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={newTemplateVariations.has(tier)}
                            onChange={() => toggleNewVariationTier(tier)}
                            className="mt-1 w-4 h-4 text-green-600 border-gray-300 rounded"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-lg">{config.icon}</span>
                              <span className={`font-medium ${newTemplateVariations.has(tier) ? config.textColor : 'text-gray-900'}`}>
                                {config.label}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">{config.description}</p>
                            
                            {newTemplateVariations.has(tier) && (
                              <div className="mt-3 pt-3 border-t border-gray-200" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center gap-4">
                                  <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`new-group-${tier}`}
                                      checked={(newTemplateGroupTypes[tier] ?? config.defaults.group_type) === 'private'}
                                      onChange={() => setNewTemplateGroupTypes(prev => ({ ...prev, [tier]: 'private' }))}
                                      className="w-4 h-4 text-green-600"
                                    />
                                    <span className="text-sm text-gray-700 inline-flex items-center gap-1"><Lock className="w-4 h-4 text-gray-500" />Private</span>
                                  </label>
                                  <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`new-group-${tier}`}
                                      checked={(newTemplateGroupTypes[tier] ?? config.defaults.group_type) === 'shared'}
                                      onChange={() => setNewTemplateGroupTypes(prev => ({ ...prev, [tier]: 'shared' }))}
                                      className="w-4 h-4 text-green-600"
                                    />
                                    <span className="text-sm text-gray-700 inline-flex items-center gap-1"><Users className="w-4 h-4 text-gray-500" />Shared</span>
                                  </label>
                                </div>
                                <div className="mt-2 text-xs text-gray-500">
                                  Default: {config.defaults.min_pax}-{config.defaults.max_pax} pax • 
                                  Vehicle: {config.defaults.vehicle_type.replace('_', ' ')} • 
                                  {config.defaults.accommodation_standard.replace('_', ' ')}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-sm text-gray-600">
                      {Array.from(newTemplateVariations).filter(t => tierConfigs[t]).length} variation{Array.from(newTemplateVariations).filter(t => tierConfigs[t]).length !== 1 ? 's' : ''} will be created with this template
                    </p>
                  </div>
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-2 pt-4 mt-4 border-t">
                {activeTab !== 'basic' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(activeTab === 'variations' ? 'details' : 'basic')}
                    className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
                  >
                    ← Back
                  </button>
                )}
                <div className="flex-1" />
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
                >
                  Cancel
                </button>
                {!editingTemplate && activeTab !== 'variations' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab(activeTab === 'basic' ? 'details' : 'variations')}
                    className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium"
                  >
                    Next →
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Check className="w-4 h-4" />
                    {submitting
                      ? (editingTemplate ? 'Updating…' : 'Creating…')
                      : (editingTemplate ? 'Update Template' : 'Create Template & Variations')}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {editVariation && (
        <EditVariationModal
          variation={editVariation}
          tierLabel={tierConfigs[editVariation.tier]?.label ?? editVariation.tier}
          onClose={() => setEditVariation(null)}
          onSaved={fetchTemplates}
          showToast={showToast}
        />
      )}

      {/* ADD VARIATION MODAL (for existing templates) */}
      {addVariationTemplate && (
        <AddVariationModal
          template={addVariationTemplate}
          onClose={() => setAddVariationTemplate(null)}
          onSuccess={fetchTemplates}
          showToast={showToast}
        />
      )}


      <style jsx>{`
        @keyframes slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
      `}</style>
    </div>
  )
}