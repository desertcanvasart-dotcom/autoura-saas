'use client'

import { partDeposit } from '@/lib/bookings/deposit'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { msg } from '@/lib/i18n/core'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { use } from 'react'
import {
  BookOpen, User, Calendar, DollarSign, Edit2,
  Users, CreditCard, FileText, CheckCircle2, Clock, Plane,
  PartyPopper, XCircle, Mail, MessageSquare, Plus, Trash2,
  Download, AlertCircle, Star, X as XIcon
} from 'lucide-react'
import AssigneeSelect from '@/components/AssigneeSelect'
import FlightsForm from '@/components/flights/FlightsForm'
import TripCheckCard from '@/components/booking/TripCheckCard'
import BookingExtrasPanel from '@/components/BookingExtrasPanel'
import BookingStatusControl, { type StatusOverride } from '@/components/booking/BookingStatusControl'
import ReviewRequestDialog from '@/components/booking/ReviewRequestDialog'
import BookingSuppliersPanel from '@/components/booking/BookingSuppliersPanel'
import RoomingPanel from '@/components/booking/RoomingPanel'
import TripCashPanel from '@/components/booking/TripCashPanel'
import { useRole } from '@/hooks/useRole'
import { BackLink, TripBreadcrumb } from '@/components/nav/TripNav'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { todayLocal } from '@/lib/today'

interface Booking {
  id: string
  booking_number: string
  status: string
  trip_name: string
  start_date: string
  end_date: string
  total_days: number
  num_travelers: number
  total_amount: number
  total_paid: number
  balance_due: number
  deposit_amount: number
  currency: string
  booking_date: string
  confirmation_date: string | null
  payment_deadline: string | null
  // Null for a booking made by confirming an itinerary (no quote behind it).
  quote_type: string | null
  special_requests: string | null
  internal_notes: string | null
  assigned_to: string | null
  partner_id: string | null
  review_requested_at: string | null
  clients: {
    id: string
    full_name: string
    email: string
    phone?: string | null
    whatsapp: string | null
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
    client_email?: string | null
    client_phone?: string | null
    num_adults?: number | null
    num_children?: number | null
    child_ages?: unknown
  } | null
}

interface Passenger {
  id: string
  title: string | null
  first_name: string
  last_name: string
  full_name: string
  date_of_birth: string | null
  nationality: string | null
  passport_number: string | null
  passenger_type: string
  is_lead_passenger: boolean
  email: string | null
  phone: string | null
}

interface Payment {
  id: string
  payment_number: string
  amount: number
  currency: string
  payment_type: string
  payment_method: string | null
  payment_date: string | null
  status: string
  transaction_reference: string | null
  notes: string | null
}

interface Toast {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

const STATUS_COLORS: Record<string, { bg: string; text: string; icon: any }> = {
  pending_deposit: { bg: 'bg-amber-100', text: 'text-amber-700', icon: Clock },
  confirmed: { bg: 'bg-blue-100', text: 'text-blue-700', icon: CheckCircle2 },
  paid_full: { bg: 'bg-green-100', text: 'text-green-700', icon: DollarSign },
  in_progress: { bg: 'bg-primary-100', text: 'text-primary-700', icon: Plane },
  completed: { bg: 'bg-gray-100', text: 'text-gray-700', icon: PartyPopper },
  cancelled: { bg: 'bg-red-100', text: 'text-red-700', icon: XCircle }
}

// What the statuses read as: "Paid Full" and "Pending Deposit" were the raw
// codes title-cased, and the payment toast showed the code itself.
const STATUS_LABELS: Record<string, string> = {
  pending_deposit: msg('Awaiting deposit'),
  confirmed: msg('Confirmed'),
  paid_full: msg('Paid in full'),
  in_progress: msg('In progress'),
  completed: msg('Completed'),
  cancelled: msg('Cancelled'),
}
const statusLabel = (status: string | null | undefined) =>
  STATUS_LABELS[status ?? ''] ?? String(status ?? '').replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())

const TABS: ReadonlyArray<[string, string]> = [
  ['overview', msg('Overview')], ['suppliers', msg('Suppliers')], ['passengers', msg('Passengers')],
  ['payments', msg('Payments')], ['cash', msg('Trip cash')], ['documents', msg('Documents')],
]
const PASSENGER_TYPES: Record<string, string> = { adult: msg('Adult'), child: msg('Child'), infant: msg('Infant'), tour_leader: msg('Tour leader') }
const PAYMENT_TYPES: Record<string, string> = {
  deposit: msg('Deposit'), installment: msg('Installment'), balance: msg('Balance'), full_payment: msg('Full Payment'), refund: msg('Refund'), penalty: msg('Penalty'),
}
const PAYMENT_METHODS: Record<string, string> = { bank_transfer: msg('Bank Transfer'), credit_card: msg('Credit Card'), cash: msg('Cash'), paypal: 'PayPal', stripe: 'Stripe', tab: 'Tab', other: msg('Other') }
const PAYMENT_STATES: Record<string, string> = {
  pending: msg('Pending'), received: msg('Received'), cleared: msg('Cleared'), failed: msg('Failed'), refunded: msg('Refunded'), cancelled: msg('Cancelled'),
}
const DOC_KINDS: Record<string, string> = { passport: msg('Passport'), other: msg('Other') }
/** A word from the list; one the list does not have, as it is stored. */
const wordFor = (words: Record<string, string>, code: string | null | undefined) => words[code ?? ''] ?? String(code ?? '').replace(/_/g, ' ')

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const router = useRouter()
  const [booking, setBooking] = useState<Booking | null>(null)
  const { t, tn, locale, date, amount, bookingParty } = useBookingWords()
  /** An amount in the booking's currency. */
  const cost = (value: number) => amount(value, booking?.currency ?? '') ?? ''
  const [passengers, setPassengers] = useState<Passenger[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  // A bell item opens a supplier line: /bookings/<id>?tab=suppliers&line=<lineId>
  const [focusLineId, setFocusLineId] = useState<string | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const tab = q.get('tab')
    if (tab && TABS.some(([key]) => key === tab)) setActiveTab(tab)
    setFocusLineId(q.get('line'))
  }, [])
  const { isAdmin, isManager, isViewer } = useRole()
  // Each saved flight runs the trip check again.
  const [flightsSaved, setFlightsSaved] = useState(0)
  const [askingReview, setAskingReview] = useState(false)
  // The dashboard's reminder opens it directly.
  useEffect(() => { if (new URLSearchParams(window.location.search).has('review')) setAskingReview(true) }, [])
  const [toasts, setToasts] = useState<Toast[]>([])

  // New passenger form
  const [showAddPassenger, setShowAddPassenger] = useState(false)
  const [passengerForm, setPassengerForm] = useState({
    first_name: '',
    last_name: '',
    passport_number: '',
    passenger_type: 'adult',
    is_lead_passenger: false
  })

  // New payment form
  const [showAddPayment, setShowAddPayment] = useState(false)
  // One click, one record: a double click (or a slow network) saved two.
  const [saving, setSaving] = useState<'payment' | 'passenger' | null>(null)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_type: 'deposit',
    payment_method: 'bank_transfer',
    transaction_reference: '',
    notes: ''
  })

  // Traveller uploads (C1b): documents from the portal's private bucket,
  // served as short-lived signed URLs.
  interface TravellerDoc {
    id: string
    passenger_id: string
    kind: string
    label: string | null
    original_filename: string | null
    size_bytes: number
    uploaded_at: string
    purged_at: string | null
    url: string | null
  }
  const [travellerDocs, setTravellerDocs] = useState<TravellerDoc[]>([])
  const [travellerDocsLoaded, setTravellerDocsLoaded] = useState(false)
  const [travellerDocsError, setTravellerDocsError] = useState(false)
  const fetchTravellerDocs = async () => {
    try {
      const res = await fetch(`/api/bookings/${resolvedParams.id}/traveller-documents`)
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        setTravellerDocs(data.documents)
        setTravellerDocsError(false)
      } else {
        setTravellerDocsError(true)
      }
    } catch {
      setTravellerDocsError(true)
    } finally { setTravellerDocsLoaded(true) }
  }
  // The View links are signed for 10 minutes: reload them each time the tab
  // opens and every 9 minutes while it stays open, so none is ever dead.
  useEffect(() => {
    if (activeTab !== 'documents') return
    fetchTravellerDocs()
    const timer = setInterval(fetchTravellerDocs, 9 * 60 * 1000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  // Change requests (C1c): what the lead asked for, and approve/reject.
  interface ChangeRequest {
    id: string
    kind: string
    requested_count: number
    note: string | null
    status: string
    created_at: string
  }
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([])
  const [resolvingCR, setResolvingCR] = useState<string | null>(null)
  const fetchChangeRequests = async () => {
    try {
      const res = await fetch(`/api/bookings/${resolvedParams.id}/change-requests`)
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) setChangeRequests(data.requests)
    } catch {}
  }
  useEffect(() => {
    fetchChangeRequests()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const resolveChangeRequest = async (cid: string, action: 'approve' | 'reject', vehicles?: 'change' | 'keep') => {
    if (resolvingCR) return
    setResolvingCR(cid)
    try {
      const res = await fetch(`/api/bookings/${resolvedParams.id}/change-requests/${cid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(vehicles ? { vehicles } : {}) }),
      })
      const data = await res.json().catch(() => ({}))
      // A day's vehicle does not seat the larger group: staff decide.
      if (data.reason === 'vehicles' && !vehicles) {
        setResolvingCR(null)
        const list = (data.changes as Array<{ dayNumber: number; from: string; oldCost: number; to: { name: string; cost: number } | null }>)
        const text = list.map(c => c.to
          ? t('Day {n}: {from} ({oldCost}) → {to} ({cost})', { n: c.dayNumber, from: c.from, oldCost: c.oldCost, to: c.to.name, cost: c.to.cost })
          : t('Day {n}: {from} — no one vehicle seats {people}; arrange it by hand', { n: c.dayNumber, from: c.from, people: data.people })).join('\n')
        const answer = await choose({
          title: t('{people} travellers do not fit every vehicle', { people: data.people }),
          message: `${text}\n\n${t('Costs are in {currency}. Tell the transport supplier yourself: their booking is not changed.', { currency: data.currency || t("the trip's currency") })}`,
          confirmText: list.some(c => c.to) ? t('Approve and change vehicles') : t('Approve'),
          otherText: t('Approve, keep vehicles'),
          variant: 'warning',
        })
        if (answer) await resolveChangeRequest(cid, action, answer === 'main' ? 'change' : 'keep')
        return
      }
      if (res.ok && data.success) {
        if (action === 'approve') {
          const r = data.reprice
          showToast('success', r?.method === 'per_person'
            ? tn(data.added, { one: 'Approved — {count} traveller added, total now {total}', other: 'Approved — {count} travellers added, total now {total}' }, { total: amount(r.newTotal, booking?.currency ?? '') ?? '' })
            : tn(data.added, { one: 'Approved — {count} traveller added; price them by hand ({why})', other: 'Approved — {count} travellers added; price them by hand ({why})' }, { why: t(r?.reason ?? 'no per-person base') }))
        } else {
          showToast('info', t('Request rejected'))
        }
        fetchChangeRequests()
        fetchBooking()
        fetchPassengers()
      } else {
        showToast('error', t(data.error || 'Could not resolve the request'))
      }
    } catch {
      showToast('error', t('Could not resolve the request'))
    } finally {
      setResolvingCR(null)
    }
  }

  // Customer portal (C1a): mint/reuse the booking-level link and copy it.
  const [mintingPortal, setMintingPortal] = useState(false)
  const mintPortalLink = async () => {
    if (mintingPortal) return
    setMintingPortal(true)
    try {
      const res = await fetch(`/api/bookings/${resolvedParams.id}/portal-link`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) {
        try { await navigator.clipboard.writeText(data.url) } catch {}
        // A booking made from a client quote hands out the one trip page link.
        showToast('success', data.kind === 'trip'
          ? t("Trip page link copied (payments and travellers' details behind the door check): {url}", { url: data.url })
          : data.created ? t('Portal link created — copied: {url}', { url: data.url }) : t('Existing portal link — copied: {url}', { url: data.url }))
      } else {
        showToast('error', t(data.error || 'Could not create the portal link'))
      }
    } catch {
      showToast('error', t('Could not create the portal link'))
    } finally {
      setMintingPortal(false)
    }
  }

  // Lock the travellers' details once they are final (form_locked): the
  // portal then shows them but takes no more changes.
  const [portalLock, setPortalLock] = useState<{ hasLink: boolean; locked: boolean } | null>(null)
  useEffect(() => {
    fetch(`/api/bookings/${resolvedParams.id}/portal-link`).then(r => r.json()).then(d => {
      if (d?.success) setPortalLock({ hasLink: !!d.hasLink, locked: !!d.locked })
    }).catch(() => undefined)
  }, [resolvedParams.id, mintingPortal])
  const togglePortalLock = async () => {
    if (!portalLock) return
    const res = await fetch(`/api/bookings/${resolvedParams.id}/portal-link`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locked: !portalLock.locked }),
    })
    const d = await res.json().catch(() => ({}))
    if (res.ok && d.success) {
      setPortalLock({ ...portalLock, locked: d.locked })
      showToast('success', d.locked ? t('Traveller details locked') : t('Traveller details unlocked'))
    } else {
      showToast('error', t(d.error || 'Could not change the lock'))
    }
  }

  // A cancelled booking with no money on it can be deleted (the API's rule).
  // Without this, an itinerary it pointed at could never be deleted either.
  const { confirm, choose } = useConfirmDialog()

  // Less than the deposit came in, and the manager agrees to it (lib/bookings/deposit).
  const [acceptingDeposit, setAcceptingDeposit] = useState(false)
  const acceptDeposit = async () => {
    const part = booking && partDeposit(booking)
    if (!booking || !part || acceptingDeposit) return
    const ok = await confirm({
      title: t('Accept this as the deposit?'),
      message: t('The deposit becomes {paid} instead of {deposit}, and the booking is confirmed. The balance stays {balance}. There is no button to undo it.', { paid: cost(part.paid), deposit: cost(part.deposit), balance: cost(booking.balance_due) }),
      confirmText: t('Accept as deposit'),
      variant: 'warning',
    })
    if (!ok) return
    setAcceptingDeposit(true)
    try {
      const res = await fetch(`/api/bookings/${booking.id}/accept-deposit`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ paid: part.paid }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.success) showToast('success', t('Deposit accepted. The booking is now: {status}.', { status: t(statusLabel(data.data.status)) }))
      else showToast('error', t(data?.error || 'Could not accept the deposit'))
      fetchBooking()
    } catch {
      showToast('error', t('Could not accept the deposit'))
    } finally {
      setAcceptingDeposit(false)
    }
  }
  const [deleting, setDeleting] = useState(false)
  const handleDelete = async () => {
    if (!booking) return
    const ok = await confirm({
      title: t('Delete {name}?', { name: booking.booking_number }),
      message: t('This cancelled booking will be removed for good, with its travellers and their uploaded documents. Its itinerary stays, and can then be deleted too.'),
      confirmText: t('Delete booking'),
      cancelText: t('Cancel'),
      variant: 'danger',
    })
    if (!ok) return
    setDeleting(true)
    const res = await fetch(`/api/bookings/${booking.id}`, { method: 'DELETE' })
    const d = await res.json().catch(() => ({}))
    setDeleting(false)
    if (!res.ok || !d.success) {
      showToast('error', t(d.error || 'Could not delete the booking'))
      return
    }
    router.push(booking.itineraries?.id ? `/itineraries/${booking.itineraries.id}` : '/bookings')
  }

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  useEffect(() => {
    fetchBooking()
    fetchPassengers()
    fetchPayments()
  }, [resolvedParams.id])

  const fetchBooking = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/bookings/${resolvedParams.id}`)
      const data = await response.json()

      if (data.success) {
        setBooking(data.data)
      } else {
        showToast('error', t(data.error || 'Failed to fetch booking'))
      }
    } catch (err: any) {
      showToast('error', t(err.message))
    } finally {
      setLoading(false)
    }
  }

  const fetchPassengers = async () => {
    try {
      const response = await fetch(`/api/bookings/${resolvedParams.id}/passengers`)
      const data = await response.json()

      if (data.success) {
        setPassengers(data.data || [])
      }
    } catch (err: any) {
      console.error('Error fetching passengers:', err)
    }
  }

  const fetchPayments = async () => {
    try {
      const response = await fetch(`/api/bookings/${resolvedParams.id}/payments`)
      const data = await response.json()

      if (data.success) {
        setPayments(data.data || [])
      }
    } catch (err: any) {
      console.error('Error fetching payments:', err)
    }
  }

  const handleAddPassenger = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving('passenger')
    try {
      const response = await fetch(`/api/bookings/${resolvedParams.id}/passengers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(passengerForm)
      })

      const data = await response.json()

      if (data.success) {
        showToast('success', t('Passenger added successfully'))
        setShowAddPassenger(false)
        setPassengerForm({
          first_name: '',
          last_name: '',
          passport_number: '',
          passenger_type: 'adult',
          is_lead_passenger: false
        })
        fetchPassengers()
      } else {
        showToast('error', t(data.error || 'Failed to add passenger'))
      }
    } catch (err: any) {
      showToast('error', t(err.message))
    } finally {
      setSaving(null)
    }
  }

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving('payment')
    try {
      const response = await fetch(`/api/bookings/${resolvedParams.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...paymentForm,
          amount: parseFloat(paymentForm.amount)
        })
      })

      const data = await response.json()

      if (data.success) {
        showToast('success', t('Payment recorded. Booking: {status}', { status: t(statusLabel(data.booking_status)) }))
        setShowAddPayment(false)
        setPaymentForm({
          amount: '',
          payment_type: 'deposit',
          payment_method: 'bank_transfer',
          transaction_reference: '',
          notes: ''
        })
        fetchPayments()
        fetchBooking() // Refresh to get updated payment totals
      } else {
        showToast('error', t(data.error || 'Failed to record payment'))
      }
    } catch (err: any) {
      showToast('error', t(err.message))
    } finally {
      setSaving(null)
    }
  }

  const handleSendConfirmation = async (sendVia: 'email' | 'whatsapp') => {
    try {
      const url = `/api/bookings/${resolvedParams.id}/send-confirmation`
      if (sendVia === 'email' && !(await previewBeforeSend(url, { send_via: sendVia }))) return
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ send_via: sendVia })
      })

      const data = await response.json()

      if (data.success) {
        showToast('success', data.to
          ? [sendVia === 'email' ? t('Confirmation emailed to {to}', { to: data.to }) : t('Confirmation sent by WhatsApp to {to}', { to: data.to }), data.warning && t(data.warning)].filter(Boolean).join('. ')
          : data.message)
      } else {
        showToast('error', t(data.error || 'Failed to send confirmation'))
      }
    } catch (err: any) {
      showToast('error', t(err.message))
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">{t('Loading booking...')}</p>
        </div>
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="p-6 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <p className="text-gray-600">{t('Booking not found')}</p>
      </div>
    )
  }

  const statusConfig = STATUS_COLORS[booking.status] || STATUS_COLORS.pending_deposit
  const StatusIcon = statusConfig.icon
  const part = partDeposit(booking)
  // 0–100, and 0 for a booking with no total yet (it read NaN%, or past 100%
  // after an overpayment).
  const paymentProgress = booking.total_amount > 0
    ? Math.min(100, Math.max(0, (booking.total_paid / booking.total_amount) * 100))
    : 0
  // The trip this booking belongs to, for the back link and breadcrumb.
  const trip = booking.itineraries
    ? { id: booking.itineraries.id, code: booking.itineraries.itinerary_code, name: booking.itineraries.trip_name }
    : null

  return (
    <div className="min-h-screen bg-gray-50">
      {askingReview && !isViewer && (
        <ReviewRequestDialog bookingId={booking.id} notify={showToast} onClose={() => setAskingReview(false)} onDone={() => { setAskingReview(false); fetchBooking() }} />
      )}
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <TripBreadcrumb itineraryId={booking.itineraries?.id} trip={trip} current={booking.booking_number} />
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <BackLink fallbackHref="/bookings" fallbackLabel={t('Bookings')} trip={trip} />
            <div className="basis-full sm:basis-64 grow">
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold text-gray-900">{booking.booking_number}</h1>
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusConfig.bg} ${statusConfig.text} flex items-center gap-1`}>
                  <StatusIcon className="w-4 h-4" />
                  {part ? t('Deposit part paid') : t(statusLabel(booking.status))}
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">{booking.trip_name}</p>
              {booking.review_requested_at && (
                <p className="text-sm text-gray-500 mt-1">{t('Asked for a review on {day}', { day: date(booking.review_requested_at, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
              )}
            </div>

            <BookingStatusControl
              bookingId={booking.id}
              status={booking.status}
              override={(booking as { status_override?: StatusOverride | null }).status_override}
              canEdit={isAdmin || isManager}
              onChanged={fetchBooking}
              notify={showToast}
            />

            {(isAdmin || isManager) && booking.status === 'cancelled' && payments.length === 0 && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 disabled:opacity-50 flex items-center gap-2 text-sm font-medium"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? t('Deleting…') : t('Delete booking')}
              </button>
            )}

            {!isViewer && !booking.review_requested_at && booking.status !== 'cancelled' && booking.quote_type !== 'b2b' && !booking.partner_id && booking.end_date < todayLocal() && (
              <button
                onClick={() => setAskingReview(true)}
                className="px-4 py-2 bg-amber-50 text-amber-800 rounded-lg hover:bg-amber-100 flex items-center gap-2 text-sm font-medium"
              >
                <Star className="w-4 h-4" />
                {t('Ask for a review')}
              </button>
            )}

            {/* Action Buttons */}
            {/* A direct booking often has no CRM client: its itinerary's own
                contact is used then (same rule as the send route). */}
            {(isAdmin || isManager) && booking.quote_type !== 'b2b' && (booking.clients?.email || booking.itineraries?.client_email || booking.clients?.whatsapp || booking.clients?.phone || booking.itineraries?.client_phone) && (
              <div className="flex gap-2">
                {(booking.clients?.email || booking.itineraries?.client_email) && (
                  <button
                    onClick={() => handleSendConfirmation('email')}
                    className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 flex items-center gap-2 text-sm font-medium"
                  >
                    <Mail className="w-4 h-4" />
                    {t('Send Email')}
                  </button>
                )}
                {(booking.clients?.whatsapp || booking.clients?.phone || booking.itineraries?.client_phone) && (
                  <button
                    onClick={() => handleSendConfirmation('whatsapp')}
                    className="px-4 py-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 flex items-center gap-2 text-sm font-medium"
                  >
                    <MessageSquare className="w-4 h-4" />
                    WhatsApp
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
            {TABS.map(([tab, label]) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? 'text-green-700 border-b-2 border-green-700'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        {part && (activeTab === 'overview' || activeTab === 'payments') && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div>
              <p className="text-sm font-medium text-amber-900">{t('{paid} of the {deposit} deposit is paid: {short} short.', { paid: cost(part.paid), deposit: cost(part.deposit), short: cost(part.short) })}</p>
              <p className="text-xs text-amber-800">{t('The booking is confirmed when the rest arrives, or when a manager accepts this amount as the deposit.')}</p>
            </div>
            {(isAdmin || isManager) && (
              <button type="button" onClick={acceptDeposit} disabled={acceptingDeposit} className="shrink-0 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                {acceptingDeposit ? t('Accepting…') : t('Accept as deposit')}
              </button>
            )}
          </div>
        )}
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <TripCheckCard
              key={`${booking.status}:${booking.balance_due}:${booking.start_date}:${flightsSaved}`}
              bookingId={resolvedParams.id}
              onOpenTab={(tab, line) => { setActiveTab(tab); setFocusLineId(line); window.scrollTo({ top: 0 }) }}
            />
            {/* Booking Info */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('Booking Information')}</h3>
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="text-sm text-gray-500">{t('Booking Number')}</label>
                  <p className="font-medium text-gray-900">{booking.booking_number}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Booking Date')}</label>
                  <p className="font-medium text-gray-900">
                    {date(booking.booking_date)}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Client')}</label>
                  <p className="font-medium text-gray-900">
                    {booking.clients?.full_name || booking.b2b_partners?.company_name || t('N/A')}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Quote Type')}</label>
                  <p className="font-medium text-gray-900">{booking.quote_type ? booking.quote_type.toUpperCase() : t('Direct (confirmed itinerary)')}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Travel Dates')}</label>
                  <p className="font-medium text-gray-900">
                    {date(booking.start_date)} - {date(booking.end_date)}
                  </p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Duration')}</label>
                  <p className="font-medium text-gray-900">{tn(booking.total_days, { one: '{count} day', other: '{count} days' })}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Number of Travelers')}</label>
                  <p className="font-medium text-gray-900">{bookingParty(booking.num_travelers, booking.itineraries) ?? booking.num_travelers}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">{t('Confirmation Date')}</label>
                  <p className="font-medium text-gray-900">
                    {booking.confirmation_date
                      ? date(booking.confirmation_date)
                      : t('Not confirmed yet')}
                  </p>
                </div>
                <AssigneeSelect
                  value={booking.assigned_to}
                  endpoint={`/api/bookings/${booking.id}`}
                  method="PATCH"
                  onSaved={(assigneeId) =>
                    setBooking((prev) => (prev ? { ...prev, assigned_to: assigneeId } : prev))
                  }
                />
              </div>

              {booking.special_requests && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <label className="text-sm text-gray-500">{t('Special Requests')}</label>
                  <p className="mt-1 text-gray-900">{booking.special_requests}</p>
                </div>
              )}
              {booking.internal_notes && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <label className="text-sm text-gray-500">{t('Internal notes')}</label>
                  <p className="mt-1 whitespace-pre-line text-gray-900">{booking.internal_notes}</p>
                </div>
              )}
            </div>

            {booking.status !== 'cancelled' && (
              <FlightsForm office readOnly={isViewer} endpoint={`/api/bookings/${resolvedParams.id}/flights`} onSaved={() => setFlightsSaved(n => n + 1)}
                intro={t("The group's arrival and departure. The traveller can fill them in on their trip page too.")} />
            )}

            {/* Payment Summary */}
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('Payment Summary')}</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">{t('Total Amount')}</span>
                  <span className="text-xl font-bold text-gray-900">
                    {cost(booking.total_amount)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">{t('Total Paid')}</span>
                  <span className="text-lg font-semibold text-green-600">
                    {cost(booking.total_paid)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">{t('Balance Due')}</span>
                  <span className="text-lg font-semibold text-red-600">
                    {cost(booking.balance_due)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3 mt-2">
                  <div
                    className="bg-green-600 h-3 rounded-full transition-all"
                    style={{ width: `${paymentProgress}%` }}
                  ></div>
                </div>
                <p className="text-sm text-gray-500 text-center">
                  {t('{n}% paid', { n: paymentProgress.toFixed(0) })}
                </p>
              </div>
            </div>

            {/* Extras and upgrades sold after the trip was sold (migration 321).
                Confirming one raises Total Amount and Balance Due above; the
                deposit is untouched. */}
            <div className="lg:col-span-2">
              <BookingExtrasPanel bookingId={resolvedParams.id} onTotalsChanged={() => fetchBooking()} />
            </div>
          </div>
        )}

        {/* Passengers Tab — its change requests show there, not on every tab */}
        {activeTab === 'passengers' && changeRequests.some(cr => cr.status === 'pending') && (
          <div className="mb-4 bg-amber-50 border border-amber-200 rounded-xl p-4">
            {changeRequests.filter(cr => cr.status === 'pending').map(cr => (
              <div key={cr.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-amber-900">
                    {tn(cr.requested_count, { one: 'The lead traveller asks to add {count} traveller', other: 'The lead traveller asks to add {count} travellers' })}
                  </p>
                  <p className="text-xs text-amber-700">
                    {cr.note ? `“${cr.note}” · ` : ''}{t('Approving extends the booking’s per-person rate and seeds blank passenger rows for the portal to fill.')}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => resolveChangeRequest(cr.id, 'approve')}
                    disabled={resolvingCR !== null}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 disabled:opacity-50"
                  >
                    {resolvingCR === cr.id ? '…' : t('Approve')}
                  </button>
                  <button
                    onClick={() => resolveChangeRequest(cr.id, 'reject')}
                    disabled={resolvingCR !== null}
                    className="px-3 py-1.5 text-xs font-medium text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
                  >
                    {t('Reject')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'cash' && <TripCashPanel bookingId={booking.id} notify={showToast} />}

        {activeTab === 'suppliers' && (
          <BookingSuppliersPanel
            bookingId={booking.id}
            currency={booking.currency}
            hasItinerary={Boolean((booking as { itinerary_id?: string | null }).itinerary_id)}
            canEdit={!isViewer}
            notify={showToast}
            focusLineId={focusLineId}
          />
        )}
        {activeTab === 'suppliers' && (
          <div className="mt-4"><RoomingPanel bookingId={booking.id} part="lists" canEdit={!isViewer} notify={showToast} /></div>
        )}

        {activeTab === 'passengers' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-gray-900">
                {t('Passengers')} ({passengers.length})
              </h3>
              {!isViewer && (<>
              <button
                onClick={() => setShowAddPassenger(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {t('Add Passenger')}
              </button>
              <button
                onClick={mintPortalLink}
                disabled={mintingPortal}
                title={t("Create (or copy) the traveller portal link — the lead fills in everyone's details and can invite each traveller with a private link")}
                className="px-4 py-2 text-primary-500 border border-primary-500/40 rounded-lg hover:bg-primary-500/5 disabled:opacity-50"
              >
                {mintingPortal ? t('Creating…') : t('Portal link')}
              </button>
              </>)}
              {portalLock?.hasLink && !isViewer && (
                <button
                  onClick={togglePortalLock}
                  title={portalLock.locked ? t('Let the travellers change their details again') : t('Stop changes in the portal once the details are final')}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  {portalLock.locked ? t('Unlock details') : t('Lock details')}
                </button>
              )}
            </div>

            {/* Add Passenger Form */}
            {showAddPassenger && (
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <form onSubmit={handleAddPassenger} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('First Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={passengerForm.first_name}
                        onChange={(e) => setPassengerForm({ ...passengerForm, first_name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Last Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={passengerForm.last_name}
                        onChange={(e) => setPassengerForm({ ...passengerForm, last_name: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Passport Number')}
                      </label>
                      <input
                        type="text"
                        value={passengerForm.passport_number}
                        onChange={(e) => setPassengerForm({ ...passengerForm, passport_number: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Passenger Type')}
                      </label>
                      <select
                        value={passengerForm.passenger_type}
                        onChange={(e) => setPassengerForm({ ...passengerForm, passenger_type: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      >
                        <option value="adult">{t('Adult')}</option>
                        <option value="child">{t('Child')}</option>
                        <option value="infant">{t('Infant')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="is_lead"
                      checked={passengerForm.is_lead_passenger}
                      onChange={(e) => setPassengerForm({ ...passengerForm, is_lead_passenger: e.target.checked })}
                      className="w-4 h-4 text-green-600 border-gray-300 rounded"
                    />
                    <label htmlFor="is_lead" className="text-sm text-gray-700">
                      {t('Lead Passenger')}
                    </label>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddPassenger(false)}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      {t('Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving === 'passenger'}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                    >
                      {saving === 'passenger' ? t('Adding…') : t('Add Passenger')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Passengers List */}
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
              {passengers.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p>{t('No passengers added yet')}</p>
                </div>
              ) : (
                passengers.map((passenger) => (
                  <div key={passenger.id} className="p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-gray-900">{passenger.full_name}</h4>
                          {passenger.is_lead_passenger && (
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                              {t('Lead')}
                            </span>
                          )}
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded-full">
                            {t(wordFor(PASSENGER_TYPES, passenger.passenger_type))}
                          </span>
                        </div>
                        <div className="mt-2 text-sm text-gray-600 space-y-1">
                          {passenger.passport_number && (
                            <p>{t('Passport: {number}', { number: passenger.passport_number })}</p>
                          )}
                          {passenger.nationality && <p>{t('Nationality: {name}', { name: passenger.nationality })}</p>}
                          {passenger.date_of_birth && (
                            <p>{t('Date of birth: {day}', { day: date(passenger.date_of_birth) })}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <RoomingPanel key={passengers.map(p => p.id).join(',')} bookingId={booking.id} part="rooms" canEdit={!isViewer} notify={showToast} />
          </div>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-gray-900">
                {t('Payment History')} ({payments.length})
              </h3>
              {/* Recording a payment is managers' and admins' (the API's rule). */}
              {(isAdmin || isManager) && (
              <button
                onClick={() => setShowAddPayment(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {t('Record Payment')}
              </button>
              )}
            </div>

            {/* Add Payment Form */}
            {showAddPayment && (
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <form onSubmit={handleAddPayment} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Amount *')}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        value={paymentForm.amount}
                        onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Payment Type')}
                      </label>
                      <select
                        value={paymentForm.payment_type}
                        onChange={(e) => setPaymentForm({ ...paymentForm, payment_type: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      >
                        <option value="deposit">{t('Deposit')}</option>
                        <option value="installment">{t('Installment')}</option>
                        <option value="balance">{t('Balance')}</option>
                        <option value="full_payment">{t('Full Payment')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Payment Method')}
                      </label>
                      <select
                        value={paymentForm.payment_method}
                        onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      >
                        <option value="bank_transfer">{t('Bank Transfer')}</option>
                        <option value="credit_card">{t('Credit Card')}</option>
                        <option value="cash">{t('Cash')}</option>
                        <option value="paypal">PayPal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {t('Transaction Reference')}
                      </label>
                      <input
                        type="text"
                        value={paymentForm.transaction_reference}
                        onChange={(e) => setPaymentForm({ ...paymentForm, transaction_reference: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {t('Notes')}
                    </label>
                    <textarea
                      value={paymentForm.notes}
                      onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddPayment(false)}
                      className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      {t('Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={saving === 'payment'}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                    >
                      {saving === 'payment' ? t('Recording…') : t('Record Payment')}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Payments List */}
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-200">
              {payments.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p>{t('No payments recorded yet')}</p>
                </div>
              ) : (
                payments.map((payment) => (
                  <div key={payment.id} className="p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-gray-900">{payment.payment_number}</h4>
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">
                            {t(wordFor(PAYMENT_TYPES, payment.payment_type))}
                          </span>
                          <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                            {t(wordFor(PAYMENT_STATES, payment.status))}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-4 text-sm text-gray-600">
                          <div>
                            <span className="text-gray-500">{t('Amount:')}</span>{' '}
                            <span className="font-medium text-gray-900">
                              {amount(payment.amount, payment.currency)}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-500">{t('Method:')}</span>{' '}
                            <span>{t(wordFor(PAYMENT_METHODS, payment.payment_method))}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">{t('Date:')}</span>{' '}
                            {payment.payment_date
                              ? date(payment.payment_date)
                              : t('N/A')}
                          </div>
                        </div>
                        {payment.transaction_reference && (
                          <p className="mt-1 text-xs text-gray-500">
                            {t('Ref: {code}', { code: payment.transaction_reference })}
                          </p>
                        )}
                        {payment.notes && (
                          <p className="mt-1 text-sm text-gray-600">{payment.notes}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-1 flex items-center gap-1.5"><FileText className="w-4 h-4 text-gray-400" />{t('Traveller uploads')}</h3>
              <p className="text-xs text-gray-500 mb-3">
                {t('Documents travellers submitted through the portal. Links are short-lived; files are deleted automatically after the trip ends (the record of what was held remains).')}
              </p>
              {!travellerDocsLoaded ? (
                <p className="text-sm text-gray-400">{t('Loading…')}</p>
              ) : travellerDocsError && travellerDocs.length === 0 ? (
                <p className="text-sm text-red-600">
                  {t("Could not load the travellers' documents.")}{' '}
                  <button type="button" onClick={fetchTravellerDocs} className="underline">{t('Try again')}</button>
                </p>
              ) : travellerDocs.length === 0 ? (
                <p className="text-sm text-gray-400">{t('Nothing uploaded yet.')}</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {travellerDocs.map(doc => {
                    const pax = passengers.find(p => p.id === doc.passenger_id)
                    const who = pax ? [pax.first_name, pax.last_name].filter(Boolean).join(' ') : t('Traveller')
                    return (
                      <li key={doc.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm text-gray-800 truncate">
                            {who} · <span className="uppercase text-xs tracking-wide text-gray-400">{t(wordFor(DOC_KINDS, doc.kind))}</span>
                            {doc.label ? ` · ${doc.label}` : ''}
                          </p>
                          <p className="text-xs text-gray-400">
                            {doc.original_filename || t('document')} · {(doc.size_bytes / 1024 / 1024).toLocaleString(locale, { style: 'unit', unit: 'megabyte', minimumFractionDigits: 1, maximumFractionDigits: 1 })} ·{' '}
                            {date(doc.uploaded_at)}
                            {doc.purged_at && ` · ${t('purged on schedule')}`}
                          </p>
                        </div>
                        {doc.url ? (
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 px-2.5 py-1 text-xs font-medium text-primary-500 border border-primary-500/40 rounded-md hover:bg-primary-500/5"
                          >
                            {t('View')}
                          </a>
                        ) : (
                          <span className="shrink-0 text-xs text-gray-400">{t('unavailable')}</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2">
          {toasts.map(toast => (
            <div
              key={toast.id}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg min-w-[300px] ${
                toast.type === 'success' ? 'bg-green-50 border-green-200' :
                toast.type === 'error' ? 'bg-red-50 border-red-200' :
                'bg-blue-50 border-blue-200'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              ) : toast.type === 'error' ? (
                <AlertCircle className="w-5 h-5 text-red-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-blue-600" />
              )}
              <span className={`text-sm font-medium flex-1 ${
                toast.type === 'success' ? 'text-green-800' :
                toast.type === 'error' ? 'text-red-800' :
                'text-blue-800'
              }`}>{toast.message}</span>
              <button
                onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
                className="hover:opacity-70"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
