'use client'

import { msg } from '@/lib/i18n/core'
import { Fragment, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { withReturnTo, safeReturnPath, FROM_PARAM } from '@/lib/nav/return-to'
import { BackLink } from '@/components/nav/TripNav'
import { 
  FileText, Send, Eye, Trash2, Pencil,
  Hotel, Car, Ship, MapPin, Users, CheckCircle,
  Clock, RotateCcw, AlertTriangle
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import { refreshDrafts, type RefreshedDrafts } from '@/lib/documents/refresh-drafts'
import type { CoverageWarning } from '@/lib/documents/plan-supplier-documents'
import { useDocumentWords } from '@/components/documents/useDocumentWords'

interface SupplierDocument {
  id: string
  document_type: string
  document_number: string
  supplier_name: string
  client_name: string
  num_adults: number
  num_children: number
  city: string
  service_date: string | null
  check_in: string | null
  check_out: string | null
  currency: string
  total_cost: number
  status: string
  created_at: string
  itinerary?: {
    id: string
    itinerary_code: string
    trip_name?: string | null
    client_name?: string | null
  } | null
}

interface Stats {
  total: number
  draft: number
  sent: number
  confirmed: number
  completed: number
  by_type: Record<string, number>
}

const DOCUMENT_TYPES = [
  { value: 'hotel_voucher', label: msg('Hotel Voucher'), icon: Hotel, color: 'bg-blue-100 text-blue-700' },
  { value: 'service_order', label: msg('Service Order'), icon: FileText, color: 'bg-primary-100 text-primary-700' },
  { value: 'transport_voucher', label: msg('Transport Voucher'), icon: Car, color: 'bg-amber-100 text-amber-700' },
  { value: 'guide_assignment', label: msg('Guide Assignment'), icon: Users, color: 'bg-primary-100 text-primary-700' },
  { value: 'cruise_voucher', label: msg('Cruise Voucher'), icon: Ship, color: 'bg-primary-100 text-primary-700' }
]

const STATUS_OPTIONS = [
  { value: 'draft', label: msg('Draft'), color: 'bg-gray-100 text-gray-700' },
  { value: 'sent', label: msg('Sent'), color: 'bg-blue-100 text-blue-700' },
  { value: 'confirmed', label: msg('Confirmed'), color: 'bg-green-100 text-green-700' },
  { value: 'completed', label: msg('Completed'), color: 'bg-primary-100 text-primary-700' },
  { value: 'cancelled', label: msg('Cancelled'), color: 'bg-red-100 text-red-700' }
]

export default function SupplierDocumentsPage() {
  const { t, tn, sum, refreshed: refreshedText, gap } = useDocumentWords()
  const dialog = useConfirmDialog()
  const [documents, setDocuments] = useState<SupplierDocument[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [mounted, setMounted] = useState(false)
  // One itinerary's documents. Generating documents from an itinerary links
  // here with ?itineraryId=…, which this page used to ignore — so it showed
  // every document from every trip (reported 2026-10-06). Read off window,
  // as app/team-members does, so the page needs no Suspense boundary.
  const [itineraryFilter, setItineraryFilter] = useState<string | null>(null)
  // Where this list was opened from (a trip, its booking): ?from=, kept through
  // the list's own links so back from a document, then back again, gets there.
  const [returnTo, setReturnTo] = useState<string | null>(null)
  // The trip's services that are on no document yet. The documents are a
  // snapshot of the trip when Generate ran; a trip saved again afterwards
  // (the Pricing Grid rewrites every line) left services with no document and
  // nothing here to say so (live ITN-S-2026-8987).
  const [missing, setMissing] = useState<Array<{ document_type: string; supplier_name: string; lines: number }>>([])
  const [generatingMissing, setGeneratingMissing] = useState(false)
  // Documents holding lines the trip no longer has (removed, renamed or moved
  // to another day since Generate). They were left as they were, silently.
  const [stale, setStale] = useState<Array<{ id: string; document_number: string | null; supplier_name: string | null; gone: number }>>([])
  // Drafts Generate made, untouched since, that Sync would bring in step or
  // retire (no longer needed). Theirs to change, so one button does it.
  type DocRef = { id: string; document_number: string | null; supplier_name: string | null }
  const [outdated, setOutdated] = useState<DocRef[]>([])
  // Untouched drafts are brought in step once per trip opened (lib/documents/refresh-drafts).
  const refreshedFor = useRef<string | null>(null)
  const [refreshed, setRefreshed] = useState<RefreshedDrafts | null>(null)
  const [retire, setRetire] = useState<DocRef[]>([])
  // Edited or sent documents whose amount the booking has changed since (a
  // confirmed cost entered on the booking): never changed, said.
  type Money = { currency: string; total: number }
  const [priceChanged, setPriceChanged] = useState<Array<{ id: string; document_number: string | null; was: Money; now: Money }>>([])
  // What no document can show: nights with no hotel, sightseeing with no
  // vehicle — and the lines that go on no document on purpose, and why.
  const [coverage, setCoverage] = useState<CoverageWarning[]>([])
  const [excluded, setExcluded] = useState<Array<{ day_number: number; service_name: string; reason: string }>>([])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setItineraryFilter(params.get('itineraryId'))
    setReturnTo(safeReturnPath(params.get(FROM_PARAM)))
    // The documents hub's cards link here with ?type=…; only a known type filters.
    const type = params.get('type')
    if (type && DOCUMENT_TYPES.some(d => d.value === type)) setTypeFilter(type)
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted) {
      fetchDocuments()
    }
  }, [mounted, typeFilter, statusFilter, itineraryFilter])

  const fetchMissing = async (id: string | null) => {
    const list = (v: unknown) => (Array.isArray(v) ? v : [])
    const apply = (result: Record<string, unknown> | null) => {
      setMissing(list(result?.missing))
      setStale(list(result?.stale))
      setOutdated(list(result?.outdated))
      setRetire(list(result?.retire))
      setPriceChanged(list(result?.priceChanged))
      setCoverage(list(result?.coverage))
      setExcluded(list(result?.excluded))
    }
    if (!id) { apply(null); return }
    try {
      const response = await fetch(`/api/itineraries/${encodeURIComponent(id)}/generate-documents`)
      const result = response.ok ? await response.json() : null
      if (list(result?.outdated).length > 0 && refreshedFor.current !== id) {
        refreshedFor.current = id
        const done = await refreshDrafts(id)
        if (done.updated > 0) {
          setRefreshed(done)
          fetchDocuments()
          return fetchMissing(id)
        }
      }
      apply(result)
    } catch {
      apply(null)
    }
  }

  useEffect(() => {
    if (mounted) fetchMissing(itineraryFilter)
  }, [mounted, itineraryFilter])

  const generateMissing = async () => {
    if (!itineraryFilter) return
    setGeneratingMissing(true)
    try {
      const response = await fetch(`/api/itineraries/${encodeURIComponent(itineraryFilter)}/generate-documents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.success) {
        await dialog.alert(t('Documents not synced'), t(result?.error || 'Could not bring the documents in step with the trip.'), 'warning')
      }
    } finally {
      setGeneratingMissing(false)
      fetchDocuments()
      fetchMissing(itineraryFilter)
    }
  }

  const listPath = (id: string | null) =>
    id ? `/documents/supplier?itineraryId=${encodeURIComponent(id)}` : '/documents/supplier'

  const showItinerary = (id: string | null) => {
    setItineraryFilter(id)
    window.history.replaceState(null, '', withReturnTo(listPath(id), returnTo))
  }

  // This list as it stands (trip filter and ?from=), for a document's back link.
  const listHref = withReturnTo(listPath(itineraryFilter), returnTo)
  const fromList = (href: string) => (listHref === '/documents/supplier' ? href : withReturnTo(href, listHref))

  const fetchDocuments = async () => {
    setLoading(true)
    setError(null)
    
    try {
      const params = new URLSearchParams()
      if (typeFilter) params.append('type', typeFilter)
      if (statusFilter) params.append('status', statusFilter)
      if (itineraryFilter) params.append('itineraryId', itineraryFilter)
      
      const response = await fetch(`/api/supplier-documents?${params}`)
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const result = await response.json()
      setDocuments(result.data || [])
      setStats(result.stats || null)
      
    } catch (err) {
      console.error('Error fetching documents:', err)
      setError(err instanceof Error ? err.message : msg('Failed to load documents'))
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateStatus = async (docId: string, newStatus: string) => {
    try {
      const response = await fetch(`/api/supplier-documents/${docId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      
      if (response.ok) {
        fetchDocuments()
        fetchMissing(itineraryFilter)
      } else {
        // A refusal (your role, a document gone) used to change nothing silently.
        const body = await response.json().catch(() => ({}))
        showToast('error', t(body.error || 'Could not change the status'))
      }
    } catch (error) {
      console.error('Error updating status:', error)
      showToast('error', t('Could not change the status'))
    }
  }

  const handleDelete = async (docId: string) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to delete this document?'), variant: 'danger', confirmText: t('Delete') }))) return
    
    try {
      const response = await fetch(`/api/supplier-documents/${docId}`, {
        method: 'DELETE'
      })
      
      if (response.ok) {
        fetchDocuments()
        fetchMissing(itineraryFilter)
      } else {
        const body = await response.json().catch(() => ({}))
        showToast('error', t(body.error || 'Could not delete the document'))
      }
    } catch (error) {
      console.error('Error deleting document:', error)
      showToast('error', t('Could not delete the document'))
    }
  }

  const getDocTypeConfig = (type: string) => {
    return DOCUMENT_TYPES.find(t => t.value === type) || DOCUMENT_TYPES[1]
  }

  const getStatusConfig = (status: string) => {
    return STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0]
  }

  const filteredDocuments = documents.filter(doc => {
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    return (
      doc.document_number?.toLowerCase().includes(search) ||
      doc.supplier_name?.toLowerCase().includes(search) ||
      doc.client_name?.toLowerCase().includes(search) ||
      doc.city?.toLowerCase().includes(search)
    )
  })

  // Every trip's documents together: groups in the order their newest
  // document appears (the list arrives newest first).
  const groups: Array<{ key: string; itinerary: SupplierDocument['itinerary']; docs: SupplierDocument[] }> = []
  for (const doc of filteredDocuments) {
    const key = doc.itinerary?.id ?? ''
    let g = groups.find(x => x.key === key)
    if (!g) {
      g = { key, itinerary: doc.itinerary ?? null, docs: [] }
      groups.push(g)
    }
    g.docs.push(doc)
  }
  const current = itineraryFilter ? groups[0]?.itinerary ?? null : null

  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {itineraryFilter ? (
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">
                  {current?.itinerary_code ? t('Documents for {trip}', { trip: current.itinerary_code }) : t('Documents for this itinerary')}
                </h1>
                <p className="text-sm text-gray-500">
                  {[current?.trip_name, current?.client_name].filter(Boolean).join(' · ') || t('Vouchers and service orders for this trip only')}
                </p>
              </div>
            ) : (
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">{t('Supplier Documents')}</h1>
                <p className="text-sm text-gray-500">{t('Vouchers, service orders, and supplier communications — grouped by itinerary')}</p>
              </div>
            )}
            {itineraryFilter ? (
              <div className="flex items-center gap-4">
                {/* Back to where it was opened from (the trip, or its booking). */}
                <BackLink fallbackHref={`/itineraries/${itineraryFilter}`} fallbackLabel={t('Itinerary')} />
                <button
                  type="button"
                  onClick={() => showItinerary(null)}
                  className="text-sm text-gray-600 hover:text-gray-900 font-medium"
                >
                  {t('Show all documents')}
                </button>
              </div>
            ) : (
              <BackLink fallbackHref="/documents" fallbackLabel={t('All Documents')} />
            )}
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6 space-y-6">
        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-sm text-red-700">{t(error)}</p>
            <button 
              onClick={fetchDocuments}
              className="mt-2 text-sm text-red-600 hover:text-red-800 font-medium"
            >
              {t('Try Again')}
            </button>
          </div>
        )}

        {/* What Sync would change: services no document carries yet, and
            Generate's own untouched drafts that are out of step or no
            longer needed. */}
        {itineraryFilter && refreshed && (
          <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-800">{refreshedText(refreshed)}</p>
        )}
        {itineraryFilter && (missing.length + outdated.length + retire.length) > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-amber-900">{t('The documents are not in step with the trip')}</p>
                {missing.length > 0 && (
                  <p className="text-sm text-amber-800">
                    <span className="font-medium">{t('To create:')}</span> {missing.map(m => m.supplier_name).join(' · ')}
                  </p>
                )}
                {outdated.length > 0 && (
                  <p className="text-sm text-amber-800">
                    <span className="font-medium">{t('To update:')}</span> {outdated.map(d => d.document_number || d.supplier_name).join(' · ')}
                  </p>
                )}
                {retire.length > 0 && (
                  <p className="text-sm text-amber-800">
                    <span className="font-medium">{t('No longer needed (kept as Cancelled):')}</span> {retire.map(d => d.document_number || d.supplier_name).join(' · ')}
                  </p>
                )}
                <p className="text-xs text-amber-700">
                  {t('Sync only changes drafts it made that nobody has edited. Documents edited or sent are never changed.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={generateMissing}
              disabled={generatingMissing}
              className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap"
            >
              {generatingMissing ? t('Syncing…') : t('Sync documents')}
            </button>
          </div>
        )}

        {/* Nights and days that look unplanned: no line, no voucher. */}
        {itineraryFilter && coverage.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-900">
                {coverage.length === 1 ? t('One gap in the trip no document can cover') : t('{count} gaps in the trip no document can cover', { count: coverage.length })}
              </p>
              <ul className="text-sm text-amber-800 mt-1 space-y-0.5 list-disc pl-5">
                {coverage.map((w, i) => <li key={`${w.kind}-${w.dayNumber ?? i}`}>{gap(w)}</li>)}
              </ul>
              <p className="text-xs text-amber-700 mt-1">{t('Add the missing service to the trip, then sync the documents.')}</p>
            </div>
          </div>
        )}

        {/* Lines that go on no document, on purpose. */}
        {itineraryFilter && excluded.length > 0 && (
          <details className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 text-sm text-gray-700">
            <summary className="cursor-pointer font-medium">
              {excluded.length === 1 ? t('One line goes on no document') : t('{count} lines go on no document', { count: excluded.length })}
            </summary>
            <ul className="mt-2 space-y-0.5">
              {excluded.map((l, i) => (
                <li key={`${l.day_number}-${i}`}>{t('Day {n}', { n: l.day_number })} · {l.service_name} — {t(l.reason)}</li>
              ))}
            </ul>
          </details>
        )}

        {/* Documents the trip has changed under. */}
        {itineraryFilter && stale.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-900">
                {stale.length === 1 ? t('One document no longer matches the trip') : t('{count} documents no longer match the trip', { count: stale.length })}
              </p>
              <ul className="text-sm text-amber-800 mt-1 space-y-0.5">
                {stale.map(d => (
                  <li key={d.id}>
                    <Link href={fromList(`/documents/supplier/${d.id}`)} className="font-medium underline hover:text-amber-900">
                      {d.document_number || d.supplier_name}
                    </Link>
                    {' '}· {d.supplier_name} — {tn(d.gone, { one: '{count} line no longer on the trip', other: '{count} lines no longer on the trip' })}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-amber-700 mt-1">
                {t('The trip changed after these were edited or sent, so Sync leaves them alone. Edit them, or cancel them and sync again; tell the supplier if one was already sent.')}
              </p>
            </div>
          </div>
        )}

        {/* Edited or sent documents whose price the booking changed. */}
        {itineraryFilter && priceChanged.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-900">
                {priceChanged.length === 1 ? t('One document has an old price') : t('{count} documents have an old price', { count: priceChanged.length })}
              </p>
              <ul className="text-sm text-amber-800 mt-1 space-y-0.5">
                {priceChanged.map(d => (
                  <li key={d.id}>
                    <Link href={fromList(`/documents/supplier/${d.id}`)} className="font-medium underline hover:text-amber-900">
                      {d.document_number || t('Document')}
                    </Link>
                    {' '}{t('says {was}; the trip and its booking now say {now}', { was: sum(d.was), now: sum(d.now) })}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-amber-700 mt-1">
                {t('These were edited or sent, so they are not changed by themselves. Edit the amount, then send it again if the supplier already has it.')}
              </p>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <FileText className="w-4 h-4 text-gray-500" />
              </div>
              <p className="text-xl font-bold text-gray-900">{stats.total}</p>
              <p className="text-xs text-gray-500">{t('Total Documents')}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="w-4 h-4 text-gray-500" />
              </div>
              <p className="text-xl font-bold text-gray-900">{stats.draft}</p>
              <p className="text-xs text-gray-500">{t('Draft', undefined, 'documents')}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Send className="w-4 h-4 text-blue-500" />
              </div>
              <p className="text-xl font-bold text-blue-600">{stats.sent}</p>
              <p className="text-xs text-gray-500">{t('Sent', undefined, 'documents')}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <CheckCircle className="w-4 h-4 text-green-500" />
              </div>
              <p className="text-xl font-bold text-green-600">{stats.confirmed}</p>
              <p className="text-xs text-gray-500">{t('Confirmed', undefined, 'documents')}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex items-center gap-1.5 mb-1">
                <CheckCircle className="w-4 h-4 text-primary-500" />
              </div>
              <p className="text-xl font-bold text-primary-600">{stats.completed}</p>
              <p className="text-xs text-gray-500">{t('Completed', undefined, 'documents')}</p>
            </div>
          </div>
        )}

        {/* Type Quick Filters */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTypeFilter('')}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              !typeFilter ? 'bg-primary-600 text-white' : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            {t('All Types')}
          </button>
          {DOCUMENT_TYPES.map(type => {
            const Icon = type.icon
            return (
              <button
                key={type.value}
                onClick={() => setTypeFilter(type.value)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  typeFilter === type.value 
                    ? 'bg-primary-600 text-white' 
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t(type.label)}
              </button>
            )
          })}
        </div>

        {/* Search */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder={t('Search by document #, supplier, client...')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-gray-200 rounded-lg"
            >
              <option value="">{t('All Status')}</option>
              {STATUS_OPTIONS.map(s => (
                <option key={s.value} value={s.value}>{t(s.label, undefined, 'document')}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Documents List */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="w-8 h-8 border-3 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              <p className="text-sm text-gray-500">{t('Loading documents...')}</p>
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-900">{t('No documents found')}</p>
              <p className="text-xs text-gray-500 mt-1">
                {itineraryFilter
                  ? t('This itinerary has no documents yet. Use Documents → Generate on the itinerary.')
                  : t('Generate documents from an itinerary to get started')}
              </p>
              <Link
                href="/itineraries"
                className="inline-block mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700"
              >
                {t('Go to Itineraries')}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">{t('Document')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">{t('Supplier')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">{t('Guest')}</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">{t('Status')}</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {groups.map((g) => (
                    <Fragment key={g.key || 'none'}>
                      {/* A heading per trip, unless the page already is one trip. */}
                      {!itineraryFilter && (
                        <tr className="bg-gray-50/70">
                          <td colSpan={5} className="px-4 py-2 border-t border-gray-200">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-gray-900">
                                {g.itinerary?.itinerary_code ?? t('Not linked to an itinerary')}
                                {(g.itinerary?.trip_name || g.itinerary?.client_name) && (
                                  <span className="font-normal text-gray-500">
                                    {' · '}{[g.itinerary?.trip_name, g.itinerary?.client_name].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                                <span className="ml-2 text-xs font-normal text-gray-400">
                                  {tn(g.docs.length, { one: '{count} document', other: '{count} documents' })}
                                </span>
                              </p>
                              {g.itinerary && (
                                <div className="flex items-center gap-3 text-xs font-medium">
                                  <button type="button" onClick={() => showItinerary(g.itinerary!.id)} className="text-primary-600 hover:text-primary-700">
                                    {t('Show only these')}
                                  </button>
                                  <Link href={`/itineraries/${g.itinerary.id}`} className="text-gray-500 hover:text-gray-700">
                                    {t('Open itinerary →')}
                                  </Link>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                      {g.docs.map((doc) => {
                        const typeConfig = getDocTypeConfig(doc.document_type)
                        const statusConfig = getStatusConfig(doc.status)
                        const TypeIcon = typeConfig.icon
                    
                        return (
                          <tr key={doc.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className={`p-1.5 rounded ${typeConfig.color}`}>
                                  <TypeIcon className="w-4 h-4" />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-gray-900">{doc.document_number}</p>
                                  <p className="text-xs text-gray-500">{t(typeConfig.label)}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-sm font-medium text-gray-900">{doc.supplier_name}</p>
                              {doc.city && <p className="text-xs text-gray-500">{doc.city}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-sm text-gray-900">{doc.client_name}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${statusConfig.color}`}>
                                {t(statusConfig.label, undefined, 'document')}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                {/* View */}
                                <Link
                                  // Back from the document returns to this list, still filtered to the trip.
                                  href={fromList(`/documents/supplier/${doc.id}`)}
                                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded"
                                  title={t('View')}
                                >
                                  <Eye className="w-4 h-4" />
                                </Link>
                            
                                {/* Edit - available for all statuses EXCEPT cancelled */}
                                {doc.status !== 'cancelled' && (
                                  <Link
                                    href={fromList(`/documents/supplier/${doc.id}/edit`)}
                                    className="p-1.5 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                                    title={t('Edit')}
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </Link>
                                )}
                            
                                {/* Mark as Sent - only for drafts */}
                                {doc.status === 'draft' && (
                                  <button
                                    onClick={() => handleUpdateStatus(doc.id, 'sent')}
                                    className="p-1.5 text-blue-500 hover:bg-blue-50 rounded"
                                    title={t('Mark as Sent', undefined, 'document')}
                                  >
                                    <Send className="w-4 h-4" />
                                  </button>
                                )}
                            
                                {/* Mark as Confirmed - only for sent */}
                                {doc.status === 'sent' && (
                                  <button
                                    onClick={() => handleUpdateStatus(doc.id, 'confirmed')}
                                    className="p-1.5 text-green-500 hover:bg-green-50 rounded"
                                    title={t('Mark as Confirmed')}
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </button>
                                )}
                            
                                {/* Mark as Completed - only for confirmed */}
                                {doc.status === 'confirmed' && (
                                  <button
                                    onClick={() => handleUpdateStatus(doc.id, 'completed')}
                                    className="p-1.5 text-primary-500 hover:bg-primary-50 rounded"
                                    title={t('Mark as Completed')}
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </button>
                                )}
                            
                                {/* Revert to Draft - for sent/confirmed/completed */}
                                {['sent', 'confirmed', 'completed'].includes(doc.status) && (
                                  <button
                                    onClick={() => handleUpdateStatus(doc.id, 'draft')}
                                    className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                                    title={t('Revert to Draft')}
                                  >
                                    <RotateCcw className="w-4 h-4" />
                                  </button>
                                )}
                            
                                {/* Delete */}
                                <button
                                  onClick={() => handleDelete(doc.id)}
                                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                                  title={t('Delete')}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}