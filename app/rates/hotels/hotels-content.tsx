'use client'
// @bulk-import
import { cityOptionsFor } from '@/components/CitySelect'
import { msg } from '@/lib/i18n/core'
import RatePageHeader, { RateHeaderLink } from '@/components/rates/RatePageHeader'
import { SentenceWith } from '@/components/tours/SentenceWith'
import RateStats from '@/components/rates/RateStats'
import { todayLocal } from '@/lib/today'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

// Hotel picker option that reveals the free-text input for a new hotel.
const NEW_PROPERTY = '__new__'

import { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Building2, Plus, Edit, Trash2, X, Check, Copy, LayoutGrid, List, Table2, Phone, Mail, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, AlertCircle, CheckCircle2, Crown, User, AtSign, Star, FileText, } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import PreferredStar, { type PreferredToggleResult } from '@/app/components/PreferredStar'
import { TierBadge, TierPicker, VocabSelect, VocabLabel, useVocabulary } from '@/components/vocabulary'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { zoneLabel, zonesOfCity, type CityZone } from '@/lib/rates/city-zones'
import ZoneSuggestionHint from '@/components/maps/ZoneSuggestionHint'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import RatePeriodsEditor from '@/app/components/RatePeriodsEditor'
import { displayPpd } from '@/lib/rates/rate-seasons'
import { RatePeriodLines } from '@/components/rates/RatePeriodLines'
import { seasonsForRow, type RateSeason } from '@/lib/rates/rate-seasons'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { useI18n } from '@/components/i18n/LanguageProvider'

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

// ============================================
// INTERFACES
// ============================================

interface Supplier {
  id: string
  name: string
  city?: string
  contact_phone?: string
  contact_email?: string
  star_rating?: number
  tier?: string
  is_preferred?: boolean
}

// A supplement's type is a key from the agency's Hotel supplements
// vocabulary (Settings → Your vocabulary); `name` is the word at the time it
// was added, kept so a rate still reads if the entry is later removed.
type SupplementType = string

interface Supplement {
  type: SupplementType
  name: string
  low_season: { eur: number; non_eur: number }
  high_season: { eur: number; non_eur: number }
  peak_season: { eur: number; non_eur: number }
}

interface AccommodationRate {
  // The engine's default among several hotels in this city + tier (mig 353).
  is_preferred?: boolean | null
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  property_name: string
  property_type?: string
  city?: string
  /** The hotel's area within its city (migration 470); empty = the city's default zone. */
  zone?: string | null
  board_basis?: string
  // Hotel contacts
  contact_name?: string
  contact_email?: string
  contact_phone?: string
  reservations_email?: string
  reservations_phone?: string
  // PPD Model - Low Season
  ppd_eur?: number
  ppd_non_eur?: number
  single_supplement_eur?: number
  single_supplement_non_eur?: number
  triple_reduction_eur?: number
  triple_reduction_non_eur?: number
  suite_rate_eur?: number
  suite_rate_non_eur?: number
  // Legacy room rates (for backward compatibility / display)
  single_rate_eur?: number
  double_rate_eur?: number
  triple_rate_eur?: number
  single_rate_non_eur?: number
  double_rate_non_eur?: number
  triple_rate_non_eur?: number
  // Low Season dates
  low_season_from?: string
  low_season_to?: string
  // PPD Model - High Season
  high_season_ppd_eur?: number
  high_season_ppd_non_eur?: number
  high_season_single_supplement_eur?: number
  high_season_single_supplement_non_eur?: number
  high_season_triple_reduction_eur?: number
  high_season_triple_reduction_non_eur?: number
  high_season_suite_eur?: number
  high_season_suite_non_eur?: number
  // Legacy high season rates
  high_season_single_eur?: number
  high_season_double_eur?: number
  high_season_triple_eur?: number
  high_season_single_non_eur?: number
  high_season_double_non_eur?: number
  high_season_triple_non_eur?: number
  // High Season dates
  high_season_from?: string
  high_season_to?: string
  // PPD Model - Peak Season
  peak_season_ppd_eur?: number
  peak_season_ppd_non_eur?: number
  peak_season_single_supplement_eur?: number
  peak_season_single_supplement_non_eur?: number
  peak_season_triple_reduction_eur?: number
  peak_season_triple_reduction_non_eur?: number
  peak_season_suite_eur?: number
  peak_season_suite_non_eur?: number
  // Legacy peak season rates
  peak_season_single_eur?: number
  peak_season_double_eur?: number
  peak_season_triple_eur?: number
  peak_season_single_non_eur?: number
  peak_season_double_non_eur?: number
  peak_season_triple_non_eur?: number
  // Peak Season dates
  peak_season_from?: string
  peak_season_to?: string
  peak_season_2_from?: string
  peak_season_2_to?: string
  // Supplements (JSONB)
  supplements?: Supplement[]
  // Validity
  rate_valid_from?: string
  rate_valid_to?: string
  tier?: string
  supplier_name?: string
  supplier_id?: string
  supplier?: Supplier
  notes?: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

interface Toast {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
}

const SLIDE_IN = `
        @keyframes slide-in {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
      `

type ViewMode = 'table' | 'cards' | 'compact'

// ============================================
// TOAST COMPONENT
// ============================================
function ToastNotification({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000)
    return () => clearTimeout(timer)
  }, [onClose])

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
    <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border shadow-lg ${bgColor} animate-slide-in`}>
      {toast.type === 'success' ? (
        <CheckCircle2 className={`w-5 h-5 ${iconColor}`} />
      ) : (
        <AlertCircle className={`w-5 h-5 ${iconColor}`} />
      )}
      <span className={`text-sm font-medium ${textColor}`}>{toast.message}</span>
      <button onClick={onClose} className={`ml-2 ${iconColor} hover:opacity-70`}>
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

// ============================================
// PAGINATION COMPONENT
// ============================================
function Pagination({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange
}: {
  currentPage: number
  totalPages: number
  totalItems: number
  startIndex: number
  endIndex: number
  itemsPerPage: number
  onPageChange: (page: number) => void
  onItemsPerPageChange: (items: number) => void
}) {
  const { t } = useI18n()
  const goToPage = (page: number) => {
    onPageChange(Math.max(1, Math.min(page, totalPages)))
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-y-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{t('Show', undefined, 'pager')}</span>
          <select
            value={itemsPerPage}
            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
            className="px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-500 bg-white"
          >
            {ITEMS_PER_PAGE_OPTIONS.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <span className="text-sm text-gray-500">{t('per page')}</span>
        </div>
        <span className="text-sm text-gray-500">
          {t('Showing {from}-{to} of {total} hotels', { from: startIndex + 1, to: endIndex, total: totalItems })}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => goToPage(1)}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          title={t('First page')}
        >
          <ChevronsLeft className="h-4 w-4" />
        </button>
        <button
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          title={t('Previous page')}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1 mx-2">
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum: number
            if (totalPages <= 5) {
              pageNum = i + 1
            } else if (currentPage <= 3) {
              pageNum = i + 1
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i
            } else {
              pageNum = currentPage - 2 + i
            }

            return (
              <button
                key={pageNum}
                onClick={() => goToPage(pageNum)}
                className={`min-w-[32px] h-8 px-2 text-sm rounded-md transition-colors ${
                  currentPage === pageNum
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {pageNum}
              </button>
            )
          })}
        </div>

        <button
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          title={t('Next page')}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => goToPage(totalPages)}
          disabled={currentPage === totalPages}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
          title={t('Last page')}
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function HotelsContent() {
  const { t, tn } = useI18n()
  // City vocabulary from the destination catalog (Egypt fallback pre-migration).
  const { cities: cityOptions } = useDestinationCities()
  const searchParams = useSearchParams()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dialog = useConfirmDialog()
  // (the org display currency is no longer named in this page's headers —
  // every price renders in its ROW's currency via fmtRate)

  const { fmtRate, fmtAverage } = useRateRowFormat()

  // The list price is the row's per-person-in-double resolved from its rate
  // periods (today's, else the first), never the dead double_rate columns —
  // rows saved through the periods editor leave those NULL, which used to
  // render every such hotel at 0 (A-item 16). Unpriced shows a dash.
  const ppdCell = (rate: AccommodationRate, which: 'current' | 'top') => {
    const ppd = displayPpd(rate, 'accommodation')
    const value = which === 'current' ? ppd.current : ppd.top
    return value == null ? '—' : fmtRate(value, rate, 0)
  }

  const [rates, setRates] = useState<AccommodationRate[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)
  // ?q= opens the list filtered (the Rates check page links each finding here).
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') ?? '')
  const [selectedCity, setSelectedCity] = useState('all')
  // The agency's zones (Settings → Zones, migration 469) and the "No area yet" filter.
  const [zones, setZones] = useState<CityZone[]>([])
  const [noAreaOnly, setNoAreaOnly] = useState(false)
  useEffect(() => {
    fetch('/api/settings/zones').then(r => r.json()).then(j => { if (j?.success) setZones(j.data.zones) }).catch(() => {})
  }, [])
  const [selectedSupplier, setSelectedSupplier] = useState('all')
  const [showInactive, setShowInactive] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingRate, setEditingRate] = useState<AccommodationRate | null>(null)
  // The preferred flag, edited in the form. Kept OUT of formData so it never
  // rides the rate POST/PUT — it is written afterwards through
  // /api/rates/preferred, which clears the star on this row's siblings so the
  // one-per-scope index (migration 354) is never tripped.
  const [preferred, setPreferred] = useState(false)
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [filterTier, setFilterTier] = useState<string | null>(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const today = todayLocal()
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]

  // Which currency this rate's amounts are entered in ('' = EUR default)
  const [rateCurrency, setRateCurrency] = useState('')
  // Labels must name the currency the amounts are actually in (C3.4b).
  const { symbol: rateSymbol, code: rateCode } = useRateCurrency(rateCurrency)
  // Dated contract periods (C3.2). While any exist, they price the rate and
  // the fixed low/high/peak blocks below are only a fallback.
  const [periods, setPeriods] = useState<RateSeason[]>([])
  const [hotelProps, setHotelProps] = useState<{ id: string; name: string; city: string | null; accommodation_type?: string | null }[]>([])
  const [formData, setFormData] = useState({
    service_code: '',
    property_name: '',
    property_id: '',
    property_type: 'hotel',
    city: '',
    zone: '',
    board_basis: 'bb',
    // Hotel contacts
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    reservations_email: '',
    reservations_phone: '',
    // PPD Model - Low Season
    ppd_eur: 0,
    ppd_non_eur: 0,
    single_supplement_eur: 0,
    single_supplement_non_eur: 0,
    triple_reduction_eur: 0,
    triple_reduction_non_eur: 0,
    suite_rate_eur: 0,
    suite_rate_non_eur: 0,
    low_season_from: '',
    low_season_to: '',
    // PPD Model - High Season
    high_season_ppd_eur: 0,
    high_season_ppd_non_eur: 0,
    high_season_single_supplement_eur: 0,
    high_season_single_supplement_non_eur: 0,
    high_season_triple_reduction_eur: 0,
    high_season_triple_reduction_non_eur: 0,
    high_season_suite_eur: 0,
    high_season_suite_non_eur: 0,
    high_season_from: '',
    high_season_to: '',
    // PPD Model - Peak Season
    peak_season_ppd_eur: 0,
    peak_season_ppd_non_eur: 0,
    peak_season_single_supplement_eur: 0,
    peak_season_single_supplement_non_eur: 0,
    peak_season_triple_reduction_eur: 0,
    peak_season_triple_reduction_non_eur: 0,
    peak_season_suite_eur: 0,
    peak_season_suite_non_eur: 0,
    peak_season_from: '',
    peak_season_to: '',
    peak_season_2_from: '',
    peak_season_2_to: '',
    // Supplements
    supplements: [] as Supplement[],
    // Validity
    rate_valid_from: today,
    rate_valid_to: nextYear,
    tier: 'standard',
    supplier_id: '',
    supplier_name: '',
    notes: '',
    is_active: true
  })

  // Active supplement tab for editing
  const [activeSupplementTab, setActiveSupplementTab] = useState<SupplementType | null>(null)
  const { items: supplementItems, all: supplementAll, labelFor: supplementLabelFor } = useVocabulary('hotel_supplement')
  // The vocabulary's word when the key is known; the stored snapshot otherwise.
  const supplementLabel = (s: Supplement) => (supplementAll.some(i => i.key === s.type) ? t(supplementLabelFor(s.type)) : s.name)

  // Toast helpers
  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
  }

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(x => x.id !== id))
  }

  // Generate service code based on city
  const generateServiceCode = (city?: string) => {
    const prefix = 'ACC'
    const cityCode = city ? city.substring(0, 3).toUpperCase() : 'XXX'
    const random = Math.random().toString(36).substring(2, 5).toUpperCase()
    return `${prefix}-${cityCode}-${random}`
  }

  // Fetch rates

  // The preferred star: the engine's default among several hotels in the
  // same city + tier (one per scope, migration 354).
  const onPreferredToggled = (r: PreferredToggleResult) => {
    if (r.ok) showToast('success', r.preferred ? t('{name} is now the preferred hotel for {scope}', { name: r.name || t('Hotel'), scope: r.scope ?? '' }) : t('{name} is no longer preferred', { name: r.name || t('Hotel') }))
    else showToast('error', t(r.error || 'Could not update'))
    fetchRates()
  }

  const fetchRates = async () => {
    try {
      const response = await fetch('/api/rates/hotels')
      const data = await response.json()
      if (data.success) {
        setRates(data.data)
      }
    } catch (error) {
      console.error('Error fetching rates:', error)
      showToast('error', t('Failed to load accommodation rates'))
    } finally {
      setLoading(false)
    }
  }

  // Fetch hotel suppliers (companies only)
  const fetchSuppliers = async () => {
    try {
      const response = await fetch('/api/suppliers?type=hotel&status=active')
      const data = await response.json()
      if (data.success) {
        setSuppliers(data.data)
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error)
    }
  }

  useEffect(() => {
    setMounted(true)
    fetchRates()
    fetchSuppliers()
  }, [])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedCity, selectedSupplier, showInactive, filterTier, itemsPerPage, noAreaOnly])

  // Handle form changes
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }))
  }

  // Handle supplier selection - only sets supplier info, NOT hotel name
  // The supplier's hotels, for the property picker. Empty for "no supplier".
  const loadHotelProperties = async (supplierId: string) => {
    if (!supplierId) { setHotelProps([]); return }
    try {
      const res = await fetch(`/api/suppliers/${supplierId}/properties?type=hotel&active_only=true`)
      const data = await res.json().catch(() => ({}))
      setHotelProps(res.ok && data.success ? data.data : [])
    } catch { setHotelProps([]) }
  }

  const handleHotelPick = (value: string) => {
    if (value === NEW_PROPERTY) {
      setFormData(prev => ({ ...prev, property_id: '', property_name: '' }))
      return
    }
    const prop = hotelProps.find(hp => hp.id === value)
    // The property knows what kind of place it is (Suppliers → Properties →
    // Accommodation type); the rate inherits it rather than asking again.
    const inherited = prop?.accommodation_type
    setFormData(prev => ({
      ...prev,
      property_id: value,
      property_name: prop?.name || prev.property_name,
      ...(prop?.city ? { city: prev.city || prop.city } : {}),
      ...(inherited ? { property_type: inherited } : {}),
    }))
  }

  const handleSupplierSelect = (supplierId: string) => {
    const supplier = suppliers.find(s => s.id === supplierId)
    setFormData(prev => ({
      ...prev,
      supplier_id: supplierId,
      property_id: '',
      supplier_name: supplier?.name || ''
    }))
    void loadHotelProperties(supplierId)
  }

  // Handle city change - update service code if empty
  const handleCityChange = (city: string) => {
    setFormData(prev => ({
      ...prev,
      city,
      // An area belongs to one city: a new city starts with none chosen.
      zone: prev.city === city ? prev.zone : '',
      service_code: prev.service_code || generateServiceCode(city)
    }))
  }

  // Handle checkbox
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: checked
    }))
  }

  // Open modal for new rate
  const handleAddNew = () => {
    setEditingRate(null)
    setRateCurrency('')
    setPeriods([])
    setFormData({
      service_code: '',
      property_name: '',
    property_id: '',
      property_type: 'hotel',
      city: '',
      zone: '',
      board_basis: 'bb',
      // Hotel contacts
      contact_name: '',
      contact_email: '',
      contact_phone: '',
      reservations_email: '',
      reservations_phone: '',
      // PPD Model - Low Season
      ppd_eur: 0,
      ppd_non_eur: 0,
      single_supplement_eur: 0,
      single_supplement_non_eur: 0,
      triple_reduction_eur: 0,
      triple_reduction_non_eur: 0,
      suite_rate_eur: 0,
      suite_rate_non_eur: 0,
      low_season_from: '',
      low_season_to: '',
      // PPD Model - High Season
      high_season_ppd_eur: 0,
      high_season_ppd_non_eur: 0,
      high_season_single_supplement_eur: 0,
      high_season_single_supplement_non_eur: 0,
      high_season_triple_reduction_eur: 0,
      high_season_triple_reduction_non_eur: 0,
      high_season_suite_eur: 0,
      high_season_suite_non_eur: 0,
      high_season_from: '',
      high_season_to: '',
      // PPD Model - Peak Season
      peak_season_ppd_eur: 0,
      peak_season_ppd_non_eur: 0,
      peak_season_single_supplement_eur: 0,
      peak_season_single_supplement_non_eur: 0,
      peak_season_triple_reduction_eur: 0,
      peak_season_triple_reduction_non_eur: 0,
      peak_season_suite_eur: 0,
      peak_season_suite_non_eur: 0,
      peak_season_from: '',
      peak_season_to: '',
      peak_season_2_from: '',
      peak_season_2_to: '',
      // Supplements
      supplements: [] as Supplement[],
      // Validity
      rate_valid_from: today,
      rate_valid_to: nextYear,
      tier: 'standard',
      supplier_id: '',
      supplier_name: '',
      notes: '',
      is_active: true
    })
    setPreferred(false)
    setActiveSupplementTab(null)
    setShowModal(true)
  }

  // Add a supplement
  const handleAddSupplement = (type: SupplementType) => {
    const option = supplementItems.find(o => o.key === type)
    if (!option || formData.supplements.some(s => s.type === type)) return

    const newSupplement: Supplement = {
      type,
      name: option.label,
      low_season: { eur: 0, non_eur: 0 },
      high_season: { eur: 0, non_eur: 0 },
      peak_season: { eur: 0, non_eur: 0 },
    }

    setFormData(prev => ({
      ...prev,
      supplements: [...prev.supplements, newSupplement]
    }))
    setActiveSupplementTab(type)
  }

  // Remove a supplement
  const handleRemoveSupplement = (type: SupplementType) => {
    setFormData(prev => ({
      ...prev,
      supplements: prev.supplements.filter(s => s.type !== type)
    }))
    if (activeSupplementTab === type) {
      setActiveSupplementTab(formData.supplements.length > 1 ? formData.supplements[0]?.type : null)
    }
  }

  // Update supplement rates
  const handleSupplementChange = (type: SupplementType, season: 'low_season' | 'high_season' | 'peak_season', currency: 'eur' | 'non_eur', value: number) => {
    setFormData(prev => ({
      ...prev,
      supplements: prev.supplements.map(s =>
        s.type === type
          ? { ...s, [season]: { ...s[season], [currency]: value } }
          : s
      )
    }))
  }

  // Calculate room rates from PPD model
  const calculateRoomRates = (ppd: number, singleSupp: number, tripleRed: number) => ({
    single: ppd + singleSupp,
    double: ppd * 2,
    triple: (ppd - tripleRed) * 3
  })

  // Open modal for editing
  const handleEdit = (rate: AccommodationRate) => {
    setEditingRate(rate)

    // Try to find matching supplier by name if supplier_id not set
    let supplierId = rate.supplier_id || ''
    if (!supplierId && rate.supplier_name) {
      const matchingSupplier = suppliers.find(s =>
        s.name.toLowerCase() === rate.supplier_name?.toLowerCase()
      )
      if (matchingSupplier) {
        supplierId = matchingSupplier.id
      }
    }

    // Migrate legacy room rates to PPD if PPD fields are empty
    // PPD = double_rate / 2
    const derivePPD = (doubleRate: number) => doubleRate / 2
    const deriveSingleSupp = (singleRate: number, ppd: number) => Math.max(0, singleRate - ppd)
    const deriveTripleRed = (tripleRate: number, ppd: number) => Math.max(0, ppd - (tripleRate / 3))

    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    // Legacy rows: fixed Low/High/Peak columns surface as editable named
    // periods (seasonsForRow derives them); saving writes them as periods.
    setPeriods(seasonsForRow(rate, 'accommodation'))
    setFormData({
      service_code: rate.service_code || '',
      property_name: rate.property_name || '',
      property_id: (rate as { property_id?: string | null }).property_id || '',
      property_type: rate.property_type || 'hotel',
      city: rate.city || '',
      zone: rate.zone || '',
      board_basis: rate.board_basis || 'bb',
      // Hotel contacts
      contact_name: rate.contact_name || '',
      contact_email: rate.contact_email || '',
      contact_phone: rate.contact_phone || '',
      reservations_email: rate.reservations_email || '',
      reservations_phone: rate.reservations_phone || '',
      // PPD Model - Low Season (use new fields or derive from legacy)
      ppd_eur: rate.ppd_eur || derivePPD(rate.double_rate_eur || 0),
      ppd_non_eur: rate.ppd_non_eur || derivePPD(rate.double_rate_non_eur || 0),
      single_supplement_eur: rate.single_supplement_eur || deriveSingleSupp(rate.single_rate_eur || 0, derivePPD(rate.double_rate_eur || 0)),
      single_supplement_non_eur: rate.single_supplement_non_eur || deriveSingleSupp(rate.single_rate_non_eur || 0, derivePPD(rate.double_rate_non_eur || 0)),
      triple_reduction_eur: rate.triple_reduction_eur || deriveTripleRed(rate.triple_rate_eur || 0, derivePPD(rate.double_rate_eur || 0)),
      triple_reduction_non_eur: rate.triple_reduction_non_eur || deriveTripleRed(rate.triple_rate_non_eur || 0, derivePPD(rate.double_rate_non_eur || 0)),
      suite_rate_eur: rate.suite_rate_eur || 0,
      suite_rate_non_eur: rate.suite_rate_non_eur || 0,
      low_season_from: rate.low_season_from || '',
      low_season_to: rate.low_season_to || '',
      // PPD Model - High Season
      high_season_ppd_eur: rate.high_season_ppd_eur || derivePPD(rate.high_season_double_eur || 0),
      high_season_ppd_non_eur: rate.high_season_ppd_non_eur || derivePPD(rate.high_season_double_non_eur || 0),
      high_season_single_supplement_eur: rate.high_season_single_supplement_eur || deriveSingleSupp(rate.high_season_single_eur || 0, derivePPD(rate.high_season_double_eur || 0)),
      high_season_single_supplement_non_eur: rate.high_season_single_supplement_non_eur || deriveSingleSupp(rate.high_season_single_non_eur || 0, derivePPD(rate.high_season_double_non_eur || 0)),
      high_season_triple_reduction_eur: rate.high_season_triple_reduction_eur || deriveTripleRed(rate.high_season_triple_eur || 0, derivePPD(rate.high_season_double_eur || 0)),
      high_season_triple_reduction_non_eur: rate.high_season_triple_reduction_non_eur || deriveTripleRed(rate.high_season_triple_non_eur || 0, derivePPD(rate.high_season_double_non_eur || 0)),
      high_season_suite_eur: rate.high_season_suite_eur || 0,
      high_season_suite_non_eur: rate.high_season_suite_non_eur || 0,
      high_season_from: rate.high_season_from || '',
      high_season_to: rate.high_season_to || '',
      // PPD Model - Peak Season
      peak_season_ppd_eur: rate.peak_season_ppd_eur || derivePPD(rate.peak_season_double_eur || 0),
      peak_season_ppd_non_eur: rate.peak_season_ppd_non_eur || derivePPD(rate.peak_season_double_non_eur || 0),
      peak_season_single_supplement_eur: rate.peak_season_single_supplement_eur || deriveSingleSupp(rate.peak_season_single_eur || 0, derivePPD(rate.peak_season_double_eur || 0)),
      peak_season_single_supplement_non_eur: rate.peak_season_single_supplement_non_eur || deriveSingleSupp(rate.peak_season_single_non_eur || 0, derivePPD(rate.peak_season_double_non_eur || 0)),
      peak_season_triple_reduction_eur: rate.peak_season_triple_reduction_eur || deriveTripleRed(rate.peak_season_triple_eur || 0, derivePPD(rate.peak_season_double_eur || 0)),
      peak_season_triple_reduction_non_eur: rate.peak_season_triple_reduction_non_eur || deriveTripleRed(rate.peak_season_triple_non_eur || 0, derivePPD(rate.peak_season_double_non_eur || 0)),
      peak_season_suite_eur: rate.peak_season_suite_eur || 0,
      peak_season_suite_non_eur: rate.peak_season_suite_non_eur || 0,
      peak_season_from: rate.peak_season_from || '',
      peak_season_to: rate.peak_season_to || '',
      peak_season_2_from: rate.peak_season_2_from || '',
      peak_season_2_to: rate.peak_season_2_to || '',
      // Supplements
      supplements: rate.supplements || [],
      // Validity
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      tier: rate.tier || 'standard',
      supplier_id: supplierId,
      supplier_name: rate.supplier_name || rate.supplier?.name || '',
      notes: rate.notes || '',
      is_active: rate.is_active
    })
    setPreferred(rate.is_preferred === true)
    setActiveSupplementTab(rate.supplements && rate.supplements.length > 0 ? rate.supplements[0].type : null)
    void loadHotelProperties(rate.supplier_id || '')
    setShowModal(true)
  }

  // Submit form
  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // A rate IS its dated periods (migration 379): there is no default price
    // for the dates in between, so a rate with no period prices nothing.
    if (periods.length === 0) {
      showToast('error', t('Add at least one rate period — the dates this hotel rate covers, and its price.'))
      return
    }
    guard(async () => {
      // Calculate legacy room rates from PPD for backward compatibility
      const lowRates = calculateRoomRates(formData.ppd_eur, formData.single_supplement_eur, formData.triple_reduction_eur)
      const lowRatesNonEur = calculateRoomRates(formData.ppd_non_eur, formData.single_supplement_non_eur, formData.triple_reduction_non_eur)
      const highRates = calculateRoomRates(formData.high_season_ppd_eur, formData.high_season_single_supplement_eur, formData.high_season_triple_reduction_eur)
      const highRatesNonEur = calculateRoomRates(formData.high_season_ppd_non_eur, formData.high_season_single_supplement_non_eur, formData.high_season_triple_reduction_non_eur)
      const peakRates = calculateRoomRates(formData.peak_season_ppd_eur, formData.peak_season_single_supplement_eur, formData.peak_season_triple_reduction_eur)
      const peakRatesNonEur = calculateRoomRates(formData.peak_season_ppd_non_eur, formData.peak_season_single_supplement_non_eur, formData.peak_season_triple_reduction_non_eur)

      // Generate service code if empty and prepare data
      const dataToSubmit = {
        ...formData,
        property_id: formData.property_id || null,
        ...rateCurrencyPatch(rateCurrency, (editingRate as { rate_currency?: string | null } | null)?.rate_currency),
        // Dated periods (C3.2b). Sent only when the form has any or is
        // clearing what a rate already had, so a database without migration
        // 305 never sees the column named.
        ...(periods.length > 0 || (editingRate as { seasons?: unknown } | null)?.seasons
          ? { seasons: periods }
          : {}),
        service_code: formData.service_code || generateServiceCode(formData.city),
        // Include calculated legacy room rates for backward compatibility
        single_rate_eur: lowRates.single,
        double_rate_eur: lowRates.double,
        triple_rate_eur: lowRates.triple,
        single_rate_non_eur: lowRatesNonEur.single,
        double_rate_non_eur: lowRatesNonEur.double,
        triple_rate_non_eur: lowRatesNonEur.triple,
        high_season_single_eur: highRates.single,
        high_season_double_eur: highRates.double,
        high_season_triple_eur: highRates.triple,
        high_season_single_non_eur: highRatesNonEur.single,
        high_season_double_non_eur: highRatesNonEur.double,
        high_season_triple_non_eur: highRatesNonEur.triple,
        peak_season_single_eur: peakRates.single,
        peak_season_double_eur: peakRates.double,
        peak_season_triple_eur: peakRates.triple,
        peak_season_single_non_eur: peakRatesNonEur.single,
        peak_season_double_non_eur: peakRatesNonEur.double,
        peak_season_triple_non_eur: peakRatesNonEur.triple,
      }

      try {
        const url = editingRate
          ? `/api/rates/hotels/${editingRate.id}`
          : '/api/rates/hotels'

        const method = editingRate ? 'PUT' : 'POST'

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dataToSubmit)
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          const errorMsg = t(data.error || data.hint || msg('HTTP error {status}'), { status: response.status })
          console.error('API error:', data)
          showToast('error', errorMsg)
          return
        }

        if (data.data) {
          // Write the preferred flag through the star endpoint, which clears
          // it on this row's city+tier siblings. Only when it actually changed.
          const was = editingRate ? editingRate.is_preferred === true : false
          if (data.data.id && preferred !== was) {
            try {
              const pref = await fetch('/api/rates/preferred', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ table: 'accommodation_rates', id: data.data.id, preferred }),
              })
              const pr = await pref.json()
              if (!pr.success) showToast('error', t(pr.error || 'Saved, but could not update Preferred'))
            } catch {
              showToast('error', t('Saved, but could not update Preferred'))
            }
          }
          showToast('success', editingRate ? t('{name} updated!', { name: formData.property_name }) : t('{name} created!', { name: formData.property_name }, 'hotel'))
          setShowModal(false)
          fetchRates()
        } else {
          showToast('error', t('No data returned from server. Check console for details.'))
          console.error('No data in response:', data)
        }
      } catch (error) {
        console.error('Error saving rate:', error)
        showToast('error', t('Failed to save accommodation rate'))
      }
  })
  }

  // Delete rate
  const handleDelete = async (id: string, name: string) => {
    const confirmed = await dialog.confirmDelete(t('Hotel', undefined, 'delete'), 
      t('Are you sure you want to delete "{name}"? This action cannot be undone.', { name: name })
    )

    if (!confirmed) return

    try {
      const response = await fetch(`/api/rates/hotels/${id}`, {
      method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        showToast('success', t('{name} deleted!', { name }, 'hotel'))
        fetchRates()
      } else {
        await dialog.alert(t('Error'), t(data.error || 'Failed to delete'), 'warning')
      }
    } catch (error) {
      console.error('Error deleting rate:', error)
      await dialog.alert(t('Error'), t('Failed to delete. Please try again.'), 'warning')
    }
  }

  // Clone/Duplicate a hotel rate
  const handleClone = (rate: AccommodationRate) => {
    setEditingRate(null) // This is a new record
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    // Legacy rows: fixed Low/High/Peak columns surface as editable named
    // periods (seasonsForRow derives them); saving writes them as periods.
    setPeriods(seasonsForRow(rate, 'accommodation'))
    setFormData({
      service_code: '', // Will be auto-generated
      property_name: rate.property_name,
      property_id: (rate as { property_id?: string | null }).property_id || '',
      property_type: rate.property_type || 'hotel',
      city: rate.city || '',
      zone: rate.zone || '',
      board_basis: rate.board_basis || 'bb',
      // Hotel contacts
      contact_name: rate.contact_name || '',
      contact_email: rate.contact_email || '',
      contact_phone: rate.contact_phone || '',
      reservations_email: rate.reservations_email || '',
      reservations_phone: rate.reservations_phone || '',
      // PPD Model - Low Season
      ppd_eur: rate.ppd_eur || 0,
      ppd_non_eur: rate.ppd_non_eur || 0,
      single_supplement_eur: rate.single_supplement_eur || 0,
      single_supplement_non_eur: rate.single_supplement_non_eur || 0,
      triple_reduction_eur: rate.triple_reduction_eur || 0,
      triple_reduction_non_eur: rate.triple_reduction_non_eur || 0,
      suite_rate_eur: rate.suite_rate_eur || 0,
      suite_rate_non_eur: rate.suite_rate_non_eur || 0,
      low_season_from: rate.low_season_from || '',
      low_season_to: rate.low_season_to || '',
      // PPD Model - High Season
      high_season_ppd_eur: rate.high_season_ppd_eur || 0,
      high_season_ppd_non_eur: rate.high_season_ppd_non_eur || 0,
      high_season_single_supplement_eur: rate.high_season_single_supplement_eur || 0,
      high_season_single_supplement_non_eur: rate.high_season_single_supplement_non_eur || 0,
      high_season_triple_reduction_eur: rate.high_season_triple_reduction_eur || 0,
      high_season_triple_reduction_non_eur: rate.high_season_triple_reduction_non_eur || 0,
      high_season_suite_eur: rate.high_season_suite_eur || 0,
      high_season_suite_non_eur: rate.high_season_suite_non_eur || 0,
      high_season_from: rate.high_season_from || '',
      high_season_to: rate.high_season_to || '',
      // PPD Model - Peak Season
      peak_season_ppd_eur: rate.peak_season_ppd_eur || 0,
      peak_season_ppd_non_eur: rate.peak_season_ppd_non_eur || 0,
      peak_season_single_supplement_eur: rate.peak_season_single_supplement_eur || 0,
      peak_season_single_supplement_non_eur: rate.peak_season_single_supplement_non_eur || 0,
      peak_season_triple_reduction_eur: rate.peak_season_triple_reduction_eur || 0,
      peak_season_triple_reduction_non_eur: rate.peak_season_triple_reduction_non_eur || 0,
      peak_season_suite_eur: rate.peak_season_suite_eur || 0,
      peak_season_suite_non_eur: rate.peak_season_suite_non_eur || 0,
      peak_season_from: rate.peak_season_from || '',
      peak_season_to: rate.peak_season_to || '',
      peak_season_2_from: rate.peak_season_2_from || '',
      peak_season_2_to: rate.peak_season_2_to || '',
      // Supplements
      supplements: rate.supplements || [],
      // Validity
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      tier: rate.tier || 'standard',
      supplier_id: rate.supplier_id || '',
      supplier_name: rate.supplier_name || rate.supplier?.name || '',
      notes: rate.notes || '',
      is_active: rate.is_active
    })
    // A clone is a NEW row; preferred is one-per-scope, so it does not carry over.
    setPreferred(false)
    setActiveSupplementTab(rate.supplements && rate.supplements.length > 0 ? rate.supplements[0].type : null)
    setShowModal(true)
    showToast('success', t('Hotel rate duplicated - modify and save as new'))
  }

  // Export to CSV - exports all filtered hotels with full details
  // Import from CSV
  // Filter rates
  const filteredRates = rates.filter(rate => {
    const matchesSearch = searchTerm === '' || 
      rate.property_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.service_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.supplier?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.contact_name?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesCity = selectedCity === 'all' || rate.city === selectedCity
    const matchesSupplier = selectedSupplier === 'all' || rate.supplier_id === selectedSupplier
    const matchesActive = showInactive || rate.is_active
    const matchesTier = filterTier === null || rate.tier === filterTier
    // Hotels in a city that has zones but with none chosen yet (D7).
    const matchesArea = !noAreaOnly || (!rate.zone && zonesOfCity(zones, rate.city).length > 0)

    return matchesSearch && matchesCity && matchesSupplier && matchesActive && matchesTier && matchesArea
  })

  // Pagination calculations
  const totalItems = filteredRates.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedRates = filteredRates.slice(startIndex, endIndex)

  // Bulk selection helpers
  const allFilteredSelected = filteredRates.length > 0 && filteredRates.every(r => selectedIds.has(r.id))

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredRates.map(r => r.id)))
    }
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    const confirmed = await dialog.confirmDelete(t('Hotels', undefined, 'delete'),
      tn(ids.length, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })
    )

    if (!confirmed) return

    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/rates/hotels/${id}`, { method: 'DELETE' }))
      )
      const succeededIds = ids.filter((_, i) => {
        const r = results[i]
        return r.status === 'fulfilled' && r.value.ok
      })
      const failed = ids.length - succeededIds.length

      await fetchRates()
      setSelectedIds(prev => {
        const next = new Set(prev)
        succeededIds.forEach(id => next.delete(id))
        return next
      })

      if (failed === 0) {
        showToast('success', tn(succeededIds.length, { one: 'Deleted {count} rate(s)', other: 'Deleted {count} rate(s)' }))
      } else {
        showToast('error', t('Deleted {done} of {total} — {failed} failed', { done: succeededIds.length, total: ids.length, failed }))
      }
    } catch (error) {
      console.error('Error bulk deleting rates:', error)
      showToast('error', t('Failed to delete selected rates'))
    } finally {
      setBulkDeleting(false)
    }
  }

  // Get unique cities from data
  const usedCities = Array.from(new Set(rates.map(r => r.city).filter(Boolean))).sort()

  // Stats
  const activeRates = rates.filter(r => r.is_active).length
  const linkedRates = rates.filter(r => r.supplier_id).length
  const avgRate = averageRateInOneCurrency(rates, r => r.double_rate_eur, r => r.rate_currency)

  // Prevent hydration mismatch
  if (!mounted) {
    return null
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading hotels...')}</p>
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

      <RatePageHeader
        icon={Building2}
        title={t('Hotels')}
        subtitle={`${tn(rates.length, { one: '{count} hotel', other: '{count} hotels' })} · ${tn(usedCities.length, { one: '{count} city', other: '{count} cities' })}`}
        table="accommodation_rates"
        onImported={fetchRates}
        extra={<>
          <RateHeaderLink href="/rates/hotels/read-sheet" icon={FileText}>{t('Read a rate sheet')}</RateHeaderLink>
          <RateHeaderLink href="/suppliers?type=hotel" icon={Building2}>{t('Hotel companies')}</RateHeaderLink>
        </>}
        addLabel={t('Add hotel')}
        onAdd={handleAddNew}
      />

      <div className="container mx-auto px-4 lg:px-6 py-6">
        <RateStats stats={[
          { label: t('Hotels'), value: rates.length },
          { label: t('Active', undefined, 'several'), value: activeRates, tone: 'green' },
          { label: t('Linked to a company'), value: linkedRates },
          { label: t('Avg. double (low season)'), value: fmtAverage(avgRate) },
          { label: t('Cities'), value: usedCities.length },
        ]} />

        {/* Search, Filters & View Toggle */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-3 mb-4">
          <div className="flex flex-col md:flex-row md:flex-wrap gap-3">
            <div className="flex-1 relative min-w-[14rem]">
              <input
                type="text"
                placeholder={t('Search by hotel name, code, company, or contact...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
              />
            </div>

            {/* City Filter */}
            <div className="md:w-40 relative">
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm appearance-none"
              >
                <option value="all">{t('All Cities')}</option>
                {usedCities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {zones.length > 0 && (
              <label className="flex items-center gap-1.5 text-sm text-gray-600 whitespace-nowrap">
                <input type="checkbox" checked={noAreaOnly} onChange={e => setNoAreaOnly(e.target.checked)} className="rounded border-gray-300" />
                {t('No area yet')}
              </label>
            )}

            {/* Supplier/Company Filter */}
            <div className="md:w-48 relative">
              <select
                value={selectedSupplier}
                onChange={(e) => setSelectedSupplier(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm appearance-none"
              >
                <option value="all">{t('All Companies')}</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <Building2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {/* Tier Filter */}
            <div className="relative">
              <VocabSelect kind="tier" value={filterTier || 'all'} onChange={v => setFilterTier(v === 'all' ? null : v)} emptyValue="all" placeholder={t('All Tiers')} className="w-full md:w-36 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm appearance-none pr-8" />
              <Crown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            <button
              onClick={() => setShowInactive(!showInactive)}
              aria-pressed={!showInactive}
              className={`whitespace-nowrap px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
                showInactive 
                  ? 'bg-gray-100 border border-gray-300 text-gray-700' 
                  : 'bg-white border border-green-300 text-green-700'
              }`}
            >
              {showInactive ? t('Show All') : t('Active Only')}
            </button>

            {/* View Toggle */}
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded ${viewMode === 'table' ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                title={t('Table View')}
              >
                <Table2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded ${viewMode === 'cards' ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                title={t('Card View')}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('compact')}
                className={`p-1.5 rounded ${viewMode === 'compact' ? 'bg-white shadow text-primary-600' : 'text-gray-500 hover:text-gray-700'}`}
                title={t('Compact View')}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-600">
              <SentenceWith text={t('Showing {shown} of {total} hotels', { total: rates.length })} parts={{ shown: <span className="font-bold text-gray-900">{filteredRates.length}</span> }} />
            </p>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-white rounded-lg shadow-md border border-gray-200 p-3 mb-4 flex items-center justify-between">
            <span className="text-sm font-medium text-gray-700">{t('{count} selected', { count: selectedIds.size })}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium"
              >
                {t('Clear selection')}
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={bulkDeleting}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" />
                {bulkDeleting ? t('Deleting...') : t('Delete Selected')}
              </button>
            </div>
          </div>
        )}

        {/* TABLE VIEW */}
        {viewMode === 'table' && (
          <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-2 text-center w-10">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-600"
                        aria-label={t('Select all hotels')}
                      />
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600 min-w-[13rem]">{t('Hotel')}</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Company')}</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Tier')}</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('City')}</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Board', undefined, 'hotel')}</th>
                    <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">{t('PP Dbl')}</th>
                    <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">{t('Peak PP Dbl')}</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Status')}</th>
                    <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedRates.map((rate, index) => (
                    <tr key={rate.id} className={`${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-gray-100 transition-colors`}>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(rate.id)}
                          onChange={() => toggleSelect(rate.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-600"
                          aria-label={t('Select {name}', { name: rate.property_name })}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{rate.property_name}</p>
                          <p className="text-xs text-gray-500 font-mono whitespace-nowrap">{rate.service_code}</p>
                          {rate.contact_name && (
                            <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                              <User className="w-3 h-3" /> {rate.contact_name}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {(rate.supplier?.name || rate.supplier_name) ? (
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-gray-400" />
                            <span className="text-sm text-gray-700">{rate.supplier?.name || rate.supplier_name}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <TierBadge tier={rate.tier} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                          {rate.city || '—'}
                        </span>
                        {rate.zone
                          ? <span className="block mt-1 text-xs text-gray-500">{zoneLabel(zones, rate.city, rate.zone)}</span>
                          : zonesOfCity(zones, rate.city).length > 0 && <span className="block mt-1 text-xs text-amber-700">{t('No area yet')}</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                          <VocabLabel kind="board_basis" value={rate.board_basis} fallback="BB" />
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-bold text-green-600">
                          {ppdCell(rate, 'current')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm text-amber-600">
                          {ppdCell(rate, 'top')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          rate.is_active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {rate.is_active ? t('Active') : t('Inactive')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1">
                          <PreferredStar table="accommodation_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} />
                          <button
                            onClick={() => handleEdit(rate)}
                            className="p-1.5 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded transition-colors"
                            title={t('Edit')}
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleClone(rate)}
                            className="p-1.5 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                            title={t('Duplicate')}
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(rate.id, rate.property_name)}
                            className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                            title={t('Delete')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {paginatedRates.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-4 py-12 text-center text-gray-500">
                        <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <p className="text-sm font-medium">{t('No hotels found')}</p>
                        <button
                          onClick={handleAddNew}
                          className="mt-3 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                        >
                          {t('Add Your First Hotel')}
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalItems > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
              />
            )}
          </div>
        )}

        {/* CARD VIEW */}
        {viewMode === 'cards' && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedRates.map((rate) => (
                <div key={rate.id} className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-base font-semibold text-gray-900">{rate.property_name}</h3>
                        <p className="text-xs text-gray-500 font-mono">{rate.service_code}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        rate.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {rate.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <TierBadge tier={rate.tier} />
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                        <VocabLabel kind="board_basis" value={rate.board_basis} fallback="BB" />
                      </span>
                      {rate.city && (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">
                          {rate.city}
                        </span>
                      )}
                    </div>

                    {(rate.supplier?.name || rate.supplier_name) && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                        <Building2 className="w-4 h-4" />
                        <span>{rate.supplier?.name || rate.supplier_name}</span>
                      </div>
                    )}

                    {rate.contact_name && (
                      <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                        <User className="w-4 h-4" />
                        <span>{rate.contact_name}</span>
                        {rate.contact_email && (
                          <a href={`mailto:${rate.contact_email}`} className="text-primary-600 hover:underline">
                            <Mail className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {rate.contact_phone && (
                          <a href={`tel:${rate.contact_phone}`} className="text-primary-600 hover:underline">
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}

                    <div className="pt-3 border-t border-gray-100 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="text-center">
                          <p className="text-xs text-blue-600 font-medium">{t('PP Dbl now')}</p>
                          <p className="text-sm font-bold text-gray-700">{ppdCell(rate, 'current')}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-red-600 font-medium">{t('Peak')}</p>
                          <p className="text-sm font-bold text-gray-700">{ppdCell(rate, 'top')}</p>
                        </div>
                      </div>
                      {/* Each period on its own line: the list used to show a
                          count, so a period with a blank rate — which the
                          engine refuses to price — was invisible here. */}
                      <RatePeriodLines
                        row={rate}
                        entity="accommodation"
                        formatRate={(v) => fmtRate(v, rate, 0)}
                      />
                    </div>
                  </div>

                  <div className="flex border-t border-gray-200 divide-x divide-gray-200">
                    <div className="flex items-center justify-center px-1">
                      <PreferredStar table="accommodation_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} />
                    </div>
                    <button
                      onClick={() => handleEdit(rate)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                      {t('Edit')}
                    </button>
                    <button
                      onClick={() => handleClone(rate)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-green-600 hover:bg-green-50 transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                      {t('Clone')}
                    </button>
                    <button
                      onClick={() => handleDelete(rate.id, rate.property_name)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      {t('Delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {totalItems > 0 && (
              <div className="mt-4 bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  itemsPerPage={itemsPerPage}
                  onPageChange={setCurrentPage}
                  onItemsPerPageChange={setItemsPerPage}
                />
              </div>
            )}
          </>
        )}

        {/* COMPACT VIEW */}
        {viewMode === 'compact' && (
          <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
            <div className="divide-y divide-gray-100">
              {paginatedRates.map((rate) => (
                <div key={rate.id} className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${rate.is_active ? 'bg-green-500' : 'bg-gray-300'}`} />
                    <span className="text-sm font-medium text-gray-900 truncate">{rate.property_name}</span>
                    <TierBadge tier={rate.tier} />
                    {rate.city && (
                      <span className="hidden md:inline px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{rate.city}</span>
                    )}
                    {(rate.supplier?.name || rate.supplier_name) && (
                      <span className="hidden lg:flex items-center gap-1 text-xs text-gray-500">
                        <Building2 className="w-3 h-3" />
                        {rate.supplier?.name || rate.supplier_name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-sm font-bold text-green-600">{ppdCell(rate, 'current')}</span>
                    <div className="flex items-center gap-1">
                      <PreferredStar table="accommodation_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} className="p-1" />
                      <button
                        onClick={() => handleEdit(rate)}
                        className="p-1 text-gray-400 hover:text-primary-600 transition-colors"
                        title={t('Edit')}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleClone(rate)}
                        className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                        title={t('Duplicate')}
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(rate.id, rate.property_name)}
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                        title={t('Delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {totalItems > 0 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
              />
            )}
          </div>
        )}
      </div>

      {/* ADD/EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between z-10">
              <h2 className="text-lg font-bold text-gray-900">
                {editingRate ? t('Edit Hotel') : t('Add New Hotel')}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4">
              {/* SECTION 1: Hotel Information */}
              <div className="mb-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">1</span>
                  {t('Hotel Information')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Company / Supplier')}</label>
                    <select
                      value={formData.supplier_id}
                      onChange={(e) => handleSupplierSelect(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    >
                      <option value="">{t('Select company (optional)...')}</option>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      <Link href="/suppliers?type=hotel" className="text-primary-600 hover:underline flex items-center gap-1 inline">
                        <Plus className="w-3 h-3" /> {t('Add new company')}
                      </Link>
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Code')}</label>
                    <input
                      type="text"
                      name="service_code"
                      value={formData.service_code}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm bg-gray-50"
                      placeholder={t('Auto-generated')}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Hotel Name *')}</label>
                    {/* Supplier-HAS-properties: with a supplier chosen, the
                        hotel comes from that supplier's properties (Suppliers →
                        Properties). Typing a new name still works — the API
                        creates the hotel under the supplier on save. */}
                    {hotelProps.length > 0 && formData.supplier_id ? (
                      <>
                        <select
                          value={formData.property_id || NEW_PROPERTY}
                          onChange={(e) => handleHotelPick(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                        >
                          <option value={NEW_PROPERTY}>{t('+ New hotel…')}</option>
                          {hotelProps.map(hp => (
                            <option key={hp.id} value={hp.id}>{hp.name}{hp.city ? ` (${hp.city})` : ''}</option>
                          ))}
                        </select>
                        {!formData.property_id && (
                          <input
                            type="text"
                            name="property_name"
                            value={formData.property_name}
                            onChange={handleChange}
                            required
                            placeholder={t('e.g., Hilton Cairo Heliopolis')}
                            className="w-full px-3 py-2 mt-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                          />
                        )}
                      </>
                    ) : (
                      <input
                        type="text"
                        name="property_name"
                        value={formData.property_name}
                        onChange={handleChange}
                        required
                        placeholder={t('e.g., Hilton Cairo Heliopolis')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('City *')}</label>
                    <select
                      name="city"
                      value={formData.city}
                      onChange={(e) => handleCityChange(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    >
                      <option value="">{t('Select City...')}</option>
                      {cityOptionsFor(cityOptions, formData.city || '').map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>
                  {zonesOfCity(zones, formData.city).length > 0 && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t('Area *')}</label>
                      <select
                        name="zone"
                        value={formData.zone}
                        onChange={e => setFormData(prev => ({ ...prev, zone: e.target.value }))}
                        required
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      >
                        <option value="">{t('Select area…')}</option>
                        {zonesOfCity(zones, formData.city).sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.rank - b.rank).map(z => (
                          <option key={z.key} value={z.key}>{z.label}{z.is_default ? t(' (default)') : ''}</option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-gray-500">{t('Where in {city} the hotel is. Transfers to it are priced for this area.', { city: formData.city })}</p>
                      <ZoneSuggestionHint
                        propertyId={formData.property_id}
                        city={formData.city}
                        excludeRateId={editingRate?.id}
                        current={formData.zone}
                        zones={zones}
                        onUse={key => setFormData(prev => ({ ...prev, zone: key }))}
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Property Type *')}</label>
                    <VocabSelect kind="hotel_property_type" name="property_type" value={formData.property_type} onChange={v => setFormData({ ...formData, property_type: v })} required placeholder={null}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
                  </div>
                  <RateCurrencyField compact value={rateCurrency} onChange={setRateCurrency} />
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Board Basis')}</label>
                    <VocabSelect kind="board_basis" name="board_basis" value={formData.board_basis} onChange={v => setFormData({ ...formData, board_basis: v })} placeholder={null}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
                  </div>
                </div>
              </div>

              {/* SECTION 2: Hotel Contacts (NEW) */}
              <div className="mb-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">2</span>
                  {t('Hotel Contacts')}
                </h3>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        <User className="w-3 h-3 inline mr-1" />
                        {t('Sales Contact Name')}
                      </label>
                      <input
                        type="text"
                        name="contact_name"
                        value={formData.contact_name}
                        onChange={handleChange}
                        placeholder={t('e.g., Ahmed Hassan')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        <Mail className="w-3 h-3 inline mr-1" />
                        {t('Sales Email')}
                      </label>
                      <input
                        type="email"
                        name="contact_email"
                        value={formData.contact_email}
                        onChange={handleChange}
                        placeholder={t('sales@hotel.com')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        <Phone className="w-3 h-3 inline mr-1" />
                        {t('Sales Phone')}
                      </label>
                      <input
                        type="tel"
                        name="contact_phone"
                        value={formData.contact_phone}
                        onChange={handleChange}
                        placeholder={t('+20 xxx xxx xxxx')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        <AtSign className="w-3 h-3 inline mr-1" />
                        {t('Reservations Email')}
                      </label>
                      <input
                        type="email"
                        name="reservations_email"
                        value={formData.reservations_email}
                        onChange={handleChange}
                        placeholder={t('reservations@hotel.com')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        <Phone className="w-3 h-3 inline mr-1" />
                        {t('Reservations Phone')}
                      </label>
                      <input
                        type="tel"
                        name="reservations_phone"
                        value={formData.reservations_phone}
                        onChange={handleChange}
                        placeholder={t('+20 xxx xxx xxxx')}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 3: Service Tier */}
              <div className="mb-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs font-bold">3</span>
                  {t('Service Tier')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  <TierPicker value={formData.tier} onChange={tier => setFormData({ ...formData, tier })} />
                </div>
              </div>

              {/* SECTION 4: Low Season Rates - PPD Model */}
              <div className="mb-6">
                <div className="mb-4">
                  <RatePeriodsEditor
                    entity="accommodation"
                    periods={periods}
                    onChange={setPeriods}
                    currencyLabel={rateCode}
                  />
                </div>

                {/* A rate IS its dated periods (migration 379). There used to be a
                    "Default rate" section here, described as the price for dates no
                    period covers — which the engine has refused to do since #431: an
                    uncovered night is a gap. The first period is mirrored onto the
                    base columns on save, for readers that have no travel date. */}
              </div>

              {/* SECTION 7: Supplements */}
              <div className="mb-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">7</span>
                  {t('Supplements')}
                  <span className="text-xs font-normal text-gray-500 ml-2">{t('(Optional add-ons per night)')}</span>
                </h3>
                <p className="text-xs text-gray-500 -mt-2 mb-3">
                  {t("Offered in the Quote Builder under Hotel Services on nights at this hotel, per person per night — the low, high or peak price by the season of the hotel's rate period. Never added on their own.")}
                </p>
                <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                  {/* Add Supplement Dropdown */}
                  <div className="mb-4">
                    <label className="block text-xs font-medium text-primary-700 mb-2">{t('Add Supplement')}</label>
                    <div className="relative">
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAddSupplement(e.target.value as SupplementType)
                          }
                        }}
                        title={t('Select a supplement to add')}
                        className="w-full md:w-64 px-3 py-2 text-sm border border-primary-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white appearance-none"
                      >
                        <option value="">{t('Select a supplement to add...')}</option>
                        {/* The agency's list (Settings → Your vocabulary → Hotel
                            supplements); an entry's note is its group. */}
                        {supplementItems.filter(opt => !formData.supplements.some(s => s.type === opt.key)).map(opt => (
                          <option key={opt.key} value={opt.key}>
                            {opt.description ? `${t(opt.description)}: ` : ''}{t(opt.label)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary-400 pointer-events-none" />
                    </div>
                  </div>

                  {/* Supplement Tabs */}
                  {formData.supplements.length > 0 && (
                    <>
                      <div className="flex flex-wrap gap-2 mb-4 pb-3 border-b border-primary-200">
                        {formData.supplements.map(supp => (
                          <button
                            key={supp.type}
                            type="button"
                            onClick={() => setActiveSupplementTab(supp.type)}
                            className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-colors ${
                              activeSupplementTab === supp.type
                                ? 'bg-primary-600 text-white'
                                : 'bg-white text-primary-700 border border-primary-300 hover:bg-primary-700'
                            }`}
                          >
                            {supplementLabel(supp)}
                            <X
                              className="w-3 h-3 hover:text-red-500"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleRemoveSupplement(supp.type)
                              }}
                            />
                          </button>
                        ))}
                      </div>

                      {/* Active Supplement Rates */}
                      {activeSupplementTab && (
                        <div className="bg-white p-4 rounded-lg border border-primary-200">
                          {(() => {
                            const activeSupplement = formData.supplements.find(s => s.type === activeSupplementTab)
                            if (!activeSupplement) return null
                            return (
                              <>
                                <h4 className="text-sm font-semibold text-primary-800 mb-3">{t('{supplement} Rates (per person per night)', { supplement: supplementLabel(activeSupplement) })}</h4>

                                {/* Low Season Supplement */}
                                <div className="mb-3">
                                  <p className="text-xs font-medium text-blue-700 mb-2">{t('Low Season')}</p>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.low_season.eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'low_season', 'eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('Non-EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.low_season.non_eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'low_season', 'non_eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* High Season Supplement */}
                                <div className="mb-3">
                                  <p className="text-xs font-medium text-amber-700 mb-2">{t('High Season')}</p>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.high_season.eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'high_season', 'eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('Non-EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.high_season.non_eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'high_season', 'non_eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Peak Season Supplement */}
                                <div>
                                  <p className="text-xs font-medium text-red-700 mb-2">{t('Peak Season')}</p>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.peak_season.eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'peak_season', 'eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-xs text-gray-500 mb-1">{t('Non-EU ({currency})', { currency: rateSymbol })}</label>
                                      <input
                                        type="number"
                                        value={activeSupplement.peak_season.non_eur}
                                        onChange={(e) => handleSupplementChange(activeSupplementTab, 'peak_season', 'non_eur', parseFloat(e.target.value) || 0)}
                                        step="0.01"
                                        min="0"
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent"
                                        placeholder="0"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </>
                            )
                          })()}
                        </div>
                      )}
                    </>
                  )}

                  {formData.supplements.length === 0 && (
                    <p className="text-sm text-primary-600 italic">{t('No supplements added. Use the dropdown above to add view supplements, meal plans, or room upgrades.')}</p>
                  )}
                </div>
              </div>

              {/* SECTION 8: Rate Card Validity */}
              <div className="mb-6">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">8</span>
                  {t('Rate Card Validity')}
                  <span className="text-xs font-normal text-gray-500 ml-2">{t('(When this rate sheet expires)')}</span>
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Valid From')}</label>
                    <input
                      type="date"
                      name="rate_valid_from"
                      value={formData.rate_valid_from}
                      onChange={handleChange}
                      title={t('Rate card valid from date')}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Valid To')}</label>
                    <input
                      type="date"
                      name="rate_valid_to"
                      value={formData.rate_valid_to}
                      onChange={handleChange}
                      title={t('Rate card valid to date')}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Notes & Status */}
              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Notes')}</label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                  placeholder={t('Additional information...')}
                />
              </div>

              <div className="mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleCheckboxChange}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <span className="text-sm font-medium text-gray-700">{t('Active (available for bookings)')}</span>
                </label>
              </div>

              <div className="mb-4">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferred}
                    onChange={(e) => setPreferred(e.target.checked)}
                    className="mt-0.5 w-4 h-4 text-amber-500 border-gray-300 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">
                    <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                      <Star className="w-4 h-4 text-amber-500" /> {t('Preferred hotel for this city & tier')}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {t('The engine picks this hotel when several fit the same city and tier. Setting it clears the star on the others.')}
                    </span>
                  </span>
                </label>
              </div>

              {/* Buttons */}
              <div className="flex gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 font-medium transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit" disabled={submitting}
                  className="flex-1 px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {editingRate ? t('Update Hotel') : t('Create Hotel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{SLIDE_IN}</style>
    </div>
  )
}