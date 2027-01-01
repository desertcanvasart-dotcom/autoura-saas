'use client'
// @bulk-import
import ChipPicker from '@/components/rates/ChipPicker'
import { cityOptionsFor } from '@/components/CitySelect'
import { SentenceWith } from '@/components/tours/SentenceWith'
import RatePageHeader, { RateHeaderLink } from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'
import { todayLocal } from '@/lib/today'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Users, Plus, Edit, Trash2, X, Check, Copy, Filter, Globe, ChevronLeft, ChevronRight, LayoutGrid, List, Table2, AlertTriangle, CheckCircle, XCircle, Info } from 'lucide-react'
import { useCurrency } from '@/hooks/useCurrency'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { VocabSelect, VocabLabel, useVocabulary } from '@/components/vocabulary'
import { useI18n } from '@/components/i18n/LanguageProvider'


// The GRADE axis (B-item 1) and the day type both come from the agency's
// vocabulary (Settings → Your vocabulary: Guide grades, Guide day types).
// The engine prices by KEY — any of the agency's grades (its first is the
// default ask), 'full_day' / 'half_day' / 'meet_greet' — so labels are the
// agency's to change; the six legacy grades are seeded hidden so old rows
// still read as words.

interface Guide {
  id: string
  name: string
  email?: string
  phone?: string
  languages?: string[]
  city?: string
  /** Every city the guide works in, base first (461). */
  cities?: string[]
  works_all_cities?: boolean
  tier?: string
  is_preferred?: boolean
}

interface GuideRate {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  guide_language: string
  /** The further languages this same price covers (463). */
  other_languages?: string[] | null
  guide_type: string
  guide_mode?: string | null
  city?: string
  /** The further cities this same price covers (463). */
  other_cities?: string[] | null
  tour_duration: string
  base_rate_eur: number
  base_rate_non_eur: number
  season?: string
  rate_valid_from?: string
  rate_valid_to?: string
  supplier_id?: string
  notes?: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

/** Every city one price covers, first first (463). Empty = any city. */
const citiesOfRate = (r: Pick<GuideRate, 'city' | 'other_cities'>): string[] =>
  r.city ? [r.city, ...(r.other_cities ?? [])] : []
/** Every language one price covers, first first (463). */
const languagesOfRate = (r: Pick<GuideRate, 'guide_language' | 'other_languages'>): string[] =>
  [r.guide_language, ...(r.other_languages ?? [])].filter(Boolean)

export default function GuideRatesContent() {
  const { t, tn } = useI18n()
  // City vocabulary from the destination catalog (Egypt fallback pre-migration).
  const { cities: cityOptions } = useDestinationCities()
  const searchParams = useSearchParams()
  const initialSupplierId = searchParams.get('supplier_id') || ''

  const [rates, setRates] = useState<GuideRate[]>([])
  const [guides, setGuides] = useState<Guide[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedLanguage, setSelectedLanguage] = useState('')
  // The agency's words for languages (Settings → Your vocabulary).
  const { labelFor: languageLabel, items: languageItems } = useVocabulary('guide_language')
  // A new rate starts at the agency's first grade, not 'egyptologist'.
  const { items: gradeItems } = useVocabulary('guide_grade')
  const firstGrade = gradeItems[0]?.key || 'egyptologist'
  const [selectedGuide, setSelectedGuide] = useState(initialSupplierId)
  const [selectedGuideType, setSelectedGuideType] = useState('')
  const [showInactive, setShowInactive] = useState(false)

  // UI State
  const [showModal, setShowModal] = useState(false)
  const [editingRate, setEditingRate] = useState<GuideRate | null>(null)
  // Which currency this rate's amounts are entered in ('' = EUR default)
  const [rateCurrency, setRateCurrency] = useState('')
  // Labels must name the currency the amounts are actually in (C3.4b).
  const { symbol: rateSymbol } = useRateCurrency(rateCurrency)
  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'compact'>('table')
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  // Delete Confirmation Modal
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; id: string; name: string } | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [bulkDeleteModal, setBulkDeleteModal] = useState(false)

  // Toast/Notification
  const [notification, setNotification] = useState<{
    type: 'success' | 'error' | 'info' | 'warning'
    title: string
    message: string
  } | null>(null)

  // Currency conversion
  const { loading: currencyLoading } = useCurrency()

  const { fmtRate, fmtAverage } = useRateRowFormat()
  const showNotification = (type: 'success' | 'error' | 'info' | 'warning', title: string, message: string) => {
    setNotification({ type, title, message })
    setTimeout(() => setNotification(null), 5000)
  }

  // Date helpers
  const today = todayLocal()
  const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

  // Generate service code
  const generateServiceCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let code = 'GD-'
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return code
  }

  const [formData, setFormData] = useState({
    service_code: '',
    languages: ['english'] as string[],
    guide_type: 'egyptologist',
    guide_mode: 'spot',
    // Every city this one price covers; none = any city (463).
    cities: [] as string[],
    tour_duration: 'full_day',
    base_rate_eur: 0,
    base_rate_non_eur: 0,
    season: '',
    rate_valid_from: today,
    rate_valid_to: nextYear,
    supplier_id: '',
    notes: '',
    is_active: true,
  })

  // Fetch rates
  const fetchRates = async () => {
    try {
      const params = new URLSearchParams()
      // Every rate, inactive too: the list filters them (matchesActive). The
      // fetch ran once, on mount, with active_only — so "Show All" had nothing
      // to show and a deactivated rate could never be found to switch back on.

      const response = await fetch(`/api/rates/guides?${params}`)
      const data = await response.json()

      if (data.success) {
        setRates(data.data)
      }
    } catch (error) {
      console.error('Error fetching guide rates:', error)
    } finally {
      setLoading(false)
    }
  }

  // Fetch guides (suppliers)
  const fetchGuides = async () => {
    try {
      const response = await fetch('/api/guides?active_only=true')
      const data = await response.json()

      if (data.success) {
        setGuides(data.data)
      }
    } catch (error) {
      console.error('Error fetching guides:', error)
    }
  }

  useEffect(() => {
    setMounted(true)
    fetchRates()
    fetchGuides()
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedCity, selectedLanguage, selectedGuide, selectedGuideType, showInactive, itemsPerPage])

  // Handlers
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }))
  }

  const handleGuideChange = (guideId: string) => {
    const guide = guides.find(g => g.id === guideId)
    // The guide's own cities and languages start the price's lists (one price
    // covers them all, 463); a guide who travels everywhere = any city.
    const guideCities = guide?.works_all_cities ? [] : (guide?.cities?.length ? guide.cities : guide?.city ? [guide.city] : null)
    const languageKeys = new Set(languageItems.map(l => l.key))
    const guideLanguages = (guide?.languages ?? []).filter(l => languageKeys.has(l))
    setFormData(prev => ({
      ...prev,
      supplier_id: guideId,
      cities: guideCities ?? prev.cities,
      languages: guideLanguages.length ? guideLanguages : prev.languages,
    }))
  }

  const handleAddNew = () => {
    setEditingRate(null)
    setRateCurrency('')
    setFormData({
      service_code: generateServiceCode(),
      languages: ['english'],
      guide_type: firstGrade,
      guide_mode: 'spot',
      cities: [],
      tour_duration: 'full_day',
      base_rate_eur: 0,
      base_rate_non_eur: 0,
      season: '',
      rate_valid_from: today,
      rate_valid_to: nextYear,
      supplier_id: selectedGuide || '',
      notes: '',
      is_active: true,
    })
    setShowModal(true)
  }

  const handleEdit = (rate: GuideRate) => {
    setEditingRate(rate)
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setFormData({
      service_code: rate.service_code || '',
      languages: languagesOfRate(rate).length ? languagesOfRate(rate) : ['english'],
      guide_type: rate.guide_type || 'egyptologist',
      guide_mode: rate.guide_mode || 'spot',
      cities: citiesOfRate(rate),
      tour_duration: rate.tour_duration || 'full_day',
      base_rate_eur: rate.base_rate_eur || 0,
      base_rate_non_eur: rate.base_rate_non_eur || 0,
      season: rate.season || '',
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      supplier_id: rate.supplier_id || '',
      notes: rate.notes || '',
      is_active: rate.is_active,
    })
    setShowModal(true)
  }

  // Clone a rate - copy all fields, clear ID/code, open modal for new entry
  const handleClone = (rate: GuideRate) => {
    setEditingRate(null) // This will be a new record
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setFormData({
      service_code: generateServiceCode(), // Generate new code
      languages: languagesOfRate(rate).length ? languagesOfRate(rate) : ['english'],
      guide_type: rate.guide_type || 'egyptologist',
      guide_mode: rate.guide_mode || 'spot',
      cities: citiesOfRate(rate),
      tour_duration: rate.tour_duration || 'full_day',
      base_rate_eur: rate.base_rate_eur || 0,
      base_rate_non_eur: rate.base_rate_non_eur || 0,
      season: rate.season || '',
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      supplier_id: rate.supplier_id || '',
      notes: rate.notes || '',
      is_active: rate.is_active,
    })
    setShowModal(true)
  }

  // Export filtered rates to CSV
  // Import rates from CSV file
  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.languages.length === 0) {
      showNotification('error', t('Choose a language'), t('Pick at least one language this price is for.'))
      return
    }
    guard(async () => {  try {
        const url = editingRate
          ? `/api/rates/guides/${editingRate.id}`
          : '/api/rates/guides'

        const method = editingRate ? 'PUT' : 'POST'

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...formData, base_rate_non_eur: formData.base_rate_eur, ...rateCurrencyPatch(rateCurrency, (editingRate as { rate_currency?: string | null } | null)?.rate_currency) })
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          showNotification('error', t('Error'), t(data.error || 'Failed to save rate'))
          return
        }

        if (data.data) {
          showNotification('success', t('Success'), editingRate ? t('Guide rate updated successfully!') : t('Guide rate created successfully!'))
          setShowModal(false)
          fetchRates()
        } else {
          showNotification('error', t('Error'), t('No data returned'))
        }
      } catch (error) {
        console.error('Error saving rate:', error)
        showNotification('error', t('Error'), t('Failed to save rate. Please try again.'))
      }
  })
  }

  // Open delete confirmation modal
  const confirmDelete = (id: string, language: string) => {
    setDeleteModal({ show: true, id, name: language })
  }

  // Actually perform delete
  const handleDelete = async () => {
    if (!deleteModal) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/rates/guides/${deleteModal.id}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        showNotification('success', t('Deleted'), t('"{name}" rate has been deleted successfully.', { name: deleteModal.name }))
        fetchRates()
      } else {
        showNotification('error', t('Cannot Delete'), t(data.error || 'Failed to delete rate'))
      }
    } catch (error) {
      console.error('Error deleting rate:', error)
      showNotification('error', t('Error'), t('Failed to delete rate. Please try again.'))
    } finally {
      setIsDeleting(false)
      setDeleteModal(null)
    }
  }

  // Bulk delete selected rates
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return

    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/rates/guides/${id}`, { method: 'DELETE' }))
      )
      const succeededIds = ids.filter((_, i) => {
        const result = results[i]
        return result.status === 'fulfilled' && result.value.ok
      })
      const failedCount = ids.length - succeededIds.length

      fetchRates()
      setSelectedIds(prev => {
        const next = new Set(prev)
        succeededIds.forEach(id => next.delete(id))
        return next
      })

      if (failedCount === 0) {
        showNotification('success', t('Deleted'), tn(succeededIds.length, { one: '{count} rate(s) deleted successfully.', other: '{count} rate(s) deleted successfully.' }))
      } else {
        showNotification('warning', t('Partially Deleted'), t('Deleted {done} of {total} — {failed} failed.', { done: succeededIds.length, total: ids.length, failed: failedCount }))
      }
    } catch (error) {
      console.error('Error bulk deleting rates:', error)
      showNotification('error', t('Error'), t('Failed to delete selected rates. Please try again.'))
    } finally {
      setBulkDeleting(false)
      setBulkDeleteModal(false)
    }
  }

  // Toggle a single row's selection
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

  // Filter rates
  const filteredRates = rates.filter(rate => {
    const matchesSearch = searchTerm === '' ||
      languagesOfRate(rate).some(l => l.toLowerCase().includes(searchTerm.toLowerCase()) || languageLabel(l).toLowerCase().includes(searchTerm.toLowerCase())) ||
      rate.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      citiesOfRate(rate).some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))

    const matchesCity = selectedCity === '' || citiesOfRate(rate).includes(selectedCity)
    const matchesLanguage = selectedLanguage === '' || languagesOfRate(rate).includes(selectedLanguage)
    const matchesGuide = selectedGuide === '' || rate.supplier_id === selectedGuide
    const matchesGuideType = selectedGuideType === '' || rate.guide_type === selectedGuideType
    const matchesActive = showInactive || rate.is_active

    return matchesSearch && matchesCity && matchesLanguage && matchesGuide && matchesGuideType && matchesActive
  })

  // Select/deselect all currently filtered rates
  const allFilteredSelected = filteredRates.length > 0 && filteredRates.every(r => selectedIds.has(r.id))
  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredRates.map(r => r.id)))
    }
  }

  // Pagination
  const totalPages = Math.ceil(filteredRates.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedRates = filteredRates.slice(startIndex, startIndex + itemsPerPage)

  // Stats
  const activeRates = rates.filter(r => r.is_active).length
  const linkedRates = rates.filter(r => r.supplier_id).length
  const avgRate = averageRateInOneCurrency(rates, r => r.base_rate_eur, r => r.rate_currency)
  const uniqueCities = [...new Set(rates.flatMap(citiesOfRate))].length

  // Get guide name by ID
  const getGuideName = (supplierId: string | undefined) => {
    if (!supplierId) return null
    const guide = guides.find(g => g.id === supplierId)
    return guide?.name || null
  }

  // Get notification icon
  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-6 h-6 text-green-500" />
      case 'error': return <XCircle className="w-6 h-6 text-red-500" />
      case 'warning': return <AlertTriangle className="w-6 h-6 text-amber-500" />
      default: return <Info className="w-6 h-6 text-blue-500" />
    }
  }

  // Prevent hydration mismatch
  if (!mounted) {
    return null
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading guide rates...')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      
      {/* Centered Notification Modal */}
      {notification && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className={`bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 transform transition-all animate-in fade-in zoom-in duration-200`}>
            <div className="flex flex-col items-center text-center">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-4 ${
                notification.type === 'success' ? 'bg-green-100' :
                notification.type === 'error' ? 'bg-red-100' :
                notification.type === 'warning' ? 'bg-amber-100' :
                'bg-blue-100'
              }`}>
                {getNotificationIcon(notification.type)}
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">{notification.title}</h3>
              <p className="text-sm text-gray-600 mb-4">{notification.message}</p>
              <button
                onClick={() => setNotification(null)}
                className={`px-6 py-2 rounded-lg text-sm font-medium text-white transition-colors ${
                  notification.type === 'success' ? 'bg-primary-600 hover:bg-primary-700' :
                  notification.type === 'error' ? 'bg-red-600 hover:bg-red-700' :
                  notification.type === 'warning' ? 'bg-amber-600 hover:bg-amber-700' :
                  'bg-blue-600 hover:bg-primary-700'
                }`}
              >
                {t('Got it')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal?.show && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 transform transition-all">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mb-4">
                <Trash2 className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('Delete Guide Rate?')}</h3>
              <p className="text-sm text-gray-600 mb-1">
                {t('Are you sure you want to delete the rate for')}
              </p>
              <p className="text-sm font-semibold text-gray-900 mb-4">
                {t('"{name}"', { name: deleteModal.name })}
              </p>
              <p className="text-xs text-gray-500 mb-6">
                {t('This action cannot be undone. The rate will be permanently removed.')}
              </p>
              <div className="flex items-center gap-3 w-full">
                <button
                  onClick={() => setDeleteModal(null)}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      {t('Deleting...')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      {t('Delete')}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {bulkDeleteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 transform transition-all">
            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mb-4">
                <Trash2 className="w-7 h-7 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('Delete Selected Rates?')}</h3>
              <p className="text-sm text-gray-600 mb-6">
                {tn(selectedIds.size, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })}
              </p>
              <div className="flex items-center gap-3 w-full">
                <button
                  onClick={() => setBulkDeleteModal(false)}
                  disabled={bulkDeleting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkDeleting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {bulkDeleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      {t('Deleting...')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      {t('Delete')}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <RatePageHeader
        icon={Users}
        title={t('Tour guides')}
        subtitle={`${tn(rates.length, { one: '{count} rate', other: '{count} rates' })} · ${tn(uniqueCities, { one: '{count} city', other: '{count} cities' })}`}
        table="guide_rates"
        onImported={fetchRates}
        extra={<RateHeaderLink href="/resources" icon={Users}>{t('Guides')}</RateHeaderLink>}
        addLabel={t('Add guide rate')}
        onAdd={handleAddNew}
      />

      <div className="p-4 lg:p-6 space-y-4">
        <RateStats stats={[
          { label: t('Rates'), value: rates.length },
          { label: t('Active', undefined, 'several'), value: activeRates, tone: 'green' },
          { label: t('Linked to a guide'), value: linkedRates },
          { label: t('Avg. daily rate'), value: fmtAverage(avgRate) },
          { label: t('Cities'), value: uniqueCities },
        ]} />

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3">
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <input
                type="text"
                placeholder={t('Search rates...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
              />
            </div>
          </div>

          {/* Guide Filter */}
          <select
            value={selectedGuide}
            onChange={(e) => setSelectedGuide(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
          >
            <option value="">{t('All Guides')}</option>
            {guides.map(guide => (
              <option key={guide.id} value={guide.id}>{guide.name}</option>
            ))}
          </select>

          {/* Language Filter */}
          <VocabSelect kind="guide_language" value={selectedLanguage} onChange={setSelectedLanguage} placeholder={t("All Languages")}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" />

          {/* City Filter */}
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
          >
            <option value="">{t('All Cities')}</option>
            {cityOptionsFor(cityOptions, selectedCity || '').map(city => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>

          {/* Guide Type Filter */}
          <VocabSelect kind="guide_grade" value={selectedGuideType} onChange={setSelectedGuideType} placeholder={t("All Types")}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" />

          {/* Active Only Toggle */}
          <button
            onClick={() => setShowInactive(!showInactive)}
            className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
              showInactive
                ? 'bg-gray-200 text-gray-700'
                : 'bg-green-100 text-green-700'
            }`}
          >
            {showInactive ? t('Show All') : t('Active Only')}
          </button>

          {/* View Mode */}
          <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 ${viewMode === 'table' ? 'bg-primary-100 text-primary-600' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <Table2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`p-2 ${viewMode === 'cards' ? 'bg-primary-100 text-primary-600' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('compact')}
              className={`p-2 ${viewMode === 'compact' ? 'bg-primary-100 text-primary-600' : 'text-gray-600 hover:bg-gray-100'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Results Count */}
        <div className="mt-3 pt-3 border-t border-gray-200 flex items-center justify-between">
          <p className="text-xs text-gray-600">
            <SentenceWith text={t('Showing {shown} of {total} rates')} parts={{ shown: <span className="font-semibold">{paginatedRates.length}</span>, total: <span className="font-semibold">{filteredRates.length}</span> }} />
          </p>
          <select
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            className="text-xs border border-gray-300 rounded px-2 py-1"
          >
            {ITEMS_PER_PAGE_OPTIONS.map(n => (
              <option key={n} value={n}>{t('{count} per page', { count: n })}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-white rounded-lg shadow-sm border border-primary-300 p-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-gray-900">{t('{count} selected', { count: selectedIds.size })}</span>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-sm font-medium text-primary-600 hover:text-primary-700 hover:underline"
            >
              {t('Clear selection')}
            </button>
          </div>
          <button
            onClick={() => setBulkDeleteModal(true)}
            disabled={bulkDeleting}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            {t('Delete Selected')}
          </button>
        </div>
      )}

      {/* Rates Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {paginatedRates.length === 0 ? (
          <div className="p-12 text-center">
            <Globe className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('No Rates Found')}</h3>
            <p className="text-sm text-gray-600 mb-4">
              {searchTerm || selectedCity || selectedLanguage || selectedGuide || selectedGuideType
                ? t('Try adjusting your filters')
                : t('Get started by adding your first guide rate')}
            </p>
            <button
              onClick={handleAddNew}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              <Plus className="w-4 h-4" />
              {t('Add First Rate')}
            </button>
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-2 w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                      aria-label={t('Select all rates')}
                    />
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Language')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Guide')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Type')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('City')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Duration')}</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">{t('Rate', undefined, 'price')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Status')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedRates.map((rate) => (
                  <tr key={rate.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(rate.id)}
                        onChange={() => toggleSelect(rate.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                        aria-label={t('Select {name} rate', { name: t(languageLabel(rate.guide_language)) })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4 text-primary-500" />
                        <span className="text-sm font-semibold text-gray-900">{languagesOfRate(rate).map(l => t(languageLabel(l))).join(', ')}</span>
                      </div>
                      <span className="text-xs text-gray-500">{rate.service_code}</span>
                    </td>
                    <td className="px-4 py-3">
                      {rate.supplier_id ? (
                        <span className="text-sm text-primary-600 font-medium">
                          {getGuideName(rate.supplier_id)}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">{t('Not linked')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-medium">
                        <VocabLabel kind="guide_grade" value={rate.guide_type} />
                        {rate.guide_mode && rate.guide_mode !== 'spot' && (
                          <span className="ml-1 px-1.5 py-0.5 rounded bg-primary-100 text-primary-800 text-xs font-medium"><VocabLabel kind="guide_mode" value={rate.guide_mode} /></span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-600">{citiesOfRate(rate).join(', ') || t('Any city')}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-600">
                        <VocabLabel kind="guide_duration" value={rate.tour_duration} />
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        rate.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {rate.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleEdit(rate)}
                          className="p-1.5 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded"
                          title={t('Edit')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleClone(rate)}
                          className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title={t('Clone')}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => confirmDelete(rate.id, languagesOfRate(rate).map(l => t(languageLabel(l))).join(', '))}
                          className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
                          title={t('Delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedRates.map((rate) => (
              <div key={rate.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(rate.id)}
                      onChange={() => toggleSelect(rate.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                      aria-label={t('Select {name} rate', { name: t(languageLabel(rate.guide_language)) })}
                    />
                    <Globe className="w-5 h-5 text-primary-500" />
                    <span className="font-semibold text-gray-900">{languagesOfRate(rate).map(l => t(languageLabel(l))).join(', ')}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    rate.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {rate.is_active ? t('Active') : t('Inactive')}
                  </span>
                </div>

                {rate.supplier_id && (
                  <p className="text-sm text-primary-600 font-medium mb-2">
                    <Users className="w-3 h-3 inline mr-1" />
                    {getGuideName(rate.supplier_id)}
                  </p>
                )}

                <div className="space-y-1 text-sm text-gray-600 mb-3">
                  <p><span className="text-gray-400">{t('Type:')}</span> <VocabLabel kind="guide_grade" value={rate.guide_type} /></p>
                  <p><span className="text-gray-400">{t('City:')}</span> {citiesOfRate(rate).join(', ') || t('Any city')}</p>
                  <p><span className="text-gray-400">{t('Duration:')}</span> <VocabLabel kind="guide_duration" value={rate.tour_duration} /></p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">{t('Rate', undefined, 'price')}</p>
                    <p className="text-lg font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleEdit(rate)}
                      className="p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded"
                      title={t('Edit')}
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleClone(rate)}
                      className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                      title={t('Clone')}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => confirmDelete(rate.id, languagesOfRate(rate).map(l => t(languageLabel(l))).join(', '))}
                      className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
                      title={t('Delete')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {paginatedRates.map((rate) => (
              <div key={rate.id} className="px-4 py-2 flex items-center justify-between hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(rate.id)}
                    onChange={() => toggleSelect(rate.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                    aria-label={t('Select {name} rate', { name: t(languageLabel(rate.guide_language)) })}
                  />
                  <Globe className="w-4 h-4 text-primary-500" />
                  <span className="font-medium text-gray-900">{languagesOfRate(rate).map(l => t(languageLabel(l))).join(', ')}</span>
                  <span className="text-sm text-gray-500">{citiesOfRate(rate).join(', ') || t('Any city')}</span>
                  {rate.supplier_id && (
                    <span className="text-sm text-primary-600">{getGuideName(rate.supplier_id)}</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    rate.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {rate.is_active ? t('Active') : t('Inactive')}
                  </span>
                  <div className="flex gap-1">
                    <button onClick={() => handleEdit(rate)} className="p-1 text-gray-400 hover:text-primary-600" title={t('Edit')}>
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleClone(rate)} className="p-1 text-gray-400 hover:text-blue-600" title={t('Clone')}>
                      <Copy className="w-4 h-4" />
                    </button>
                    <button onClick={() => confirmDelete(rate.id, languagesOfRate(rate).map(l => t(languageLabel(l))).join(', '))} className="p-1 text-gray-400 hover:text-red-600" title={t('Delete')}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Enhanced Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-y-2 bg-gray-50">
            <p className="text-sm text-gray-600">
              <SentenceWith text={t('Page {page} of {total}')} parts={{ page: <span className="font-semibold">{currentPage}</span>, total: <span className="font-semibold">{totalPages}</span> }} />
              <span className="text-gray-400 ml-2">{t('({count} total)', { count: filteredRates.length })}</span>
            </p>
            <div className="flex items-center gap-1">
              {/* First Page */}
              <button
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
                className="px-2 py-1 text-xs rounded border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                {t('First')}
              </button>
              
              {/* Previous */}
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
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
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-8 h-8 text-sm rounded border ${
                        currentPage === pageNum
                          ? 'bg-primary-600 text-white border-primary-600'
                          : 'border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                })}
              </div>

              {/* Next */}
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Last Page */}
              <button
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
                className="px-2 py-1 text-xs rounded border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                {t('Last')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">
                {editingRate ? t('Edit Guide Rate') : t('Add Guide Rate')}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 overflow-y-auto max-h-[calc(90vh-140px)]">
              {/* The guide first: its cities and languages start the lists below. */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">1</span>
                  {t('Guide (Optional)')}
                </h3>
                <select
                  name="supplier_id"
                  value={formData.supplier_id}
                  onChange={(e) => handleGuideChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                >
                  <option value="">{t('-- Select a Guide --')}</option>
                  {guides.map(guide => (
                    <option key={guide.id} value={guide.id}>
                      {guide.name} {guide.works_all_cities ? t('(all cities)') : (guide.cities?.length ?? 0) > 0 ? `(${guide.cities!.join(', ')})` : guide.city ? `(${guide.city})` : ''}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">{t('Picking a guide fills in the cities and languages they work in — change them below.')}</p>
              </div>

              {/* Basic Info */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">2</span>
                  {t('Basic Information')}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Code')}</label>
                    <input
                      type="text"
                      name="service_code"
                      value={formData.service_code}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Guide Type *')}</label>
                    <VocabSelect kind="guide_grade" value={formData.guide_type} onChange={v => setFormData(prev => ({ ...prev, guide_type: v }))} placeholder={null} name="guide_type" required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Guide Mode *')}</label>
                    {/* Spot (a local guide per sightseeing day) or Throughout
                        (one guide the whole trip) — the agency's words, from
                        Settings → Vocabulary. A quote is priced only from rates
                        of its own mode (sibling #464). */}
                    <VocabSelect kind="guide_mode" value={formData.guide_mode} onChange={v => setFormData(prev => ({ ...prev, guide_mode: v }))} placeholder={null} name="guide_mode" required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
                  </div>
                </div>
              </div>

              {/* One price for every city and language it covers (463). */}
              <div className="mb-4 space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
                <ChipPicker
                  label={t('Languages *')}
                  options={[...new Set([...languageItems.map(l => l.key), ...formData.languages])].map(k => ({ value: k, label: t(languageLabel(k)) }))}
                  value={formData.languages}
                  onChange={v => setFormData(prev => ({ ...prev, languages: v }))}
                />
                <ChipPicker
                  label={t('Cities')}
                  options={[...new Set([...cityOptions, ...formData.cities])].map(c => ({ value: c, label: c }))}
                  value={formData.cities}
                  onChange={v => setFormData(prev => ({ ...prev, cities: v }))}
                />
                <p className="text-xs text-gray-600">
                  {formData.cities.length === 0
                    ? t('No city picked: this is the any-city price — used on any day whose city has no guide price of its own (e.g. one throughout price for the whole trip).')
                    : formData.languages.length > 1
                      ? t('One price for {cities} in {languages}.', {
                          cities: formData.cities.length === 1 ? formData.cities[0] : tn(formData.cities.length, { one: '{count} city', other: '{count} cities' }),
                          languages: tn(formData.languages.length, { one: '{count} language', other: '{count} languages' }),
                        })
                      : t('One price for {cities}.', { cities: formData.cities.length === 1 ? formData.cities[0] : tn(formData.cities.length, { one: '{count} city', other: '{count} cities' }) })}
                </p>
              </div>

              {/* Duration & Rates */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs font-bold">3</span>
                  {t('Duration & Rates')}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Tour Duration')}</label>
                    <VocabSelect kind="guide_duration" value={formData.tour_duration} onChange={v => setFormData(prev => ({ ...prev, tour_duration: v }))} placeholder={null} name="tour_duration"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
                  </div>
                  <div>
                    <label htmlFor="base_rate_eur" className="block text-xs font-medium text-gray-600 mb-1">{t('Rate ({currency}) *', { currency: rateSymbol })}</label>
                    <div className="relative">
                      <input
                        type="number"
                        id="base_rate_eur"
                        name="base_rate_eur"
                        value={formData.base_rate_eur}
                        onChange={handleChange}
                        required
                        min="0"
                        step="0.01"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                      />
                    </div>
                    <RateCurrencyField compact className="mt-2" value={rateCurrency} onChange={setRateCurrency} />
                  </div>
                </div>
              </div>

              {/* Validity */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold">4</span>
                  {t('Validity Period')}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Valid From')}</label>
                    <input
                      type="date"
                      name="rate_valid_from"
                      value={formData.rate_valid_from}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Valid To')}</label>
                    <input
                      type="date"
                      name="rate_valid_to"
                      value={formData.rate_valid_to}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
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
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                  />
                  <span className="text-sm font-medium text-gray-900">{t('Active (available for bookings)')}</span>
                </label>
              </div>
            </form>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                {t('Cancel')}
              </button>
              <button disabled={submitting}
                onClick={handleSubmit}
                className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                {editingRate ? t('Update Rate') : t('Create Rate')}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  )
}