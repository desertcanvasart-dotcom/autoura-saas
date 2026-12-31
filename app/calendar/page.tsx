'use client'

import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon,
  List,
  LayoutGrid,
  AlertCircle,
  Move,
  Filter,
  X,
  TrendingUp,
  Users,
  DollarSign,
  PieChart,
  Download,
  Eye,
  EyeOff,
  User,
  Car
} from 'lucide-react'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addDays,
  addMonths,
  subMonths,
  isSameMonth,
  isSameDay,
  isWithinInterval,
  parseISO,
  differenceInDays,
  startOfDay,
  endOfDay,
  isAfter,
  isBefore
} from 'date-fns'
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  closestCenter
} from '@dnd-kit/core'
import { showToast } from '@/app/contexts/ToastContext'
import ResourceAssignmentV2 from '@/app/components/ResourceAssignmentV2'
import type { TripCoverage } from '@/lib/bookings/service-coverage'

interface BookingResource {
  id: string
  resource_type: string
  resource_id: string
  resource_name: string
  start_date: string
  end_date: string
  status: string
}

interface Booking {
  id: string
  itinerary_code: string
  client_name: string
  start_date: string
  end_date: string
  num_travelers: number
  payment_status: string
  total_cost: number
  destinations: string
  assigned_guide_id?: string | null
  assigned_vehicle_id?: string | null
  guide_name?: string
  vehicle_name?: string
  /** Supplier service lines for the trip (lib/bookings/service-coverage). */
  coverage?: TripCoverage | null
  resources: BookingResource[]
}

interface Guide {
  id: string
  name: string
}

interface Vehicle {
  id: string
  name: string
}

type ViewMode = 'month' | 'week' | 'timeline'

interface Filters {
  paymentStatus: string[]
  searchQuery: string
  dateFrom: string
  dateTo: string
  showConflictsOnly: boolean
  hideCompleted: boolean
  guideId: string
  vehicleId: string
}

interface Stats {
  totalBookings: number
  totalRevenue: number
  totalTravelers: number
  statusBreakdown: { [key: string]: number }
  upcomingBookings: number
  conflictCount: number
}

/** The calendar's dates in the staff member's language; weeks start on Monday outside English. */
function useCalendarDates() {
  const { language, date } = useI18n()
  const say = (pattern: string, options: Intl.DateTimeFormatOptions) => (d: Date) =>
    language === 'en' ? format(d, pattern) : date(d, options)
  return {
    week: { weekStartsOn: language === 'en' ? 0 : 1 } as const,
    monthDay: say('MMM d', { day: 'numeric', month: 'short' }),
    monthDayYear: say('MMM d, yyyy', { day: 'numeric', month: 'short', year: 'numeric' }),
    monthYear: say('MMMM yyyy', { month: 'long', year: 'numeric' }),
    weekday: say('EEEE', { weekday: 'long' }),
    weekdayShort: say('EEE', { weekday: 'short' }),
  }
}

export default function CalendarPage() {
  const { t, tn, language, money } = useI18n()
  const { monthDay, monthDayYear, monthYear } = useCalendarDates()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [bookings, setBookings] = useState<Booking[]>([])
  const [filteredBookings, setFilteredBookings] = useState<Booking[]>([])
  const [guides, setGuides] = useState<Guide[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('month')
  const [conflicts, setConflicts] = useState<string[]>([])
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null)
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [pendingMove, setPendingMove] = useState<{ bookingId: string, newDate: Date } | null>(null)
  // Booking whose resources are being assigned inline from the calendar
  const [assignBooking, setAssignBooking] = useState<Booking | null>(null)
  const [showFilters, setShowFilters] = useState(false)
  const [showStats, setShowStats] = useState(true)
  const [stats, setStats] = useState<Stats>({
    totalBookings: 0,
    totalRevenue: 0,
    totalTravelers: 0,
    statusBreakdown: {},
    upcomingBookings: 0,
    conflictCount: 0
  })

  const [filters, setFilters] = useState<Filters>({
    paymentStatus: [],
    searchQuery: '',
    dateFrom: '',
    dateTo: '',
    showConflictsOnly: false,
    hideCompleted: false,
    guideId: '',
    vehicleId: ''
  })

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  useEffect(() => {
    fetchData()
  }, [])

  useEffect(() => {
    if (bookings.length > 0) {
      detectConflicts()
      applyFilters()
    }
  }, [bookings, filters])

  useEffect(() => {
    calculateStats()
  }, [filteredBookings, conflicts])

  const fetchData = async () => {
    try {
      const [bookingsResponse, resourcesResponse, guidesResponse, vehiclesResponse, coverageResponse] = await Promise.all([
        fetch('/api/itineraries'),
        fetch('/api/itinerary-resources'),
        fetch('/api/guides?is_active=true'),
        fetch('/api/resources/vehicles?is_active=true'),
        fetch('/api/service-bookings/coverage'),
      ])

      const [bookingsData, resourcesData, guidesData, vehiclesData, coverageData] = await Promise.all([
        bookingsResponse.json(),
        resourcesResponse.json(),
        guidesResponse.json(),
        vehiclesResponse.json(),
        coverageResponse.json().catch(() => ({})),
      ])
      // Supplier lines per trip; the calendar still works without them.
      const coverage: Record<string, TripCoverage> = coverageData?.success ? coverageData.data : {}

      if (guidesData.success) setGuides(guidesData.data)
      if (vehiclesData.success) setVehicles(vehiclesData.data)

      if (bookingsData.success) {
        // Build resource map: itinerary_id -> resources[]
        const resourceMap = new Map<string, BookingResource[]>()
        if (resourcesData.success && resourcesData.data) {
          for (const r of resourcesData.data) {
            const list = resourceMap.get(r.itinerary_id) || []
            list.push({
              id: r.id,
              resource_type: r.resource_type,
              resource_id: r.resource_id,
              resource_name: r.resource_name || '',
              start_date: r.start_date,
              end_date: r.end_date,
              status: r.status || 'confirmed',
            })
            resourceMap.set(r.itinerary_id, list)
          }
        }

        // Enrich bookings with resource data
        const validBookings = bookingsData.data
          .filter((b: any) => b.start_date && b.end_date)
          .map((b: any) => {
            const resources = resourceMap.get(b.id) || []
            const guide = resources.find(r => r.resource_type === 'guide')
            const vehicle = resources.find(r => r.resource_type === 'vehicle')
            return {
              ...b,
              resources,
              // A null payment status used to flow through as the literal
              // string "null" — object keys coerce — showing "1 null" in the
              // Payment Status Breakdown and "null" chips on events (GET-M01).
              payment_status: b.payment_status || 'not_paid',
              guide_name: guide?.resource_name || null,
              vehicle_name: vehicle?.resource_name || null,
              coverage: coverage[b.id] ?? null,
            }
          })
        setBookings(validBookings)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const detectConflicts = () => {
    const conflictIds: string[] = []

    for (let i = 0; i < bookings.length; i++) {
      for (let j = i + 1; j < bookings.length; j++) {
        const b1 = bookings[i]
        const b2 = bookings[j]

        const start1 = parseISO(b1.start_date)
        const end1 = parseISO(b1.end_date)
        const start2 = parseISO(b2.start_date)
        const end2 = parseISO(b2.end_date)

        const datesOverlap = start1 <= end2 && end1 >= start2
        if (!datesOverlap) continue

        // Check if any resource is shared between the two bookings
        const hasSharedResource = b1.resources.some(r1 =>
          r1.resource_id && b2.resources.some(r2 =>
            r2.resource_type === r1.resource_type && r2.resource_id === r1.resource_id
          )
        )

        // Also check legacy fields
        const sharedGuide = b1.assigned_guide_id && b2.assigned_guide_id && b1.assigned_guide_id === b2.assigned_guide_id
        const sharedVehicle = b1.assigned_vehicle_id && b2.assigned_vehicle_id && b1.assigned_vehicle_id === b2.assigned_vehicle_id

        if (hasSharedResource || sharedGuide || sharedVehicle) {
          if (!conflictIds.includes(b1.id)) conflictIds.push(b1.id)
          if (!conflictIds.includes(b2.id)) conflictIds.push(b2.id)
        }
      }
    }

    setConflicts(conflictIds)
  }

  /**
   * Resource conflicts a move WOULD create: other bookings whose dates would
   * overlap the booking's proposed [newStart, newEnd] and that share a guide,
   * vehicle, or other assigned resource. Same rule as detectConflicts, applied
   * to the proposed dates so the reschedule confirmation can warn first.
   */
  const getMoveConflicts = (booking: Booking, newStart: Date, newEnd: Date) => {
    const results: { other: Booking; resources: string[] }[] = []
    for (const other of bookings) {
      if (other.id === booking.id) continue
      const os = parseISO(other.start_date)
      const oe = parseISO(other.end_date)
      if (!(newStart <= oe && newEnd >= os)) continue
      const shared: string[] = []
      for (const r of booking.resources) {
        if (r.resource_id && other.resources.some(r2 => r2.resource_type === r.resource_type && r2.resource_id === r.resource_id)) {
          shared.push(r.resource_name)
        }
      }
      if (booking.assigned_guide_id && booking.assigned_guide_id === other.assigned_guide_id) shared.push(booking.guide_name || t('Guide'))
      if (booking.assigned_vehicle_id && booking.assigned_vehicle_id === other.assigned_vehicle_id) shared.push(booking.vehicle_name || t('Vehicle'))
      if (shared.length) results.push({ other, resources: Array.from(new Set(shared)) })
    }
    return results
  }

  const applyFilters = () => {
    let filtered = [...bookings]

    if (filters.paymentStatus.length > 0) {
      filtered = filtered.filter(b => filters.paymentStatus.includes(b.payment_status))
    }

    if (filters.guideId) {
      if (filters.guideId === 'unassigned') {
        filtered = filtered.filter(b => !b.assigned_guide_id && !b.resources.some(r => r.resource_type === 'guide'))
      } else {
        filtered = filtered.filter(b => b.assigned_guide_id === filters.guideId || b.resources.some(r => r.resource_type === 'guide' && r.resource_id === filters.guideId))
      }
    }

    if (filters.vehicleId) {
      if (filters.vehicleId === 'unassigned') {
        filtered = filtered.filter(b => !b.assigned_vehicle_id && !b.resources.some(r => r.resource_type === 'vehicle'))
      } else {
        filtered = filtered.filter(b => b.assigned_vehicle_id === filters.vehicleId || b.resources.some(r => r.resource_type === 'vehicle' && r.resource_id === filters.vehicleId))
      }
    }

    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase()
      filtered = filtered.filter(b => 
        b.client_name.toLowerCase().includes(query) ||
        b.itinerary_code.toLowerCase().includes(query) ||
        b.destinations?.toLowerCase().includes(query) ||
        b.guide_name?.toLowerCase().includes(query) ||
        b.vehicle_name?.toLowerCase().includes(query)
      )
    }

    if (filters.dateFrom) {
      const fromDate = parseISO(filters.dateFrom)
      filtered = filtered.filter(b => {
        const bookingStart = parseISO(b.start_date)
        return isAfter(bookingStart, fromDate) || isSameDay(bookingStart, fromDate)
      })
    }

    if (filters.dateTo) {
      const toDate = parseISO(filters.dateTo)
      filtered = filtered.filter(b => {
        const bookingEnd = parseISO(b.end_date)
        return isBefore(bookingEnd, toDate) || isSameDay(bookingEnd, toDate)
      })
    }

    if (filters.showConflictsOnly) {
      filtered = filtered.filter(b => conflicts.includes(b.id))
    }

    if (filters.hideCompleted) {
      filtered = filtered.filter(b => b.payment_status !== 'completed')
    }

    setFilteredBookings(filtered)
  }

  const calculateStats = () => {
    const totalBookings = filteredBookings.length
    const totalRevenue = filteredBookings.reduce((sum, b) => sum + (b.total_cost || 0), 0)
    const totalTravelers = filteredBookings.reduce((sum, b) => sum + (b.num_travelers || 0), 0)
    
    const statusBreakdown: { [key: string]: number } = {}
    filteredBookings.forEach(b => {
      statusBreakdown[b.payment_status] = (statusBreakdown[b.payment_status] || 0) + 1
    })

    const today = startOfDay(new Date())
    const upcomingBookings = filteredBookings.filter(b => {
      const bookingStart = parseISO(b.start_date)
      return isAfter(bookingStart, today) || isSameDay(bookingStart, today)
    }).length

    setStats({
      totalBookings,
      totalRevenue,
      totalTravelers,
      statusBreakdown,
      upcomingBookings,
      conflictCount: conflicts.length
    })
  }

  const clearFilters = () => {
    setFilters({
      paymentStatus: [],
      searchQuery: '',
      dateFrom: '',
      dateTo: '',
      showConflictsOnly: false,
      hideCompleted: false,
      guideId: '',
      vehicleId: ''
    })
  }

  const activeFilterCount = () => {
    let count = 0
    if (filters.paymentStatus.length > 0) count++
    if (filters.searchQuery) count++
    if (filters.dateFrom || filters.dateTo) count++
    if (filters.showConflictsOnly) count++
    if (filters.hideCompleted) count++
    if (filters.guideId) count++
    if (filters.vehicleId) count++
    return count
  }

  const exportToCSV = () => {
    const headers = ['Code', 'Client', 'Start Date', 'End Date', 'Travelers', 'Payment Status', 'Total Cost', 'Destinations', 'Guide', 'Vehicle']
    const rows = filteredBookings.map(b => [
      b.itinerary_code,
      b.client_name,
      b.start_date,
      b.end_date,
      b.num_travelers,
      b.payment_status,
      b.total_cost,
      b.destinations || '',
      b.guide_name || 'Unassigned',
      b.vehicle_name || 'Unassigned'
    ])

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bookings-${format(new Date(), 'yyyy-MM-dd')}.csv`
    a.click()
  }

  const getBookingsForDate = (date: Date) => {
    return filteredBookings.filter(booking => {
      const start = startOfDay(parseISO(booking.start_date))
      const end = endOfDay(parseISO(booking.end_date))
      return isWithinInterval(date, { start, end })
    })
  }

  const getStatusColor = (status: string) => {
    const colors: any = {
      'not_paid': 'bg-gray-400',
      'deposit_received': 'bg-blue-500',
      'partially_paid': 'bg-amber-500',
      'paid': 'bg-green-500',
      'completed': 'bg-green-600'
    }
    return colors[status] || 'bg-gray-400'
  }

  const getStatusLabel = (status: string) => {
    const labels: any = {
      'not_paid': msg('Not Paid'),
      'deposit_received': msg('Deposit'),
      'partially_paid': msg('Partial'),
      'paid': msg('Paid'),
      'completed': msg('Completed')
    }
    return t(labels[status] || status, undefined, 'calendar')
  }

  const handleDragStart = (event: DragStartEvent) => {
    const booking = filteredBookings.find(b => b.id === event.active.id)
    setActiveBooking(booking || null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveBooking(null)
    
    const { active, over } = event
    
    if (!over) return
    
    const bookingId = active.id as string
    const newDateStr = over.id as string
    
    if (!newDateStr.startsWith('date-')) return
    
    const newDate = new Date(newDateStr.replace('date-', ''))
    const booking = filteredBookings.find(b => b.id === bookingId)
    
    if (!booking) return
    
    if (newDate < startOfDay(new Date())) {
      showToast('error', t('Cannot move booking to a past date'))
      return
    }
    
    const currentStart = startOfDay(parseISO(booking.start_date))
    if (isSameDay(currentStart, newDate)) {
      return
    }
    
    setPendingMove({ bookingId, newDate })
    setShowConfirmModal(true)
  }

  const confirmMove = async () => {
    if (!pendingMove) return
    
    const { bookingId, newDate } = pendingMove
    const booking = filteredBookings.find(b => b.id === bookingId)
    
    if (!booking) return
    
    const currentStart = parseISO(booking.start_date)
    const currentEnd = parseISO(booking.end_date)
    const duration = differenceInDays(currentEnd, currentStart)
    const newEndDate = addDays(newDate, duration)
    
    try {
      const response = await fetch(`/api/itineraries/${bookingId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          start_date: format(newDate, 'yyyy-MM-dd'),
          end_date: format(newEndDate, 'yyyy-MM-dd')
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        setBookings(prev => prev.map(b => 
          b.id === bookingId 
            ? { 
                ...b, 
                start_date: format(newDate, 'yyyy-MM-dd'),
                end_date: format(newEndDate, 'yyyy-MM-dd')
              }
            : b
        ))
        
        setShowConfirmModal(false)
        setPendingMove(null)
      } else {
        showToast('error', data.error ? `${t('Failed to update booking')}: ${t(data.error)}` : t('Failed to update booking'))
      }
    } catch (error) {
      console.error('Error updating booking:', error)
      showToast('error', t('Failed to update booking'))
    }
  }

  const cancelMove = () => {
    setShowConfirmModal(false)
    setPendingMove(null)
  }

  const prevMonth = () => setCurrentDate(subMonths(currentDate, 1))
  const nextMonth = () => setCurrentDate(addMonths(currentDate, 1))
  const today = () => setCurrentDate(new Date())

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading calendar...')}</p>
        </div>
      </div>
    )
  }

  const revenue = language === 'en' ? `€${stats.totalRevenue.toLocaleString()}` : money(stats.totalRevenue, 'EUR')
  const pendingMoveBooking = pendingMove ? bookings.find(b => b.id === pendingMove.bookingId) : null
  const pendingMoveConflicts = (pendingMove && pendingMoveBooking)
    ? getMoveConflicts(
        pendingMoveBooking,
        startOfDay(pendingMove.newDate),
        addDays(startOfDay(pendingMove.newDate), differenceInDays(parseISO(pendingMoveBooking.end_date), parseISO(pendingMoveBooking.start_date)))
      )
    : []

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="p-4 lg:p-6 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Booking Calendar')}</h1>
            <p className="text-sm text-gray-600 mt-1">
              {t('View and manage all your bookings • Drag to reschedule')}
              {activeFilterCount() > 0 && ` • ${tn(activeFilterCount(), { one: '{count} filter active', other: '{count} filters active' })}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
            <button
              onClick={() => setShowStats(!showStats)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors"
            >
              {showStats ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="font-medium">{showStats ? t('Hide Stats') : t('Show Stats')}</span>
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 transition-colors relative"
            >
              <Filter className="w-4 h-4" />
              <span className="font-medium">{t('Filters')}</span>
              {activeFilterCount() > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary-600 text-white text-xs rounded-full flex items-center justify-center font-bold">
                  {activeFilterCount()}
                </span>
              )}
            </button>
            <button
              onClick={exportToCSV}
              className="flex items-center gap-2 px-3 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="font-medium">{t('Export')}</span>
            </button>
          </div>
        </div>

        {/* Statistics Panel */}
        {showStats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={<CalendarIcon className="w-4 h-4" />}
              label={t('Total Bookings')}
              value={stats.totalBookings}
              color="blue"
            />
            <StatCard
              icon={<DollarSign className="w-4 h-4" />}
              label={t('Total Revenue')}
              value={revenue}
              color="green"
            />
            <StatCard
              icon={<Users className="w-4 h-4" />}
              label={t('Total Travelers')}
              value={stats.totalTravelers}
              color="purple"
            />
            <StatCard
              icon={<TrendingUp className="w-4 h-4" />}
              label={t('Upcoming')}
              value={stats.upcomingBookings}
              color="orange"
              badge={stats.conflictCount > 0 ? tn(stats.conflictCount, { one: '{count} conflict', other: '{count} conflicts' }) : undefined}
            />
          </div>
        )}

        {/* Payment Status Breakdown */}
        {showStats && Object.keys(stats.statusBreakdown).length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <PieChart className="w-4 h-4 text-primary-600" />
              <h3 className="text-base font-bold text-gray-900">{t('Payment Status Breakdown')}</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {Object.entries(stats.statusBreakdown).map(([status, count]) => (
                <div key={status} className="text-center">
                  <div className={`w-12 h-12 mx-auto mb-2 rounded-full ${getStatusColor(status)} flex items-center justify-center text-white font-bold text-base`}>
                    {count}
                  </div>
                  <div className="text-xs font-medium text-gray-900">{getStatusLabel(status)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filters Panel */}
        {showFilters && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary-600" />
                <h3 className="text-base font-bold text-gray-900">{t('Filters')}</h3>
              </div>
              {activeFilterCount() > 0 && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-2 px-2 py-1 text-xs text-gray-600 hover:text-gray-900 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <X className="w-3 h-3" />
                  {t('Clear All')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Search */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('Search')}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={t('Client, code, destination...')}
                    value={filters.searchQuery}
                    onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
                    className="w-full pl-3 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Guide Filter */}
              <div>
                <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1">
                  <User className="w-3 h-3" />
                  {t('Filter by Guide')}
                </label>
                <select
                  value={filters.guideId}
                  onChange={(e) => setFilters({ ...filters, guideId: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                >
                  <option value="">{t('All Guides')}</option>
                  <option value="unassigned">{t('Unassigned')}</option>
                  {guides.map(guide => (
                    <option key={guide.id} value={guide.id}>{guide.name}</option>
                  ))}
                </select>
              </div>

              {/* Vehicle Filter */}
              <div>
                <label className="flex items-center gap-2 text-xs font-medium text-gray-700 mb-1">
                  <Car className="w-3 h-3" />
                  {t('Filter by Vehicle')}
                </label>
                <select
                  value={filters.vehicleId}
                  onChange={(e) => setFilters({ ...filters, vehicleId: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                >
                  <option value="">{t('All Vehicles')}</option>
                  <option value="unassigned">{t('Unassigned')}</option>
                  {vehicles.map(vehicle => (
                    <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>
                  ))}
                </select>
              </div>

              {/* Payment Status */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('Payment Status')}
                </label>
                <select
                  multiple
                  value={filters.paymentStatus}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, option => option.value)
                    setFilters({ ...filters, paymentStatus: selected })
                  }}
                  className="w-full p-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                  style={{ height: '38px' }}
                >
                  <option value="not_paid">{t('Not Paid', undefined, 'calendar')}</option>
                  <option value="deposit_received">{t('Deposit Received', undefined, 'calendar')}</option>
                  <option value="partially_paid">{t('Partially Paid', undefined, 'calendar')}</option>
                  <option value="paid">{t('Paid', undefined, 'calendar')}</option>
                  <option value="completed">{t('Completed', undefined, 'calendar')}</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">{t('Hold Ctrl/Cmd to select multiple')}</p>
              </div>

              {/* Date From */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('From Date')}
                </label>
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                />
              </div>

              {/* Date To */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('To Date')}
                </label>
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                />
              </div>
            </div>

            {/* Toggle Filters */}
            <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-200">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.showConflictsOnly}
                  onChange={(e) => setFilters({ ...filters, showConflictsOnly: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-600"
                />
                <span className="text-xs font-medium text-gray-700">{t('Show conflicts only')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.hideCompleted}
                  onChange={(e) => setFilters({ ...filters, hideCompleted: e.target.checked })}
                  className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-600"
                />
                <span className="text-xs font-medium text-gray-700">{t('Hide completed bookings')}</span>
              </label>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={prevMonth}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={today}
                className="px-3 py-1.5 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 font-medium"
              >
                {t('Today')}
              </button>
              <button
                onClick={nextMonth}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 ml-3">
                {monthYear(currentDate)}
              </h2>
            </div>

            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('month')}
                className={`px-3 py-1.5 text-sm rounded-lg font-medium flex items-center gap-2 transition-colors ${
                  viewMode === 'month' 
                    ? 'bg-white text-primary-600 shadow-sm' 
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                {t('Month')}
              </button>
              <button
                onClick={() => setViewMode('week')}
                className={`px-3 py-1.5 text-sm rounded-lg font-medium flex items-center gap-2 transition-colors ${
                  viewMode === 'week' 
                    ? 'bg-white text-primary-600 shadow-sm' 
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <CalendarIcon className="w-4 h-4" />
                {t('Week')}
              </button>
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1.5 text-sm rounded-lg font-medium flex items-center gap-2 transition-colors ${
                  viewMode === 'timeline' 
                    ? 'bg-white text-primary-600 shadow-sm' 
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <List className="w-4 h-4" />
                {t('Timeline')}
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-gray-200 flex-wrap text-xs">
            <div className="flex items-center gap-1.5">
              <Move className="w-3 h-3 text-primary-600" />
              <span className="text-gray-600">{t('Drag to reschedule')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <User className="w-3 h-3 text-blue-600" />
              <span className="text-gray-600">{t('Has Guide')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Car className="w-3 h-3 text-green-600" />
              <span className="text-gray-600">{t('Has Vehicle')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-gray-400 rounded"></div>
              <span className="text-gray-600">{t('Not Paid', undefined, 'calendar')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-blue-500 rounded"></div>
              <span className="text-gray-600">{t('Deposit Received', undefined, 'calendar')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-amber-500 rounded"></div>
              <span className="text-gray-600">{t('Partially Paid', undefined, 'calendar')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-green-500 rounded"></div>
              <span className="text-gray-600">{t('Paid', undefined, 'calendar')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 bg-amber-500 rounded border-2 border-amber-700"></div>
              <span className="text-gray-600">{t('Conflict')}</span>
            </div>
          </div>

          {/* Results Summary */}
          {activeFilterCount() > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <p className="text-xs text-gray-600">
                {t('Showing {shown} of {total} bookings', { shown: filteredBookings.length, total: bookings.length })}
              </p>
            </div>
          )}
        </div>

        {/* Calendar Views */}
        {viewMode === 'month' && <MonthView currentDate={currentDate} bookings={filteredBookings} conflicts={conflicts} getBookingsForDate={getBookingsForDate} getStatusColor={getStatusColor} onSelectBooking={setAssignBooking} />}
        {viewMode === 'week' && <WeekView currentDate={currentDate} bookings={filteredBookings} conflicts={conflicts} getBookingsForDate={getBookingsForDate} getStatusColor={getStatusColor} onSelectBooking={setAssignBooking} />}
        {viewMode === 'timeline' && <TimelineView bookings={filteredBookings} conflicts={conflicts} getStatusColor={getStatusColor} onSelectBooking={setAssignBooking} />}

        {/* Drag Overlay */}
        <DragOverlay>
          {activeBooking && (
            <div className={`p-2 rounded-lg ${getStatusColor(activeBooking.payment_status)} text-white shadow-2xl opacity-90 cursor-grabbing`}>
              <div className="font-semibold text-xs">{activeBooking.client_name}</div>
              <div className="text-xs opacity-90">{activeBooking.itinerary_code}</div>
              {activeBooking.guide_name && (
                <div className="text-xs opacity-90 flex items-center gap-1 mt-1">
                  <User className="w-3 h-3" />
                  {activeBooking.guide_name}
                </div>
              )}
            </div>
          )}
        </DragOverlay>

        {/* Confirmation Modal */}
        {showConfirmModal && pendingMove && (
          <ConfirmMoveModal
            booking={bookings.find(b => b.id === pendingMove.bookingId)!}
            newDate={pendingMove.newDate}
            conflicts={pendingMoveConflicts}
            onConfirm={confirmMove}
            onCancel={cancelMove}
          />
        )}

        {/* Inline resource assignment — reuses the itinerary's assignment UI
            (with its own server-side conflict check) in a modal on the calendar. */}
        {assignBooking && (
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setAssignBooking(null)}
          >
            <div
              className="bg-white rounded-lg shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 p-5 border-b border-gray-200 sticky top-0 bg-white z-10">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{assignBooking.client_name}</h3>
                  <p className="text-xs text-gray-600">
                    {assignBooking.itinerary_code} · {monthDay(parseISO(assignBooking.start_date))} – {monthDayYear(parseISO(assignBooking.end_date))}
                  </p>
                  <Link href={`/itineraries/${assignBooking.id}`} className="text-xs text-primary-600 hover:underline">
                    {t('Open full itinerary →')}
                  </Link>
                </div>
                <button
                  onClick={() => setAssignBooking(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100"
                  aria-label={t('Close')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5">
                <ResourceAssignmentV2
                  itineraryId={assignBooking.id}
                  startDate={assignBooking.start_date}
                  endDate={assignBooking.end_date}
                  numTravelers={assignBooking.num_travelers}
                  clientName={assignBooking.client_name}
                  tripName={assignBooking.itinerary_code}
                  onUpdate={fetchData}
                />
                {assignBooking.coverage && <TripSupplierLines coverage={assignBooking.coverage} />}
              </div>
            </div>
          </div>
        )}
      </div>
    </DndContext>
  )
}

// Stat Card Component
function StatCard({ icon, label, value, color, badge }: any) {
  const dotColors: any = {
    blue: 'bg-blue-600',
    green: 'bg-green-600',
    purple: 'bg-primary-600',
    orange: 'bg-amber-600',
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 mb-2">
          <div className="text-gray-400">{icon}</div>
          <div className={`w-1.5 h-1.5 rounded-full ${dotColors[color]}`} />
        </div>
        {badge && (
          <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
            {badge}
          </span>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-xs text-gray-600 mt-1">{label}</div>
      </div>
    </div>
  )
}

function MonthView({ currentDate, bookings, conflicts, getBookingsForDate, getStatusColor, onSelectBooking }: any) {
  const { week, weekday, weekdayShort } = useCalendarDates()
  const { useDroppable } = require('@dnd-kit/core')
  
  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(monthStart)
  const startDate = startOfWeek(monthStart, week)
  const endDate = endOfWeek(monthEnd, week)

  const rows = []
  let days = []
  let day = startDate

  while (day <= endDate) {
    for (let i = 0; i < 7; i++) {
      const currentDay = day
      const dayBookings = getBookingsForDate(currentDay)
      const isCurrentMonth = isSameMonth(currentDay, monthStart)
      const isToday = isSameDay(currentDay, new Date())
      const isPast = currentDay < startOfDay(new Date())

      days.push(
        <CalendarCell
          key={currentDay.toString()}
          date={currentDay}
          bookings={dayBookings}
          isCurrentMonth={isCurrentMonth}
          isToday={isToday}
          isPast={isPast}
          conflicts={conflicts}
          getStatusColor={getStatusColor}
          onSelectBooking={onSelectBooking}
        />
      )
      day = addDays(day, 1)
    }
    rows.push(
      <div key={day.toString()} className="grid grid-cols-7">
        {days}
      </div>
    )
    days = []
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="grid grid-cols-7 bg-gray-50">
        {[0, 1, 2, 3, 4, 5, 6].map(n => addDays(startDate, n)).map(day => (
          <div key={day.getDay()} className="p-2 text-center font-semibold text-xs text-gray-600">
            <span className="sm:hidden">{weekdayShort(day)}</span>
            <span className="hidden sm:inline">{weekday(day)}</span>
          </div>
        ))}
      </div>
      <div>{rows}</div>
    </div>
  )
}

function CalendarCell({ date, bookings, isCurrentMonth, isToday, isPast, conflicts, getStatusColor, onSelectBooking }: any) {
  const { t } = useI18n()
  const { useDroppable } = require('@dnd-kit/core')
  
  const { setNodeRef, isOver } = useDroppable({
    id: `date-${format(date, 'yyyy-MM-dd')}`,
    disabled: isPast
  })

  return (
    <div
      ref={setNodeRef}
      className={`min-h-24 border border-gray-200 p-1.5 transition-colors ${
        !isCurrentMonth ? 'bg-gray-50' : 'bg-white'
      } ${isToday ? 'ring-2 ring-primary-600' : ''} ${
        isOver && !isPast ? 'bg-primary-50 ring-2 ring-primary-400' : ''
      } ${isPast ? 'bg-gray-100 opacity-60' : ''}`}
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className={`text-xs font-medium ${
          !isCurrentMonth ? 'text-gray-400' : isToday ? 'text-primary-600 font-bold' : 'text-gray-900'
        }`}>
          {format(date, 'd')}
        </span>
        {bookings.length > 0 && (
          <span className="text-xs bg-primary-100 text-primary-700 px-1.5 py-0.5 rounded-full font-medium">
            {bookings.length}
          </span>
        )}
      </div>
      
      <div className="space-y-1">
        {bookings.slice(0, 3).map((booking: any) => (
          <DraggableBooking
            key={booking.id}
            booking={booking}
            getStatusColor={getStatusColor}
            conflicts={conflicts}
            onSelect={onSelectBooking}
          />
        ))}
        {bookings.length > 3 && (
          <div className="text-xs text-gray-500 text-center">
            {t('+{count} more', { count: bookings.length - 3 })}
          </div>
        )}
      </div>
    </div>
  )
}

function DraggableBooking({ booking, getStatusColor, conflicts, onSelect }: any) {
  const { t } = useI18n()
  const { useDraggable } = require('@dnd-kit/core')

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: booking.id,
  })

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => { if (!isDragging) onSelect?.(booking) }}
      title={t('Click to assign resources · drag to reschedule')}
      className={`text-xs p-1 rounded ${getStatusColor(booking.payment_status)} text-white hover:opacity-80 transition-opacity cursor-pointer active:cursor-grabbing ${
        conflicts.includes(booking.id) ? 'ring-2 ring-amber-700' : ''
      } ${isDragging ? 'opacity-50' : ''}`}
    >
      <div className="font-medium truncate flex items-center justify-between gap-1">
        <span className="truncate">{booking.client_name}</span>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {booking.guide_name && <span className="flex items-center gap-0.5" title={booking.guide_name}><User className="w-3 h-3" /></span>}
          {booking.vehicle_name && <span className="flex items-center gap-0.5" title={booking.vehicle_name}><Car className="w-3 h-3" /></span>}
          <CoverageBadge coverage={booking.coverage} />
        </div>
      </div>
      <div className="text-xs opacity-90 truncate">{booking.itinerary_code}</div>
    </div>
  )
}

function WeekView({ currentDate, bookings, conflicts, getBookingsForDate, getStatusColor, onSelectBooking }: any) {
  const { t } = useI18n()
  const { week, weekdayShort } = useCalendarDates()
  const weekStart = startOfWeek(currentDate, week)
  const weekDays = []
  
  for (let i = 0; i < 7; i++) {
    weekDays.push(addDays(weekStart, i))
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="grid grid-cols-7 gap-3 p-4">
        {weekDays.map(day => {
          const dayBookings = getBookingsForDate(day)
          const isToday = isSameDay(day, new Date())
          
          return (
            <div key={day.toString()} className="space-y-2">
              <div className={`text-center pb-2 border-b-2 ${
                isToday ? 'border-primary-600' : 'border-gray-200'
              }`}>
                <div className="text-xs text-gray-600 font-medium">
                  {weekdayShort(day)}
                </div>
                <div className={`text-xl font-bold mt-1 ${
                  isToday ? 'text-primary-600' : 'text-gray-900'
                }`}>
                  {format(day, 'd')}
                </div>
              </div>

              <div className="space-y-1.5">
                {dayBookings.length === 0 ? (
                  <div className="text-center text-xs text-gray-400 py-6">
                    {t('No bookings')}
                  </div>
                ) : (
                  dayBookings.map((booking: any) => (
                    <button
                      type="button"
                      key={booking.id}
                      onClick={() => onSelectBooking?.(booking)}
                      className={`block w-full text-left p-2 rounded-lg ${getStatusColor(booking.payment_status)} text-white hover:opacity-80 transition-opacity ${
                        conflicts.includes(booking.id) ? 'ring-2 ring-amber-700' : ''
                      }`}
                    >
                      <div className="font-semibold text-xs mb-1">
                        {booking.client_name}
                      </div>
                      <div className="text-xs opacity-90 mb-1">
                        {booking.itinerary_code}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs opacity-75">
                        <span>{t('{count} pax', { count: booking.num_travelers })}</span>
                        {booking.guide_name && (
                          <span className="flex items-center gap-0.5" title={booking.guide_name}>
                            <User className="w-3 h-3" />
                            {booking.guide_name.split(' ')[0]}
                          </span>
                        )}
                        {booking.vehicle_name && (
                          <span className="flex items-center gap-0.5" title={booking.vehicle_name}>
                            <Car className="w-3 h-3" />
                            {booking.vehicle_name.split(' ')[0]}
                          </span>
                        )}
                        <CoverageBadge coverage={booking.coverage} />
                      </div>
                      {conflicts.includes(booking.id) && (
                        <div className="flex items-center gap-1 mt-1.5 text-xs">
                          <AlertCircle className="w-3 h-3" />
                          <span>{t('Conflict')}</span>
                        </div>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TimelineView({ bookings, conflicts, getStatusColor, onSelectBooking }: any) {
  const { t, tn } = useI18n()
  const { monthDay, monthDayYear } = useCalendarDates()
  const sortedBookings = [...bookings].sort((a, b) => 
    new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
  )

  const allDates:Date[] = bookings.flatMap((b: Booking) => [
    parseISO(b.start_date),
    parseISO(b.end_date)
  ])
  const minDate = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date()
  const maxDate = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date()
  const totalDays = differenceInDays(maxDate, minDate) + 1

  const getBookingPosition = (booking: Booking) => {
    const start = parseISO(booking.start_date)
    const end = parseISO(booking.end_date)
    const daysFromStart = differenceInDays(start, minDate)
    const duration = differenceInDays(end, start) + 1
    
    return {
      left: `${(daysFromStart / totalDays) * 100}%`,
      width: `${(duration / totalDays) * 100}%`
    }
  }

  if (bookings.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
        <CalendarIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('No Bookings Match Filters')}</h3>
        <p className="text-sm text-gray-600">{t('Try adjusting your filters to see more bookings')}</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="bg-gray-50 border-b border-gray-200 p-3">
        <div className="flex items-center justify-between text-xs text-gray-600">
          <span className="font-medium">{monthDayYear(minDate)}</span>
          <span className="font-medium">{t('{count} days span', { count: totalDays })}</span>
          <span className="font-medium">{monthDayYear(maxDate)}</span>
        </div>
      </div>

      <div className="p-4">
        <div className="space-y-3">
          {sortedBookings.map((booking: Booking) => {
            const position = getBookingPosition(booking)
            const hasConflict = conflicts.includes(booking.id)
            const duration = differenceInDays(parseISO(booking.end_date), parseISO(booking.start_date)) + 1
            
            return (
              <div key={booking.id} className="relative">
                <div className="flex items-center mb-1.5">
                  <div className="w-40 flex-shrink-0">
                    <Link 
                      href={`/itineraries/${booking.id}`}
                      className="text-sm font-medium text-gray-900 hover:text-primary-600 transition-colors"
                    >
                      {booking.client_name}
                    </Link>
                    <div className="text-xs text-gray-500 flex items-center gap-1.5">
                      <span>{booking.itinerary_code}</span>
                      {booking.guide_name && <span className="flex items-center gap-0.5" title={booking.guide_name}><User className="w-3 h-3" /></span>}
                      {booking.vehicle_name && <span className="flex items-center gap-0.5" title={booking.vehicle_name}><Car className="w-3 h-3" /></span>}
          <CoverageBadge coverage={booking.coverage} />
                    </div>
                  </div>
                </div>

                <div className="relative h-12 bg-gray-100 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => onSelectBooking?.(booking)}
                    className={`absolute top-1.5 h-9 rounded-lg ${getStatusColor(booking.payment_status)} hover:opacity-80 transition-all ${
                      hasConflict ? 'ring-2 ring-amber-700 z-10' : ''
                    }`}
                    style={position}
                  >
                    <div className="h-full flex items-center justify-between px-2 text-white text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium">{t('{n}d', { n: duration })}</span>
                        {hasConflict && (
                          <AlertCircle className="w-3 h-3 text-amber-300" />
                        )}
                      </div>
                      <div className="text-xs opacity-90">
                        {t('{count} pax', { count: booking.num_travelers })}
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between mt-1 text-xs text-gray-500">
                  <span>{monthDay(parseISO(booking.start_date))}</span>
                  <span>{monthDay(parseISO(booking.end_date))}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="bg-amber-50 border-t border-amber-200 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-amber-900 mb-1">
                {tn(conflicts.length, { one: '{count} Booking Conflict Detected', other: '{count} Booking Conflicts Detected' })}
              </h4>
              <p className="text-xs text-amber-700">
                {t('Some bookings have overlapping dates. Review these bookings to ensure you have adequate resources.')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ConfirmMoveModal({ booking, newDate, conflicts = [], onConfirm, onCancel }: any) {
  const { t } = useI18n()
  const { monthDay } = useCalendarDates()
  const hasConflicts = conflicts.length > 0
  const currentStart = parseISO(booking.start_date)
  const currentEnd = parseISO(booking.end_date)
  const duration = differenceInDays(currentEnd, currentStart)
  const newEndDate = addDays(newDate, duration)

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-5">
        <div className="flex items-start gap-2 mb-4">
          <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center flex-shrink-0">
            <Move className="w-5 h-5 text-primary-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900 mb-1">{t('Confirm Reschedule')}</h3>
            <p className="text-sm text-gray-600">{t('Are you sure you want to move this booking?')}</p>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-3 mb-4 space-y-2">
          <div>
            <p className="text-xs text-gray-600 mb-1">{t('Booking')}</p>
            <p className="text-sm font-semibold text-gray-900">{booking.client_name}</p>
            <p className="text-xs text-gray-600">{booking.itinerary_code}</p>
          </div>

          <div className="border-t border-gray-200 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-gray-600 mb-1">{t('Current Dates')}</p>
                <p className="text-xs font-medium text-gray-900">
                  {monthDay(currentStart)} - {monthDay(currentEnd)}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-600 mb-1">{t('New Dates')}</p>
                <p className="text-xs font-medium text-primary-600">
                  {monthDay(newDate)} - {monthDay(newEndDate)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {hasConflicts && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800">
                <p className="font-semibold mb-1">
                  {conflicts.length > 1 ? t('Resource conflicts on the new dates') : t('Resource conflict on the new dates')}
                </p>
                <ul className="space-y-0.5">
                  {conflicts.map((c: any, i: number) => (
                    <li key={i}>
                      {c.resources.join(', ')} {t('also on')}{' '}
                      <span className="font-medium">{c.other.client_name}</span> ({c.other.itinerary_code})
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50 font-medium transition-colors"
          >
            {t('Cancel')}
          </button>
          <button
            onClick={onConfirm}
            className={`flex-1 px-3 py-2 text-white text-sm rounded-lg font-medium transition-colors ${
              hasConflicts ? 'bg-primary-600 hover:bg-primary-700' : 'bg-primary-600 hover:bg-primary-700'
            }`}
          >
            {hasConflicts ? t('Reschedule anyway') : t('Confirm Move')}
          </button>
        </div>
      </div>
    </div>
  )
}
/** "3/5" — the trip's supplier lines covered; amber when one within 2 days still needs someone. */
function CoverageBadge({ coverage }: { coverage?: TripCoverage | null }) {
  const { t } = useI18n()
  if (!coverage || coverage.total === 0) return null
  const title = [
    t('Suppliers: {covered} of {total} covered', { covered: coverage.covered, total: coverage.total }),
    ...(coverage.waiting ? [t('{count} waiting for an answer', { count: coverage.waiting })] : []),
    ...(coverage.open ? [t('{count} to arrange', { count: coverage.open })] : []),
  ].join(', ')
  const all = coverage.covered === coverage.total
  return (
    <span
      title={title}
      className={`px-1 rounded text-xs font-semibold leading-4 ${all ? 'bg-white/25' : coverage.attention ? 'bg-amber-300 text-amber-950' : 'bg-white/40'}`}
    >
      {coverage.covered}/{coverage.total}
    </span>
  )
}

const LINE_STYLE: Record<string, string> = {
  accepted: 'text-green-700', assigned: 'text-green-700', done: 'text-green-800',
  requested: 'text-blue-700', pending: 'text-gray-600', declined: 'text-red-700', expired: 'text-amber-700',
}

/** The trip's supplier lines in the calendar's trip window, with a link to work on them. */
function TripSupplierLines({ coverage }: { coverage: TripCoverage }) {
  const { t } = useI18n()
  const { monthDay } = useCalendarDates()
  return (
    <div className="mt-6 border-t border-gray-200 pt-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-semibold text-gray-900">
          {t('Suppliers · {covered} of {total} covered', { covered: coverage.covered, total: coverage.total })}
        </h4>
        <Link href={`/bookings/${coverage.booking_id}?tab=suppliers`} className="text-xs text-primary-600 hover:underline">
          {t('Open the booking’s suppliers →')}
        </Link>
      </div>
      {coverage.attention && (
        <p className="text-xs text-amber-800 bg-amber-50 rounded px-2 py-1 mb-2">{t('A service within the next 2 days still needs someone.')}</p>
      )}
      <ul className="divide-y divide-gray-100 text-xs">
        {coverage.lines.map(l => (
          <li key={l.id} className="py-1.5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-gray-900 truncate">
                {l.date ? monthDay(parseISO(l.date)) : '—'}{l.time ? ` ${l.time}` : ''} · {t(l.what)}
              </div>
              <div className="text-gray-500 truncate">
                {l.supplier}{l.own ? ` ${t('(your team)')}` : ''}{l.named ? ` · ${l.named}` : ''}
              </div>
            </div>
            <span className={`flex-shrink-0 font-medium ${LINE_STYLE[l.status] ?? 'text-gray-600'}`}>{t(l.label)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
