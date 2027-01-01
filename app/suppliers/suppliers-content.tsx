'use client'
import LoadError from '@/components/LoadError'

import { useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import ReconcileCodes from '@/components/suppliers/ReconcileCodes'
import ToolbarMenu from '@/components/ToolbarMenu'

import { useState, useEffect, useRef } from 'react'
import { showToast } from '@/app/contexts/ToastContext'
import { todayLocal } from '@/lib/today'
import { useDismissOnOutside } from '@/lib/use-dismiss-on-outside'
import { useRouter, useSearchParams } from 'next/navigation'
import { 
  Plus, MoreHorizontal, Building2, Car, Compass, Ship, Ticket, Utensils, 
  ShoppingBag, MapPin, Users, Briefcase, X, Edit, Trash2, Eye, Loader2, AlertCircle,
  Phone, Mail, MessageCircle, Percent, LayoutGrid, List, Table2, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ArrowUpDown, Download, Upload, Plane,
  Star, Globe, DollarSign, FileText, Calendar, Check, TrainFront
} from 'lucide-react'
import SupplierPropertiesPanel from '@/components/SupplierPropertiesPanel'
import SupplierDocumentsPanel from '@/components/SupplierDocumentsPanel'
import SupplierPageLink from '@/components/SupplierPageLink'
import SupplierNetworkProfile, { SupplierProfileLine, useConnectedProfiles } from '@/components/SupplierNetworkProfile'
import SupplierSignInRequests, { SupplierSignInStatus } from '@/components/SupplierSignInRequests'
import { useRole } from '@/hooks/useRole'
import { propertyTypesForRoles } from '@/lib/supplier-properties'
import { SUPPLIER_CSV_HEADERS, supplierCsvSampleRow } from '@/lib/suppliers/csv-schema'
import { useVocabulary } from '@/hooks/useVocabulary'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'
import { severalOf, supplierRefusal, supplierStatus } from '@/components/suppliers/supplier-words'
import { VocabLabel } from '@/components/vocabulary'
import { citiesLabel, citiesOf } from '@/lib/suppliers/supplier-cities'
import { guideLanguageKey } from '@/lib/guides/guide-language'

// Types
interface Supplier {
  id: string
  name: string
  /** The portable code a rate sheet names this supplier by (SUP-####). */
  supplier_code?: string | null
  /** The PRIMARY role; `types` is the full list (migration 340). */
  type: string
  types?: string[] | null
  contact_name?: string
  contact_email?: string
  contact_phone?: string
  phone2?: string
  whatsapp?: string
  address?: string
  city?: string
  other_cities?: string[]
  works_all_cities?: boolean
  country?: string
  website?: string
  default_commission_rate?: number
  commission_type?: string
  payment_terms?: string
  status: 'active' | 'inactive' | 'pending'
  notes?: string
  // Type-specific fields
  languages?: string[]
  vehicle_types?: string[]
  star_rating?: string
  cuisine_types?: string[]
  routes?: string[]
  cabin_count?: number
  capacity?: number
  // Hierarchical fields
  parent_supplier?: { id: string; name: string } | null
  children_count?: number
  created_at: string
}

interface TransportRate {
  rate_currency?: string | null
  id: string
  service_code: string
  service_type: string
  vehicle_type: string
  city: string
  destination_city?: string
  base_rate_eur: number
  base_rate_non_eur: number
  capacity_min?: number
  capacity_max?: number
}

type ViewMode = 'grid' | 'table' | 'list'
type SortField = 'name' | 'type' | 'city' | 'status' | 'commission'
type SortDirection = 'asc' | 'desc'



const CUISINE_TYPES = [
  'Egyptian', 'Mediterranean', 'Italian', 'Middle Eastern', 'Asian',
  'International', 'Seafood', 'Vegetarian', 'Fine Dining', 'Lebanese'
]

const CRUISE_ROUTES = ['Luxor to Aswan', 'Aswan to Luxor', 'Round Trip', 'Esna to Aswan', 'Lake Nasser']

// Supplier type configuration
// Keyed by BEHAVIOUR — the built-in kind a supplier type behaves as. Labels
// come from the tenant's vocabulary (Settings → Your vocabulary); these are
// the fallbacks for rows whose type the vocabulary no longer lists.
const BEHAVIOR_CONFIG: Record<string, { icon: any; label: string; singular: string; color: string; borderColor: string }> = {
  hotel: { icon: Building2, label: msg('Hotels'), singular: msg('Hotel'), color: 'bg-blue-100 text-blue-700', borderColor: 'border-blue-200' },
  transport_company: { icon: Car, label: msg('Transport'), singular: msg('Transport Company'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  airline: { icon: Plane, label: msg('Airlines'), singular: msg('Airline'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  train_operator: { icon: TrainFront, label: msg('Trains'), singular: msg('Train Operator'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  driver: { icon: Car, label: msg('Drivers'), singular: msg('Driver'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  guide: { icon: Compass, label: msg('Guides'), singular: msg('Guide'), color: 'bg-green-100 text-green-700', borderColor: 'border-green-200' },
  cruise: { icon: Ship, label: msg('Cruises'), singular: msg('Cruise'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  activity_provider: { icon: Ticket, label: msg('Activities'), singular: msg('Activity Provider'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  attraction: { icon: MapPin, label: msg('Attractions'), singular: msg('Attraction'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  tour_operator: { icon: Globe, label: msg('Tour Operators'), singular: msg('Tour Operator'), color: 'bg-amber-100 text-amber-700', borderColor: 'border-amber-200' },
  ground_handler: { icon: Briefcase, label: msg('Ground Handlers'), singular: msg('Ground Handler'), color: 'bg-slate-100 text-slate-700', borderColor: 'border-slate-200' },
  restaurant: { icon: Utensils, label: msg('Restaurants'), singular: msg('Restaurant'), color: 'bg-amber-100 text-amber-700', borderColor: 'border-amber-200' },
  shop: { icon: ShoppingBag, label: msg('Shops'), singular: msg('Shop'), color: 'bg-primary-100 text-primary-700', borderColor: 'border-primary-200' },
  other: { icon: Briefcase, label: msg('Other'), singular: msg('Supplier'), color: 'bg-gray-100 text-gray-700', borderColor: 'border-gray-200' }
}

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-gray-100 text-gray-500',
  pending: 'bg-amber-100 text-amber-700'
}


// Multi-select component
function MultiSelect({ options, value, onChange, placeholder, labels }: { 
  options: string[]; value: string[]; onChange: (v: string[]) => void; placeholder: string; labels?: Record<string, string>
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dismissRootRef = useRef<HTMLDivElement>(null)
  // No backdrop: the old fixed-inset-0 layer closed the popover by EATING
  // the click — the first press on a button elsewhere did nothing but close
  // it. See lib/use-dismiss-on-outside.ts (ported from travel-ops-pro, AUT-W02).
  useDismissOnOutside(isOpen, dismissRootRef, () => setIsOpen(false))
  
  return (
    <div className="relative" ref={dismissRootRef}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen(!isOpen)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsOpen(!isOpen) }}
        className="w-full min-h-[40px] px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white text-left flex items-center justify-between gap-2 cursor-pointer hover:border-gray-300"
      >
        <div className="flex-1 flex flex-wrap gap-1">
          {value.length === 0 ? (
            <span className="text-gray-400">{placeholder}</span>
          ) : (
            value.map(v => (
              <span key={v} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary-100 text-primary-700 rounded text-xs font-medium">
                {labels?.[v] ?? v}
                <span 
                  role="button"
                  tabIndex={0}
                  onClick={(e) => { e.stopPropagation(); onChange(value.filter(x => x !== v)) }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); onChange(value.filter(x => x !== v)) } }}
                  className="hover:text-primary-900 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </span>
              </span>
            ))
          )}
        </div>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && (
        <>
          <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {options.map(option => (
              <div
                key={option}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (value.includes(option)) {
                    onChange(value.filter(v => v !== option))
                  } else {
                    onChange([...value, option])
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (value.includes(option)) {
                      onChange(value.filter(v => v !== option))
                    } else {
                      onChange([...value, option])
                    }
                  }
                }}
                className="w-full px-3 py-2 text-sm text-left hover:bg-gray-50 flex items-center justify-between cursor-pointer"
              >
                <span>{labels?.[option] ?? option}</span>
                {value.includes(option) && <Check className="w-4 h-4 text-primary-600" />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default function SuppliersContent() {
  const i18n = useI18n()
  const { t, tn, language } = i18n
  // English repeats the field's name inside its box; elsewhere that reads badly
  // ("Select also works in"), and the label above already says it.
  const chooseHint = (field: string) => (language === 'en' ? `Select ${field.toLowerCase()}...` : t('Select…'))
  const chooseOne = (field: string) => (language === 'en' ? `Select ${field}` : t('Select…'))
  const typeHint = (field: string) => (language === 'en' ? `Enter ${field.toLowerCase()}` : '')
  const percent = (rate: number) => (language === 'en' ? `${rate}%` : t('{percent}%', { percent: rate.toLocaleString(i18n.locale) }))
  const refusal = (error: string) => supplierRefusal(i18n, error)
  /** Why a transfer of a sheet failed: the server's reason, or its number. */
  const failed = (what: string, error: unknown, status?: number) =>
    showToast('error', t(what, { reason: typeof error === 'string' && error ? refusal(error) : status ? t('the server answered {code}', { code: status }) : t('network error') }))
  const { isViewer, isAdmin } = useRole()
  const { cities: cityOptions } = useDestinationCities()
  const { fmtRate } = useRateRowFormat()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  // What connected suppliers wrote about themselves (their network profile).
  const connected = useConnectedProfiles()
  // The agency's supplier types (Settings → Your vocabulary): what each is
  // called, and which built-in kind it behaves as.
  const { items: typeItems, all: allTypes } = useVocabulary('supplier_type')
  const { items: languageItems } = useVocabulary('guide_language')
  const behaviorOf = (type: string) => allTypes.find(t => t.key === type)?.behavior ?? type
  /** Every role a supplier fills (340); rows written before carry one. */
  const typesOf = (s: { type: string; types?: string[] | null }) => (s.types && s.types.length ? s.types : [s.type]).filter(Boolean)
  const typeLabels = (s: { type: string; types?: string[] | null }) => typesOf(s).map(t => getTypeConfig(t).singular).join(' · ')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  
  const [selectedType, setSelectedType] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(12)
  
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showViewModal, setShowViewModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null)
  const [formData, setFormData] = useState<Record<string, any>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  // Bulk selection — ids live across pages of the current filter; any
  // filter change clears them so an action never hits invisible rows.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const rowMenuRef = useRef<HTMLDivElement>(null)
  // Same swallowed-click backdrop, one level up (AUT-W02).
  useDismissOnOutside(openMenuId !== null, rowMenuRef, () => setOpenMenuId(null))
  
  // View modal tabs
  const [viewTab, setViewTab] = useState<'details' | 'rates' | 'properties' | 'documents'>('details')
  const [supplierRates, setSupplierRates] = useState<TransportRate[]>([])
  const [loadingRates, setLoadingRates] = useState(false)

  useEffect(() => {
    const typeParam = searchParams.get('type')
    if (typeParam && (typeParam === 'all' || allTypes.some(t => t.key === typeParam) || BEHAVIOR_CONFIG[typeParam])) {
      setSelectedType(typeParam)
    }
  }, [searchParams, allTypes])

  // Deep link (dashboard → a contract): /suppliers?supplier=<id>&tab=documents
  // opens that supplier on that tab once the list has loaded. Once per id.
  const [deepLinked, setDeepLinked] = useState<string | null>(null)
  useEffect(() => {
    const id = searchParams.get('supplier')
    if (!id || id === deepLinked || suppliers.length === 0) return
    const row = suppliers.find(s => s.id === id)
    if (!row) return
    const tab = searchParams.get('tab')
    setDeepLinked(id)
    setSelectedSupplier(row)
    setViewTab(tab === 'documents' || tab === 'properties' ? tab : 'details')
    setSupplierRates([])
    setShowViewModal(true)
  }, [searchParams, suppliers, deepLinked])

  const handleTypeChange = (type: string) => {
    setSelectedType(type)
    setCurrentPage(1)
    router.push(type === 'all' ? '/suppliers' : `/suppliers?type=${type}`, { scroll: false })
  }

  useEffect(() => {
    fetchSuppliers()
  }, [])

  const fetchSuppliers = async () => {
    setLoading(true)
    setLoadError(false)
    try {
      const response = await fetch('/api/suppliers')
      if (response.ok) {
        const result = await response.json()
        setSuppliers(result.data || [])
      } else {
        setLoadError(true)
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  const fetchSupplierRates = async (supplierId: string) => {
    setLoadingRates(true)
    try {
      const response = await fetch(`/api/resources/transportation?supplier_id=${supplierId}`)
      if (response.ok) {
        const result = await response.json()
        setSupplierRates(result.data || [])
      }
    } catch (error) {
      console.error('Error fetching rates:', error)
      setSupplierRates([])
    } finally {
      setLoadingRates(false)
    }
  }



  // Filter and sort
  const filteredSuppliers = suppliers
    .filter(supplier => {
      const matchesType = selectedType === 'all' || typesOf(supplier).includes(selectedType)
      const matchesStatus = selectedStatus === 'all' || supplier.status === selectedStatus
      const matchesSearch = !searchQuery || 
        supplier.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        supplier.contact_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        supplier.contact_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        citiesLabel(supplier, t('All cities')).toLowerCase().includes(searchQuery.toLowerCase())
      return matchesType && matchesStatus && matchesSearch
    })
    .sort((a, b) => {
      let aVal = '', bVal = ''
      switch (sortField) {
        case 'name': aVal = a.name?.toLowerCase() || ''; bVal = b.name?.toLowerCase() || ''; break
        case 'type': aVal = a.type || ''; bVal = b.type || ''; break
        case 'city': aVal = a.city?.toLowerCase() || ''; bVal = b.city?.toLowerCase() || ''; break
        case 'status': aVal = a.status || ''; bVal = b.status || ''; break
        case 'commission':
          return sortDirection === 'asc' 
            ? (a.default_commission_rate || 0) - (b.default_commission_rate || 0)
            : (b.default_commission_rate || 0) - (a.default_commission_rate || 0)
      }
      return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
    })

  const totalPages = Math.ceil(filteredSuppliers.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedSuppliers = filteredSuppliers.slice(startIndex, startIndex + itemsPerPage)

  useEffect(() => { setCurrentPage(1); setSelectedIds(new Set()) }, [searchQuery, selectedType, selectedStatus, itemsPerPage])

  const allFilteredSelected = filteredSuppliers.length > 0 && filteredSuppliers.every(s => selectedIds.has(s.id))

  const stats = suppliers.reduce((acc, s) => {
    for (const t of typesOf(s)) acc[t] = (acc[t] || 0) + 1
    acc.all = (acc.all || 0) + 1
    return acc
  }, { all: 0 } as Record<string, number>)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
    return sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-primary-600" /> : <ChevronDown className="w-3.5 h-3.5 text-primary-600" />
  }

  const getTypeConfig = (type: string) => {
    const item = allTypes.find(t => t.key === type)
    const base = BEHAVIOR_CONFIG[item?.behavior ?? type] || BEHAVIOR_CONFIG.other
    return item
      ? { ...base, singular: t(item.label), label: severalOf(i18n, item.label) }
      : { ...base, singular: t(base.singular), label: t(base.label, undefined, 'supplier') }
  }
  // Tabs: the agency's active types in its order, then any type still on a
  // row but no longer in the vocabulary (so nothing is ever invisible).
  const tabTypes = [
    ...typeItems.map(t => t.key),
    ...Object.keys(stats).filter(k => k !== 'all' && !allTypes.some(t => t.key === k)),
  ].filter(k => stats[k])


  const handleAdd = () => {
    const defaultType = selectedType !== 'all' ? selectedType : 'hotel'
    setFormData({ status: 'active', type: defaultType, types: [defaultType] })
    setError(null)
    setShowAddModal(true)
  }

  const handleEdit = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    // Older rows may hold a language as a word ("English"); the picker works
    // in the agency's language keys, so read each as its key.
    setFormData({
      ...supplier,
      types: typesOf(supplier),
      ...(supplier.languages ? { languages: [...new Set(supplier.languages.map(l => guideLanguageKey(l, languageItems) || l))] } : {}),
    })
    setError(null)
    setShowEditModal(true)
    setOpenMenuId(null)
  }

  const handleView = (supplier: Supplier, tab: 'details' | 'properties' | 'documents' = 'details') => {
    setSelectedSupplier(supplier)
    setViewTab(tab)
    setSupplierRates([])
    setShowViewModal(true)
    setOpenMenuId(null)

    // Fetch rates for transport companies
    if (typesOf(supplier).map(behaviorOf).some(b => ['transport_company', 'transport', 'driver'].includes(b))) {
      fetchSupplierRates(supplier.id)
    }
  }

  const handleDeleteClick = (supplier: Supplier) => {
    setSelectedSupplier(supplier)
    setShowDeleteModal(true)
    setOpenMenuId(null)
  }

  const handleSaveNew = async () => {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      const created = await response.json()
      if (!response.ok) throw new Error(created.error ? refusal(created.error) : t('Failed to create'))
      setShowAddModal(false)
      setFormData({})
      fetchSuppliers()
      // A cruise line or hotel was just created — open it on its Properties
      // tab so the fleet can be added right away.
      const row: Supplier | undefined = created.data
      if (row?.id && propertyTypesForRoles(typesOf(row).map(behaviorOf)).length > 0) {
        handleView(row, 'properties')
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleSaveEdit = async () => {
    if (!selectedSupplier) return
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/suppliers/${selectedSupplier.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      if (!response.ok) {
        const { error: why } = await response.json()
        throw new Error(why ? refusal(why) : t('Failed to update'))
      }
      setShowEditModal(false)
      setSelectedSupplier(null)
      setFormData({})
      fetchSuppliers()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedSupplier) return
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/suppliers/${selectedSupplier.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const { error: why } = await response.json()
        throw new Error(why ? refusal(why) : t('Failed to delete'))
      }
      setShowDeleteModal(false)
      setSelectedSupplier(null)
      fetchSuppliers()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleSelected = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const handleSelectAll = () => {
    setSelectedIds(allFilteredSelected ? new Set() : new Set(filteredSuppliers.map(s => s.id)))
  }

  // Fans out to the per-id route so its auth + RLS guards apply to every
  // row; a partial failure reports the count rather than lying "deleted".
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return
    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/suppliers/${id}`, { method: 'DELETE' }))
      )
      const deleted = ids.filter((_, i) => {
        const r = results[i]
        return r.status === 'fulfilled' && r.value.ok
      })
      setSelectedIds(new Set(ids.filter(id => !deleted.includes(id))))
      setShowBulkDeleteModal(false)
      if (deleted.length === ids.length) {
        showToast('success', tn(deleted.length, { one: '{count} supplier deleted', other: '{count} suppliers deleted' }))
      } else {
        // Say why: a supplier whose ships or hotels still carry rates is refused.
        const firstFailed = results.find(r => r.status === 'fulfilled' && !r.value.ok)
        const reason = firstFailed && firstFailed.status === 'fulfilled'
          ? ((await firstFailed.value.json().catch(() => null)) as { error?: string } | null)?.error
          : null
        showToast('error', reason
          ? t('Deleted {done} of {total}. {failed} failed: {reason}', { done: deleted.length, total: ids.length, failed: ids.length - deleted.length, reason: refusal(reason) })
          : t('Deleted {done} of {total}. {failed} failed.', { done: deleted.length, total: ids.length, failed: ids.length - deleted.length }))
      }
      fetchSuppliers()
    } catch (err) {
      console.error('Error bulk deleting suppliers:', err)
      showToast('error', t('Failed to delete suppliers'))
    } finally {
      setBulkDeleting(false)
    }
  }

  // CSV import (B-item 7): the export's own format round-trips. The server
  // refuses in-file duplicate names and SKIPS names that already exist —
  // an import creates, it never silently updates.
  const importInputRef = useRef<HTMLInputElement | null>(null)
  const handleImportFile = async (file: File) => {
    try {
      const csvData = await file.text()
      const res = await fetch('/api/suppliers/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData }),
      })
      // Failures must TOAST: the page's `error` state renders only inside
      // the add/edit modals, so setError here is a message into the void —
      // which is exactly how the first failed import looked ("nothing
      // happened at all").
      const data = await res.json().catch(() => null)
      if (!res.ok || !data || !data.success) {
        failed(msg('Suppliers import failed: {reason}'), data?.error, res.status)
        return
      }
      const bits = [
        tn(data.inserted ?? 0, { one: '{count} created', other: '{count} created' }),
        tn(data.updated ?? 0, { one: '{count} updated', other: '{count} updated' }),
      ]
      if (data.exampleRows) bits.push(t('the example row was skipped'))
      if (data.propertiesCreated) bits.push(tn(data.propertiesCreated, { one: '{count} property created', other: '{count} properties created' }))
      if (data.propertiesAlreadyPresent) bits.push(tn(data.propertiesAlreadyPresent, { one: '{count} property already on file', other: '{count} properties already on file' }))
      if (data.propertyWarnings?.length) bits.push(tn(data.propertyWarnings.length, { one: '{count} property not placed ({reasons})', other: '{count} properties not placed ({reasons})' }, { reasons: `${data.propertyWarnings.slice(0, 2).map((w: { reason: string }) => t(w.reason)).join('; ')}${data.propertyWarnings.length > 2 ? '…' : ''}` }))
      if (data.typeDefaulted?.length) bits.push(tn(data.typeDefaulted.length, { one: '{count} had no Type — imported as "Other", reclassify when convenient', other: '{count} had no Type — imported as "Other", reclassify when convenient' }))
      if (data.refused?.length) bits.push(tn(data.refused.length, { one: '{count} refused ({reasons})', other: '{count} refused ({reasons})' }, { reasons: `${data.refused.slice(0, 3).map((r: { reason: string }) => t(r.reason)).join('; ')}${data.refused.length > 3 ? '…' : ''}` }))
      // A result that still needs the user's attention (refusals to fix,
      // types to reclassify) is a WARNING — sticky until dismissed.
      const needsAttention = Boolean(data.refused?.length || data.typeDefaulted?.length || data.propertyWarnings?.length)
      showToast(needsAttention ? 'warning' : 'success', t('Suppliers import: {result}', { result: bits.join(' · ') }))
      fetchSuppliers()
    } catch (err) {
      failed(msg('Suppliers import failed: {reason}'), err instanceof Error ? err.message : null)
    } finally {
      if (importInputRef.current) importInputRef.current.value = ''
    }
  }

  // The Sample CSV is the CONTRACT: fill it with your own data and it
  // imports. Carries every understood header and one example row, with the
  // valid Type vocabulary spelled out — rows without a Type import as
  // "Other" (reported), so classification comes from THIS file, not from
  // whatever another system exported.
  const handleSampleCsv = () => {
    const validTypes = typeItems.map(t => t.key).join(' | ')
    const csv = [
      SUPPLIER_CSV_HEADERS.join(','),
      supplierCsvSampleRow(validTypes).map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','),
    ].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'suppliers_sample.csv'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // ---- The properties sheet: one row per asset, for bulk editing ----
  // Separate from the suppliers CSV on purpose. That file carries properties as
  // NAMES in one cell, which round-trips the link and nothing else; a property
  // also has a city, a category, an accommodation type and its own contacts,
  // and nesting a record inside a CSV cell makes a file nobody can edit by hand.
  const propertiesInputRef = useRef<HTMLInputElement | null>(null)

  const handleExportProperties = async () => {
    try {
      const res = await fetch('/api/suppliers/properties/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplierIds: filteredSuppliers.map(s => s.id) }),
      })
      if (!res.ok) {
        const detail = await res.json().catch(() => null)
        failed(msg('Properties export failed: {reason}'), detail?.error, res.status)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `supplier-properties-${todayLocal()}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      failed(msg('Properties export failed: {reason}'), err instanceof Error ? err.message : null)
    }
  }

  const handleImportProperties = async (file: File) => {
    try {
      const csvData = await file.text()
      const res = await fetch('/api/suppliers/properties/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csvData }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data) {
        failed(msg('Properties import failed: {reason}'), data?.error, res.status)
        return
      }
      if (data.error && !data.created && !data.updated) {
        failed(msg('Properties import failed: {reason}'), data.error)
        return
      }
      const bits: string[] = []
      if (data.created) bits.push(tn(data.created, { one: '{count} property created', other: '{count} properties created' }))
      if (data.updated) bits.push(tn(data.updated, { one: '{count} property updated', other: '{count} properties updated' }))
      if (!bits.length) bits.push(t('nothing changed'))
      // Refusals are the point of this import: a row it could not place must be
      // named, not counted and forgotten.
      if (data.refused?.length) {
        bits.push(tn(data.refused.length, { one: '{count} refused ({reasons})', other: '{count} refused ({reasons})' }, { reasons: `${data.refused.slice(0, 2).map((r: { row: number; reason: string }) => t('row {row}: {reason}', { row: r.row, reason: t(r.reason) })).join('; ')}${data.refused.length > 2 ? '…' : ''}` }))
      }
      // Write errors too (a batch the database refused): they were dropped,
      // and the toast said "nothing changed" over a failed save.
      const writeErrors = (data.errors ?? []).filter((e: { row: number }) => e.row === 0)
      if (writeErrors.length) bits.push(t('{count} could not be saved ({reasons})', { count: writeErrors.length, reasons: writeErrors.slice(0, 2).map((e: { reason: string }) => t(e.reason)).join('; ') }))
      showToast(data.refused?.length || writeErrors.length ? 'warning' : 'success', t('Properties: {result}', { result: bits.join(' · ') }))
      if (selectedSupplier) void handleView(selectedSupplier, 'properties')
    } catch (err) {
      failed(msg('Properties import failed: {reason}'), err instanceof Error ? err.message : null)
    } finally {
      if (propertiesInputRef.current) propertiesInputRef.current.value = ''
    }
  }

  // The server builds the file: properties live in another table, the column
  // set is shared with the importer (lib/suppliers/csv-schema.ts), and
  // Papa.unparse escapes quotes and commas that the old hand-built string
  // silently corrupted. The browser still decides WHAT to export — the rows
  // the current filters left on screen.
  const handleExport = async () => {
    try {
      const res = await fetch('/api/suppliers/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: filteredSuppliers.map(s => s.id) }),
      })
      if (!res.ok) {
        const detail = await res.json().catch(() => null)
        failed(msg('Export failed: {reason}'), detail?.error, res.status)
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `suppliers-${todayLocal()}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err) {
      failed(msg('Export failed: {reason}'), err instanceof Error ? err.message : null)
    }
  }


  // A guide's form also asks its languages (behaviour 'guide', any role).
  const isGuideForm = (Array.isArray(formData.types) ? formData.types : [formData.type]).some((t: string) => behaviorOf(t) === 'guide')

  // The form collects WHO the supplier is and how to reach them — nothing
  // more (a guide's languages and the cities it works in excepted, 461).
  // Property type, star rating, ship name, commission and
  // payment terms all live in the RATES section against the actual rates
  // (accommodation_rates carries property_type/star_rating, guide_rates
  // carries guide_language, …) — collecting them here too created duplicate,
  // diverging records. Existing values on old rows are untouched and still
  // display in the list; they just are not entered here any more.
  const getFormFields = (): Array<{
    name: string; key: string; type: string; required?: boolean
    options?: string[]; optionLabels?: Record<string, string>; description?: string
  }> => {
    return [
      { name: t('Supplier Name'), key: 'name', type: 'text', required: true },
      // One or more roles: the first chosen is the primary (its icon and tab). 
      { name: t('Types'), key: 'types', type: 'multiselect', required: true, options: typeItems.map(t => t.key), optionLabels: Object.fromEntries(typeItems.map(kind => [kind.key, t(kind.label)])), description: t('A company can fill several roles — a ground handler that does airport and hotel assistance, a hotel with its own transfer fleet.') },
      // Contact
      { name: t('Contact Person'), key: 'contact_name', type: 'text' },
      { name: t('Email'), key: 'contact_email', type: 'email' },
      { name: t('Phone'), key: 'contact_phone', type: 'tel' },
      { name: t('Phone 2'), key: 'phone2', type: 'tel' },
      { name: 'WhatsApp', key: 'whatsapp', type: 'tel' },
      { name: t('Website'), key: 'website', type: 'url' },
      // Location
      { name: t('City'), key: 'city', type: 'select', options: cityOptions, description: t('Where they are based.') },
      // Where else they work (461) — a guide covering Luxor and Aswan too, or
      // a throughout guide who travels with the group everywhere.
      { name: t('Also works in'), key: 'other_cities', type: 'multiselect', options: cityOptions.filter(c => c !== formData.city) },
      { name: t('Travels everywhere'), key: 'works_all_cities', type: 'checkbox', description: t('Works in every city — e.g. a throughout guide who goes day 1 to the end.') },
      // A guide's languages. The PRICE per language stays in Rates → Guides;
      // this is who can be sent on a French-speaking trip.
      ...(isGuideForm ? [{ name: t('Languages'), key: 'languages', type: 'multiselect', options: languageItems.map(l => l.key), optionLabels: Object.fromEntries(languageItems.map(l => [l.key, t(l.label)])) }] : []),
      { name: t('Address'), key: 'address', type: 'textarea' },
      // Commissions (C2): the direction decides the engine's base —
      // receivable = % of THEIR price, payable = % of OUR profit.
      { name: t('Commission direction'), key: 'commission_type', type: 'select', options: ['receivable', 'payable'], optionLabels: { receivable: t('Receivable'), payable: t('Payable') },
        description: t('Receivable = they owe us a share of their sale. Payable = we pay them a share of our profit.') },
      { name: t('Commission rate (%)'), key: 'default_commission_rate', type: 'number',
        description: t('Used when a service has no rate of its own. 0 or blank = no commission.') },
      // Housekeeping
      { name: t('Status'), key: 'status', type: 'select', options: ['active', 'inactive', 'pending'], optionLabels: { active: t('Active'), inactive: t('Inactive'), pending: t('Pending') } },
      { name: t('Notes'), key: 'notes', type: 'textarea' },
    ]
  }

  const renderFormField = (field: any) => {
    const value = formData[field.key]
    
    
    if (field.type === 'multiselect') {
      return (
        <MultiSelect
          options={field.options}
          labels={field.optionLabels}
          value={Array.isArray(value) ? value : []}
          onChange={(v) => setFormData(prev => ({ ...prev, [field.key]: v }))}
          placeholder={chooseHint(field.name)}
        />
      )
    }
    
    if (field.type === 'checkbox') {
      return (
        <label className="flex items-start gap-2 pt-6 cursor-pointer">
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.checked }))}
            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          <span>
            <span className="block text-sm font-medium text-gray-700">{field.name}</span>
            {field.description && <span className="block text-xs text-gray-500 mt-0.5">{field.description}</span>}
          </span>
        </label>
      )
    }

    if (field.type === 'select' && field.options) {
      return (
        <select
          value={value || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
          className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none bg-white"
        >
          <option value="">{chooseOne(field.name)}</option>
          {field.options.map((opt: string) => (
            <option key={opt} value={opt}>{field.optionLabels?.[opt] ?? opt}</option>
          ))}
        </select>
      )
    }
    
    if (field.type === 'textarea') {
      return (
        <textarea
          value={value || ''}
          onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: e.target.value }))}
          rows={3}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none resize-none"
          placeholder={typeHint(field.name)}
        />
      )
    }
    
    return (
      <input
        type={field.type}
        value={value ?? ''}
        onChange={(e) => setFormData(prev => ({ ...prev, [field.key]: field.type === 'number' ? (e.target.value === '' || !Number.isFinite(parseFloat(e.target.value)) ? null : parseFloat(e.target.value)) : e.target.value }))}
        className="w-full h-10 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"
        placeholder={typeHint(field.name)}
        required={field.required}
      />
    )
  }

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPages - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">
                {selectedType === 'all' ? t('All Suppliers') : getTypeConfig(selectedType).label}
              </h1>
              <p className="text-sm text-gray-500">{t('Manage supplier relationships, contacts, and rates')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-gray-100 rounded-lg p-1">
                {(['grid', 'table', 'list'] as ViewMode[]).map(mode => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    className={`p-1.5 rounded-md transition-colors ${viewMode === mode ? 'bg-white shadow-sm text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                  >
                    {mode === 'grid' ? <LayoutGrid className="w-4 h-4" /> : mode === 'table' ? <Table2 className="w-4 h-4" /> : <List className="w-4 h-4" />}
                  </button>
                ))}
              </div>
              <div className="w-px h-6 bg-gray-200" />
              <input
                ref={importInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImportFile(f) }}
              />
              <input
                ref={propertiesInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImportProperties(f) }}
              />
              {/* Five grey CSV buttons became one menu. Two sheets, because a
                  supplier and one of its ships are different rows — that is
                  the data model — but each item can now say what it does and
                  what it matches rows on. */}
              <ToolbarMenu
                label={t('Import / Export')}
                icon={<FileText className="w-4 h-4" />}
                groups={[
                  {
                    label: t('Suppliers — one row per supplier'),
                    items: [
                      {
                        label: t('Sample sheet'),
                        description: t('The columns, with one example row showing the allowed values.'),
                        icon: <FileText className="w-4 h-4" />,
                        onSelect: handleSampleCsv,
                      },
                      {
                        label: t('Export suppliers'),
                        description: t('Everything listed here, in the format the import reads back.'),
                        icon: <Download className="w-4 h-4" />,
                        onSelect: handleExport,
                      },
                      {
                        label: t('Import suppliers'),
                        description: t('Updates the suppliers it matches (by code, else name) and adds the rest.'),
                        icon: <Upload className="w-4 h-4" />,
                        onSelect: () => importInputRef.current?.click(),
                      },
                    ],
                  },
                  {
                    label: t('Properties — one row per ship, hotel or train'),
                    items: [
                      {
                        label: t('Export properties'),
                        description: t('Every property its supplier owns, one row each — edit in a spreadsheet and bring it back.'),
                        icon: <Ship className="w-4 h-4" />,
                        onSelect: handleExportProperties,
                      },
                      {
                        label: t('Import properties'),
                        description: t('Rows match on Property ID, or on supplier + kind + name when the ID is blank.'),
                        icon: <Upload className="w-4 h-4" />,
                        onSelect: () => propertiesInputRef.current?.click(),
                      },
                    ],
                  },
                ]}
              />
              <ReconcileCodes onApplied={fetchSuppliers} />
              <button onClick={handleAdd} className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700">
                <Plus className="w-4 h-4" /> {t('Add Supplier')}
              </button>
            </div>
          </div>

          {/* Type Tabs */}
          <div className="flex gap-2 mt-4 overflow-x-auto pb-2">
            <button
              onClick={() => handleTypeChange('all')}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors ${selectedType === 'all' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {t('All')} <span className="px-1.5 py-0.5 bg-white/20 rounded-full">{stats.all || 0}</span>
            </button>
            {tabTypes.map(key => [key, getTypeConfig(key)] as const).map(([key, config]) => (
              <button
                key={key}
                onClick={() => handleTypeChange(key)}
                className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors ${selectedType === key ? config.color : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                <config.icon className="w-3.5 h-3.5" />
                {config.label}
                <span className={`px-1.5 py-0.5 rounded-full ${selectedType === key ? 'bg-white/30' : 'bg-gray-200'}`}>{stats[key] || 0}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Suppliers asking to sign in (Phase 2B) — an admin confirms it is them */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 empty:hidden"><SupplierSignInRequests isAdmin={isAdmin} /></div>

      {/* Search & Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[200px] relative">
            <input
              type="text"
              placeholder={t('Search by name, email, city...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-4 pr-4 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none bg-white"
            />
          </div>
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="h-10 px-3 text-sm border border-gray-200 rounded-lg outline-none bg-white"
          >
            <option value="all">{t('All Status')}</option>
            <option value="active">{t('Active')}</option>
            <option value="inactive">{t('Inactive')}</option>
            <option value="pending">{t('Pending')}</option>
          </select>
          
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
          </div>
        ) : loadError ? (
          <LoadError what={t('your suppliers')} onRetry={fetchSuppliers} />
        ) : filteredSuppliers.length === 0 ? (
          <div className="text-center py-12">
            <Briefcase className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">{t('No suppliers found')}</p>
            <button onClick={handleAdd} className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700">
              <Plus className="w-4 h-4" /> {t('Add your first supplier')}
            </button>
          </div>
        ) : (
          <>
            {/* Bulk action bar */}
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-3 px-4 py-2 mb-4 bg-red-50 border border-red-200 rounded-lg">
                <span className="text-sm font-medium text-gray-700">{tn(selectedIds.size, { one: '{count} supplier selected', other: '{count} suppliers selected' })}</span>
                {!allFilteredSelected && (
                  <button type="button" onClick={handleSelectAll} className="text-sm text-gray-500 hover:text-gray-700 underline">
                    {t('Select all {count}', { count: filteredSuppliers.length })}
                  </button>
                )}
                <button type="button" onClick={() => setSelectedIds(new Set())} className="text-sm text-gray-500 hover:text-gray-700 underline">
                  {t('Clear selection')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkDeleteModal(true)}
                  disabled={bulkDeleting}
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                  {t('Delete Selected')}
                </button>
              </div>
            )}

            {/* GRID VIEW */}
            {viewMode === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedSuppliers.map((supplier) => {
                  const config = getTypeConfig(supplier.type)
                  const Icon = config.icon
                  return (
                    <div key={supplier.id} className={`bg-white rounded-lg border ${config.borderColor} p-4 hover:shadow-md transition-all cursor-pointer group`} onClick={() => handleView(supplier)}>
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(supplier.id)}
                            onChange={() => toggleSelected(supplier.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                            aria-label={t('Select {name}', { name: supplier.name })}
                          />
                          <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                              {supplier.name}
                            </h3>
                            <p className="text-xs text-gray-500">
                              {typeLabels(supplier)}{citiesLabel(supplier, t('All cities')) && ` • ${citiesLabel(supplier, t('All cities'))}`}
                            </p>
                          </div>
                        </div>
                        <div className="relative">
                          <button onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === supplier.id ? null : supplier.id) }} className="p-1 hover:bg-gray-100 rounded opacity-0 group-hover:opacity-100">
                            <MoreHorizontal className="w-4 h-4 text-gray-400" />
                          </button>
                          {openMenuId === supplier.id && (
                            <div className="absolute right-0 top-8 w-36 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                              <button onClick={(e) => { e.stopPropagation(); handleView(supplier) }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50"><Eye className="w-3.5 h-3.5" /> {t('View')}</button>
                              {propertyTypesForRoles(typesOf(supplier).map(behaviorOf)).length > 0 && (
                                <button onClick={(e) => { e.stopPropagation(); handleView(supplier, 'properties') }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50"><Ship className="w-3.5 h-3.5" /> {t('Properties')}</button>
                              )}
                              <button onClick={(e) => { e.stopPropagation(); handleEdit(supplier) }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50"><Edit className="w-3.5 h-3.5" /> {t('Edit')}</button>
                              <button onClick={(e) => { e.stopPropagation(); handleDeleteClick(supplier) }} className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /> {t('Delete')}</button>
                            </div>
                          )}
                        </div>
                      </div>

                      {supplier.contact_email && (
                        <a href={`mailto:${supplier.contact_email}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 text-xs text-gray-600 hover:text-primary-600 mb-2">
                          <Mail className="w-3.5 h-3.5 text-gray-400" /> {supplier.contact_email}
                        </a>
                      )}
                      {supplier.contact_phone && (
                        <div className="flex items-center gap-3 mb-3">
                          <span className="flex items-center gap-2 text-xs text-gray-600"><Phone className="w-3.5 h-3.5 text-gray-400" /> {supplier.contact_phone}</span>
                          {supplier.whatsapp && (
                            <a href={`https://wa.me/${supplier.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" onClick={(e) => e.stopPropagation()} className="p-1 bg-green-100 text-green-600 rounded hover:bg-green-200">
                              <MessageCircle className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}

                      <SupplierProfileLine profile={connected.profiles[supplier.id]} />

                      {/* Type-specific badges */}
                      {supplier.languages && supplier.languages.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {supplier.languages.slice(0, 3).map(l => <span key={l} className="px-1.5 py-0.5 bg-green-50 text-green-700 rounded text-xs"><VocabLabel kind="guide_language" value={l} /></span>)}
                          {supplier.languages.length > 3 && <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-xs">+{supplier.languages.length - 3}</span>}
                        </div>
                      )}
                      {supplier.vehicle_types && supplier.vehicle_types.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {supplier.vehicle_types.map(v => <span key={v} className="px-1.5 py-0.5 bg-primary-50 text-primary-700 rounded text-xs"><VocabLabel kind="vehicle_type" value={v} /></span>)}
                        </div>
                      )}
                      {supplier.star_rating && (
                        <div className="flex items-center gap-1 mb-3">
                          {Array.from({ length: parseInt(supplier.star_rating) || 0 }).map((_, i) => <Star key={i} className="w-3 h-3 text-amber-400 fill-amber-400" />)}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                        <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[supplier.status]}`}>{supplierStatus(i18n, supplier.status)}</span>
                        {supplier.default_commission_rate != null && (
                          <span className="flex items-center gap-1 text-xs text-gray-500"><Percent className="w-3 h-3" /> {percent(supplier.default_commission_rate)}</span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* TABLE VIEW */}
            {viewMode === 'table' && (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="w-10 px-4 py-3">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={handleSelectAll}
                          className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                          aria-label={t('Select all suppliers')}
                        />
                      </th>
                      <th className="text-left px-4 py-3"><button onClick={() => handleSort('name')} className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">{t('Name')} <SortIcon field="name" /></button></th>
                      <th className="text-left px-4 py-3"><button onClick={() => handleSort('type')} className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">{t('Type')} <SortIcon field="type" /></button></th>
                      <th className="text-left px-4 py-3"><button onClick={() => handleSort('city')} className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">{t('City')} <SortIcon field="city" /></button></th>
                      <th className="text-left px-4 py-3"><span className="text-xs font-semibold text-gray-600">{t('Contact')}</span></th>
                      <th className="text-left px-4 py-3"><button onClick={() => handleSort('status')} className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">{t('Status')} <SortIcon field="status" /></button></th>
                      <th className="text-right px-4 py-3"><span className="text-xs font-semibold text-gray-600">{t('Actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedSuppliers.map((supplier) => {
                      const config = getTypeConfig(supplier.type)
                      const Icon = config.icon
                      return (
                        <tr key={supplier.id} className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer" onClick={() => handleView(supplier)}>
                          <td className="w-10 px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(supplier.id)}
                              onChange={() => toggleSelected(supplier.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                              aria-label={t('Select {name}', { name: supplier.name })}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-lg ${config.color} flex items-center justify-center`}><Icon className="w-4 h-4" /></div>
                              <div>
                                <span className="text-sm font-medium text-gray-900 flex items-center gap-1.5">
                                  {supplier.name}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${config.color}`}>{typeLabels(supplier)}</span></td>
                          <td className="px-4 py-3"><span className="text-sm text-gray-600">{citiesLabel(supplier, t('All cities')) || '—'}</span></td>
                          <td className="px-4 py-3">{supplier.contact_email ? <a href={`mailto:${supplier.contact_email}`} onClick={(e) => e.stopPropagation()} className="text-sm text-primary-600 hover:underline">{supplier.contact_email}</a> : <span className="text-sm text-gray-400">—</span>}</td>
                          <td className="px-4 py-3"><span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[supplier.status]}`}>{supplierStatus(i18n, supplier.status)}</span></td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={(e) => { e.stopPropagation(); handleEdit(supplier) }} className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg"><Edit className="w-4 h-4" /></button>
                              <button onClick={(e) => { e.stopPropagation(); handleDeleteClick(supplier) }} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* LIST VIEW */}
            {viewMode === 'list' && (
              <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-100">
                {paginatedSuppliers.map((supplier) => {
                  const config = getTypeConfig(supplier.type)
                  const Icon = config.icon
                  return (
                    <div key={supplier.id} className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 cursor-pointer group" onClick={() => handleView(supplier)}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(supplier.id)}
                        onChange={() => toggleSelected(supplier.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 flex-shrink-0"
                        aria-label={t('Select {name}', { name: supplier.name })}
                      />
                      <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center flex-shrink-0`}><Icon className="w-5 h-5" /></div>
                      <div className="flex-1 min-w-0 grid grid-cols-5 gap-4">
                        <div>
                          <p className="text-sm font-medium text-gray-900 truncate flex items-center gap-1.5">
                            {supplier.name}
                          </p>
                          <p className="text-xs text-gray-500">{typeLabels(supplier)}</p>
                        </div>
                        <div className="flex items-center gap-1.5 text-sm text-gray-600">{citiesLabel(supplier, t('All cities')) && <><MapPin className="w-3.5 h-3.5 text-gray-400" />{citiesLabel(supplier, t('All cities'))}</>}</div>
                        <div>{supplier.contact_email && <a href={`mailto:${supplier.contact_email}`} onClick={(e) => e.stopPropagation()} className="text-sm text-gray-600 hover:text-primary-600 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-gray-400" /><span className="truncate">{supplier.contact_email}</span></a>}</div>
                        <div className="flex items-center gap-1.5 text-sm text-gray-600">{supplier.default_commission_rate != null && <><Percent className="w-3.5 h-3.5 text-gray-400" />{percent(supplier.default_commission_rate)}</>}</div>
                        <div><span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[supplier.status]}`}>{supplierStatus(i18n, supplier.status)}</span></div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                        <button onClick={(e) => { e.stopPropagation(); handleEdit(supplier) }} className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg"><Edit className="w-4 h-4" /></button>
                        <button onClick={(e) => { e.stopPropagation(); handleDeleteClick(supplier) }} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 bg-white rounded-lg border border-gray-200 px-4 py-3">
                <p className="text-sm text-gray-600">{t('Showing {first}–{last} of {total}', { first: startIndex + 1, last: Math.min(startIndex + itemsPerPage, filteredSuppliers.length), total: filteredSuppliers.length })}</p>
                <div className="flex items-center gap-4">
                  {totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-40"><ChevronsLeft className="w-4 h-4" /></button>
                      <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                      {getPageNumbers().map((page, i) => page === '...' ? <span key={`e${i}`} className="px-2 text-gray-400">...</span> : (
                        <button key={page} onClick={() => setCurrentPage(page as number)} className={`min-w-[32px] h-8 px-2 text-sm font-medium rounded-lg ${currentPage === page ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}>{page}</button>
                      ))}
                      <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
                      <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-40"><ChevronsRight className="w-4 h-4" /></button>
                    </div>
                  )}
                  <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} className="h-8 w-24 px-2 py-0 text-sm border border-gray-200 rounded-lg outline-none bg-white">
                    <option value={12}>{t('{n} / page', { n: 12 })}</option>
                    <option value={24}>{t('{n} / page', { n: 24 })}</option>
                    <option value={48}>{t('{n} / page', { n: 48 })}</option>
                  </select>
                </div>
              </div>
            )}
          </>
        )}
      </div>


      {/* Add/Edit Modal */}
      {(showAddModal || showEditModal) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                {(formData.types?.[0] || formData.type) && (() => {
                  const config = getTypeConfig(formData.types?.[0] || formData.type)
                  const Icon = config.icon
                  return <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center`}><Icon className="w-5 h-5" /></div>
                })()}
                <h2 className="text-lg font-semibold text-gray-900">{showAddModal ? t('Add Supplier') : t('Edit Supplier')}</h2>
              </div>
              <button onClick={() => { setShowAddModal(false); setShowEditModal(false); setError(null) }} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4" /> {t(error)}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {getFormFields().map((field) => (
                  <div key={field.key} className={field.type === 'textarea' ? 'md:col-span-2' : ''}>
                    {field.type !== 'checkbox' && (
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        {field.name} {field.required && <span className="text-red-500">*</span>}
                      </label>
                    )}
                    {renderFormField(field)}
                    {field.description && field.type !== 'checkbox' && (
                      <p className="text-xs text-gray-500 mt-1">{field.description}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50">
              <button onClick={() => { setShowAddModal(false); setShowEditModal(false); setError(null) }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">
                {t('Cancel')}
              </button>
              <button onClick={showAddModal ? handleSaveNew : handleSaveEdit} disabled={saving || !formData.name || !(Array.isArray(formData.types) && formData.types.length > 0)} className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? t('Saving...') : t('Save Changes')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {showViewModal && selectedSupplier && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                {(() => {
                  const config = getTypeConfig(selectedSupplier.type)
                  const Icon = config.icon
                  return <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center`}><Icon className="w-5 h-5" /></div>
                })()}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    {selectedSupplier.name}
                  </h2>
                  <p className="text-sm text-gray-500">{typeLabels(selectedSupplier)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => { setShowViewModal(false); handleEdit(selectedSupplier) }} className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg"><Edit className="w-5 h-5" /></button>
                <button onClick={() => setShowViewModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5" /></button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-6 border-b border-gray-200">
              <div className="flex gap-6">
                <button onClick={() => setViewTab('details')} className={`py-3 text-sm font-medium border-b-2 transition-colors ${viewTab === 'details' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{t('Details')}</button>
                {typesOf(selectedSupplier).map(behaviorOf).some(b => ['transport_company', 'transport', 'driver'].includes(b)) && (
                  <button onClick={() => setViewTab('rates')} className={`py-3 text-sm font-medium border-b-2 transition-colors ${viewTab === 'rates' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                    {t('Rates')} {supplierRates.length > 0 && <span className="ml-1.5 px-1.5 py-0.5 bg-gray-100 rounded text-xs">{supplierRates.length}</span>}
                  </button>
                )}
                {propertyTypesForRoles(typesOf(selectedSupplier).map(behaviorOf)).length > 0 && (
                  <button onClick={() => setViewTab('properties')} className={`py-3 text-sm font-medium border-b-2 transition-colors ${viewTab === 'properties' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{t('Properties')}</button>
                )}
                <button onClick={() => setViewTab('documents')} className={`py-3 text-sm font-medium border-b-2 transition-colors ${viewTab === 'documents' ? 'border-primary-600 text-primary-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>{t('Documents')}</button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
              <div className="mb-4">
                <SupplierPageLink supplierId={selectedSupplier.id} canEdit={!isViewer} />
                <SupplierSignInStatus supplierId={selectedSupplier.id} isAdmin={isAdmin} />
                <SupplierNetworkProfile profile={connected.profiles[selectedSupplier.id]} loadFailed={connected.loadFailed} onRetry={connected.reload} />
              </div>
              {viewTab === 'details' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2"><Users className="w-4 h-4 text-gray-400" /> {t('Contact Information')}</h3>
                    <div className="space-y-3">
                      {selectedSupplier.contact_name && <div><p className="text-xs text-gray-500">{t('Contact Person')}</p><p className="text-sm font-medium text-gray-900">{selectedSupplier.contact_name}</p></div>}
                      {selectedSupplier.contact_email && <div><p className="text-xs text-gray-500">{t('Email')}</p><a href={`mailto:${selectedSupplier.contact_email}`} className="text-sm font-medium text-primary-600 hover:underline">{selectedSupplier.contact_email}</a></div>}
                      {selectedSupplier.contact_phone && <div><p className="text-xs text-gray-500">{t('Phone')}</p><a href={`tel:${selectedSupplier.contact_phone}`} className="text-sm font-medium text-gray-900">{selectedSupplier.contact_phone}</a></div>}
                      {selectedSupplier.phone2 && <div><p className="text-xs text-gray-500">{t('Phone 2')}</p><a href={`tel:${selectedSupplier.phone2}`} className="text-sm font-medium text-gray-900">{selectedSupplier.phone2}</a></div>}
                      {selectedSupplier.whatsapp && <div><p className="text-xs text-gray-500">WhatsApp</p><a href={`https://wa.me/${selectedSupplier.whatsapp.replace(/[^0-9]/g, '')}`} target="_blank" className="text-sm font-medium text-green-600 hover:underline flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" />{selectedSupplier.whatsapp}</a></div>}
                      {selectedSupplier.website && <div><p className="text-xs text-gray-500">{t('Website')}</p><a href={selectedSupplier.website} target="_blank" className="text-sm font-medium text-primary-600 hover:underline flex items-center gap-1"><Globe className="w-3.5 h-3.5" />{selectedSupplier.website}</a></div>}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2"><MapPin className="w-4 h-4 text-gray-400" /> {t('Location & Details')}</h3>
                    <div className="space-y-3">
                      {citiesLabel(selectedSupplier, t('All cities')) && <div><p className="text-xs text-gray-500">{citiesOf(selectedSupplier).length > 1 || selectedSupplier.works_all_cities ? t('Cities') : t('City')}</p><p className="text-sm font-medium text-gray-900">{citiesLabel(selectedSupplier, t('All cities'))}</p></div>}
                      {selectedSupplier.languages && selectedSupplier.languages.length > 0 && <div><p className="text-xs text-gray-500">{t('Languages')}</p><p className="text-sm font-medium text-gray-900">{selectedSupplier.languages.map((l, i) => <span key={l}>{i > 0 && ', '}<VocabLabel kind="guide_language" value={l} /></span>)}</p></div>}
                      {selectedSupplier.address && <div><p className="text-xs text-gray-500">{t('Address')}</p><p className="text-sm font-medium text-gray-900">{selectedSupplier.address}</p></div>}
                      {selectedSupplier.star_rating && <div><p className="text-xs text-gray-500">{t('Star Rating')}</p><div className="flex items-center gap-1">{Array.from({ length: parseInt(selectedSupplier.star_rating) || 0 }).map((_, i) => <Star key={i} className="w-4 h-4 text-amber-400 fill-amber-400" />)}</div></div>}
                      {selectedSupplier.supplier_code && <div><p className="text-xs text-gray-500">{t('Code')}</p><p className="text-sm font-mono font-medium text-gray-900">{selectedSupplier.supplier_code}</p></div>}
                      <div><p className="text-xs text-gray-500">{t('Status')}</p><span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${STATUS_COLORS[selectedSupplier.status]}`}>{supplierStatus(i18n, selectedSupplier.status)}</span></div>
                    </div>
                  </div>
                  <div className="sm:col-span-2 space-y-4 pt-4 border-t border-gray-100">
                    <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2"><DollarSign className="w-4 h-4 text-gray-400" /> {t('Financial')}</h3>
                    <div className="grid grid-cols-3 gap-4">
                      {selectedSupplier.default_commission_rate != null && <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">{t('Commission Rate')}</p><p className="text-lg font-semibold text-gray-900">{percent(selectedSupplier.default_commission_rate)}</p></div>}
                      {selectedSupplier.payment_terms && <div className="p-3 bg-gray-50 rounded-lg"><p className="text-xs text-gray-500">{t('Payment Terms')}</p><p className="text-sm font-medium text-gray-900">{selectedSupplier.payment_terms?.replace(/_/g, ' ')}</p></div>}
                    </div>
                  </div>
                  {selectedSupplier.notes && (
                    <div className="sm:col-span-2 space-y-2 pt-4 border-t border-gray-100">
                      <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2"><FileText className="w-4 h-4 text-gray-400" /> {t('Notes')}</h3>
                      <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedSupplier.notes}</p>
                    </div>
                  )}
                </div>
              )}

              {viewTab === 'rates' && (
                <div>
                  {loadingRates ? (
                    <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 text-primary-600 animate-spin" /></div>
                  ) : supplierRates.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <DollarSign className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                      <p>{t('No rates found for this supplier')}</p>
                    </div>
                  ) : (
                    <table className="w-full">
                      <thead><tr className="bg-gray-50"><th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Service')}</th><th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Vehicle')}</th><th className="text-left px-3 py-2 text-xs font-semibold text-gray-600">{t('Route')}</th><th className="text-right px-3 py-2 text-xs font-semibold text-gray-600">{t('Rate', undefined, 'price')}</th><th className="text-right px-3 py-2 text-xs font-semibold text-gray-600">{t('Non-EU passport')}</th></tr></thead>
                      <tbody>{supplierRates.map(rate => (<tr key={rate.id} className="border-t border-gray-100"><td className="px-3 py-2 text-sm font-medium">{rate.service_code}</td><td className="px-3 py-2 text-sm"><VocabLabel kind="vehicle_type" value={rate.vehicle_type} /></td><td className="px-3 py-2 text-sm">{rate.city}{rate.destination_city && ` → ${rate.destination_city}`}</td><td className="px-3 py-2 text-sm text-right font-medium text-green-600">{fmtRate(rate.base_rate_eur, rate, 0)}</td><td className="px-3 py-2 text-sm text-right">{fmtRate(rate.base_rate_non_eur, rate, 0)}</td></tr>))}</tbody>
                    </table>
                  )}
                </div>
              )}

              {viewTab === 'properties' && (
                <SupplierPropertiesPanel
                  supplierId={selectedSupplier.id}
                  supplierRoles={typesOf(selectedSupplier).map(behaviorOf)}
                />
              )}

              {viewTab === 'documents' && (
                <SupplierDocumentsPanel supplierId={selectedSupplier.id} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-600" /></div>
              <div><h3 className="text-lg font-semibold text-gray-900">{tn(selectedIds.size, { one: 'Delete {count} supplier', other: 'Delete {count} suppliers' })}</h3><p className="text-sm text-gray-500">{t('This action cannot be undone')}</p></div>
            </div>
            <p className="text-sm text-gray-600 mb-6">{tn(selectedIds.size, { one: 'Are you sure you want to delete the selected supplier? Rates linked to it keep their data but lose the supplier link.', other: 'Are you sure you want to delete the {count} selected suppliers? Rates linked to them keep their data but lose the supplier link.' })}</p>
            <div className="flex items-center justify-end gap-3">
              <button onClick={() => setShowBulkDeleteModal(false)} disabled={bulkDeleting} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">{t('Cancel')}</button>
              <button onClick={handleBulkDelete} disabled={bulkDeleting} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2">
                {bulkDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {bulkDeleting ? t('Deleting...') : t('Delete Selected')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedSupplier && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-600" /></div>
              <div><h3 className="text-lg font-semibold text-gray-900">{t('Delete Supplier')}</h3><p className="text-sm text-gray-500">{t('This action cannot be undone')}</p></div>
            </div>
            <p className="text-sm text-gray-600 mb-6">{t('Are you sure you want to delete {name}?', { name: selectedSupplier.name })}</p>
            {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{t(error)}</div>}
            <div className="flex items-center justify-end gap-3">
              <button onClick={() => { setShowDeleteModal(false); setError(null) }} className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50">{t('Cancel')}</button>
              <button onClick={handleDelete} disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {saving ? t('Deleting...') : t('Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}