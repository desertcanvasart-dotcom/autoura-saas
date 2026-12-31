'use client'

import { useState, useEffect } from 'react'
import { AlertCircle, BookOpen, Loader2 } from 'lucide-react'
import { StatusButtons, ViewButtons, useListPrefs } from '@/components/list/ListControls'
import { PageBar } from '@/components/clients/ClientListViews'
import { BookingList, bookingStatusLabel, type BookingRow } from '@/components/bookings/BookingListViews'
import { partDeposit } from '@/lib/bookings/deposit'
import { BOOKING_LIST_KEY, paidPercent, tripDates } from '@/lib/bookings/list-view'
import { pageOf } from '@/lib/clients/list-paging'
import { msg } from '@/lib/i18n/core'
import { useBookingWords } from '@/components/booking/useBookingWords'

interface Booking {
  deposit_amount: number
  id: string
  booking_number: string
  status: string
  trip_name: string
  start_date: string
  end_date: string
  num_travelers: number
  total_amount: number
  total_paid: number
  balance_due: number
  currency: string
  booking_date: string
  // Null for a booking made by confirming an itinerary (no quote behind it).
  quote_type: string | null
  created_at: string
  clients: {
    id: string
    full_name: string
    email: string
  } | null
  b2b_partners: {
    id: string
    company_name: string
    email: string
  } | null
  itineraries: {
    id: string
    itinerary_code: string
    trip_name: string
    client_name?: string | null
  } | null
}

type BookingType = 'all' | 'b2c' | 'b2b'
const TYPES: Array<[BookingType, string]> = [['all', msg('All bookings')], ['b2c', msg('B2C (direct clients)')], ['b2b', msg('B2B (partners)')]]

const clientOf = (b: Booking) => b.clients?.full_name || b.b2b_partners?.company_name || b.itineraries?.client_name || null

function toRow(booking: Booking, { t, amount, language }: ReturnType<typeof useBookingWords>): BookingRow {
  const part = partDeposit(booking)
  return {
    id: booking.id,
    number: booking.booking_number,
    status: booking.status,
    partPaid: part !== null,
    note: part && t('{amount} short of the deposit', { amount: amount(part.short, booking.currency) ?? '' }),
    who: clientOf(booking),
    trip: booking.trip_name || null,
    dates: tripDates(booking.start_date, booking.end_date, language),
    travellers: booking.num_travelers,
    total: amount(booking.total_amount, booking.currency),
    paid: amount(booking.total_paid ?? 0, booking.currency),
    paidPercent: paidPercent(booking.total_paid, booking.total_amount),
    kind: booking.quote_type ? booking.quote_type.toUpperCase() : t('Direct', undefined, 'booking'),
  }
}

export default function BookingsPage() {
  const words = useBookingWords()
  const { t } = words
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [bookingType, setBookingType] = useState<BookingType>('all')
  const [page, setPage] = useState(1)
  const [prefs, setPrefs] = useListPrefs(BOOKING_LIST_KEY)

  // The status filter is applied here, not by the API: fetching only the
  // filtered status made every card and count read that status alone
  // ("Total 3" under a "Confirmed" filter).
  useEffect(() => {
    fetchBookings()
  }, [bookingType])

  const fetchBookings = async () => {
    try {
      setLoading(true)
      setError(null)
      const params = new URLSearchParams()
      if (bookingType !== 'all') {
        params.append('quote_type', bookingType)
      }

      const response = await fetch(`/api/bookings?${params.toString()}`)
      const data = await response.json()

      if (data.success) {
        setBookings(data.data || [])
      } else {
        setError(data.error || msg('Failed to fetch bookings'))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : msg('Failed to fetch bookings'))
    } finally {
      setLoading(false)
    }
  }

  const filteredBookings = bookings.filter(booking => {
    if (statusFilter !== 'all' && booking.status !== statusFilter) return false
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    return (
      booking.booking_number.toLowerCase().includes(search) ||
      booking.trip_name?.toLowerCase().includes(search) ||
      clientOf(booking)?.toLowerCase().includes(search)
    )
  })

  // Calculate status counts from all bookings
  const statusCounts = {
    all: bookings.length,
    pending_deposit: bookings.filter(b => b.status === 'pending_deposit').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    paid_full: bookings.filter(b => b.status === 'paid_full').length,
    in_progress: bookings.filter(b => b.status === 'in_progress').length,
    completed: bookings.filter(b => b.status === 'completed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length
  }

  // A new filter starts at its first page.
  useEffect(() => { setPage(1) }, [statusFilter, searchQuery, bookingType])
  const paged = pageOf(filteredBookings, page, prefs.pageSize)

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('Bookings')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('Confirmed trips and their payments')}</p>
        </div>
        <div className="inline-flex rounded-lg border border-gray-300 bg-white p-0.5" role="group" aria-label={t('Kind of booking')}>
          {TYPES.map(([key, label]) => (
            <button key={key} type="button" onClick={() => setBookingType(key)} aria-pressed={bookingType === key}
              className={`rounded-md px-3 py-1.5 text-sm ${bookingType === key ? 'bg-primary-50 font-medium text-primary-700' : 'text-gray-600 hover:bg-gray-50'}`}>
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <StatusButtons counts={statusCounts} value={statusFilter} onChange={setStatusFilter} what={msg('bookings')} labelOf={k => t(bookingStatusLabel(k))} />
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder={t('Search by booking number, client or trip')}
            aria-label={t('Search bookings')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 min-w-[12rem] h-10 px-4 text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
          <ViewButtons view={prefs.view} onChange={(view) => setPrefs({ view })} what={msg('bookings')} />
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <Loader2 className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">{t('Loading bookings...')}</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-red-800">{t('Error loading bookings')}</p>
            <p className="text-xs text-red-600 mt-1">{t(error)}</p>
          </div>
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-white rounded-lg border border-dashed border-gray-300 p-12 text-center">
          <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-sm font-medium text-gray-600 mb-1">{bookings.length > 0 ? t('No bookings found') : t('No bookings yet')}</h3>
          <p className="text-xs text-gray-500">
            {bookings.length > 0 ? t('Try another status or search') : t('Bookings will appear here when quotes are accepted')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <BookingList rows={paged.rows.map(b => toRow(b, words))} view={prefs.view} />
          <div className="bg-white rounded-lg border border-gray-200">
            <PageBar page={paged.page} pages={paged.pages} first={paged.first} last={paged.last} total={paged.total} pageSize={prefs.pageSize}
              onPage={setPage} onPageSize={(pageSize) => { setPrefs({ pageSize }); setPage(1) }} what={msg('Bookings')} frame="" />
          </div>
        </div>
      )}
    </div>
  )
}
