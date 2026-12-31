'use client'

import { browserPdfFontFor } from '@/lib/pdf/jspdf-font-browser'
import { EXPIRED_ASK, postAsking, type Answers } from '@/lib/quotes/post-asking'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { formatDateOnly } from '@/lib/date-utils'
import { identityFromTenant, fetchLogoDataUrl } from '@/lib/company-identity'
import { shiftDateISO, todayLocal } from '@/lib/today'
import { withReturnTo } from '@/lib/nav/return-to'
import { useTenant } from '@/app/contexts/TenantContext'
import { useAuth } from '@/app/contexts/AuthContext'
import ComposeEmailModal from '@/components/unified/ComposeEmailModal'
import { useCallback, useEffect, useState, useMemo, lazy, Suspense } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Share2, ArrowLeft, FileText, Download, Send, Edit2, ChevronDown, ChevronUp, Receipt, Calculator, Settings, Check, X, Handshake, MoreHorizontal, BookOpen, AlertTriangle, Info, ClipboardList, Copy, XCircle, RotateCcw, Hotel, Car, UserRound, Ticket, UtensilsCrossed, Drama, Briefcase, Banknote, Droplets, Smartphone, Mail, Moon, type LucideIcon } from 'lucide-react'
import ResourceAssignmentV2 from '@/app/components/ResourceAssignmentV2'
import WhatsAppButton from '@/app/components/whatsapp/whatsapp-button'
import { generateWhatsAppLink, formatPhoneForWhatsApp } from '@/lib/communication-utils'
import AddExpenseFromItinerary from '@/components/AddExpenseFromItinerary'
import AssigneeSelect from '@/components/AssigneeSelect'
import ItineraryPL from '@/app/components/ItineraryPL'
import { createClient } from '@/app/supabase'
import GenerateDocumentsButton from '@/app/components/GenerateDocumentsButton'
import PDFPreviewModal from '@/app/components/PDFPreviewModal'
import ItineraryExpenses from '@/app/components/ItineraryExpenses'
import TripTimeline from '@/app/components/TripTimeline'
import { mapLabels } from '@/components/itineraries/map-words'
import { eventLabel } from '@/app/components/TripTimeline'
import ItineraryMap from '@/components/ItineraryMap'
import type { MapCity, MapPin } from '@/lib/maps/route'
import { dayTickets } from '@/lib/maps/travel'
import TravellerChat from '@/app/components/TravellerChat'
import { showToast } from '@/app/contexts/ToastContext'
import ItineraryBookingAction from '@/components/ItineraryBookingAction'
import TripTasksCard from '@/components/itineraries/TripTasksCard'
import InvoicesPayments from '@/components/itineraries/InvoicesPayments'
import TripPriceNotice from '@/components/invoices/TripPriceNotice'
import CancelTripDialog from '@/components/itineraries/CancelTripDialog'
import TripCommissions from '@/components/itineraries/TripCommissions'
import PickupDetailsDialog from '@/components/itineraries/PickupDetailsDialog'
import { overnightProperty, overnightLabel } from '@/lib/itineraries/overnight-property'
import HotelNamesToggle from '@/components/quotes/HotelNamesToggle'
import type { PdfNameMask } from '@/lib/customer-page/property-names'
import { effectiveItineraryTotal, itineraryClientTotal, resolveItineraryMargin, type PricedService } from '@/lib/itinerary-client-total'
import { roundToCurrency } from '@/lib/currency-totals'
import { normalizeItineraryForView, normalizeDaysForView } from '@/lib/itineraries/view-normalize'
import { byServiceKind, serviceLabel, serviceTypeLabel, splitSystemNote } from '@/lib/itineraries/display'
import { cruiseNote, type CruiseGap } from '@/lib/rates/cruise-sailing'
import { msg } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { buildTripAttention } from '@/lib/itineraries/attention'
import { COVERAGE_LABELS, dayResources, type CoverageAssignment, type CoverageType, type DayResource } from '@/lib/itineraries/coverage'
import CoverageGrid from '@/components/itineraries/CoverageGrid'
import type { TripPnL } from '@/lib/trip-pnl'
import { defaultTab, nextAction, tripSteps, type AttentionAction, type PrimaryKind, type TabKey } from '@/lib/itineraries/trip-stage'
import HeaderMenu from '@/components/HeaderMenu'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useRoadTimes } from '@/components/maps/useRoadTimes'

// Loaded when shown: three screens share one copy. React's own lazy, not
// next/dynamic, whose helper would be added to each screen.
const QuoteLanguageCard = lazy(() => import('@/components/quotes/QuoteLanguageCard'))

interface Itinerary {
  id: string
  itinerary_code: string
  client_id?: string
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
  total_cost: number
  status: string
  notes: string
  /** A cruise that boards on a day its ship does not sail — a note, never a
   *  blocker (migration 382). Present only when the itinerary was loaded with
   *  its days. */
  cruise_sailing_gaps?: CruiseGap[]
  /** Team member who owns this itinerary (migration 272) — staff, not a supplier. */
  assigned_to: string | null
  assigned_guide_id: string
  assigned_vehicle_id: string
  guide_notes: string
  vehicle_notes: string
  pickup_location: string
  pickup_time: string
  cost_mode?: 'auto' | 'manual'
  tier?: string
  /** Nullable in the DB. 0 is legitimate (an at-cost trip) — do not `|| 25`. */
  margin_percent?: number | null
  /** The sale on its quote (migration 518). */
  sale?: unknown
}

interface ItineraryDay {
  id: string
  day_number: number
  date: string
  city: string
  title: string
  description: string
  overnight_city: string
}

interface Service {
  id: string
  service_type: string
  service_name: string
  quantity: number
  rate_eur: number
  rate_non_eur: number
  total_cost: number
  notes: string
  /** Whether the night's hotel or ship is still in Rates (days API; staff only). */
  property_rate_status?: 'on_file' | 'switched_off' | 'not_on_file' | null
}

interface DayWithServices extends ItineraryDay {
  services: Service[]
}

interface ExistingInvoice {
  id: string
  invoice_number: string
  status: string
}

/** The page's four sections (step 3 of the itinerary page clean-up). */
const TABS: { key: TabKey; label: string }[] = [
  { key: 'itinerary', label: msg('Itinerary') },
  { key: 'operations', label: msg('Operations') },
  { key: 'finance', label: msg('Finance') },
  { key: 'messages', label: msg('Messages') },
]
interface LoggedTap { lat: number; lng: number; kind: string; who: string; at: string }
const isTab = (v: string | null): v is TabKey => TABS.some(tab => tab.key === v)

export default function ViewItineraryPage() {
  const words = useTripWords()
  const { t, tn, language, people, moment, shortDay, shortDate, total, say } = words
  const { tenant } = useTenant()
  const { user } = useAuth()
  const [showEmail, setShowEmail] = useState(false)
  const [showPickup, setShowPickup] = useState(false)
  const params = useParams()
  // Pages this trip opens (booking, invoice, contract) go back to it (lib/nav/return-to).
  const fromThisTrip = (href: string) => withReturnTo(href, `/itineraries/${params.id}`)
  const router = useRouter()
  const supabase = createClient()
  
  const [itinerary, setItinerary] = useState<Itinerary | null>(null)
  const [days, setDays] = useState<DayWithServices[]>([])
  // The company's own road times, for the PDF's "About 3h30 by road" lines.
  const roadRows = useRoadTimes()

  // The itinerary's OWN margin, not a constant. This was hardcoded to 25 while
  // the very same file already read margin_percent when persisting total_cost
  // (see handleSaveServiceCost below) — so an itinerary configured at 40% was
  // displayed, emailed and INVOICED at 25%: €10,000 of supplier cost quoted at
  // €12,500 instead of €14,000, losing €1,500 silently on every trip.
  //
  // `Number.isFinite` rather than `|| 25`: margin_percent is nullable, but 0 is
  // a legitimate value (an at-cost trip), and `0 || 25` would quietly resell it
  // at 25%.
  const marginPercent = useMemo(() => resolveItineraryMargin(itinerary?.margin_percent), [itinerary])

  // The stored itinerary.total_cost is a denormalized cache that can be 0/stale
  // (an itinerary priced via its services without the header being re-synced —
  // which is why the header read EUR 0.00 while Profit & Loss showed a price).
  // The services are the source of truth. Same function the email route uses
  // server-side (lib/itinerary-client-total.ts).
  const effectiveTotalCost = useMemo(
    () => effectiveItineraryTotal(
      { total_cost: itinerary?.total_cost ?? null, margin_percent: itinerary?.margin_percent, sale: itinerary?.sale },
      days.flatMap(day => (day.services || []) as PricedService[])
    ),
    [days, itinerary]
  )
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set([1]))
  const [generatingPDF, setGeneratingPDF] = useState(false)
  const [showPdfPreview, setShowPdfPreview] = useState(false)
  const [pdfPreviewBlob, setPdfPreviewBlob] = useState<Blob | null>(null)
  const [pdfShowBreakdown, setPdfShowBreakdown] = useState(false) // the package price; services one by one only when staff ask (owner, 2026-12-15)
  // Hotel names or only their category on the PDF the customer gets
  // (docs/plans/HOTEL-CATEGORIES.md), worked out on the server. Read fresh
  // before each PDF; when it cannot be read, no PDF (a name must not leak).
  const pdfNameMask = useCallback(async (): Promise<PdfNameMask | null> => {
    const r = await fetch(`/api/itineraries/${params.id}/hotel-names?pdf=1`)
    const d = await r.json().catch(() => null)
    if (!d?.success || !('pdfMask' in (d.data ?? {}))) throw new Error(t('Could not check the hotel names for the PDF. Try again.'))
    return d.data.pdfMask
  }, [params.id, t])
  const languageUrl = `/api/itineraries/${params.id}/language`
  const [showLanguage, setShowLanguage] = useState(false)
  const [expenseRefreshTrigger, setExpenseRefreshTrigger] = useState(0)
  // The trip's real money so far (invoices, payments, expenses, commissions,
  // each in the trip's currency) — the Profit & Loss report's own figures
  // (lib/trip-pnl.ts), so the two never disagree.
  const [actualPnl, setActualPnl] = useState<TripPnL | null>(null)
  // An invoice brought to the trip's new price: the invoice list reads again.
  const [invoiceUpdates, setInvoiceUpdates] = useState(0)
  // The resource assignments, for the coverage grid and "needs attention".
  const [assignments, setAssignments] = useState<CoverageAssignment[] | null>(null)
  const [assignmentsVersion, setAssignmentsVersion] = useState(0)
  // The trip's booking, when there is one — for the header's link and stage.
  const [booking, setBooking] = useState<{ id: string; booking_number: string } | null>(null)
  // The ⋯ menu opens these dialogs; the components keep their own forms.
  const [expenseSignal, setExpenseSignal] = useState(0)
  const [tasksSignal, setTasksSignal] = useState(0)
  // Opens Record payment in the Finance tab's invoices card.
  const [paymentSignal, setPaymentSignal] = useState(0)
  const [showCancel, setShowCancel] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const clearPaymentSignal = useCallback(() => setPaymentSignal(0), [])
  const [closingOut, setClosingOut] = useState(false)
  // The section shown: the one asked for in the address (?tab=), else the
  // one that fits where the trip is (lib/itineraries/trip-stage defaultTab).
  const [tabChoice, setTabChoice] = useState<TabKey | null>(null)
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('tab')
    if (isTab(asked)) setTabChoice(asked)
  }, [])
  const selectTab = (key: TabKey) => {
    setTabChoice(key)
    const url = new URL(window.location.href)
    url.searchParams.set('tab', key)
    window.history.replaceState(window.history.state, '', url.toString())
  }
  const { confirm: confirmDialog } = useConfirmDialog()

  // A send the API refuses because some services have no price (422 with
  // `gaps`) asks whether to go ahead, and if so sends again with
  // allow_incomplete. The refusal used to end in a toast that said "send it
  // anyway with allow_incomplete=true" and gave no way to do so.
  const postAllowingIncomplete = async (url: string, payload: Record<string, unknown>, sharing = false): Promise<Response> => {
    let refusal: Response | null = null
    const send = async (answers: Answers) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, ...answers }),
      })
      refusal = res.clone()
      return res
    }
    const ask = (title: string, message: string, confirmText: string) =>
      confirmDialog({ title, message, confirmText, cancelText: t('Cancel'), variant: 'warning' })
    return (await postAsking(send, {
      gaps: (error, data) => ask(
        t('Some services have no price'),
        `${say(error, data)} ${sharing ? t('Share it anyway?') : t('Send it anyway?')}`,
        sharing ? t('Share anyway') : t('Send anyway'),
      ),
      expired: (error, data) => ask(t('Some prices are out of date'), `${say(error, data)} ${t(EXPIRED_ASK)}`, t('Use these prices')),
    })) ?? refusal!
  }
  const [sendingEmail, setSendingEmail] = useState(false)
  const [showSendModal, setShowSendModal] = useState(false)
  const [sendSuccess, setSendSuccess] = useState<string | null>(null)
  const [generatingInvoice, setGeneratingInvoice] = useState(false)
  const [existingInvoice, setExistingInvoice] = useState<ExistingInvoice | null>(null)
  const [generatingCommissions, setGeneratingCommissions] = useState(false)
  const [commissionResult, setCommissionResult] = useState<string | null>(null)
  
  // Cost Mode State
  const [costMode, setCostMode] = useState<'auto' | 'manual'>('auto')
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null)
  const [editedCost, setEditedCost] = useState<string>('')
  const [savingCostMode, setSavingCostMode] = useState(false)
  const [savingServiceCost, setSavingServiceCost] = useState(false)
  const [costModeChanged, setCostModeChanged] = useState(false)

  useEffect(() => {
    if (params.id) {
      fetchItinerary()
      checkExistingInvoice()
    }
  }, [params.id])

  // Route map (docs/integrations/LOCATIONS.md, stage A): the catalogue's city
  // positions, and the GPS points from guide and driver taps.
  const [mapCities, setMapCities] = useState<MapCity[]>([])
  const [mapTaps, setMapTaps] = useState<LoggedTap[]>([])
  const [mapPins, setMapPins] = useState<MapPin[]>([])
  const mapDays = useMemo(() => days.map(d => ({ ...d, tickets: dayTickets(d.services ?? []) })), [days])
  useEffect(() => {
    if (!params.id) return
    let live = true
    fetch('/api/destination-catalog').then(r => r.json()).then(j => {
      if (!live || !j?.success) return
      setMapCities((j.data ?? []).flatMap((d: { all_cities?: MapCity[] }) => d.all_cities ?? []))
    }).catch(() => {})
    fetch(`/api/itineraries/${encodeURIComponent(String(params.id))}/map-pins`, { cache: 'no-store' }).then(r => r.json()).then(j => {
      if (live && j?.success) setMapPins(j.data ?? [])
    }).catch(() => {})
    fetch(`/api/trip-events?itinerary_id=${encodeURIComponent(String(params.id))}`, { cache: 'no-store' }).then(r => r.json()).then(j => {
      if (!live || !Array.isArray(j?.events)) return
      setMapTaps((j.events as Array<{ event_kind: string; occurred_at: string; lat: number | null; lng: number | null; actor_name?: string | null }>)
        .filter(e => typeof e.lat === 'number' && typeof e.lng === 'number')
        .map(e => ({
          lat: e.lat as number, lng: e.lng as number,
          kind: e.event_kind, who: e.actor_name ?? '', at: e.occurred_at,
        })))
    }).catch(() => {})
    return () => { live = false }
  }, [params.id])

  useEffect(() => {
    if (!params.id) return
    let live = true
    createClient()
      .from('bookings')
      .select('id, booking_number')
      .eq('itinerary_id', String(params.id))
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => { if (live) setBooking(data ?? null) })
    return () => { live = false }
  }, [params.id, itinerary?.status])

  useEffect(() => {
    if (!params.id) return
    let live = true
    fetch(`/api/profit-loss?itineraryId=${params.id}`)
      .then(r => r.json())
      .then(json => { if (live && json?.success && Array.isArray(json.data)) setActualPnl((json.data[0] as TripPnL) ?? null) })
      // Without it the page shows the quoted figures only, as before.
      .catch(() => undefined)
    return () => { live = false }
  }, [params.id, expenseRefreshTrigger])

  useEffect(() => {
    let live = true
    fetch(`/api/itinerary-resources?itinerary_id=${params.id}`)
      .then(r => r.json())
      .then(json => { if (live && json?.success && Array.isArray(json.data)) setAssignments(json.data) })
      // Until they load (or if they can't), nothing is called missing: the
      // grid and the attention rule wait for a real answer.
      .catch(() => undefined)
    return () => { live = false }
  }, [params.id, assignmentsVersion])

  const fetchItinerary = async () => {
    try {
      // include=days so the route can flag a cruise that boards on a day its
      // ship does not sail (cruise_sailing_gaps) — a note, never a blocker.
      const itinResponse = await fetch(`/api/itineraries/${params.id}?include=days`)
      const itinData = await itinResponse.json()

      if (!itinData.success) {
        setError(msg('Itinerary not found'))
        setLoading(false)
        return
      }

      // Empty fields in their neutral form (a Pricing Grid itinerary can have
      // no client name) — the page reads them as plain strings and numbers.
      setItinerary(normalizeItineraryForView(itinData.data))
      setCostMode(itinData.data.cost_mode || 'auto')

      const daysResponse = await fetch(`/api/itineraries/${params.id}/days`)
      const daysData = await daysResponse.json()

      if (daysData.success) {
        setDays(normalizeDaysForView(daysData.data))
      }

      setLoading(false)
    } catch (err) {
      setError(msg('Error loading itinerary'))
      setLoading(false)
    }
  }

  const checkExistingInvoice = async () => {
    try {
      const response = await fetch(`/api/invoices?itineraryId=${params.id}`)
      if (response.ok) {
        const invoices = await response.json()
        if (invoices && invoices.length > 0) {
          setExistingInvoice(invoices[0])
        }
      }
    } catch (error) {
      console.error('Error checking existing invoice:', error)
    }
  }

  const handleToggleCostMode = async () => {
    const newMode = costMode === 'auto' ? 'manual' : 'auto'
    setSavingCostMode(true)
    
    try {
      const { error } = await supabase
        .from('itineraries')
        .update({ cost_mode: newMode })
        .eq('id', params.id as string)

      if (error) throw error

      setCostMode(newMode)
      setCostModeChanged(true)
      setTimeout(() => setCostModeChanged(false), 2000)
      
      if (itinerary) {
        setItinerary({ ...itinerary, cost_mode: newMode })
      }
    } catch (error) {
      console.error('Error updating cost mode:', error)
      showToast('error', t('Failed to update cost mode'))
    } finally {
      setSavingCostMode(false)
    }
  }

  const handleStartEditCost = (service: Service) => {
    if (costMode !== 'manual') return
    setEditingServiceId(service.id)
    setEditedCost(service.total_cost.toString())
  }

  const handleCancelEditCost = () => {
    setEditingServiceId(null)
    setEditedCost('')
  }

  const handleSaveServiceCost = async (serviceId: string, dayId: string) => {
    const newCost = parseFloat(editedCost)
    if (isNaN(newCost) || newCost < 0) {
      showToast('error', t('Please enter a valid cost'))
      return
    }

    setSavingServiceCost(true)
    
    try {
      const { error } = await supabase
        .from('itinerary_services')
        .update({ total_cost: newCost })
        .eq('id', serviceId)

      if (error) throw error

      setDays(prevDays => prevDays.map(day => {
        if (day.id === dayId) {
          return {
            ...day,
            services: day.services.map(s => 
              s.id === serviceId ? { ...s, total_cost: newCost } : s
            )
          }
        }
        return day
      }))

      // Store the CLIENT total — the same figure the header shows: each
      // service's own client price where it has one, else cost × margin.
      // Re-deriving it as (all supplier costs) × margin threw away every
      // per-line client price the grid had set (documents audit, round 12).
      const services = days.flatMap(day => day.services.map(s =>
        s.id === serviceId ? { ...s, total_cost: newCost } : s
      )) as PricedService[]
      const newTotalCost = roundToCurrency(itineraryClientTotal(services, marginPercent), itinerary?.currency)

      await supabase
        .from('itineraries')
        .update({ total_cost: newTotalCost })
        .eq('id', params.id as string)

      if (itinerary) {
        setItinerary({ ...itinerary, total_cost: newTotalCost })
      }

      setEditingServiceId(null)
      setEditedCost('')
    } catch (error) {
      console.error('Error updating service cost:', error)
      showToast('error', t('Failed to update cost'))
    } finally {
      setSavingServiceCost(false)
    }
  }
  const handleGenerateCommissions = async () => {
    if (!itinerary) return
    
    setGeneratingCommissions(true)
    try {
      const response = await fetch(`/api/itineraries/${itinerary.id}/generate-commissions`, {
        method: 'POST'
      })
      
      const result = await response.json()
      
      if (result.success) {
        setCommissionResult(result.generated ? tn(result.generated, { one: 'Generated {count} commission record(s)', other: 'Generated {count} commission record(s)' }) : t(result.message))
        setTimeout(() => setCommissionResult(null), 5000)
        // The Finance tab's list and the P&L read them: refresh both.
        setExpenseRefreshTrigger(n => n + 1)
      } else {
        showToast('error', t(result.error || 'Failed to generate commissions'))
      }
    } catch (error) {
      console.error('Error generating commissions:', error)
      showToast('error', t('Failed to generate commissions'))
    } finally {
      setGeneratingCommissions(false)
    }
  }

  const handleGenerateInvoice = async () => {
    if (!itinerary) return

    if (existingInvoice) {
      router.push(fromThisTrip(`/invoices/${existingInvoice.id}`))
      return
    }

    setGeneratingInvoice(true)
    try {
      let clientId = itinerary.client_id || null
      
      if (!clientId) {
        // Searched by the trip's email, else its name: the unfiltered list
        // stopped at 50 and was read under the wrong key, so the client was
        // never found and a duplicate was created for every invoice.
        const lookFor = itinerary.client_email || itinerary.client_name || ''
        const clientsResponse = await fetch(`/api/clients?search=${encodeURIComponent(lookFor)}`)
        if (clientsResponse.ok) {
          const clientsData = await clientsResponse.json()
          const clients = clientsData.clients ?? clientsData.data ?? (Array.isArray(clientsData) ? clientsData : [])
          
          const matchingClient = clients.find((c: any) => {
            const clientEmail = c.email?.toLowerCase()
            const clientName = c.name || `${c.first_name || ''} ${c.last_name || ''}`.trim()
            
            if (itinerary.client_email && clientEmail === itinerary.client_email.toLowerCase()) {
              return true
            }
            if (clientName.toLowerCase() === itinerary.client_name?.toLowerCase()) {
              return true
            }
            if (itinerary.client_phone && c.phone && c.phone.replace(/\D/g, '') === itinerary.client_phone.replace(/\D/g, '')) {
              return true
            }
            return false
          })
          
          if (matchingClient) {
            clientId = matchingClient.id
          }
        }
      }
  
      if (!clientId && itinerary.client_name) {
        const nameParts = itinerary.client_name.trim().split(' ')
        const firstName = nameParts[0] || ''
        const lastName = nameParts.slice(1).join(' ') || ''
        
        const createClientResponse = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            first_name: firstName,
            last_name: lastName,
            email: itinerary.client_email || '',
            phone: itinerary.client_phone || '',
            status: 'active',
            source: 'itinerary'
          })
        })
        
        if (createClientResponse.ok) {
          const newClientData = await createClientResponse.json()
          clientId = newClientData.data?.id || newClientData.id
        }
      }
  
      const lineItems = [{
        description: `${itinerary.trip_name} - ${itinerary.itinerary_code}`,
        quantity: 1,
        unit_price: effectiveTotalCost,
        amount: effectiveTotalCost
      }]
  
      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          itinerary_id: itinerary.id,
          client_name: itinerary.client_name,
          client_email: itinerary.client_email,
          line_items: lineItems,
          subtotal: effectiveTotalCost,
          tax_rate: 0,
          tax_amount: 0,
          discount_amount: 0,
          total_amount: effectiveTotalCost,
          currency: itinerary.currency || 'EUR',
          issue_date: todayLocal(),
          due_date: shiftDateISO(todayLocal(), 14),
          payment_terms: 'Payment due within 14 days',
          // Calendar days (a UTC parse printed the day before, west of UTC) in a
          // format every reader reads the same way — never "10/9/2026".
          notes: `Trip dates: ${formatDateOnly(itinerary.start_date, 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} - ${formatDateOnly(itinerary.end_date, 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
        })
      })
  
      if (response.ok) {
        const invoice = await response.json()
        router.push(fromThisTrip(`/invoices/${invoice.id}`))
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to create invoice'))
      }
    } catch (error) {
      console.error('Error creating invoice:', error)
      showToast('error', t('Failed to create invoice'))
    } finally {
      setGeneratingInvoice(false)
    }
  }

  const [sharing, setSharing] = useState(false)
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  // 'trip' = the client's trip page (a quote made from this itinerary has
  // one): copied as is, and never revoked from here — it is the quote's link.
  const [shareKind, setShareKind] = useState<'trip' | 'share' | null>(null)
  // The link the trip already has, so the menu offers Copy and Revoke for it.
  useEffect(() => {
    if (!itinerary?.id) return
    fetch(`/api/itineraries/${itinerary.id}/share`)
      .then(r => r.json())
      .then(d => { if (d?.success) { setShareUrl(d.url ?? null); setShareKind(d.url ? (d.kind === 'trip' ? 'trip' : 'share') : null) } })
      .catch(() => undefined)
  }, [itinerary?.id])

  // A share link IS a send path: the API refuses drafts and non-deliverable
  // prices with the same gate as email/WhatsApp. Idempotent — clicking again
  // re-copies the one existing link.
  const handleShare = async () => {
    if (!itinerary) return
    setSharing(true)
    try {
      const res = await postAllowingIncomplete(`/api/itineraries/${itinerary.id}/share`, {}, true)
      const data = await res.json()
      if (!data.success) {
        showToast('error', t(data.error || 'Could not create the share link'))
        return
      }
      const kind = data.kind === 'trip' ? 'trip' : 'share'
      setShareUrl(data.url)
      setShareKind(kind)
      await navigator.clipboard.writeText(data.url)
      showToast('success', kind === 'trip'
        ? t('Trip page link copied — the same page your client already has')
        : t('Share link copied — send it to your client'))
    } catch {
      showToast('error', t('Could not create the share link'))
    } finally {
      setSharing(false)
    }
  }

  const handleRevokeShare = async () => {
    if (!itinerary) return
    const res = await fetch(`/api/itineraries/${itinerary.id}/share`, { method: 'DELETE' })
    const data = await res.json()
    if (data.success) {
      setShareUrl(null)
      setShareKind(null)
      showToast('success', t('Share link revoked — the old URL no longer works'))
    } else {
      showToast('error', t(data.error || 'Could not revoke the link'))
    }
  }

  // The PDF the client gets: the company's identity and logo, and the client's
  // language once every sentence is approved. `waiting`: sentences still to
  // approve, so it is in English. When the language cannot be read, no PDF.
  const makePdf = async (showPricingBreakdown: boolean) => {
    const company = identityFromTenant(tenant)
    const [{ generateItineraryPDF }, language, nameMask, font, logoDataUrl] = await Promise.all([
      import('@/lib/pdf-generator'),
      fetch(`${languageUrl}?breakdown=${showPricingBreakdown ? 1 : 0}`).then(r => r.json()),
      pdfNameMask(),
      browserPdfFontFor(itinerary, days, company),
      fetchLogoDataUrl(tenant?.logo_url),
    ])
    if (!language?.success) throw new Error(t('Could not read the client\'s language. Try again.'))
    const pdf = generateItineraryPDF(itinerary!, days, { showPricingBreakdown, font, roadTimes: roadRows, nameMask, customerPage: (tenant as { customer_page?: unknown } | null)?.customer_page, wording: language.wording }, { ...company, logoDataUrl })
    return { pdf, waiting: (language.items as Array<{ status: string }>).filter(i => i.status !== 'approved').length }
  }

  const handleDownloadPDF = async () => {
    if (!itinerary) return
    if (days.length === 0) {
      // This used to silently return while the button looked enabled — a
      // dead click that read as "the app is broken" (A-item 18).
      showToast('error', t('This itinerary has no days yet — add days before generating the PDF.'))
      return
    }

    setGeneratingPDF(true)
    try {
      // Open a preview first; the modal exposes Download / Print / Email and a
      // breakdown toggle. The current breakdown choice is preserved.
      const { pdf } = await makePdf(pdfShowBreakdown)
      setPdfPreviewBlob(pdf.output('blob'))
      setShowPdfPreview(true)
    } catch (error) {
      console.error('Error generating PDF:', error)
      showToast('error', t('Failed to generate PDF. Please try again.'))
    } finally {
      setGeneratingPDF(false)
    }
  }

  // Regenerate the preview blob when the user toggles the pricing breakdown
  const handleToggleBreakdown = async (show: boolean) => {
    setPdfShowBreakdown(show)
    if (!itinerary || days.length === 0) return
    try {
      const { pdf } = await makePdf(show)
      setPdfPreviewBlob(pdf.output('blob'))
    } catch (error) {
      console.error('Error regenerating PDF preview:', error)
    }
  }

  const handleSendWhatsApp = async () => {
    if (!itinerary) return
  
    if (!itinerary.client_phone) {
      showToast('error', t('Client phone number is required for WhatsApp. Add it in the Quote Builder (Client & Trip Details) and save.'))
      return
    }
  
    setShowSendModal(false)
    setSendingEmail(true) // Reuse loading state for UI feedback
  
    try {
      const response = await postAllowingIncomplete('/api/whatsapp/send-quote', {
        itineraryId: itinerary.id,
        clientPhone: itinerary.client_phone,
        clientName: itinerary.client_name,
      })
  
      const data = await response.json()
  
      if (!response.ok || !data.success) {
        throw new Error(data.error || msg('Failed to send WhatsApp message'))
      }
  
      markAsSent('WhatsApp')
      setSendSuccess(data.message || msg('Quote sent via WhatsApp!'))
      setTimeout(() => setSendSuccess(null), 5000)
    } catch (error: any) {
      console.error('WhatsApp send error:', error)
      showToast('error', t('Failed to send WhatsApp: {reason}', { reason: t(error.message) }))
    } finally {
      setSendingEmail(false)
    }
  }

  const handleSendEmail = async () => {
    if (!itinerary) return
    // It returned silently with no days: the click did nothing at all.
    if (days.length === 0) {
      showToast('error', t('This trip has no days yet — add them before sending it.'))
      return
    }

    if (!itinerary.client_email) {
      showToast('error', t('Client email is required. Add it in the Quote Builder (Client & Trip Details) and save.'))
      return
    }

    setSendingEmail(true)
    setShowSendModal(false)
    
    try {
      // Seen first; services with no price are asked about when it is sent.
      const who = { itineraryId: itinerary.id, clientName: itinerary.client_name, clientEmail: itinerary.client_email, breakdown: pdfShowBreakdown }
      if (!(await previewBeforeSend('/api/send-email', { ...who, allow_incomplete: true }))) return
      // Made as Download and the preview make it, breakdown choice and all.
      const { pdf, waiting } = await makePdf(pdfShowBreakdown)
      if (waiting && !(await confirmDialog({ title: t('Send it in English?'), message: tn(waiting, { one: "The client's language is Spanish, but {count} sentence is not approved yet, so the PDF is in English.", other: "The client's language is Spanish, but {count} sentences are not approved yet, so the PDF is in English." }), confirmText: t('Send in English') }))) return
      const pdfBlob = pdf.output('blob')
      const pdfBase64 = await blobToBase64(pdfBlob)

      const response = await postAllowingIncomplete('/api/send-email', {
        ...who,
        itineraryCode: itinerary.itinerary_code,
        tripName: itinerary.trip_name,
        pdfBase64: pdfBase64.split(',')[1],
      })

      const data = await response.json()

      if (data.success) {
        setSendSuccess(data.message || msg('Email sent successfully!'))
        markAsSent('Email')
        setTimeout(() => setSendSuccess(null), 5000)
      } else {
        throw new Error(data.error || msg('Failed to send email'))
      }
    } catch (error) {
      console.error('Error sending email:', error)
      showToast('error', t('Failed to send email: {reason}', { reason: t(error instanceof Error ? error.message : 'Unknown error') }))
    } finally {
      setSendingEmail(false)
    }
  }

  const markAsSent = async (method: string) => {
    try {
      const res = await fetch(`/api/itineraries/${params.id}/mark-sent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentVia: method,
          recipientEmail: itinerary?.client_email
        })
      })
      const result = await res.json().catch(() => null)

      // Only a trip still at the quote stage moves to 'sent' — a confirmed
      // one keeps its status (the route changes nothing then).
      if (itinerary && result?.statusChanged) {
        setItinerary({ ...itinerary, status: 'sent' })
      }
    } catch (error) {
      console.error('Error marking as sent:', error)
    }
  }

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }

  const toggleDay = (dayNumber: number) => {
    setExpandedDays(prev => {
      const newSet = new Set(prev)
      if (newSet.has(dayNumber)) {
        newSet.delete(dayNumber)
      } else {
        newSet.add(dayNumber)
      }
      return newSet
    })
  }

  const expandAll = () => {
    setExpandedDays(new Set(days.map(d => d.day_number)))
  }

  const collapseAll = () => {
    setExpandedDays(new Set())
  }

  const getStatusBadge = (status: string) => {
    const styles = {
      draft: 'bg-gray-50 text-gray-600 border-gray-200',
      sent: 'bg-primary-50 text-primary-600 border-primary-200',
      confirmed: 'bg-green-50 text-green-600 border-green-200',
      completed: 'bg-gray-100 text-gray-700 border-gray-200',
      cancelled: 'bg-red-50 text-red-600 border-red-200'
    }
    return styles[status as keyof typeof styles] || styles.draft
  }

  // The page, the PDF and the messages in the client's language, approved here.
  const languageCard = <Suspense fallback={null}><QuoteLanguageCard noun="itinerary" url={`${languageUrl}?breakdown=${pdfShowBreakdown ? 1 : 0}`} /></Suspense>

  /** A day's services added up, for its subtotal. */
  const dayTotal = (day: DayWithServices) => day.services.reduce((n, sv) => n + (Number(sv.total_cost) || 0), 0)

  const getServiceIcon = (type: string) => {
    const icons: Record<string, LucideIcon> = {
      accommodation: Hotel,
      transportation: Car,
      guide: UserRound,
      entrance: Ticket,
      meal: UtensilsCrossed,
      activity: Drama,
      service_fee: Briefcase,
      tips: Banknote,
      supplies: Droplets
    }
    const Icon = icons[type] || ClipboardList
    return <Icon className="w-4 h-4 text-gray-500" />
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-3 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-500">{t('Loading itinerary...')}</p>
        </div>
      </div>
    )
  }

  if (error || !itinerary) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
          <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">{t('Error Loading Itinerary')}</h2>
          <p className="text-sm text-red-600 mb-4">{error ? t(error) : ''}</p>
          <Link href="/itineraries" className="inline-flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-md hover:bg-primary-700 text-sm transition-colors">
            <ArrowLeft className="w-4 h-4" />
            {t('Back to List')}
          </Link>
        </div>
      </div>
    )
  }

  // Where the trip stands, what to do next, and what needs attention
  // (lib/itineraries/trip-stage) — from what this page already loaded.
  const { facts, coverage, attention } = buildTripAttention({
    itinerary,
    today: todayLocal(),
    hasBooking: !!booking,
    hasInvoice: !!existingInvoice,
    pnl: actualPnl,
    days,
    assignments,
    cruiseNotes: (itinerary.cruise_sailing_gaps ?? []).map(gap => cruiseNote(gap, words, language === 'en' ? undefined : shortDate)),
    minMarginPercent: tenant?.min_margin_percent ?? null,
  }, { ...words, money: total })
  const steps = tripSteps(facts)
  const tab: TabKey = tabChoice ?? defaultTab(facts)
  const primary = nextAction(facts)

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const closeOut = async () => {
    const ok = await confirmDialog({
      title: t('Close out this trip'),
      message: t('This marks the itinerary as completed. Expenses and payments can still be added afterwards.'),
      confirmText: t('Close out'),
      cancelText: t('Cancel'),
      variant: 'info',
    })
    if (!ok) return
    setClosingOut(true)
    try {
      const res = await fetch(`/api/itineraries/${itinerary.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || msg('Could not close out the trip'))
      setItinerary(prev => (prev ? { ...prev, status: 'completed' } : prev))
      showToast('success', t('Trip closed out'))
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not close out the trip'))
    } finally {
      setClosingOut(false)
    }
  }

  // A new draft of the same trip (lib/itineraries/duplicate: days and services
  // come along; booking, payments, assignments and frozen rates do not).
  const duplicateTrip = async () => {
    const ok = await confirmDialog({
      title: t('Duplicate this itinerary'),
      message: t('A new draft with the same days, services and prices. The booking, invoices, payments, assigned staff and tasks stay with this one.'),
      confirmText: t('Duplicate'),
      cancelText: t('Cancel'),
      variant: 'info',
    })
    if (!ok) return
    setDuplicating(true)
    try {
      const res = await fetch(`/api/itineraries/${itinerary.id}/duplicate`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || msg('Could not duplicate the itinerary'))
      showToast('success', t('Copied as {code}', { code: data.data.itinerary_code }))
      router.push(`/itineraries/${data.data.id}`)
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not duplicate the itinerary'))
    } finally {
      setDuplicating(false)
    }
  }

  // A cancelled trip back in play: confirmed if it has a booking, else a draft.
  const reopenTrip = async () => {
    const status = booking ? 'confirmed' : 'draft'
    const ok = await confirmDialog({
      title: t('Reopen this trip'),
      message: [t('It goes back to {status}.', { status: t(status) }), booking && t('Booking {number} is not changed — reopen it from the booking if it was cancelled too.', { number: booking.booking_number })].filter(Boolean).join(' '),
      confirmText: t('Reopen'),
      cancelText: t('Cancel'),
      variant: 'info',
    })
    if (!ok) return
    try {
      const res = await fetch(`/api/itineraries/${itinerary.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.error || msg('Could not reopen the trip'))
      setItinerary(prev => (prev ? { ...prev, status } : prev))
      showToast('success', t('Trip reopened'))
    } catch (err) {
      showToast('error', err instanceof Error ? t(err.message) : t('Could not reopen the trip'))
    }
  }

  // Record payment happens in the Finance tab's invoices card, on this page.
  const recordPayment = () => {
    selectTab('finance')
    setPaymentSignal(n => n + 1)
    setTimeout(() => scrollTo('invoices-payments'), 50)
  }

  const runPrimary = (kind: PrimaryKind) => {
    if (kind === 'send_quote') setShowSendModal(true)
    else if (kind === 'record_payment') recordPayment()
    else if (kind === 'create_invoice') handleGenerateInvoice()
    else if (kind === 'assign_resources') { selectTab('operations'); setTimeout(() => scrollTo('resource-assignment'), 50) }
    else if (kind === 'open_trip_log') { selectTab('operations'); setTimeout(() => scrollTo('trip-timeline'), 50) }
    else if (kind === 'close_out') closeOut()
  }

  const runAttention = (kind: AttentionAction, dayNumber?: number) => {
    if (kind === 'go_to_day' && dayNumber != null) {
      selectTab('itinerary')
      setExpandedDays(prev => new Set([...prev, dayNumber]))
      setTimeout(() => scrollTo(`day-${dayNumber}`), 50)
    } else if (kind === 'open_finance') { selectTab('finance'); window.scrollTo({ top: 0, behavior: 'smooth' }) }
    else if (kind === 'assign_resources') { selectTab('operations'); setTimeout(() => scrollTo('resource-assignment'), 50) }
    else if (kind === 'record_payment') recordPayment()
    else if (kind === 'create_invoice') handleGenerateInvoice()
    else if (kind === 'close_out') closeOut()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* HEADER — one main action, chosen by where the trip stands
          (lib/itineraries/trip-stage); everything else in a few menus. */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-30">
        <div className="container mx-auto px-4 py-3 space-y-2">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/itineraries"
                className="p-2 hover:bg-gray-100 rounded-md transition-colors shrink-0"
                title={t('Back to list')}
              >
                <ArrowLeft className="w-5 h-5 text-gray-600" />
              </Link>
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold text-gray-900 truncate" title={itinerary.trip_name}>{itinerary.trip_name}</h1>
                <p className="text-sm text-gray-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-primary-600">{itinerary.itinerary_code}</span>
                  <span>•</span>
                  <span>{itinerary.client_name || t('No client')}</span>
                  {itinerary.start_date && (
                    <>
                      <span>•</span>
                      <span>
                        {shortDay(itinerary.start_date)}
                        {itinerary.end_date && ` – ${shortDay(itinerary.end_date)}`}
                      </span>
                    </>
                  )}
                  <span>•</span>
                  <span>{people(itinerary.num_adults, itinerary.num_children)}</span>
                  {itinerary.tier && (
                    <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                      itinerary.tier === 'luxury' ? 'bg-amber-100 text-amber-700' :
                      itinerary.tier === 'deluxe' ? 'bg-primary-100 text-primary-700' :
                      itinerary.tier === 'standard' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {itinerary.tier.toUpperCase()}
                    </span>
                  )}
                  {/* Linked records are links, not actions — coloured so they are
                      found at a glance: the booking green, the invoice violet. */}
                  {booking && (
                    <Link href={fromThisTrip(`/bookings/${booking.id}`)} title={t('Open the booking')} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-300 bg-emerald-50 text-sm font-medium text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400 transition-colors">
                      <BookOpen className="w-3.5 h-3.5" /> {t('Booking {number}', { number: booking.booking_number })}
                    </Link>
                  )}
                  {existingInvoice && (
                    <Link href={fromThisTrip(`/invoices/${existingInvoice.id}`)} title={t('Open the invoice')} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-violet-300 bg-violet-50 text-sm font-medium text-violet-800 hover:bg-violet-100 hover:border-violet-400 transition-colors">
                      <Receipt className="w-3.5 h-3.5" /> {t('Invoice {number}', { number: existingInvoice.invoice_number })}
                    </Link>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <HeaderMenu
                label={t('Send')}
                icon={<Send className="w-4 h-4" />}
                items={[
                  { label: t('Send quote'), icon: <Send className="w-4 h-4" />, onSelect: () => setShowSendModal(true) },
                  shareKind === 'trip'
                    ? { label: sharing ? t('Copying…') : t('Copy trip page link'), icon: <Share2 className="w-4 h-4" />, onSelect: handleShare, disabled: sharing, title: t('The trip page your client already has from the quote') }
                    : { label: sharing ? t('Sharing…') : shareUrl ? t('Copy share link') : t('Create share link'), icon: <Share2 className="w-4 h-4" />, onSelect: handleShare, disabled: sharing, title: t('A client-facing link to this itinerary') },
                  shareUrl && shareKind === 'share' ? { label: t('Revoke share link'), danger: true, onSelect: handleRevokeShare } : null,
                ]}
              />
              <HeaderMenu
                label={t('Documents')}
                icon={<FileText className="w-4 h-4" />}
                items={[
                  {
                    label: generatingPDF ? t('Generating PDF…') : t('Itinerary PDF'),
                    icon: <Download className="w-4 h-4" />,
                    onSelect: handleDownloadPDF,
                    disabled: generatingPDF || days.length === 0,
                    title: days.length === 0 ? t('Add days to the itinerary first — an empty itinerary has nothing to print') : t('Preview and download the client itinerary PDF'),
                  },
                  { label: t('Contract'), icon: <FileText className="w-4 h-4" />, href: fromThisTrip(`/documents/contract/${itinerary.id}`) },
                  {
                    label: existingInvoice ? t('Invoice {number}', { number: existingInvoice.invoice_number }) : generatingInvoice ? t('Creating invoice…') : t('Create invoice'),
                    icon: <Receipt className="w-4 h-4" />,
                    onSelect: handleGenerateInvoice,
                    disabled: generatingInvoice,
                  },
                ]}
              />
              <GenerateDocumentsButton itineraryId={itinerary.id} itineraryCode={itinerary.itinerary_code} label={t('Supplier docs')} quiet />
              <HeaderMenu
                ariaLabel={t('More actions')}
                icon={<MoreHorizontal className="w-4 h-4" />}
                items={[
                  { label: t('Edit itinerary'), icon: <Edit2 className="w-4 h-4" />, href: `/itineraries/${itinerary.id}/edit` },
                  { label: t('Add expense'), icon: <Receipt className="w-4 h-4" />, onSelect: () => setExpenseSignal(n => n + 1) },
                  { label: t('Generate tasks'), icon: <ClipboardList className="w-4 h-4" />, onSelect: () => setTasksSignal(n => n + 1), title: t('Generate or sync the operations tasks for each department') },
                  { label: generatingCommissions ? t('Generating commissions…') : t('Generate commissions'), icon: <Handshake className="w-4 h-4" />, onSelect: handleGenerateCommissions, disabled: generatingCommissions },
                  { label: duplicating ? t('Duplicating…') : t('Duplicate'), icon: <Copy className="w-4 h-4" />, onSelect: duplicateTrip, disabled: duplicating, title: t('A new draft with the same days and services') },
                  itinerary.status === 'cancelled'
                    ? { label: t('Reopen trip'), icon: <RotateCcw className="w-4 h-4" />, onSelect: reopenTrip }
                    : { label: t('Cancel trip'), icon: <XCircle className="w-4 h-4" />, onSelect: () => setShowCancel(true), danger: true },
                ]}
              />
              {/* The one thing to do next. */}
              {primary?.kind === 'convert' ? (
                <ItineraryBookingAction
                  itineraryId={itinerary.id}
                  status={itinerary.status}
                  onStatusChange={status => setItinerary({ ...itinerary, status })}
                />
              ) : primary ? (
                <button
                  type="button"
                  onClick={() => runPrimary(primary.kind)}
                  disabled={(primary.kind === 'create_invoice' && generatingInvoice) || closingOut}
                  className="px-3 py-1.5 bg-primary-600 text-white rounded-md hover:bg-primary-700 text-sm font-semibold disabled:opacity-50"
                >
                  {t(primary.label)}
                </button>
              ) : null}
              <AddExpenseFromItinerary
                itineraryId={itinerary.id}
                itineraryCode={itinerary.itinerary_code}
                clientName={itinerary.client_name}
                onExpenseAdded={() => setExpenseRefreshTrigger(n => n + 1)}
                openSignal={expenseSignal}
                hideTrigger
              />
            </div>
          </div>

          {/* Where the trip stands. */}
          {itinerary.status !== 'cancelled' && (
            <ol className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs" aria-label={t('Trip stage')}>
              {steps.map((st, i) => (
                <li key={st.key} className="flex items-center gap-1">
                  {i > 0 && <span className="text-gray-300 mx-0.5">→</span>}
                  <span className={`px-2 py-0.5 rounded-full border ${
                    st.current ? 'border-amber-300 bg-amber-50 text-amber-800 font-medium'
                    : st.done ? 'border-green-200 bg-green-50 text-green-800'
                    : 'border-gray-200 text-gray-400'
                  }`}>
                    {st.done ? '✓ ' : ''}{t(st.label, undefined, 'trip')}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {itinerary.status === 'cancelled' && <p className="text-xs font-medium text-red-700">{t('Cancelled', undefined, 'trip')}</p>}
        </div>
      </header>

      {showEmail && user?.id && itinerary.client_email && (
        <ComposeEmailModal
          userId={user.id}
          defaultTo={itinerary.client_email}
          defaultSubject={`${itinerary.trip_name} (${itinerary.itinerary_code})`}
          onClose={() => setShowEmail(false)}
          onSent={() => showToast('success', t('Email sent to {to}', { to: itinerary.client_email }))}
        />
      )}

      {showPickup && (
        <PickupDetailsDialog
          itineraryId={itinerary.id}
          days={days.map(d => ({ day_number: d.day_number, date: d.date }))}
          today={facts.today}
          onClose={() => setShowPickup(false)}
          onSent={how => {
            setShowPickup(false)
            showToast('success', how === 'agency' ? t('Pickup details sent') : t('Pickup details saved — finish sending in WhatsApp'))
            fetchItinerary()
          }}
        />
      )}

      {showCancel && (
        <CancelTripDialog
          itineraryId={itinerary.id}
          tripName={itinerary.trip_name}
          booking={booking}
          paid={actualPnl && actualPnl.invoice_count > 0 ? actualPnl.total_paid : null}
          currency={itinerary.currency || 'EUR'}
          onClose={() => setShowCancel(false)}
          onCancelled={(_reason, invoiceProblems) => {
            setShowCancel(false)
            setItinerary(prev => (prev ? { ...prev, status: 'cancelled' } : prev))
            setExpenseRefreshTrigger(n => n + 1)
            checkExistingInvoice()
            if (invoiceProblems.length > 0) showToast('error', t('Trip cancelled, but {problems}', { problems: invoiceProblems.join('; ') }))
            else showToast('success', t('Trip cancelled'))
          }}
        />
      )}

      {/* What needs attention — only when something does. */}
      {attention.length > 0 && (
        <div className="container mx-auto px-4 pt-3">
          <div className="bg-white border border-amber-200 rounded-md divide-y divide-amber-100">
            {attention.map((a, i) => (
              <div key={i} className={`flex items-start justify-between gap-3 px-3 py-2 text-sm ${a.severity === 'warning' ? 'text-amber-900' : 'text-gray-700'}`}>
                <span className="flex items-start gap-2">
                  {a.severity === 'warning' ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" /> : <Info className="w-4 h-4 mt-0.5 shrink-0 text-gray-500" />}
                  {a.message}
                </span>
                {a.action && (
                  <button type="button" onClick={() => runAttention(a.action!.kind, a.action!.day)} className="shrink-0 text-xs font-medium underline hover:no-underline">
                    {t(a.action.label)}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Success Messages */}
      {sendSuccess && (
        <div className="container mx-auto px-4 pt-3">
          <div className="bg-green-50 border border-green-200 p-3 rounded-md">
            <p className="text-sm text-green-700 font-medium">{t(sendSuccess)}</p>
          </div>
        </div>
      )}

      {commissionResult && (
        <div className="container mx-auto px-4 pt-3">
          <div className="bg-primary-50 border border-primary-200 p-3 rounded-md">
            <p className="text-sm text-primary-700 font-medium">{commissionResult}</p>
          </div>
        </div>
      )}

      {/* Send Modal */}
      {showSendModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-5 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">{t('Send Quote to Client')}</h3>
            <p className="text-sm text-gray-600 mb-4">
              {t("Choose how you'd like to send the itinerary to")} <strong>{itinerary.client_name}</strong>
            </p>
            <div className="mb-4">
              <HotelNamesToggle itineraryId={itinerary.id} />
            </div>
            <div className="mb-4">{languageCard}</div>

            <div className="space-y-2">
              <button
                onClick={handleSendWhatsApp}
                disabled={!itinerary.client_phone}
                className={`w-full py-3 rounded-md font-medium flex items-center justify-center gap-2 transition-all text-sm ${
                  itinerary.client_phone
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                <Smartphone className="w-5 h-5" />
                <div className="text-left">
                  <div>{t('Send via WhatsApp')}</div>
                  {itinerary.client_phone && (
                    <div className="text-xs opacity-80">{itinerary.client_phone}</div>
                  )}
                </div>
              </button>

              <button
                onClick={handleSendEmail}
                disabled={!itinerary.client_email || sendingEmail}
                className={`w-full py-3 rounded-md font-medium flex items-center justify-center gap-2 transition-all text-sm ${
                  itinerary.client_email && !sendingEmail
                    ? 'bg-primary-600 text-white hover:bg-primary-700'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                {sendingEmail ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>{t('Sending Email...')}</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-5 h-5" />
                    <div className="text-left">
                      <div>{t('Send via Email')}</div>
                      {itinerary.client_email && (
                        <div className="text-xs opacity-80">{itinerary.client_email}</div>
                      )}
                    </div>
                  </>
                )}
              </button>
            </div>

            <button
              onClick={() => setShowSendModal(false)}
              className="w-full mt-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium"
            >
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      <PDFPreviewModal
        pdfBlob={pdfPreviewBlob}
        filename={`${itinerary.itinerary_code}${itinerary.client_name ? `_${itinerary.client_name.replace(/\s+/g, '_')}` : ''}.pdf`}
        isOpen={showPdfPreview}
        onClose={() => { setShowPdfPreview(false); setPdfPreviewBlob(null) }}
        onSendEmail={() => { setShowPdfPreview(false); setShowSendModal(true) }}
        title={t('Itinerary PDF Preview')}
        showBreakdown={pdfShowBreakdown}
        onToggleBreakdown={handleToggleBreakdown}
      />

      <div className="container mx-auto px-4 py-4">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-4">
          {/* RIGHT PANEL — who, how much, whose. Above the tabs on a narrow screen. */}
          {/* Pinned under the header, and scrolls on its own when taller than the
              screen — otherwise the last cards (Tasks) sit below the fold until
              the very end of the page. */}
          <aside className="lg:order-2 space-y-3 mb-4 lg:mb-0 lg:sticky lg:top-44 lg:self-start lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto lg:-mx-1 lg:px-1 lg:pb-1">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <p className="text-xs text-gray-500 mb-1">{t('Client')}</p>
              <p className="text-sm font-semibold text-gray-900">{itinerary.client_name || t('No client')}</p>
              {itinerary.client_email && (
                <a href={`mailto:${itinerary.client_email}`} className="block text-xs text-primary-600 hover:underline truncate">{itinerary.client_email}</a>
              )}
              {itinerary.client_phone && <p className="text-xs text-gray-600">{itinerary.client_phone}</p>}
              {(itinerary.client_phone || itinerary.client_email) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {/* Sent from the connected Gmail, so it lands in the inbox and the client's history. */}
                  {itinerary.client_email && user?.id && (
                    <button type="button" onClick={() => setShowEmail(true)} className="px-2 py-1 text-xs font-medium rounded-md border border-blue-300 text-blue-700 hover:bg-blue-50">
                      {t('Email')}
                    </button>
                  )}
                  {itinerary.client_phone && <a
                    href={`https://wa.me/${formatPhoneForWhatsApp(itinerary.client_phone, tenant?.operating_country)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 text-xs font-medium rounded-md border border-green-300 text-green-700 hover:bg-green-50"
                  >
                    WhatsApp
                  </a>}
                  <button type="button" onClick={() => selectTab('messages')} className="px-2 py-1 text-xs font-medium rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50">
                    {t('Messages')}
                  </button>
                </div>
              )}
              {!showLanguage && (
                <button type="button" onClick={() => setShowLanguage(true)} className="mt-2 text-xs text-primary-600 hover:underline">{t('Customer language')}</button>
              )}
            </div>
            {showLanguage && languageCard}

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">{t('Price')}</p>
                <span className={`inline-block px-2 py-0.5 rounded border text-xs font-medium ${getStatusBadge(itinerary.status)}`}>
                  {t(serviceTypeLabel(itinerary.status), undefined, 'trip')}
                </span>
              </div>
              <p className="text-xl font-bold text-gray-900">{total(effectiveTotalCost, itinerary.currency)}</p>
              <p className="text-xs text-gray-500">{tn(itinerary.total_days, { one: '{count} day', other: '{count} days' })} · {tn(itinerary.num_adults + (itinerary.num_children || 0), { one: '{count} traveller', other: '{count} travellers' })}</p>
              {/* Re-priced after its invoice was raised: said here, and put right on one press. */}
              <TripPriceNotice compact itineraryId={itinerary.id} refreshKey={`${effectiveTotalCost}|${expenseRefreshTrigger}`}
                onUpdated={() => { setInvoiceUpdates(n => n + 1); setExpenseRefreshTrigger(n => n + 1); checkExistingInvoice() }} />
              {actualPnl && (
                <dl className="pt-2 mt-2 border-t border-gray-100 text-xs grid grid-cols-2 gap-y-1">
                  {actualPnl.invoice_count === 0 ? (
                    <><dt className="text-gray-500">{t('Invoice')}</dt><dd className="text-right text-gray-700">{t('none yet')}</dd></>
                  ) : (
                    <>
                      <dt className="text-gray-500">{t('Paid')}</dt>
                      <dd className="text-right text-gray-900">{total(actualPnl.total_paid, itinerary.currency)}</dd>
                      <dt className="text-gray-500">{t('Balance due')}</dt>
                      <dd className={`text-right font-medium ${actualPnl.total_revenue - actualPnl.total_paid > 0.005 ? 'text-amber-700' : 'text-green-700'}`}>
                        {total(Math.max(0, actualPnl.total_revenue - actualPnl.total_paid), itinerary.currency)}
                      </dd>
                    </>
                  )}
                  <dt className="text-gray-500">{t('Costs recorded')}</dt>
                  <dd className="text-right text-gray-900">{total(actualPnl.total_expenses, itinerary.currency)}</dd>
                  {actualPnl.invoice_count > 0 && (
                    <>
                      <dt className="text-gray-500">{t('Profit so far')}</dt>
                      <dd className="text-right font-medium text-gray-900">{total(actualPnl.gross_profit, itinerary.currency)}</dd>
                    </>
                  )}
                </dl>
              )}
              <button type="button" onClick={() => selectTab('finance')} className="text-xs text-primary-600 hover:underline">{t('Open finance')}</button>
            </div>

            <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <AssigneeSelect
                value={itinerary.assigned_to}
                endpoint={`/api/itineraries/${itinerary.id}`}
                method="PUT"
                onSaved={(assigneeId) =>
                  setItinerary(prev => (prev ? { ...prev, assigned_to: assigneeId } : prev))
                }
              />
              {(() => {
                // "Created via Pricing Grid | B2C | 2 pax" is the system's, not a note.
                const { source, note } = splitSystemNote(itinerary.notes)
                return (
                  <>
                    {note && (
                      <div className="mt-3 pt-3 border-t border-gray-100">
                        <p className="text-xs text-gray-500 mb-1">{t('Notes')}</p>
                        <p className="text-sm text-gray-700 whitespace-pre-line">{note}</p>
                      </div>
                    )}
                    {source && <p className="mt-3 text-xs text-gray-400">{t('Source:')} {source}</p>}
                  </>
                )
              })()}
            </div>

            {/* The trip's operations tasks — the old header's Tasks button,
                now with the tasks themselves. */}
            <TripTasksCard itineraryId={itinerary.id} openSignal={tasksSignal} today={facts.today} />
          </aside>

          <div className="lg:order-1 min-w-0 space-y-4">
            {/* TABS — the itinerary, running it, the money, the messages. */}
            <nav className="flex gap-1 border-b border-gray-200 overflow-x-auto" aria-label={t('Itinerary sections')}>
              {TABS.map(section => (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => selectTab(section.key)}
                  aria-current={tab === section.key ? 'page' : undefined}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
                    tab === section.key ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {t(section.label)}
                </button>
              ))}
            </nav>

            {tab === 'itinerary' && (
              <div className="space-y-4">
        <ItineraryMap days={mapDays} cities={mapCities} pins={mapPins} taps={mapTaps.map(tap => ({ lat: tap.lat, lng: tap.lng, label: [language === 'en' ? tap.kind.replace(/_/g, ' ') : t(eventLabel(tap.kind), undefined, 'trip'), tap.who, moment(tap.at)].filter(Boolean).join(' · ') }))} words={mapLabels(t)} title={t('Route map')} />
        {/* DAY CONTROLS */}
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('Daily Itinerary')}</h2>
            {/* How costs are kept: a setting, not a card. Manual lets a cost
                below be typed over. */}
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              {costMode === 'auto' ? <Calculator className="w-3.5 h-3.5" /> : <Settings className="w-3.5 h-3.5 text-amber-600" />}
              {t('Costs:')} {costMode === 'auto' ? t('automatic, from your rates') : t('manual — click a cost below to change it')}
              {' · '}
              <button type="button" onClick={handleToggleCostMode} disabled={savingCostMode} className="text-primary-600 hover:underline disabled:opacity-50">
                {costMode === 'auto' ? t('switch to manual') : t('switch to automatic')}
              </button>
              {costModeChanged && <span className="text-green-600 flex items-center gap-0.5"><Check className="w-3 h-3" />{t('Saved')}</span>}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={expandAll} className="px-3 py-1.5 text-xs bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors">{t('Expand All')}</button>
            <button onClick={collapseAll} className="px-3 py-1.5 text-xs border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors">{t('Collapse All')}</button>
          </div>
        </div>

        {/* DAYS LIST */}
        <div className="space-y-3">
          {days.map((day) => (
            <div key={day.id} id={`day-${day.day_number}`} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden scroll-mt-40">
              <button onClick={() => toggleDay(day.day_number)} className="w-full px-4 py-3 bg-gray-50 flex items-center justify-between hover:bg-gray-100 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-primary-600 text-white rounded-md flex items-center justify-center font-semibold text-sm">{day.day_number}</div>
                  <div className="text-left">
                    <h3 className="text-sm font-semibold text-gray-900">{day.title || t('Day {n}', { n: day.day_number })}</h3>
                    <p className="text-xs text-gray-500">{shortDay(day.date)}{day.city && ` • ${day.city}`}</p>
                    <ResourceChips items={dayResources(coverage, day.day_number)} />
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {day.services.length > 0 && <span className="text-xs text-gray-500 whitespace-nowrap">{total(dayTotal(day), itinerary.currency)}</span>}
                  {expandedDays.has(day.day_number) ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                </div>
              </button>
              {expandedDays.has(day.day_number) && (
                <div className="p-4">
                  {day.description && <div className="mb-4"><p className="text-sm text-gray-700 whitespace-pre-line">{day.description}</p></div>}
                  {dayResources(coverage, day.day_number).some(r => r.state === 'missing') && (
                    <p className="mb-4 text-xs text-amber-800 bg-amber-50 border border-dashed border-amber-300 rounded px-2 py-1.5 flex items-center justify-between gap-2">
                      <span>{t('{list} still to assign for this day.', { list: dayResources(coverage, day.day_number).filter(r => r.state === 'missing').map(r => t(r.label)).join(', ') })}</span>
                      <button type="button" onClick={() => runAttention('assign_resources')} className="shrink-0 font-medium underline hover:no-underline">{t('Assign')}</button>
                    </p>
                  )}
                  {/* The day's services as a table — Service · Type · Qty · Cost, with
                      the day's subtotal. A night whose hotel or ship has left Rates
                      says so on its own row. */}
                  {day.services && day.services.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-xs text-gray-500 border-b border-gray-200">
                            <th className="text-left font-medium py-1.5 pr-2">{t('Service')}</th>
                            <th className="text-left font-medium py-1.5 px-2 hidden sm:table-cell">{t('Type')}</th>
                            <th className="text-right font-medium py-1.5 px-2">{t('Qty')}</th>
                            <th className="text-right font-medium py-1.5 pl-2">{t('Cost')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {byServiceKind(day.services).map((service) => {
                            const rate = service.property_rate_status
                            const stale = rate === 'not_on_file' || rate === 'switched_off'
                            return (
                              <tr key={service.id} className={stale ? 'bg-amber-50' : ''}>
                                <td className="py-2 pr-2 align-top">
                                  <div className="flex items-start gap-1.5">
                                    <span className="leading-5 pt-0.5">{getServiceIcon(service.service_type)}</span>
                                    <div className="min-w-0">
                                      <p className="font-medium text-gray-900">{serviceLabel(service.service_name)}</p>
                                      <p className="text-xs text-gray-500 sm:hidden">{t(serviceTypeLabel(service.service_type))}</p>
                                      {service.notes && <p className="text-xs text-gray-600 mt-0.5">{service.notes}</p>}
                                      {stale && (
                                        <p className="mt-1 inline-block text-xs text-amber-800 bg-amber-100 border border-amber-200 rounded px-1.5 py-0.5" data-testid="overnight-stale">
                                          <AlertTriangle className="inline w-3.5 h-3.5 -mt-0.5 mr-1" />{rate === 'switched_off'
                                            ? t('Switched off in your rates — this night can no longer be re-priced or booked from it. Switch it back on in Rates, or choose another.')
                                            : t('No longer in your rates — it was removed after this itinerary was priced. Check the night before confirming it.')}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2 px-2 align-top text-xs text-gray-600 hidden sm:table-cell">{t(serviceTypeLabel(service.service_type))}</td>
                                <td className="py-2 px-2 align-top text-right text-gray-700">{service.quantity}</td>
                                <td className="py-2 pl-2 align-top text-right whitespace-nowrap">
                                  {costMode === 'manual' && editingServiceId === service.id ? (
                                    <div className="flex items-center justify-end gap-1">
                                      <input type="number" value={editedCost} onChange={(e) => setEditedCost(e.target.value)} className="w-20 px-2 py-1 text-sm font-semibold text-right border border-primary-300 rounded focus:ring-2 focus:ring-primary-500 focus:border-transparent" autoFocus onKeyDown={(e) => { if (e.key === 'Enter') handleSaveServiceCost(service.id, day.id); if (e.key === 'Escape') handleCancelEditCost() }} />
                                      <button onClick={() => handleSaveServiceCost(service.id, day.id)} disabled={savingServiceCost} className="p-1 text-green-600 hover:bg-green-50 rounded"><Check className="w-4 h-4" /></button>
                                      <button onClick={handleCancelEditCost} className="p-1 text-gray-400 hover:bg-gray-100 rounded"><X className="w-4 h-4" /></button>
                                    </div>
                                  ) : (
                                    <button onClick={() => handleStartEditCost(service)} disabled={costMode !== 'manual'} className={`font-semibold ${costMode === 'manual' ? 'text-amber-700 hover:text-amber-800 cursor-pointer underline decoration-dashed underline-offset-2' : 'text-gray-900 cursor-default'}`} title={costMode === 'manual' ? t('Click to edit') : t('Switch to Manual mode to edit')}>
                                      {total(service.total_cost, itinerary.currency)}
                                    </button>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>

                      </table>
                      <div className="mt-1 pt-2 border-t border-gray-200 flex items-center justify-between gap-2 text-sm">
                        <Link href={`/itineraries/${itinerary.id}/edit?addService=${day.id}`} className="text-xs text-primary-600 hover:underline">{t('+ Add service')}</Link>
                        <span className="text-gray-500 text-xs">{t('Day total')} <span className="ml-1 text-sm font-semibold text-gray-900">{total(dayTotal(day), itinerary.currency)}</span></span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-6 text-gray-500">
                      <p className="text-sm">{t('No services added yet')}</p>
                      <Link href={`/itineraries/${itinerary.id}/edit?addService=${day.id}`} className="mt-1 inline-block text-xs text-primary-600 hover:underline">{t('+ Add service')}</Link>
                    </div>
                  )}
                  {/* The hotel or ship, not just the city: the property is on the
                      day's accommodation line (lib/itineraries/overnight-property). */}
                  {(() => {
                    const property = overnightProperty(day.services as never)
                    const stay = overnightLabel(property, day.overnight_city)
                    return stay ? (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <p className="text-xs text-gray-600"><Moon className="inline w-3.5 h-3.5 -mt-0.5 mr-1 text-gray-500" />{t('Overnight in')} <span className="font-medium">{stay}</span></p>
                      </div>
                    ) : null
                  })()}
                </div>
              )}
            </div>
          ))}
        </div>

        {days.length === 0 && <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8 text-center"><p className="text-sm text-gray-500">{t('No days planned yet')}</p></div>}
              </div>
            )}

            {tab === 'operations' && (
              <div className="space-y-4">
        {/* Resources: the assignments below are the one source. The summary
            banner that sat here read an older single-guide field, so it could
            say "guide needed" beside a confirmed guide. */}
        <CoverageGrid rows={coverage} days={days.map(d => ({ day: d.day_number, date: d.date, city: d.city }))} />
        <div id="resource-assignment">
          <ResourceAssignmentV2
            itineraryId={itinerary.id} startDate={itinerary.start_date} endDate={itinerary.end_date} numTravelers={itinerary.num_adults + (itinerary.num_children || 0)} clientName={itinerary.client_name} tripName={itinerary.trip_name}
            types={coverage.map(r => r.type)}
            onUpdate={() => { setAssignmentsVersion(v => v + 1); fetchItinerary() }}
          />
        </div>

        {/* Trip timeline — the execution layer's checkpoint log, office view */}
        <div id="trip-timeline">
          <TripTimeline
            itineraryId={itinerary.id}
            startDate={itinerary.start_date}
            endDate={itinerary.end_date}
            today={facts.today}
            people={(assignments ?? [])
              .filter(a => a.id && String(a.status ?? '').toLowerCase() !== 'cancelled')
              .map(a => ({ id: a.id!, label: `${t(COVERAGE_LABELS[a.resource_type as CoverageType] ?? a.resource_type)}: ${a.resource_name ?? ''}`.trim() }))}
          />
        </div>

              </div>
            )}

            {tab === 'finance' && (
              <div className="space-y-6">
        {/* INVOICES & PAYMENTS — what was billed, what came in, and Record payment here. */}
        <InvoicesPayments
          key={`${itinerary.status === 'cancelled' ? 'cancelled' : 'live'}-${invoiceUpdates}`}
          itineraryId={itinerary.id}
          tripCancelled={itinerary.status === 'cancelled'}
          today={facts.today}
          onCreateInvoice={handleGenerateInvoice}
          creatingInvoice={generatingInvoice}
          openSignal={paymentSignal}
          onOpened={clearPaymentSignal}
          onChanged={() => { setExpenseRefreshTrigger(n => n + 1); checkExistingInvoice() }}
        />

        {/* PROFIT & LOSS */}
        {days.length > 0 && <ItineraryPL itineraryId={itinerary.id} totalCost={effectiveTotalCost} currency={itinerary.currency} marginPercent={marginPercent} days={days} actual={actualPnl} />}

        {/* EXTRA EXPENSES */}
        <ItineraryExpenses
          itineraryId={itinerary.id}
          currency={itinerary.currency || 'EUR'}
          refreshTrigger={expenseRefreshTrigger}
        />

        {/* COMMISSIONS — earned and owed, as the P&L counts them. */}
        <TripCommissions
          itineraryId={itinerary.id}
          currency={itinerary.currency || 'EUR'}
          refreshSignal={expenseRefreshTrigger}
          onGenerate={handleGenerateCommissions}
          generating={generatingCommissions}
        />

              </div>
            )}

            {tab === 'messages' && (
              <div className="space-y-4">
        {/* WHATSAPP — the client's messages: where the payment stands, then
            the templates as one row of small buttons. */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">{t('WhatsApp to')} {itinerary.client_name || t('the client')}</h3>
              <p className="text-xs text-gray-500">{itinerary.client_phone || t('No phone number')}{itinerary.status === 'sent' && ` · ${t('Quote sent')}`}</p>
            </div>
            {/* Where the payment stands, before reminding or thanking anyone for it. */}
            {actualPnl && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                {actualPnl.invoice_count === 0 ? (
                  <span className="text-gray-600">{t('No invoice yet')}</span>
                ) : (
                  <>
                    <span className="text-gray-600">{t('Invoiced')} <span className="font-semibold text-gray-900">{total(actualPnl.total_revenue, itinerary.currency)}</span></span>
                    <span className="text-gray-600">{t('Paid')} <span className="font-semibold text-gray-900">{total(actualPnl.total_paid, itinerary.currency)}</span></span>
                    {actualPnl.total_revenue - actualPnl.total_paid > 0.005 ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">{t('Balance due')} {total(actualPnl.total_revenue - actualPnl.total_paid, itinerary.currency)}</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-medium">{t('Paid in full')}</span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          {!itinerary.client_phone ? (
            <p className="mt-3 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">{t("Add the client's phone number (Edit itinerary) to send WhatsApp messages.")}</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-start gap-2">
              {itinerary.status === 'draft' && <WhatsAppButton variant="quiet" itineraryId={itinerary.id} type="status" status="confirmed" onSuccess={() => { setSendSuccess(msg('Booking confirmation sent!')); setTimeout(() => setSendSuccess(null), 5000); fetchItinerary() }} />}
              {itinerary.status !== 'completed' && <WhatsAppButton variant="quiet" itineraryId={itinerary.id} type="status" status="pending_payment" onSuccess={() => { setSendSuccess(msg('Payment reminder sent!')); setTimeout(() => setSendSuccess(null), 5000) }} />}
              <WhatsAppButton variant="quiet" itineraryId={itinerary.id} type="status" status="paid" onSuccess={() => { setSendSuccess(msg('Payment confirmation sent!')); setTimeout(() => setSendSuccess(null), 5000); fetchItinerary() }} />
              {days.length > 0 && itinerary.status !== 'cancelled' && (
                <button type="button" onClick={() => setShowPickup(true)} className="px-3 py-1.5 border border-gray-300 bg-white text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium flex items-center gap-1.5">
                  <Send className="w-4 h-4" /> {t('Pickup details')}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Traveller chat — office side of the share-page thread (mig 291) */}
        <TravellerChat itineraryId={itinerary.id} />

              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/** A day's guide, vehicle, driver… as chips: who is assigned, or dashed amber when still needed. */
function ResourceChips({ items }: { items: DayResource[] }) {
  const { t, language } = useI18n()
  if (items.length === 0) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {items.map(r =>
        r.state === 'assigned' ? (
          <span key={r.type} className="inline-flex max-w-[14rem] items-center rounded border border-green-200 bg-green-50 px-1.5 py-0.5 text-xs text-green-800" title={`${t(r.label)}: ${r.names.join(', ')}`}>
            <span className="truncate">{t(r.label)}: {r.names.join(', ')}</span>
          </span>
        ) : (
          <span key={r.type} className="inline-flex items-center rounded border border-dashed border-amber-400 bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800" title={t('No {what} assigned for this day', { what: language === 'en' ? r.label.toLowerCase() : t(r.label) })}>
            {t('{what} needed', { what: t(r.label) })}
          </span>
        ),
      )}
    </span>
  )
}
