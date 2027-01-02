'use client'

import { VocabSelect } from '@/components/vocabulary'
import { currentMembership, type MembershipDb } from '@/lib/current-membership'
import { useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { cityOptionsFor } from '@/components/CitySelect'

import { useState, useEffect, useCallback } from 'react'
import { shiftDateISO, todayLocal } from '@/lib/today'
import { withReturnTo } from '@/lib/nav/return-to'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import ServiceSupplierSelect from '@/components/itineraries/ServiceSupplierSelect'
import { supplierCityForService } from '@/lib/suppliers/service-supplier-kinds'
import { createClient } from '@/app/supabase'
import {
  GripVertical,
  ChevronDown,
  ChevronRight,
  Plus,
  X,
  Save,
  Calculator,
  ArrowLeft,
  Check,
  MapPin,
  Moon,
  Plane,
  Utensils,
  Wine,
  Hotel,
  Droplets,
  Banknote,
  User,
  Ticket,
  Car,
  Trash2,
  Edit3,
  DollarSign,
  FileText,
  Receipt,
  Download,
  Eye,
  Send,
  AlertTriangle,
  Drama,
  Briefcase,
  ClipboardList,
  Lightbulb,
  Package,
  Sparkles,
  type LucideIcon
} from 'lucide-react'
import AddExpenseFromItinerary from '@/components/AddExpenseFromItinerary'
import GenerateDocumentsButton from '@/app/components/GenerateDocumentsButton'
import { showToast } from '@/app/contexts/ToastContext'
import { useRole } from '@/hooks/useRole'
import ItineraryBookingAction from '@/components/ItineraryBookingAction'
import { byServiceKind, serviceTypeLabel } from '@/lib/itineraries/display'
import { effectiveItineraryTotal, itineraryClientTotal } from '@/lib/itinerary-client-total'
import { cruiseNote, type CruiseGap } from '@/lib/rates/cruise-sailing'
import { durationIn, msg } from '@/lib/i18n/core'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { dayBookings, includesFromLines, type DayBooking } from '@/lib/itineraries/day-bookings'
import { daySavePlan, isSavedDayId, renumberDays } from '@/lib/itineraries/day-save-plan'
import { hotelRateIdOf, nightFromBooking, tripChecks, tripStays, type CheckDay, type TripCheck } from '@/lib/itineraries/trip-checks'
import { dayDrives, longDriveMessage, ticketLine } from '@/lib/maps/day-drives'
import { formatDriveTime } from '@/lib/maps/road-times'
import { useRoadTimes } from '@/components/maps/useRoadTimes'

// ============================================
// TYPES
// ============================================

interface Attraction {
  rate_currency?: string | null
  id: string
  activity_name: string
  city: string | null
  base_rate_eur: number | null
  base_rate_non_eur: number | null
}

interface DayService {
  guide: boolean
  lunch: boolean
  dinner: boolean
  hotel: boolean
  water: boolean
  tips: boolean
}

interface ItineraryDay {
  id: string
  day_number: number
  title: string
  city: string
  description: string
  overnight_city: string | null
  attractions: string[]
  services: DayService
  flight_from?: string | null
  /** Read only here: how the day moves, for the drive check (lib/maps/day-drives). */
  intercity?: string | null
  transport_type?: string | null
  is_cruise_day?: boolean | null
  day_type?: string | null
  /** The number the database holds for this day (day-save-plan.ts). */
  saved_number?: number
}

interface Itinerary {
  id: string
  tenant_id: string
  itinerary_code: string
  client_id: string | null
  client_name: string
  client_email: string
  client_phone: string
  trip_name: string
  start_date: string
  end_date: string
  total_days: number
  num_adults: number
  num_children: number
  currency: string
  tier: string
  package_type: string
  status: string
  total_cost: number
  margin_percent: number | null
  sale: unknown
  notes: string
}

interface ItineraryService {
  id: string
  itinerary_day_id: string | null
  client_price?: number | null
  markup_percent?: number | null
  day_number?: number
  service_type: string | null
  service_name: string
  supplier_id?: string | null
  supplier_name?: string | null
  quantity: number | null
  rate_eur: number | null
  rate_non_eur: number | null
  total_cost: number | null
  notes: string | null
  description?: string | null
  rate_table?: string | null
  rate_id?: string | null
  service_code?: string | null
  isNew?: boolean
  isDeleted?: boolean
}

// ============================================
// CONSTANTS
// ============================================

// The day's city comes from the company's own destinations
// (useDestinationCities: the shared catalogue through the company's
// selections) — a fixed list of Egyptian cities left an agency selling
// anywhere else unable to set a day's city at all.

const CITY_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  'Cairo': { bg: 'bg-olive-100', text: 'text-olive-700', dot: 'bg-olive-500' },
  'Giza': { bg: 'bg-olive-100', text: 'text-olive-700', dot: 'bg-olive-500' },
  'Luxor': { bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-500' },
  'Aswan': { bg: 'bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500' },
  'Alexandria': { bg: 'bg-primary-100', text: 'text-primary-700', dot: 'bg-primary-500' },
  'Hurghada': { bg: 'bg-primary-100', text: 'text-primary-700', dot: 'bg-primary-500' },
  'Sharm El Sheikh': { bg: 'bg-primary-100', text: 'text-primary-700', dot: 'bg-primary-500' },
  'default': { bg: 'bg-gray-100', text: 'text-gray-700', dot: 'bg-gray-500' }
}

const PACKAGE_TYPES = [
  { id: 'day-trips', name: msg('Day Trips'), desc: msg('No accommodation') },
  { id: 'tours-only', name: msg('Tours Only'), desc: msg('Client has own hotel') },
  { id: 'land-package', name: msg('Land Package'), desc: msg('Tours + Hotels') },
  { id: 'cruise-package', name: msg('Cruise Only'), desc: msg('Nights on board, no hotels') },
  { id: 'cruise-land', name: msg('Cruise + Land'), desc: msg('Cruise and land combo') },
  { id: 'shore-excursions', name: msg('Shore Excursions'), desc: msg('Port pickup, time-limited') }
]


const STATUS_OPTIONS = [
  { value: 'draft', label: msg('Draft'), color: 'bg-gray-100 text-gray-700' },
  { value: 'sent', label: msg('Sent'), color: 'bg-blue-100 text-blue-700' },
  { value: 'confirmed', label: msg('Confirmed'), color: 'bg-green-100 text-green-700' },
  { value: 'completed', label: msg('Completed'), color: 'bg-primary-100 text-primary-700' },
  { value: 'cancelled', label: msg('Cancelled'), color: 'bg-red-100 text-red-700' }
]

const SERVICE_TYPES = [
  { value: 'transportation', label: msg('Transportation') },
  { value: 'guide', label: msg('Guide') },
  { value: 'entrance', label: msg('Entrance Fee') },
  { value: 'meal', label: msg('Meal') },
  { value: 'accommodation', label: msg('Accommodation') },
  { value: 'activity', label: msg('Activity') },
  { value: 'tips', label: msg('Tips') },
  { value: 'supplies', label: msg('Supplies') },
  { value: 'service_fee', label: msg('Service Fee') },
]

// ============================================
// HELPER FUNCTIONS
// ============================================

const getCityColor = (city: string) => CITY_COLORS[city] || CITY_COLORS['default']
const generateId = () => `new-${Math.random().toString(36).substr(2, 9)}`
const getServiceIcon = (type: string | null) => {
  const icons: Record<string, LucideIcon> = {
    accommodation: Hotel, transportation: Car, guide: User, entrance: Ticket,
    meal: Utensils, activity: Drama, service_fee: Briefcase, tips: Banknote, supplies: Droplets
  }
  const Icon = icons[type ?? ''] || ClipboardList
  return <Icon className="w-5 h-5 text-gray-500" />
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function ItineraryEditorPage() {
  const words = useTripWords()
  const { t, tn, language, date, people, shortDate, total, bookingNote } = words
  const { fmtRate } = useRateRowFormat()
  const router = useRouter()
  const params = useParams()
  const itineraryId = params?.id as string
  // Pages opened from here (booking, invoice, contract) come back here (lib/nav/return-to).
  const fromThisPage = (href: string) => withReturnTo(href, `/itineraries/${itineraryId}/edit`)
  const supabase = createClient()

  // ============================================
  // STATE
  // ============================================

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [calculating, setCalculating] = useState(false)
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [days, setDays] = useState<ItineraryDay[]>([])
  const roadRows = useRoadTimes()
  const { cities: destinationCities } = useDestinationCities()
  // Saved days removed since the last save: the save deletes them.
  const [removedDayIds, setRemovedDayIds] = useState<string[]>([])
  // A cruise that boards on a day its ship does not sail (migration 382),
  // computed on the saved itinerary — a note, never a blocker.
  const [cruiseGaps, setCruiseGaps] = useState<CruiseGap[]>([])
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set())
  const [draggedDay, setDraggedDay] = useState<string | null>(null)

  // Services & Pricing State
  const [services, setServices] = useState<ItineraryService[]>([])
  const [showServicesSection, setShowServicesSection] = useState(true)
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null)
  const [servicesChanged, setServicesChanged] = useState(false)
  // service id → the city of the hotel row it was booked from (Rates), so a
  // night follows its hotel (lib/itineraries/trip-checks).
  const [lineCities, setLineCities] = useState<Map<string, string>>(new Map())

  // Status & Invoice State
  const [existingInvoice, setExistingInvoice] = useState<{id: string, invoice_number: string} | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [generatingPDF, setGeneratingPDF] = useState(false)

  // Attraction picker modal
  const [showAttractionModal, setShowAttractionModal] = useState(false)
  const [attractionModalDayId, setAttractionModalDayId] = useState<string | null>(null)
  const [attractions, setAttractions] = useState<Attraction[]>([])
  const [attractionSearch, setAttractionSearch] = useState('')
  const [attractionCityFilter, setAttractionCityFilter] = useState<string | null>(null)

  // Suppliers state
  const [supplierSearch, setSupplierSearch] = useState('')

  // ============================================
  // LOAD DATA
  // ============================================

  useEffect(() => {
    loadItinerary()
    loadAttractions()
  }, [itineraryId])

  const loadItinerary = async () => {
    if (!itineraryId) return

    try {
      // Load itinerary - use maybeSingle to handle RLS blocking
      const { data: itin, error: itinError } = await supabase
        .from('itineraries')
        .select('*')
        .eq('id', itineraryId)
        .maybeSingle()

      if (itinError) {
        console.error('Itinerary load error:', itinError)
        throw itinError
      }

      if (!itin) {
        const { data: { user }, error: authError } = await supabase.auth.getUser()
        if (authError) console.error('Could not read the signed-in user:', authError.message)

        if (user) {
          // Check tenant membership
          const { data: membership, error: membershipError } = await currentMembership(
            supabase as unknown as MembershipDb,
            user.id,
            'tenant_id, role, status',
          )
          console.error('Tenant membership:', membership, 'error:', membershipError?.message)
        } else {
          console.error('User not authenticated!')
        }

        throw new Error(t('Itinerary not found or you do not have access'))
      }

      setItinerary({
        id: itin.id,
        tenant_id: itin.tenant_id,
        itinerary_code: itin.itinerary_code,
        client_id: itin.client_id,
        client_name: itin.client_name ?? '',
        client_email: itin.client_email ?? '',
        client_phone: itin.client_phone ?? '',
        trip_name: itin.trip_name ?? '',
        start_date: itin.start_date ?? '',
        end_date: itin.end_date ?? '',
        total_days: itin.total_days ?? 0,
        num_adults: itin.num_adults ?? 0,
        num_children: itin.num_children ?? 0,
        currency: itin.currency ?? '',
        tier: itin.tier ?? '',
        package_type: itin.package_type ?? '',
        status: itin.status ?? 'draft',
        total_cost: itin.total_cost ?? 0,
        margin_percent: itin.margin_percent ?? null,
        sale: itin.sale,
        notes: itin.notes ?? ''
      })

      // Load days
      const { data: daysData, error: daysError } = await supabase
        .from('itinerary_days')
        .select('*')
        .eq('itinerary_id', itineraryId)
        .order('day_number')

      if (daysError) throw daysError

      const transformedDays: ItineraryDay[] = (daysData || []).map(day => ({
        id: day.id,
        day_number: day.day_number,
        title: day.title || '',
        city: day.city || '',
        description: day.description || '',
        overnight_city: day.overnight_city,
        attractions: day.attractions || [],
        services: {
          guide: day.guide_required ?? true,
          lunch: day.lunch_included ?? true,
          dinner: day.dinner_included ?? false,
          hotel: day.hotel_included ?? (day.overnight_city !== null),
          water: true,
          tips: true
        },
        flight_from: day.flight_from,
        intercity: day.intercity,
        transport_type: day.transport_type,
        is_cruise_day: day.is_cruise_day,
        day_type: day.day_type,
        saved_number: day.day_number,
      }))

      setDays(transformedDays)
      setRemovedDayIds([])

      // The cruise sailing-day check runs on the SAVED itinerary (this screen
      // does not run the day engine); the route computes it from each cruise
      // day's date and the ship its service line names.
      try {
        const noteRes = await fetch(`/api/itineraries/${itineraryId}?include=days`)
        const noteJson = await noteRes.json()
        if (noteJson?.success && Array.isArray(noteJson.data?.cruise_sailing_gaps)) {
          setCruiseGaps(noteJson.data.cruise_sailing_gaps)
        }
      } catch {
        // a note that cannot be fetched is not worth failing the editor over
      }

      // Load services for each day
      if (daysData && daysData.length > 0) {
        const dayIds = daysData.map(d => d.id)
        const { data: servicesData, error: servicesError } = await supabase
          .from('itinerary_services')
          .select('*')
          .in('itinerary_day_id', dayIds)
          .order('id')

        if (servicesError) {
          console.error('Error loading services:', servicesError)
        } else {
          // Add day_number to each service for display
          const servicesWithDayNumber = (servicesData || []).map(service => {
            const day = daysData.find(d => d.id === service.itinerary_day_id)
            return { ...service, day_number: day?.day_number || 1 }
          })
          setServices(servicesWithDayNumber)
          await loadLineCities(servicesWithDayNumber)
        }
      }

    } catch (error: any) {
      console.error('Error loading itinerary:', error?.message || error?.code || JSON.stringify(error))
    } finally {
      setLoading(false)
    }
  }

  // The booked hotels' cities: a night is where its hotel is.
  const loadLineCities = async (lines: ItineraryService[]) => {
    const byLine = new Map<string, string>()
    for (const line of lines) {
      const rateId = hotelRateIdOf(line)
      if (rateId) byLine.set(line.id, rateId)
    }
    const rateIds = [...new Set(byLine.values())]
    if (rateIds.length === 0) return
    const { data, error } = await supabase.from('accommodation_rates').select('id, city').in('id', rateIds)
    if (error) {
      // Without the cities the nights stay as saved; nothing is guessed.
      console.error('Error loading hotel cities:', error.message)
      return
    }
    const cityOf = new Map((data ?? []).filter(r => r.city).map(r => [r.id, String(r.city)]))
    const cities = new Map<string, string>()
    for (const [lineId, rateId] of byLine) {
      const city = cityOf.get(rateId)
      if (city) cities.set(lineId, city)
    }
    setLineCities(cities)
  }

  const loadAttractions = async () => {
    try {
      const { data, error } = await supabase
        .from('activity_rates')
        .select('id, activity_name, city, base_rate_eur, base_rate_non_eur, rate_currency')
        .eq('is_active', true)
        .order('city')
        .order('activity_name')

      if (error) throw error
      setAttractions(data || [])
    } catch (error) {
      console.error('Error loading attractions:', error)
    }
  }

  const checkExistingInvoice = async () => {
    try {
      const response = await fetch(`/api/invoices?itineraryId=${itineraryId}`)
      if (response.ok) {
        const invoices = await response.json()
        if (invoices && invoices.length > 0) {
          setExistingInvoice({ id: invoices[0].id, invoice_number: invoices[0].invoice_number })
        }
      }
    } catch (error) {
      console.error('Error checking existing invoice:', error)
    }
  }

  const { isAdmin } = useRole()
  const [repricingFx, setRepricingFx] = useState(false)

  // Explicit, logged FX reprice (P4): restates supplier-side costs of lines
  // priced in a foreign contract currency at today's rates. Client price
  // never moves. Admin-only; the endpoint enforces it too.
  const repriceFx = async () => {
    if (!itinerary || repricingFx) return
    setRepricingFx(true)
    try {
      const response = await fetch(`/api/itineraries/${itineraryId}/reprice-fx`, { method: 'POST' })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || msg('Reprice failed'))
      const d = data.data
      showToast('success', tn(d.repriced, { one: 'FX repriced: {count} line restated', other: 'FX repriced: {count} lines restated' }) + (d.skipped?.length ? `, ${tn(d.skipped.length, { one: '{count} skipped', other: '{count} skipped' })}` : ''))
      await loadItinerary()
    } catch (error) {
      showToast('error', error instanceof Error ? t(error.message) : t('Reprice failed'))
    } finally {
      setRepricingFx(false)
    }
  }

  const updateStatus = async (newStatus: string) => {
    if (!itinerary) return
    setUpdatingStatus(true)

    try {
      // Through the API, not a direct table write: the PUT route is where the
      // FX-freeze snapshot is stamped on the first transition to 'confirmed'.
      const response = await fetch(`/api/itineraries/${itineraryId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || msg('Update failed'))
      setItinerary({ ...itinerary, status: newStatus })
      // Confirming creates the booking (B-item 7) — tell the operator what
      // happened either way; a silent side effect is how money gets lost.
      if (data.booking?.booking_number) {
        showToast('success', t('Booking {number} created — deposit {percent}% due {day}', { number: data.booking.booking_number, percent: data.booking.deposit_percent, day: language === 'en' ? data.booking.payment_deadline : date(data.booking.payment_deadline) }))
      } else if (data.booking_note) {
        showToast('info', bookingNote(data))
      }
    } catch (error) {
      console.error('Error updating status:', error)
      showToast('error', t('Failed to update status'))
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Load invoice on mount
  useEffect(() => {
    if (itineraryId) {
      checkExistingInvoice()
    }
  }, [itineraryId])

  // ============================================
  // DAY MANAGEMENT
  // ============================================

  const toggleDayExpanded = (dayId: string) => {
    const newExpanded = new Set(expandedDays)
    if (newExpanded.has(dayId)) {
      newExpanded.delete(dayId)
    } else {
      newExpanded.add(dayId)
    }
    setExpandedDays(newExpanded)
  }

  const updateDay = (dayId: string, updates: Partial<ItineraryDay>) => {
    setDays(prev => prev.map(day => day.id === dayId ? { ...day, ...updates } : day))
  }

  const updateDayService = (dayId: string, service: keyof DayService, value: boolean) => {
    setDays(prev => prev.map(day => 
      day.id === dayId ? { ...day, services: { ...day.services, [service]: value } } : day
    ))
  }

  const addAttraction = (dayId: string, attractionName: string) => {
    setDays(prev => prev.map(day => {
      if (day.id === dayId && !day.attractions.includes(attractionName)) {
        return { ...day, attractions: [...day.attractions, attractionName] }
      }
      return day
    }))
  }

  const removeAttraction = (dayId: string, attractionName: string) => {
    setDays(prev => prev.map(day => {
      if (day.id === dayId) {
        return { ...day, attractions: day.attractions.filter(a => a !== attractionName) }
      }
      return day
    }))
  }

  const addNewDay = () => {
    const lastDay = days[days.length - 1]
    const newDay: ItineraryDay = {
      id: generateId(),
      day_number: days.length + 1,
      title: 'New Day',
      city: lastDay?.city || destinationCities[0] || '',
      description: '',
      // A new day sleeps where the night before was (overnight-city.ts).
      overnight_city: lastDay?.overnight_city || lastDay?.city || destinationCities[0] || null,
      attractions: [],
      services: { guide: true, lunch: true, dinner: false, hotel: true, water: true, tips: true }
    }
    setDays([...days, newDay])
    setExpandedDays(new Set([...expandedDays, newDay.id]))
    if (itinerary) setItinerary({ ...itinerary, total_days: days.length + 1 })
  }

  const removeDay = (dayId: string) => {
    const newDays = renumberDays(days.filter(d => d.id !== dayId))
    setDays(newDays)
    // Saved, it is deleted on save (it used to come back on reload), and its
    // service lines go with it.
    if (isSavedDayId(dayId)) setRemovedDayIds(prev => [...prev, dayId])
    if (services.some(s => s.itinerary_day_id === dayId)) {
      setServices(prev => prev
        .filter(s => !(s.itinerary_day_id === dayId && s.isNew))
        .map(s => (s.itinerary_day_id === dayId ? { ...s, isDeleted: true } : s)))
      setServicesChanged(true)
    }
    if (itinerary) setItinerary({ ...itinerary, total_days: newDays.length })
  }

  // ============================================
  // WHAT EACH DAY HAS BOOKED
  // ============================================
  // The day's service lines are the booking (the grid saves and reloads
  // them). The card shows them, the day flags follow them, and a night with
  // a booked hotel is where that hotel is.

  const linesOf = (dayId: string) => services.filter(s => s.itinerary_day_id === dayId && !s.isDeleted)
  const isPriced = services.some(s => !s.isDeleted)

  /** The city the day's booked hotel puts its night in, when Rates says. */
  const hotelNightCity = (day: ItineraryDay): string | null => {
    const booked = nightFromBooking(linesOf(day.id), lineCities)
    return booked?.kind === 'hotel' ? booked.city : null
  }
  /** Where the day's night is: its hotel's city, else the day's own choice. */
  const nightOf = (day: ItineraryDay): string | null => hotelNightCity(day) ?? day.overnight_city

  const openService = (serviceId: string) => {
    setShowServicesSection(true)
    setEditingServiceId(serviceId)
    setTimeout(() => document.getElementById(`service-${serviceId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }

  // ============================================
  // SERVICE MANAGEMENT
  // ============================================

  const updateService = (serviceId: string, updates: Partial<ItineraryService>) => {
    setServices(prev => prev.map(s => s.id === serviceId ? { ...s, ...updates } : s))
    setServicesChanged(true)
  }

  const addNewService = (dayId: string, dayNumber: number) => {
    const newService: ItineraryService = {
      id: generateId(),
      itinerary_day_id: dayId,
      day_number: dayNumber,
      service_type: 'activity',
      service_name: 'New Service',
      supplier_id: null,
      supplier_name: null,
      quantity: 1,
      rate_eur: 0,
      rate_non_eur: 0,
      total_cost: 0,
      notes: '',
      isNew: true
    }
    setServices([...services, newService])
    setEditingServiceId(newService.id)
    setServicesChanged(true)
    return newService.id
  }

  // "Add service" on a day card of the itinerary page lands here with
  // ?addService=<day id>: that day's new line, open for editing, in view.
  // Once only — the parameter is dropped so a reload adds nothing.
  const [addServiceHandled, setAddServiceHandled] = useState(false)
  useEffect(() => {
    if (loading || addServiceHandled) return
    const url = new URL(window.location.href)
    const dayId = url.searchParams.get('addService')
    if (!dayId) return
    setAddServiceHandled(true)
    url.searchParams.delete('addService')
    window.history.replaceState(null, '', url.toString())
    const day = days.find(d => d.id === dayId)
    if (!day) return
    setShowServicesSection(true)
    const id = addNewService(day.id, day.day_number)
    setTimeout(() => document.getElementById(`service-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100)
    // addNewService is recreated each render; loading and days decide when.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, days, addServiceHandled])

  const deleteService = (serviceId: string) => {
    const service = services.find(s => s.id === serviceId)
    if (service?.isNew) {
      // If it's a new service that hasn't been saved, just remove it
      setServices(services.filter(s => s.id !== serviceId))
    } else {
      // Mark existing service as deleted
      setServices(prev => prev.map(s => s.id === serviceId ? { ...s, isDeleted: true } : s))
    }
    setServicesChanged(true)
  }

  /** A service as its row: without the page's own markers. */
  const serviceRow = (service: ItineraryService) => {
    const row: Partial<ItineraryService> = { ...service }
    delete row.isNew
    delete row.isDeleted
    delete row.day_number
    return row as Omit<ItineraryService, 'isNew' | 'isDeleted' | 'day_number'>
  }

  const calculateServiceTotal = (service: ItineraryService) => {
    const rate = service.rate_non_eur || service.rate_eur || 0
    return (service.quantity ?? 0) * rate
  }

  // The client total, the same figure saveDraft stores (see there).
  const recalculateTotalCost = () => {
    const live = services.filter(s => !s.isDeleted)
    if (itinerary && live.length > 0) {
      setItinerary({ ...itinerary, total_cost: itineraryClientTotal(live, itinerary.margin_percent) })
    }
  }

  // ============================================
  // DRAG AND DROP
  // ============================================

  const handleDragStart = (dayId: string) => setDraggedDay(dayId)
  const handleDragOver = (e: React.DragEvent) => e.preventDefault()

  const handleDrop = (targetDayId: string) => {
    if (!draggedDay || draggedDay === targetDayId) {
      setDraggedDay(null)
      return
    }
    const dragIndex = days.findIndex(d => d.id === draggedDay)
    const dropIndex = days.findIndex(d => d.id === targetDayId)
    const newDays = [...days]
    const [removed] = newDays.splice(dragIndex, 1)
    newDays.splice(dropIndex, 0, removed)
    // The save moves each day's date with its new place (day-save-plan.ts).
    setDays(renumberDays(newDays))
    setDraggedDay(null)
  }

  // ============================================
  // SAVE & CALCULATE
  // ============================================

  const saveDraft = async (): Promise<boolean> => {
    if (!itinerary) return false
    setSaving(true)

    try {


      // 1. Update itinerary metadata.
      // total_cost holds the CLIENT total (what the grid saves and the header,
      // invoice and P&L read) — not the raw supplier sum this used to write.
      // And never a total from an empty list: with no services loaded there
      // is nothing to recompute, so the stored total stands. (Seeing none,
      // this wrote 0 over a priced trip — live ITN-S-2026-6386.)
      const liveServices = services.filter(s => !s.isDeleted)
      const clientTotal = itineraryClientTotal(liveServices, itinerary.margin_percent)
      const plan = daySavePlan({ days, removedIds: removedDayIds, startDate: itinerary.start_date })

      const { error: itinError } = await supabase
        .from('itineraries')
        .update({
          trip_name: itinerary.trip_name,
          tier: itinerary.tier,
          package_type: itinerary.package_type,
          // Never 0 from days that did not load; the end date follows the days.
          ...(days.length > 0 ? { total_days: days.length } : {}),
          ...(days.length > 0 && plan.endDate ? { end_date: plan.endDate } : {}),
          ...(liveServices.length > 0 ? { total_cost: clientTotal } : {}),
          // The status is never written here; it changes only through the status box (PUT
          // /api/itineraries/[id], which books on confirm). Writing this
          // page's copy undid a confirm still in flight — live
          // ITN-S-2026-8527 went back to Draft with its booking made.
          updated_at: new Date().toISOString()
        })
        .eq('id', itineraryId)

      if (itinError) throw itinError


      // 2. The days (day-save-plan.ts): removed ones deleted with their
      //    services, renumbered ones parked out of the way, then every day
      //    written with its number and date — saved days first, so a new day
      //    never takes a number a saved one still holds.
      for (const id of plan.toDelete) {
        const { error } = await supabase.from('itinerary_days').delete().eq('id', id)
        if (error) throw error
      }
      for (const { id, parkNumber } of plan.toPark) {
        const { error } = await supabase.from('itinerary_days').update({ day_number: parkNumber }).eq('id', id)
        if (error) throw error
      }
      // A new day's placeholder id → the id it was saved under.
      const savedDayId = new Map<string, string>()
      const ordered = [...days.filter(d => isSavedDayId(d.id)), ...days.filter(d => !isSavedDayId(d.id))]
      for (const day of ordered) {
        // A priced itinerary's flags are read from its lines, so the share
        // page and the tasks say what is booked; an unpriced one keeps the
        // boxes as ticked.
        const booked = isPriced ? includesFromLines(linesOf(day.id)) : null
        const date = plan.dateOf(day.day_number)
        const dayData = {
          day_number: day.day_number,
          ...(date ? { date } : {}),
          title: day.title,
          city: day.city,
          description: day.description,
          // The night follows its booked hotel (lib/itineraries/trip-checks).
          overnight_city: nightOf(day),
          attractions: day.attractions || [],
          guide_required: booked ? booked.guide : day.services?.guide ?? true,
          lunch_included: booked?.lunch ?? day.services?.lunch ?? true,
          dinner_included: booked?.dinner ?? day.services?.dinner ?? false,
          hotel_included: booked ? booked.hotel : day.services?.hotel ?? false
        }

        if (!isSavedDayId(day.id)) {
          const { data: newDay, error: insertError } = await supabase
            .from('itinerary_days')
            .insert({ ...dayData, itinerary_id: itineraryId, tenant_id: itinerary.tenant_id })
            .select()
            .single()

          if (insertError) throw insertError
          if (newDay) savedDayId.set(day.id, newDay.id)

        } else {
          const { error: updateError } = await supabase
            .from('itinerary_days')
            .update(dayData)
            .eq('id', day.id)

          if (updateError) throw updateError

        }
      }

      // 3. Save services if changed
      if (servicesChanged) {


        // Delete services marked for deletion
        const toDelete = services.filter(s => s.isDeleted && !s.isNew)
        for (const service of toDelete) {
          await supabase.from('itinerary_services').delete().eq('id', service.id)

        }

        // Insert new services
        const toInsert = services.filter(s => s.isNew && !s.isDeleted)
        for (const service of toInsert) {
          const serviceData = serviceRow(service)
          // The placeholder `new-…` id is not a valid uuid and must not reach the insert.
          delete (serviceData as { id?: unknown }).id
          // Filed by the day it was added to — by id, not by a day number a
          // reorder may have changed since.
          const dayId = savedDayId.get(service.itinerary_day_id ?? '') ?? service.itinerary_day_id ?? ''
          if (isSavedDayId(dayId)) {
            const { data: newService, error } = await supabase
              .from('itinerary_services')
              .insert({ ...serviceData, itinerary_day_id: dayId, tenant_id: itinerary.tenant_id })
              .select()
              .single()

            if (error) {
              console.error('Error inserting service:', error)
            } else if (newService) {
              service.id = newService.id
              service.isNew = false

            }
          }
        }

        // Update existing services
        const toUpdate = services.filter(s => !s.isNew && !s.isDeleted)
        for (const service of toUpdate) {
          const serviceData = serviceRow(service)
          const { error } = await supabase
            .from('itinerary_services')
            .update(serviceData)
            .eq('id', service.id)

          if (error) {
            console.error('Error updating service:', error)
          } else {

          }
        }

        // Clean up deleted services from state
        setServices(services.filter(s => !s.isDeleted))
        setServicesChanged(false)
      }

      // The page now holds what was saved: new days under their ids, every
      // day at its saved number, nothing left to delete.
      setDays(prev => prev.map(d => ({ ...d, id: savedDayId.get(d.id) ?? d.id, saved_number: d.day_number })))
      setRemovedDayIds([])
      if (savedDayId.size > 0) {
        setServices(prev => prev.map(sv => {
          const id = sv.itinerary_day_id ? savedDayId.get(sv.itinerary_day_id) : undefined
          return id ? { ...sv, itinerary_day_id: id } : sv
        }))
        setExpandedDays(prev => new Set([...prev].map(id => savedDayId.get(id) ?? id)))
      }

      return true

    } catch (error: any) {
      console.error('❌ Error saving draft:', error)
      showToast('error', t('Failed to save: {reason}', { reason: t(error.message || 'Unknown error') }))
      return false
    } finally {
      setSaving(false)
    }
  }

  const calculatePricing = async () => {
    if (!itinerary) return
    setCalculating(true)

    try {
      // Save the latest structure, then price in the PRICING GRID — the single
      // pricing engine. (The old per-itinerary calculate-pricing route, which
      // substituted hardcoded default rates, has been removed.)
      const saveSuccess = await saveDraft()

      if (!saveSuccess) {
        showToast('error', t('Failed to save draft. Please try again.'))
        setCalculating(false)
        return
      }

            // Keep the button in its saving state THROUGH the navigation:
      // router.push() does not await the destination, so a finally{} here
      // re-enabled the submit button while this page was still on screen —
      // a dead window with a live button, inviting the double submit
      // (ported from travel-ops-pro, AUT-W05). The page unmounts on success.
      router.push(`/pricing-grid?itinerary=${itineraryId}`)
    } catch (error: any) {
      console.error('❌ Error opening pricing grid:', error)
      showToast('error', t('Failed to open the Quote Builder: {reason}', { reason: t(error.message || 'Unknown error') }))
      setCalculating(false)
    }
  }

  // ============================================
  // COMPUTED VALUES
  // ============================================

  const citiesBreakdown = days.reduce((acc, day) => {
    acc[day.city] = (acc[day.city] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const totalAttractions = days.reduce((sum, day) => sum + day.attractions.length, 0)
  const totalLunches = days.filter(d => d.services.lunch).length
  const totalDinners = days.filter(d => d.services.dinner).length
  const totalHotelNights = days.filter(d => d.services.hotel && d.overnight_city).length

  const filteredAttractions = attractions.filter(a => {
    const matchesSearch = !attractionSearch || a.activity_name.toLowerCase().includes(attractionSearch.toLowerCase())
    const matchesCity = !attractionCityFilter || a.city === attractionCityFilter
    return matchesSearch && matchesCity
  })

  const servicesByDay = days.map(day => ({
    day,
    // Grouped by kind, so tickets sit together (lib/itineraries/display).
    services: byServiceKind(services.filter(s => s.itinerary_day_id === day.id && !s.isDeleted))
  }))

  const checkDays: CheckDay[] = days.map(d => ({
    day_number: d.day_number,
    city: d.city,
    overnight_city: nightOf(d),
    description: d.description,
    lines: linesOf(d.id),
  }))
  const sellsHotels = !['tours-only', 'day-trips', 'cruise-package', 'shore-excursions'].includes(itinerary?.package_type ?? '')
  const stays = tripStays(checkDays, lineCities)
  // A long day on the road (lib/maps/day-drives), with what disagrees.
  const drives = dayDrives(days.map(d => ({
    day_number: d.day_number, title: d.title, day_type: d.day_type, city: d.city, overnight_city: nightOf(d),
    intercity: d.intercity, transport_type: d.transport_type, is_cruise_day: d.is_cruise_day,
    ticket: services.some(sv => sv.itinerary_day_id === d.id && !sv.isDeleted && ticketLine(sv.service_type)),
  })), roadRows)
  const driveOf = (dayNumber: number) => drives.find(d => d.day_number === dayNumber)
  const longDrives: TripCheck[] = drives.filter(d => d.long).map(d => ({ day_number: d.day_number, kind: 'long-drive', message: longDriveMessage(d, words) }))
  const checks = [...tripChecks(checkDays, lineCities, { sellsHotels }, words), ...longDrives]
    .sort((a, b) => a.day_number - b.day_number)
  const checksOf = (dayNumber: number) => checks.filter(c => c.day_number === dayNumber)

  const totalServicesCost = services
    .filter(s => !s.isDeleted)
    .reduce((sum, s) => sum + (s.total_cost || 0), 0)

  // ============================================
  // RENDER
  // ============================================

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-olive-600"></div>
      </div>
    )
  }

  if (!itinerary) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">{t('Itinerary not found')}</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-5">
      {/* Cruise sailing-day note: this itinerary boards a cruise on a day its
          ship does not leave. The price stands; confirm the date. Reflects the
          SAVED itinerary — save and it refreshes (migration 382). */}
      {cruiseGaps.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg mb-4">
          <p className="text-sm font-semibold text-amber-800 mb-1 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-amber-600" />{t('Check the cruise date')}</p>
          <ul className="text-xs text-amber-700 space-y-0.5">
            {cruiseGaps.map((gap, i) => (
              <li key={i}>• {cruiseNote(gap, words, language === 'en' ? undefined : shortDate)}</li>
            ))}
          </ul>
        </div>
      )}

      {/* HEADER — two rows, as on the trip page. Row 1: back, the trip and
          who it is for. Row 2: its status and booking, then the actions,
          wrapping on a narrow screen. (One row overflowed: the global
          `select { width: 100% }` made the status box take the whole row and
          the buttons ran over each other.) */}
      <div className="bg-white rounded-xl p-4 mb-5 shadow-sm">
        <div className="flex items-start gap-3 min-w-0">
          <button
            onClick={() => router.push(`/itineraries/${itineraryId}`)}
            className="p-2 -ml-1 hover:bg-gray-100 rounded-lg transition-colors flex-shrink-0"
            title={t('Back to view')}
          >
            <ArrowLeft size={18} className="text-gray-600" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold text-gray-900 truncate">{itinerary.trip_name || itinerary.itinerary_code}</h1>
            <p className="mt-0.5 text-sm text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-mono text-gray-700">{itinerary.itinerary_code}</span>
              {itinerary.client_name && <><span className="text-gray-300">•</span><span>{itinerary.client_name}</span></>}
              <span className="text-gray-300">•</span>
              <span>{tn(days.length, { one: '{count} day', other: '{count} days' })}</span>
              <span className="text-gray-300">•</span>
              <span>
                {people(itinerary.num_adults, itinerary.num_children)}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-2">
          {/* Status, its booking and FX: where the trip stands. */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={itinerary.status || 'draft'}
              onChange={(e) => updateStatus(e.target.value)}
              disabled={updatingStatus}
              aria-label={t('Status')}
              className={`!w-auto !px-2.5 !py-1.5 !text-sm font-semibold !border-0 !rounded-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-primary-500 flex-shrink-0 ${
                STATUS_OPTIONS.find(s => s.value === itinerary.status)?.color || 'bg-gray-100 text-gray-700'
              }`}
            >
              {STATUS_OPTIONS.map(status => (
                <option key={status.value} value={status.value}>{t(status.label, undefined, 'trip')}</option>
              ))}
            </select>

            <ItineraryBookingAction
              itineraryId={itineraryId}
              returnTo={`/itineraries/${itineraryId}/edit`}
              status={itinerary.status}
              onStatusChange={status => setItinerary({ ...itinerary, status })}
              className="!rounded-lg"
            />

            {/* FX reprice — confirmed trips only; supplier costs, never the client price */}
            {isAdmin && itinerary.status === 'confirmed' && (
              <button
                onClick={repriceFx}
                disabled={repricingFx}
                title={t("Restate supplier costs of foreign-currency lines at today's exchange rates (logged; client price unchanged)")}
                className="px-3 py-1.5 rounded-lg text-sm font-medium border border-gray-200 text-gray-600 hover:text-primary-500 hover:border-primary-500/40 disabled:opacity-50 flex-shrink-0"
              >
                {repricingFx ? t('Repricing…') : t('Reprice FX')}
              </button>
            )}
          </div>

          {/* The actions, to the right on a wide screen. */}
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            {/* View Mode Button */}
            <Link
              href={`/itineraries/${itineraryId}`}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200 flex items-center gap-1.5"
            >
              <Eye size={14} />
              {t('View')}
            </Link>

            {/* Invoice Button */}
            {existingInvoice ? (
              <Link
                href={fromThisPage(`/invoices/${existingInvoice.id}`)}
                className="px-3 py-1.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 flex items-center gap-1.5"
              >
                <Receipt size={14} />
                {existingInvoice.invoice_number}
              </Link>
            ) : (
              <button
                onClick={async () => {
                  // The services on screen, as saveDraft totals them — the
                  // stored total_cost can be stale (unsaved edits, an older
                  // save), and the view page already bills the services.
                  const live = services.filter(s => !s.isDeleted)
                  const amount = effectiveItineraryTotal(itinerary, live)
                  const response = await fetch('/api/invoices', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      itinerary_id: itinerary.id,
                      client_id: itinerary.client_id,
                      client_name: itinerary.client_name,
                      client_email: itinerary.client_email,
                      line_items: [{
                        description: `${itinerary.trip_name} - ${itinerary.itinerary_code}`,
                        quantity: 1,
                        unit_price: amount,
                        amount
                      }],
                      subtotal: amount,
                      total_amount: amount,
                      currency: itinerary.currency || 'EUR',
                      issue_date: todayLocal(),
                      due_date: shiftDateISO(todayLocal(), 14)
                    })
                  })
                  if (response.ok) {
                    const invoice = await response.json()
                    router.push(fromThisPage(`/invoices/${invoice.id}`))
                  } else {
                    // A refusal (no price yet, an invoice already made…) said
                    // nothing: the button simply did nothing.
                    const body = await response.json().catch(() => ({}))
                    showToast('error', t(body.error || 'Failed to create invoice'))
                  }
                }}
                className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 flex items-center gap-1.5"
              >
                <Receipt size={14} />
                {t('Invoice')}
              </button>
            )}

            {/* Documents Dropdown */}
            {/* "Supplier docs", as on the itinerary page — there "Documents" is
                the client's PDF, contract and invoice. */}
            <GenerateDocumentsButton
              itineraryId={itinerary.id}
              itineraryCode={itinerary.itinerary_code}
              label={t('Supplier docs')}
            />

            {/* Contract Link */}
            <Link
              href={fromThisPage(`/documents/contract/${itinerary.id}`)}
              className="px-3 py-1.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 flex items-center gap-1.5"
            >
              <FileText size={14} />
              {t('Contract')}
            </Link>

            {/* Add Expense */}
            <AddExpenseFromItinerary 
              itineraryId={itinerary.id}
              itineraryCode={itinerary.itinerary_code}
              clientName={itinerary.client_name}
            />

            {/* Calculate Pricing */}
            <button
              onClick={calculatePricing}
              disabled={calculating || saving}
              className="px-3 py-1.5 bg-primary-500 text-white rounded-lg text-sm font-semibold hover:bg-[#4a5c35] flex items-center gap-1.5 disabled:opacity-50"
            >
              <Calculator size={14} />
              {calculating ? t('Opening…') : t('Price in Grid')}
            </button>
          </div>
        </div>
      </div>

      {/* WORKFLOW STATUS BAR */}
      <div className="bg-white rounded-xl p-4 mb-5 shadow-sm flex items-center gap-2">
        <div className="flex items-center gap-2 px-4 py-2 bg-[#e8ede3] rounded-full">
          <span className="w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center text-white text-xs font-bold">
            <Check size={14} />
          </span>
          <span className="text-sm font-semibold text-[#4a5c35]">{t('AI Generated')}</span>
        </div>
        <div className="w-10 h-0.5 bg-primary-500"></div>
        <div className="flex items-center gap-2 px-4 py-2 bg-[#f4f7f1] rounded-full border-2 border-primary-500">
          <span className="w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center text-white text-xs font-bold">2</span>
          <span className="text-sm font-semibold text-primary-500">{t('Edit Content')}</span>
        </div>
        <div className="w-10 h-0.5 bg-gray-200"></div>
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-full">
          <span className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-bold">3</span>
          <span className="text-sm font-medium text-gray-500">{t('Price in Grid')}</span>
        </div>
        <div className="w-10 h-0.5 bg-gray-200"></div>
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 rounded-full">
          <span className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-bold">4</span>
          <span className="text-sm font-medium text-gray-500">{t('Download PDF')}</span>
        </div>
      </div>

      {/* PACKAGE TYPE SELECTOR — one compact row, as in the pricing grid */}
      <div className="bg-white rounded-xl px-5 py-3 mb-5 shadow-sm flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">{t('Package Type')}</h3>
        <div className="flex flex-wrap gap-1.5">
          {PACKAGE_TYPES.map(pkg => (
            <button
              key={pkg.id}
              type="button"
              onClick={() => setItinerary({ ...itinerary, package_type: pkg.id })}
              title={t(pkg.desc)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${
                itinerary.package_type === pkg.id
                  ? 'bg-primary-500 border-[#4a5c35] text-white shadow-sm'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
              }`}
            >
              {t(pkg.name)}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN CONTENT - TWO COLUMNS */}
      <div className="grid grid-cols-[1fr_380px] gap-5">
        {/* LEFT COLUMN - Days Editor */}
        <div>
          {/* Trip Name */}
          <div className="bg-white rounded-xl p-5 mb-4 shadow-sm">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
              {t('Trip Name')}
            </label>
            <input
              type="text"
              value={itinerary.trip_name}
              onChange={(e) => setItinerary({ ...itinerary, trip_name: e.target.value })}
              className="w-full px-4 py-3 text-lg font-semibold border border-gray-200 rounded-lg focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Section Header */}
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-base font-semibold text-gray-900">{t('Itinerary Days')}</h2>
            <span className="text-xs text-gray-500 flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" />{t('Drag to reorder • Click Edit to expand')}</span>
          </div>

          {/* Where each night is slept, from the booked hotels; and what
              disagrees (lib/itineraries/trip-checks). */}
          {(stays.length > 0 || checks.length > 0) && (
            <div className="bg-white rounded-xl mb-3 shadow-sm border border-gray-200 p-4">
              {stays.length > 0 && <>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{t('Stays')}</p>
              <div className="flex flex-wrap gap-2">
                {stays.map(st => (
                  <span
                    key={st.from}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-sm border ${
                      st.unbooked && isPriced && sellsHotels ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-gray-50 border-gray-200 text-gray-700'
                    }`}
                  >
                    <Moon size={13} />
                    {st.from === st.to ? t('Night {n}', { n: st.from }) : t('Nights {from}–{to}', { from: st.from, to: st.to })}
                    {' · '}{st.city ?? t('somewhere')}
                    {st.property ? ` · ${st.property}` : isPriced && sellsHotels ? ` · ${t('no hotel booked')}` : ''}
                  </span>
                ))}
              </div>
              </>}
              {checks.length > 0 && (
                <div className={stays.length > 0 ? 'mt-3 pt-3 border-t border-gray-100' : ''}>
                  <p className="text-xs font-semibold text-amber-800 mb-1">{t('Check before sending')}</p>
                  <ul className="space-y-0.5">
                    {checks.map(c => (
                      <li key={`${c.day_number}-${c.kind}`} className="text-xs text-amber-800">
                        {t('Day {n}: {text}', { n: c.day_number, text: c.message })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Days List */}
          {days.map((day) => (
            <div
              key={day.id}
              draggable
              onDragStart={() => handleDragStart(day.id)}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(day.id)}
              className={`bg-white rounded-xl mb-3 shadow-sm border-2 transition-all ${
                draggedDay === day.id
                  ? 'border-dashed border-primary-500 rotate-1 shadow-lg'
                  : 'border-transparent hover:shadow-md'
              }`}
            >
              {/* Day Header */}
              <div className="p-4 flex items-center gap-3 cursor-grab">
                <GripVertical className="text-gray-400" size={18} />
                <div className="w-9 h-9 bg-primary-500 rounded-lg flex items-center justify-center text-white font-bold text-sm">
                  {day.day_number}
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={day.title}
                    onChange={(e) => updateDay(day.id, { title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-[15px] font-semibold text-gray-900 bg-white focus:outline-none"
                    placeholder={t('Day title...')}
                  />
                  <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${getCityColor(day.city).bg} ${getCityColor(day.city).text}`}>
                      <MapPin className="w-3 h-3 inline -mt-0.5 mr-0.5" />{day.city}
                    </span>
                    {day.flight_from && <span className="flex items-center gap-1"><Plane size={12} /> {t('from {city}', { city: day.flight_from })}</span>}
                    {nightOf(day) && <span className="flex items-center gap-1"><Moon size={12} /> {nightOf(day)}</span>}
                    {(() => {
                      const drive = driveOf(day.day_number)
                      if (!drive) return null
                      const route = drive.kind === 'day-trip' ? t('{route}, there and back', { route: `${drive.from} ↔ ${drive.to}` }) : drive.legs.map(l => l.from).concat(drive.to).join(' → ')
                      return (
                        <span className={`flex items-center gap-1 ${drive.long ? 'text-amber-700' : ''}`} title={`${route}${drive.estimate ? ` ${t('(rough estimate)')}` : ''}. ${t('Settings → Road times.')}`}>
                          <Car size={12} /> {t('{time} by road', { time: durationIn(formatDriveTime(drive.minutes), language) })}
                        </span>
                      )
                    })()}
                    {checksOf(day.day_number).length > 0 && (
                      <span className="flex items-center gap-1 text-amber-700"><AlertTriangle size={12} /> {t('Check')}</span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => toggleDayExpanded(day.id)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    expandedDays.has(day.id)
                      ? 'bg-primary-500 text-white'
                      : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {expandedDays.has(day.id) ? t('Collapse') : t('Edit')}
                </button>
              </div>

              {/* Day Content (Expanded) */}
              {expandedDays.has(day.id) && (
                <div className="p-5 border-t border-gray-200">
                  {/* City Selector */}
                  <div className="mb-4">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                      {t('City')}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {cityOptionsFor(destinationCities, day.city).map(city => (
                        <button
                          key={city}
                          // Where the day is SPENT. It used to move the night too,
                          // so a day trip to Alexandria from a Cairo hotel read
                          // "Overnight in Alexandria" (lib/itineraries/overnight-city).
                          onClick={() => updateDay(day.id, day.overnight_city ? { city } : { city, overnight_city: city })}
                          className={`px-3 py-2 rounded-md text-sm transition-all ${
                            day.city === city
                              ? 'bg-primary-500 text-white'
                              : 'bg-white border border-gray-200 text-gray-600 hover:border-[#b8c9a8]'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Where the night is spent. With a hotel booked, the hotel says
                      (lib/itineraries/trip-checks); otherwise it is the day's
                      own choice, not the day's city. */}
                  <div className="mb-4">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                      {t('Overnight in')}
                    </label>
                    {hotelNightCity(day) ? (
                      <div className="flex flex-wrap items-center gap-3 px-3 py-2 bg-gray-50 border border-gray-200 rounded-md text-sm">
                        <span className="px-3 py-1 rounded-md bg-primary-500 text-white">{hotelNightCity(day)}</span>
                        <span className="text-gray-600">
                          {t('Set by the hotel booked this night')}
                          {nightFromBooking(linesOf(day.id), lineCities)?.property ? ` (${nightFromBooking(linesOf(day.id), lineCities)?.property})` : ''}.
                          {day.overnight_city && day.overnight_city !== hotelNightCity(day) ? ` ${t('It was saved as {city}; saving corrects it.', { city: day.overnight_city })}` : ''}
                        </span>
                        <button onClick={calculatePricing} className="text-primary-500 font-medium hover:underline">
                          {t('Change the hotel in the Grid')}
                        </button>
                      </div>
                    ) : (
                    <div className="flex flex-wrap gap-2">
                      {cityOptionsFor(destinationCities, day.overnight_city || '').map(city => (
                        <button
                          key={city}
                          onClick={() => updateDay(day.id, { overnight_city: city })}
                          className={`px-3 py-2 rounded-md text-sm transition-all ${
                            day.overnight_city === city
                              ? 'bg-primary-500 text-white'
                              : 'bg-white border border-gray-200 text-gray-600 hover:border-[#b8c9a8]'
                          }`}
                        >
                          {city}
                        </button>
                      ))}
                      <button
                        onClick={() => updateDay(day.id, { overnight_city: null })}
                        className={`px-3 py-2 rounded-md text-sm transition-all ${
                          !day.overnight_city
                            ? 'bg-primary-500 text-white'
                            : 'bg-white border border-gray-200 text-gray-600 hover:border-[#b8c9a8]'
                        }`}
                      >
                        {t('No overnight')}
                      </button>
                    </div>
                    )}
                  </div>

                  {/* Description */}
                  <div className="mb-4">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                      {t('Description')}
                    </label>
                    <textarea
                      value={day.description}
                      onChange={(e) => updateDay(day.id, { description: e.target.value })}
                      rows={3}
                      className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 resize-y"
                      placeholder={t('Describe this day...')}
                    />
                  </div>

                  {/* Attractions */}
                  <div className="mb-4">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">
                      {t('Attractions / Sites')}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {day.attractions.map((attr, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#e8ede3] border border-[#b8c9a8] rounded-full text-sm text-[#4a5c35]"
                        >
                          <Ticket size={14} />
                          {attr}
                          <button onClick={() => removeAttraction(day.id, attr)} className="text-red-500 hover:text-red-700 ml-1">
                            <X size={14} />
                          </button>
                        </span>
                      ))}
                      <button
                        onClick={() => {
                          setAttractionModalDayId(day.id)
                          setAttractionCityFilter(day.city)
                          setShowAttractionModal(true)
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 border border-dashed border-gray-300 rounded-full text-sm text-gray-500 hover:border-primary-500 hover:text-primary-500"
                      >
                        <Plus size={14} />
                        {t('Add attraction')}
                      </button>
                    </div>
                  </div>

                  {/* What the day has booked: its service lines, not separate
                      tick boxes (lib/itineraries/day-bookings). */}
                  {isPriced ? (
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{t('Booked this day')}</span>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => { addNewService(day.id, day.day_number); setShowServicesSection(true) }}
                            className="text-xs text-primary-500 hover:text-[#4a5c35] font-medium flex items-center gap-1"
                          >
                            <Plus size={12} /> {t('Add service')}
                          </button>
                          <button onClick={calculatePricing} className="text-xs text-primary-500 hover:text-[#4a5c35] font-medium">
                            {t('Change in Grid')}
                          </button>
                        </div>
                      </div>
                      {dayBookings(linesOf(day.id)).length === 0 ? (
                        <p className="text-sm text-gray-500">{t('Nothing is booked on this day.')}</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {dayBookings(linesOf(day.id)).map((b: DayBooking) => (
                            <button
                              key={b.serviceId}
                              onClick={() => openService(b.serviceId)}
                              title={t('Edit this service')}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-gray-200 rounded-md text-sm text-gray-700 hover:border-[#b8c9a8]"
                            >
                              {b.kind === 'hotel' && <Hotel size={14} />}
                              {b.kind === 'guide' && <User size={14} />}
                              {(b.kind === 'lunch' || b.kind === 'meal') && <Utensils size={14} />}
                              {b.kind === 'dinner' && <Wine size={14} />}
                              {b.kind === 'water' && <Droplets size={14} />}
                              {b.kind === 'tips' && <Banknote size={14} />}
                              {b.kind === 'transport' && <Car size={14} />}
                              {b.kind === 'entrance' && <Ticket size={14} />}
                              {b.kind === 'flight' && <Plane size={14} />}
                              <span className="max-w-[220px] truncate">{t(b.label)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {checksOf(day.day_number).map(c => (
                        <p key={c.kind} className="mt-2 flex items-start gap-1.5 text-xs text-amber-800">
                          <AlertTriangle size={13} className="mt-px shrink-0" /> {c.message}
                        </p>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                          <input type="checkbox" checked={day.services.guide} onChange={(e) => updateDayService(day.id, 'guide', e.target.checked)} className="w-4 h-4 accent-primary-500" />
                          <User size={14} /> {t('Guide')}
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                          <input type="checkbox" checked={day.services.lunch} onChange={(e) => updateDayService(day.id, 'lunch', e.target.checked)} className="w-4 h-4 accent-primary-500" />
                          <Utensils size={14} /> {t('Lunch')}
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                          <input type="checkbox" checked={day.services.dinner} onChange={(e) => updateDayService(day.id, 'dinner', e.target.checked)} className="w-4 h-4 accent-primary-500" />
                          <Wine size={14} /> {t('Dinner')}
                        </label>
                        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                          <input type="checkbox" checked={day.services.hotel} onChange={(e) => updateDayService(day.id, 'hotel', e.target.checked)} className="w-4 h-4 accent-primary-500" disabled={day.day_number === days.length} />
                          <Hotel size={14} /> {t('Hotel')}
                        </label>
                      </div>
                      <p className="mt-2 text-xs text-gray-500">{t('Not priced yet. “Price in Grid” books the services for these choices.')}</p>
                    </div>
                  )}

                  {days.length > 1 && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <button onClick={() => removeDay(day.id)} className="text-sm text-red-500 hover:text-red-700">
                        {t('Remove this day')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* Add Day Button */}
          <button
            onClick={addNewDay}
            className="w-full p-4 bg-white border-2 border-dashed border-gray-300 rounded-xl text-sm font-medium text-gray-500 hover:border-primary-500 hover:text-primary-500 flex items-center justify-center gap-2 mb-5"
          >
            <Plus size={18} />
            {t('Add Another Day')}
          </button>

          {/* ============================================ */}
          {/* SERVICES & PRICING SECTION */}
          {/* ============================================ */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <button
              onClick={() => setShowServicesSection(!showServicesSection)}
              className="w-full px-5 py-4 flex items-center justify-between bg-gradient-to-r from-amber-50 to-amber-50 border-b border-amber-200"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
                  <DollarSign className="text-white" size={20} />
                </div>
                <div className="text-left">
                  <h3 className="text-base font-semibold text-gray-900">{t('Services & Pricing')}</h3>
                  <p className="text-xs text-gray-500">
                    {t('{services} • Total: {amount}', { services: tn(services.filter(s => !s.isDeleted).length, { one: '{count} services', other: '{count} services' }), amount: total(totalServicesCost, itinerary.currency) })}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {servicesChanged && (
                  <span className="px-2 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded">
                    {t('Unsaved changes')}
                  </span>
                )}
                {showServicesSection ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
              </div>
            </button>

            {showServicesSection && (
              <div className="p-5">
                {services.filter(s => !s.isDeleted).length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p className="text-sm mb-2">{t('No services added yet')}</p>
                    <p className="text-xs">{t('Click "Price in Grid" to auto-generate services from your itinerary')}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {servicesByDay.map(({ day, services: dayServices }) => (
                      <div key={day.id} className="border border-gray-200 rounded-lg overflow-hidden">
                        <div className="px-4 py-3 bg-gray-50 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 bg-primary-500 rounded flex items-center justify-center text-white text-xs font-bold">
                              {day.day_number}
                            </span>
                            <span className="font-medium text-gray-900 text-sm">{day.title}</span>
                            <span className={`px-2 py-0.5 rounded text-xs ${getCityColor(day.city).bg} ${getCityColor(day.city).text}`}>
                              {day.city}
                            </span>
                          </div>
                          <button
                            onClick={() => addNewService(day.id, day.day_number)}
                            className="text-xs text-primary-500 hover:text-[#4a5c35] font-medium flex items-center gap-1"
                          >
                            <Plus size={14} /> {t('Add Service')}
                          </button>
                        </div>

                        {dayServices.length > 0 ? (
                          <div className="divide-y divide-gray-100">
                            {dayServices.map(service => (
                              <div
                                key={service.id}
                                id={`service-${service.id}`}
                                className={`px-4 py-3 ${
                                  editingServiceId === service.id ? 'bg-amber-50' : 'hover:bg-gray-50'
                                }`}
                              >
                                {editingServiceId === service.id ? (
                                  // Edit Mode - Three rows for clear layout
                                  <div className="space-y-3">
                                    {/* Row 1: Type and Name */}
                                    <div className="flex items-center gap-2">
                                      <span className="w-8 flex justify-center">{getServiceIcon(service.service_type)}</span>
                                      <select
                                        value={service.service_type ?? ''}
                                        onChange={(e) => updateService(service.id, { service_type: e.target.value })}
                                        className="w-36 px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:border-primary-500"
                                      >
                                        {SERVICE_TYPES.map(type => (
                                          <option key={type.value} value={type.value}>{t(type.label)}</option>
                                        ))}
                                      </select>
                                      <input
                                        type="text"
                                        value={service.service_name}
                                        onChange={(e) => updateService(service.id, { service_name: e.target.value })}
                                        className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-sm focus:outline-none focus:border-primary-500"
                                        placeholder={t('Service name')}
                                      />
                                    </div>

                                    {/* Row 2: Supplier Selection - Full Width */}
                                    <div className="flex items-center gap-2 pl-10">
                                      <label className="text-xs font-medium text-gray-600 whitespace-nowrap">
                                        <Package className="w-3.5 h-3.5 inline -mt-0.5 mr-1 text-gray-500" />{t('Supplier:')}
                                      </label>
                                      <ServiceSupplierSelect
                                        serviceType={service.service_type}
                                        city={supplierCityForService(service.service_type, day)}
                                        supplierId={service.supplier_id}
                                        supplierName={service.supplier_name}
                                        onChange={next => updateService(service.id, next)}
                                        className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-primary-500 bg-white"
                                      />
                                    </div>

                                    {/* Row 3: Qty, Rate, Total, Actions */}
                                    <div className="flex items-center gap-3 pl-10">
                                      <div className="flex items-center gap-1">
                                        <label className="text-xs text-gray-500">{t('Qty:')}</label>
                                        <input
                                          type="number"
                                          value={service.quantity ?? ''}
                                          onChange={(e) => {
                                            const qty = parseInt(e.target.value) || 1
                                            const lineTotal = qty * (service.rate_non_eur || service.rate_eur || 0)
                                            updateService(service.id, { quantity: qty, total_cost: lineTotal })
                                          }}
                                          className="w-16 px-2 py-1.5 border border-gray-300 rounded text-sm text-center focus:outline-none focus:border-primary-500"
                                          min="1"
                                        />
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <label className="text-xs text-gray-500">{t('Rate:')}</label>
                                        <input
                                          type="number"
                                          value={service.rate_non_eur || service.rate_eur || 0}
                                          onChange={(e) => {
                                            const rate = parseFloat(e.target.value) || 0
                                            updateService(service.id, {
                                              rate_non_eur: rate,
                                              rate_eur: rate,
                                              total_cost: (service.quantity ?? 0) * rate
                                            })
                                          }}
                                          className="w-24 px-2 py-1.5 border border-gray-300 rounded text-sm text-right focus:outline-none focus:border-primary-500"
                                          step="0.01"
                                          placeholder="0.00"
                                        />
                                      </div>
                                      <div className="flex-1"></div>
                                      <div className="text-right font-semibold text-gray-900 text-lg">
                                        {total(service.total_cost ?? 0, itinerary.currency)}
                                      </div>
                                      <button
                                        onClick={() => setEditingServiceId(null)}
                                        className="px-3 py-1.5 bg-primary-600 text-white rounded text-sm font-medium hover:bg-primary-700 flex items-center gap-1"
                                        title={t('Done editing')}
                                      >
                                        <Check size={14} /> {t('Done')}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  // View Mode
                                  <div className="flex items-center gap-3">
                                    <span className="flex">{getServiceIcon(service.service_type)}</span>
                                    <div className="flex-1">
                                      <p className="text-sm font-medium text-gray-900">{service.service_name}</p>
                                      <p className="text-xs text-gray-500">
                                        {language === 'en'
                                          ? <span className="capitalize">{(service.service_type ?? '').replace('_', ' ')}</span>
                                          : t(serviceTypeLabel(service.service_type))}
                                        {(service.quantity ?? 0) > 1 && ` • ${t('Qty:')} ${service.quantity}`}
                                        {service.supplier_name && (
                                          <span className="ml-2 px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                                            <Package className="w-3 h-3 inline -mt-0.5 mr-0.5" />{service.supplier_name}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="text-sm font-semibold text-gray-900">
                                        {total(service.total_cost ?? 0, itinerary.currency)}
                                      </span>
                                      <button
                                        onClick={() => setEditingServiceId(service.id)}
                                        className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded"
                                        title={t('Edit')}
                                      >
                                        <Edit3 size={14} />
                                      </button>
                                      <button
                                        onClick={() => deleteService(service.id)}
                                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
                                        title={t('Delete')}
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="px-4 py-6 text-center text-gray-400 text-sm">
                            {t('No services for this day')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Total Cost Bar */}
                <div className="mt-5 p-4 bg-[#e8ede3] rounded-lg flex items-center justify-between">
                  <span className="font-semibold text-[#4a5c35]">{t('Total Cost')}</span>
                  <span className="text-xl font-bold text-[#4a5c35]">
                    {total(totalServicesCost, itinerary.currency)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN - Summary & Actions */}
        <div>
          {/* Trip Summary */}
          <div className="bg-white rounded-xl p-5 mb-4 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Trip Summary')}</h3>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">{t('Duration')}</span>
                <span className="font-semibold text-gray-900">{tn(days.length, { one: '{count} day', other: '{count} days' })}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">{t('Travelers')}</span>
                <span className="font-semibold text-gray-900">
                  {people(itinerary.num_adults, itinerary.num_children)}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">{t('Tier')}</span>
                <VocabSelect kind="tier" value={itinerary.tier} onChange={tier => setItinerary({ ...itinerary, tier })} placeholder={null}
                  className="font-semibold text-gray-900 bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs border-none focus:outline-none" />
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">{t('Package')}</span>
                <span className="font-semibold text-gray-900">
                  {t(PACKAGE_TYPES.find(p => p.id === itinerary.package_type)?.name || 'Land Package')}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">{t('Start Date')}</span>
                <span className="font-semibold text-gray-900">{language === 'en' ? itinerary.start_date : date(itinerary.start_date)}</span>
              </div>
            </div>

            {/* Cities Breakdown */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-3">
                {t('Cities Involved')}
              </label>
              {Object.entries(citiesBreakdown).map(([city, count]) => (
                <div key={city} className="flex items-center justify-between py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${getCityColor(city).dot}`}></span>
                    {city}
                  </span>
                  <span className="text-gray-500">{tn(count, { one: '{count} day', other: '{count} days' })}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Box */}
          <div className="bg-[#f4f7f1] rounded-xl p-5 border border-[#b8c9a8]">
            <p className="text-sm text-[#4a5c35] mb-4">
              <Sparkles className="w-4 h-4 inline -mt-0.5 mr-1" />{t('Edit content, then save or price it in the Quote Builder.')}
            </p>
            <button
              onClick={saveDraft}
              disabled={saving || calculating}
              className="w-full py-3 bg-primary-500 text-white rounded-lg text-sm font-semibold hover:bg-[#4a5c35] mb-2.5 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Save size={18} />
              {saving ? t('Saving...') : t('Save Changes')}
            </button>
            <button
              onClick={calculatePricing}
              disabled={calculating || saving}
              className="w-full py-3 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Calculator size={16} />
              {calculating ? t('Opening…') : t('Price in Grid')}
            </button>
            <p className="text-xs text-gray-500 mt-3 text-center">
              {t('Recalculating will regenerate services from your rate tables')}
            </p>
          </div>

          {/* Tips */}
          <div className="mt-4 p-4 bg-[#e8ede3] rounded-lg border border-[#b8c9a8]">
            <h4 className="text-sm font-semibold text-[#4a5c35] mb-2 flex items-center gap-1.5"><Lightbulb className="w-4 h-4" />{t('Tips', undefined, 'advice')}</h4>
            <ul className="text-xs text-primary-500 space-y-1.5 list-disc pl-4">
              <li>{t('Edit services directly in the pricing section')}</li>
              <li>{t('Add/remove services for each day')}</li>
              <li>{t('Changes are saved when you click Save Draft')}</li>
              <li>{t('Price in Grid regenerates from rate tables')}</li>
            </ul>
          </div>
        </div>
      </div>

      {/* ATTRACTION PICKER MODAL */}
      {showAttractionModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAttractionModal(false)}>
          <div className="bg-white rounded-2xl w-[550px] max-h-[80vh] overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-semibold">{t('Add Attraction')}</h3>
              <button onClick={() => setShowAttractionModal(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <div className="p-4">
              <div className="relative mb-4">
                <input
                  type="text"
                  placeholder={t('Search attractions...')}
                  value={attractionSearch}
                  onChange={(e) => setAttractionSearch(e.target.value)}
                  className="w-full pl-4 pr-4 py-3 border border-gray-200 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                <button
                  onClick={() => setAttractionCityFilter(null)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    !attractionCityFilter ? 'bg-primary-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-primary-500'
                  }`}
                >
                  {t('All Cities')}
                </button>
                {[...new Set(attractions.map(a => a.city))].map(city => (
                  <button
                    key={city}
                    onClick={() => setAttractionCityFilter(city)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      attractionCityFilter === city ? 'bg-primary-500 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-primary-500'
                    }`}
                  >
                    {city}
                  </button>
                ))}
              </div>

              <div className="max-h-[400px] overflow-y-auto space-y-2">
                {filteredAttractions.map(attr => {
                  const currentDay = days.find(d => d.id === attractionModalDayId)
                  const isAdded = currentDay?.attractions.includes(attr.activity_name)

                  return (
                    <div
                      key={attr.id}
                      onClick={() => {
                        if (!isAdded && attractionModalDayId) {
                          addAttraction(attractionModalDayId, attr.activity_name)
                        }
                      }}
                      className={`p-3.5 rounded-lg border flex justify-between items-center transition-all ${
                        isAdded ? 'border-green-300 bg-green-50 cursor-default' : 'border-gray-200 hover:border-[#b8c9a8] hover:bg-[#f4f7f1] cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="font-semibold text-sm text-gray-900">
                          {attr.activity_name}
                          {isAdded && <Check size={14} className="inline ml-2 text-green-600" />}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-1"><MapPin className="w-3 h-3" />{attr.city}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-primary-500">{fmtRate(attr.base_rate_eur, attr, 0)} / {fmtRate(attr.base_rate_non_eur, attr, 0)}</div>
                        <div className="text-xs text-gray-500">{t('EUR / non-EUR')}</div>
                      </div>
                    </div>
                  )
                })}
                {filteredAttractions.length === 0 && <p className="text-center text-gray-500 py-8">{t('No attractions found')}</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}