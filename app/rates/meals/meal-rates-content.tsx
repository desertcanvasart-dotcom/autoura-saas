'use client'
// @bulk-import
import { cityOptionsFor } from '@/components/CitySelect'
import { SentenceWith } from '@/components/tours/SentenceWith'
import RatePageHeader, { RateHeaderLink } from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'
import { todayLocal } from '@/lib/today'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Utensils, Plus, Edit, Trash2, X, Check, Copy, ChevronLeft, ChevronRight, LayoutGrid, List, Table2, AlertTriangle, CheckCircle, XCircle, Info, Star } from 'lucide-react'
import PreferredStar, { type PreferredToggleResult } from '@/app/components/PreferredStar'
import { useCurrency } from '@/hooks/useCurrency'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { TierBadge, VocabSelect, VocabLabel, useVocabulary } from '@/components/vocabulary'
import ChipPicker from '@/components/rates/ChipPicker'
import { mealTypesOf } from '@/lib/meals/meal-rate-meals'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { useI18n } from '@/components/i18n/LanguageProvider'



interface Supplier {
  id: string
  name: string
  type: string
  city?: string
}

interface MealRate {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  restaurant_name: string
  meal_type?: string
  /** The further meals this same price covers (467). */
  other_meal_types?: string[] | null
  cuisine_type?: string
  restaurant_type?: string
  city?: string
  base_rate_eur: number
  base_rate_non_eur: number
  season?: string
  rate_valid_from?: string
  rate_valid_to?: string
  supplier_id?: string
  supplier_name?: string
  tier?: string
  meal_category?: string
  dietary_options?: string[]
  per_person_rate?: boolean
  minimum_pax?: number
  notes?: string
  is_active: boolean
  is_preferred?: boolean | null
  created_at?: string
  updated_at?: string
}

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

export default function MealRatesContent() {
  const { t, tn } = useI18n()
  // City vocabulary from the destination catalog (Egypt fallback pre-migration).
  const { cities: cityOptions } = useDestinationCities()
  const searchParams = useSearchParams()
  const initialSupplierId = searchParams.get('supplier_id') || ''

  const [rates, setRates] = useState<MealRate[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)

  const { loading: currencyLoading } = useCurrency()


  const { fmtRate, fmtAverage } = useRateRowFormat()
  // Filters
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedMealType, setSelectedMealType] = useState('')
  const [selectedCuisine, setSelectedCuisine] = useState('')
  const { items: dietaryItems } = useVocabulary('dietary_option')
  // The agency's meals (Settings → Your vocabulary), in its own order.
  const { items: mealTypeItems, labelFor: mealTypeLabel } = useVocabulary('meal_type')
  const inMealOrder = (meals: string[]) => {
    const order = mealTypeItems.map(m => m.key)
    const at = (k: string) => (order.indexOf(k) === -1 ? order.length : order.indexOf(k))
    return [...meals].sort((a, b) => at(a) - at(b))
  }
  const [selectedTier, setSelectedTier] = useState('')
  const [selectedSupplier, setSelectedSupplier] = useState(initialSupplierId)
  const [showInactive, setShowInactive] = useState(false)

  // UI State
  const [showModal, setShowModal] = useState(false)
  const [editingRate, setEditingRate] = useState<MealRate | null>(null)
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
    let code = 'MEAL-'
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return code
  }

  const [formData, setFormData] = useState({
    service_code: '',
    restaurant_name: '',
    // Every meal this one price covers (467), e.g. lunch and dinner.
    meal_types: [] as string[],
    cuisine_type: '',
    restaurant_type: '',
    city: '',
    base_rate_eur: 0,
    base_rate_non_eur: 0,
    season: '',
    rate_valid_from: today,
    rate_valid_to: nextYear,
    supplier_id: '',
    supplier_name: '',
    tier: 'standard',
    meal_category: '',
    dietary_options: [] as string[],
    per_person_rate: true,
    minimum_pax: 1,
    notes: '',
    is_active: true,
    is_preferred: false
  })

  // Fetch rates

  // The preferred star: the engine's default among several restaurants for
  // the same tier + meal (one per scope, migration 354).
  const onPreferredToggled = (r: PreferredToggleResult) => {
    if (r.ok) showNotification('success', r.preferred ? t('Preferred') : t('Preference cleared'), r.preferred ? t('{name} is now the preferred choice for {scope}', { name: r.name || t('Restaurant'), scope: r.scope ?? '' }) : t('{name} is no longer preferred', { name: r.name || t('Restaurant') }))
    else showNotification('error', t('Could not update'), r.error || '')
    fetchRates()
  }

  const fetchRates = async () => {
    try {
      const params = new URLSearchParams()
      // Every rate, inactive too: the list filters them (matchesActive). The
      // fetch ran once, on mount, with active_only — so "Show All" had nothing
      // to show and a deactivated rate could never be found to switch back on.

      const response = await fetch(`/api/rates/meals?${params}`)
      const data = await response.json()

      if (data.success) {
        setRates(data.data)
      }
    } catch (error) {
      console.error('Error fetching meal rates:', error)
    } finally {
      setLoading(false)
    }
  }

  // Fetch suppliers (restaurants)
  const fetchSuppliers = async () => {
    try {
      const response = await fetch('/api/suppliers?type=restaurant')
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

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedCity, selectedMealType, selectedCuisine, selectedTier, selectedSupplier, showInactive, itemsPerPage])

  // Handlers
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }))
  }

  const handleSupplierChange = (supplierId: string) => {
    const supplier = suppliers.find(s => s.id === supplierId)
    setFormData(prev => ({
      ...prev,
      supplier_id: supplierId,
      supplier_name: supplier?.name || '',
      city: supplier?.city || prev.city
    }))
  }

  const toggleDietaryOption = (option: string) => {
    setFormData(prev => ({
      ...prev,
      dietary_options: prev.dietary_options.includes(option)
        ? prev.dietary_options.filter(o => o !== option)
        : [...prev.dietary_options, option]
    }))
  }

  const handleAddNew = () => {
    setEditingRate(null)
    setRateCurrency('')
    setFormData({
      service_code: generateServiceCode(),
      restaurant_name: '',
      meal_types: [],
      cuisine_type: '',
      restaurant_type: '',
      city: '',
      base_rate_eur: 0,
      base_rate_non_eur: 0,
      season: '',
      rate_valid_from: today,
      rate_valid_to: nextYear,
      supplier_id: selectedSupplier || '',
      supplier_name: '',
      tier: 'standard',
      meal_category: '',
      dietary_options: [],
      per_person_rate: true,
      minimum_pax: 1,
      notes: '',
      is_active: true,
      is_preferred: false
    })
    setShowModal(true)
  }

  const handleEdit = (rate: MealRate) => {
    setEditingRate(rate)
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setFormData({
      service_code: rate.service_code || '',
      restaurant_name: rate.restaurant_name || '',
      meal_types: mealTypesOf(rate),
      cuisine_type: rate.cuisine_type || '',
      restaurant_type: rate.restaurant_type || '',
      city: rate.city || '',
      base_rate_eur: rate.base_rate_eur || 0,
      base_rate_non_eur: rate.base_rate_non_eur || 0,
      season: rate.season || '',
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      supplier_id: rate.supplier_id || '',
      supplier_name: rate.supplier_name || '',
      tier: rate.tier || 'standard',
      meal_category: rate.meal_category || '',
      dietary_options: rate.dietary_options || [],
      per_person_rate: rate.per_person_rate !== false,
      minimum_pax: rate.minimum_pax || 1,
      notes: rate.notes || '',
      is_active: rate.is_active,
      is_preferred: rate.is_preferred === true
    })
    setShowModal(true)
  }

  const handleClone = (rate: MealRate) => {
    setEditingRate(null)
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setFormData({
      service_code: generateServiceCode(),
      restaurant_name: rate.restaurant_name || '',
      meal_types: mealTypesOf(rate),
      cuisine_type: rate.cuisine_type || '',
      restaurant_type: rate.restaurant_type || '',
      city: rate.city || '',
      base_rate_eur: rate.base_rate_eur || 0,
      base_rate_non_eur: rate.base_rate_non_eur || 0,
      season: rate.season || '',
      rate_valid_from: rate.rate_valid_from || today,
      rate_valid_to: rate.rate_valid_to || nextYear,
      supplier_id: rate.supplier_id || '',
      supplier_name: rate.supplier_name || '',
      tier: rate.tier || 'standard',
      meal_category: rate.meal_category || '',
      dietary_options: rate.dietary_options || [],
      per_person_rate: rate.per_person_rate !== false,
      minimum_pax: rate.minimum_pax || 1,
      notes: rate.notes || '',
      is_active: rate.is_active,
      // A clone is a NEW row; preferred is one-per-scope, so it does not carry over.
      is_preferred: false
    })
    setShowModal(true)
  }

  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    guard(async () => {  try {
        const url = editingRate
          ? `/api/rates/meals/${editingRate.id}`
          : '/api/rates/meals'

        const method = editingRate ? 'PUT' : 'POST'

        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          // Preferred is written separately through /api/rates/preferred, which
          // clears the star on this row's siblings (tier + meal type) so the
          // one-per-scope index is never tripped. Freeze it to the stored value
          // here so the raw write never changes the flag.
          body: JSON.stringify({ ...formData, is_preferred: editingRate ? editingRate.is_preferred === true : false, base_rate_non_eur: formData.base_rate_eur, ...rateCurrencyPatch(rateCurrency, (editingRate as { rate_currency?: string | null } | null)?.rate_currency) })
        })

        const data = await response.json()

        if (!response.ok || !data.success) {
          showNotification('error', t('Error'), t(data.error || 'Failed to save rate'))
          return
        }

        const was = editingRate ? editingRate.is_preferred === true : false
        const savedId = data.data?.id || editingRate?.id
        if (savedId && (formData.is_preferred === true) !== was) {
          try {
            const pref = await fetch('/api/rates/preferred', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ table: 'meal_rates', id: savedId, preferred: formData.is_preferred === true }),
            })
            const pr = await pref.json()
            if (!pr.success) showNotification('error', t('Preferred'), t(pr.error || 'Saved, but could not update Preferred'))
          } catch {
            showNotification('error', t('Preferred'), t('Saved, but could not update Preferred'))
          }
        }

        showNotification('success', t('Success'), editingRate ? t('Meal rate updated successfully!') : t('Meal rate created successfully!'))
        setShowModal(false)
        fetchRates()
      } catch (error) {
        console.error('Error saving rate:', error)
        showNotification('error', t('Error'), t('Failed to save rate. Please try again.'))
      }
  })
  }

  // Open delete confirmation modal
  const confirmDelete = (id: string, name: string) => {
    setDeleteModal({ show: true, id, name })
  }

  // Actually perform delete
  const handleDelete = async () => {
    if (!deleteModal) return

    setIsDeleting(true)
    try {
      const response = await fetch(`/api/rates/meals/${deleteModal.id}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (data.success) {
        showNotification('success', t('Deleted'), t('"{name}" has been deleted successfully.', { name: deleteModal.name }))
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
        ids.map(id => fetch(`/api/rates/meals/${id}`, { method: 'DELETE' }))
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
      rate.restaurant_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.city?.toLowerCase().includes(searchTerm.toLowerCase())

    const matchesCity = selectedCity === '' || rate.city === selectedCity
    const matchesMealType = selectedMealType === '' || mealTypesOf(rate).includes(selectedMealType)
    const matchesCuisine = selectedCuisine === '' || rate.cuisine_type === selectedCuisine
    const matchesTier = selectedTier === '' || rate.tier === selectedTier
    const matchesSupplier = selectedSupplier === '' || rate.supplier_id === selectedSupplier
    const matchesActive = showInactive || rate.is_active

    return matchesSearch && matchesCity && matchesMealType && matchesCuisine && matchesTier && matchesSupplier && matchesActive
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
  const uniqueCities = [...new Set(rates.map(r => r.city).filter(Boolean))].length

  // Get tier badge
  const getTierBadge = (tier: string | undefined) => <TierBadge tier={tier} />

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
          <p className="text-sm text-gray-600">{t('Loading meal rates...')}</p>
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
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('Delete Meal Rate?')}</h3>
              <p className="text-sm text-gray-600 mb-1">
                {t('Are you sure you want to delete')}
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
        icon={Utensils}
        title={t('Meals')}
        subtitle={`${tn(rates.length, { one: '{count} rate', other: '{count} rates' })} · ${tn(uniqueCities, { one: '{count} city', other: '{count} cities' })}`}
        table="meal_rates"
        onImported={fetchRates}
        extra={<RateHeaderLink href="/suppliers?type=restaurant" icon={Utensils}>{t('Restaurants')}</RateHeaderLink>}
        addLabel={t('Add meal rate')}
        onAdd={handleAddNew}
      />

      <div className="p-4 lg:p-6 space-y-4">
        <RateStats stats={[
          { label: t('Rates'), value: rates.length },
          { label: t('Active', undefined, 'several'), value: activeRates, tone: 'green' },
          { label: t('Linked'), value: linkedRates },
          { label: t('Avg. rate'), value: fmtAverage(avgRate) },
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

          {/* Meal Type Filter */}
          <VocabSelect kind="meal_type" value={selectedMealType} onChange={setSelectedMealType} placeholder={t('All Meal Types')}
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

          {/* Tier Filter */}
          <VocabSelect kind="tier" value={selectedTier} onChange={setSelectedTier} placeholder={t('All Tiers')}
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
            <Utensils className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{t('No Rates Found')}</h3>
            <p className="text-sm text-gray-600 mb-4">
              {searchTerm || selectedCity || selectedMealType || selectedTier
                ? t('Try adjusting your filters')
                : t('Get started by adding your first meal rate')}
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
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Restaurant')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Meal Type')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('City')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Tier')}</th>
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
                        aria-label={t('Select {name} rate', { name: rate.restaurant_name })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Utensils className="w-4 h-4 text-amber-500" />
                        <div>
                          <span className="text-sm font-semibold text-gray-900">{rate.restaurant_name}</span>
                          <p className="text-xs text-gray-500">{rate.service_code}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {mealTypesOf(rate).length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {mealTypesOf(rate).map(meal => (
                            <span key={meal} className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs font-medium">
                              <VocabLabel kind="meal_type" value={meal} />
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-600">{rate.city || '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      {getTierBadge(rate.tier)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</span>
                      {rate.per_person_rate && <span className="text-xs text-gray-400">{t('/pp')}</span>}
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
                        <PreferredStar table="meal_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} />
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
                          onClick={() => confirmDelete(rate.id, rate.restaurant_name)}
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
                      aria-label={t('Select {name} rate', { name: rate.restaurant_name })}
                    />
                    <Utensils className="w-5 h-5 text-amber-500" />
                    <span className="font-semibold text-gray-900">{rate.restaurant_name}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    rate.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {rate.is_active ? t('Active') : t('Inactive')}
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-2">
                  {mealTypesOf(rate).map(meal => (
                    <span key={meal} className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                      <VocabLabel kind="meal_type" value={meal} />
                    </span>
                  ))}
                  {getTierBadge(rate.tier)}
                </div>

                <div className="space-y-1 text-sm text-gray-600 mb-3">
                  <p><span className="text-gray-400">{t('City:')}</span> {rate.city || '—'}</p>
                  <p><span className="text-gray-400">{t('Cuisine:')}</span> <VocabLabel kind="cuisine_type" value={rate.cuisine_type} fallback="—" /></p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">{t('Rate', undefined, 'price')} {rate.per_person_rate && t('(per person)')}</p>
                    <p className="text-lg font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</p>
                  </div>
                  <div className="flex gap-1">
                    <PreferredStar table="meal_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} className="p-2" />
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
                      onClick={() => confirmDelete(rate.id, rate.restaurant_name)}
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
                    aria-label={t('Select {name} rate', { name: rate.restaurant_name })}
                  />
                  <Utensils className="w-4 h-4 text-amber-500" />
                  <span className="font-medium text-gray-900">{rate.restaurant_name}</span>
                  <span className="text-sm text-gray-500">{rate.city || '—'}</span>
                  {mealTypesOf(rate).map(meal => (
                    <span key={meal} className="px-2 py-0.5 bg-amber-100 text-amber-700 rounded text-xs">
                      <VocabLabel kind="meal_type" value={meal} />
                    </span>
                  ))}
                  {getTierBadge(rate.tier)}
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm font-bold text-green-600">{fmtRate(Number(rate.base_rate_eur), rate, 2)}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    rate.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {rate.is_active ? t('Active') : t('Inactive')}
                  </span>
                  <div className="flex gap-1">
                    <PreferredStar table="meal_rates" id={rate.id} preferred={rate.is_preferred} onToggled={onPreferredToggled} className="p-1" />
                    <button onClick={() => handleEdit(rate)} className="p-1 text-gray-400 hover:text-primary-600" title={t('Edit')}>
                      <Edit className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleClone(rate)} className="p-1 text-gray-400 hover:text-blue-600" title={t('Clone')}>
                      <Copy className="w-4 h-4" />
                    </button>
                    <button onClick={() => confirmDelete(rate.id, rate.restaurant_name)} className="p-1 text-gray-400 hover:text-red-600" title={t('Delete')}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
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
                {editingRate ? t('Edit Meal Rate') : t('Add Meal Rate')}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 overflow-y-auto max-h-[calc(90vh-140px)]">
              {/* Basic Info */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs font-bold">1</span>
                  {t('Restaurant & Meal Details')}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {/* Supplier Selection */}
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Supplier (Restaurant)')}</label>
                    <select
                      value={formData.supplier_id}
                      onChange={(e) => handleSupplierChange(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    >
                      <option value="">{t('Select Supplier (Optional)')}</option>
                      {suppliers.map(supplier => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name} {supplier.city && `(${supplier.city})`}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      {t('Link to a restaurant supplier for tracking.')} <a href="/suppliers?type=restaurant" className="text-primary-600 hover:underline">{t('Manage restaurants →')}</a>
                    </p>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Restaurant Name *')}</label>
                    <input
                      type="text"
                      name="restaurant_name"
                      value={formData.restaurant_name}
                      onChange={handleChange}
                      required
                      placeholder={t('e.g., Naguib Mahfouz Café')}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    />
                  </div>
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
                  {/* One price for every meal it covers (467): the same menu at
                      the same price for lunch and dinner is ONE row. */}
                  <div className="col-span-full rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <ChipPicker
                      label={t('Meals this price is for')}
                      options={[...new Set([...mealTypeItems.map(m => m.key), ...formData.meal_types])].map(k => ({ value: k, label: t(mealTypeLabel(k)) }))}
                      value={formData.meal_types}
                      onChange={v => setFormData(prev => ({ ...prev, meal_types: inMealOrder(v) }))}
                    />
                    <p className="text-xs text-gray-600 mt-2">
                      {formData.meal_types.length > 1
                        ? t('One price for {meals} — no need to enter it again for each meal.', { meals: formData.meal_types.map(m => t(mealTypeLabel(m))).join(` ${t('and')} `) })
                        : t('Pick every meal this menu is served at for the same price, e.g. Lunch and Dinner.')}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Cuisine Type')}</label>
                    <VocabSelect kind="cuisine_type" value={formData.cuisine_type} onChange={v => setFormData(prev => ({ ...prev, cuisine_type: v }))} placeholder={t("Select Cuisine")} name="cuisine_type"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Restaurant Type')}</label>
                    <VocabSelect kind="restaurant_type" value={formData.restaurant_type} onChange={v => setFormData(prev => ({ ...prev, restaurant_type: v }))} placeholder={t("Select Type")} name="restaurant_type"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('City')}</label>
                    <select
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    >
                      <option value="">{t('Select City')}</option>
                      {cityOptionsFor(cityOptions, formData.city || '').map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Tier')}</label>
                    <VocabSelect kind="tier" name="tier" value={formData.tier} onChange={v => setFormData(prev => ({ ...prev, tier: v }))} placeholder={null} />
                  </div>
                </div>
              </div>

              {/* Dietary Options */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs font-bold">2</span>
                  {t('Dietary Options')}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {/* Stored as keys; the chips wear the agency's words. */}
                  {dietaryItems.map(item => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleDietaryOption(item.key)}
                      className={`px-3 py-1.5 text-sm rounded-lg border-2 font-medium transition-colors ${
                        formData.dietary_options.includes(item.key)
                          ? 'border-green-600 bg-green-50 text-green-700'
                          : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {t(item.label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rates */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold">3</span>
                  {t('Pricing')}
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Base Rate ({currency}) *', { currency: rateSymbol })}</label>
                    <input
                      type="number"
                      name="base_rate_eur"
                      value={formData.base_rate_eur}
                      onChange={handleChange}
                      required
                      min="0"
                      step="0.01"
                      placeholder={t('Enter rate')}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    />
                    <p className="text-xs text-gray-500 mt-1">{t('Entered and shown in the rate’s own currency')}</p>
                    <RateCurrencyField compact className="mt-2" value={rateCurrency} onChange={setRateCurrency} />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.per_person_rate}
                        onChange={(e) => setFormData({ ...formData, per_person_rate: e.target.checked })}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                      />
                      <span className="text-sm font-medium text-gray-900">{t('Per person rate')}</span>
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">{t('Minimum Pax')}</label>
                    <input
                      type="number"
                      name="minimum_pax"
                      value={formData.minimum_pax}
                      onChange={handleChange}
                      min="1"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
                    />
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

              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                  />
                  <span className="text-sm font-medium text-gray-900">{t('Active (available for bookings)')}</span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_preferred === true}
                    onChange={(e) => setFormData({ ...formData, is_preferred: e.target.checked })}
                    className="mt-0.5 w-4 h-4 text-amber-500 border-gray-300 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">
                    <span className="inline-flex items-center gap-1 font-medium text-gray-900">
                      <Star className="w-4 h-4 text-amber-500" /> {t('Preferred restaurant for this meal type & tier')}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {t('The engine picks this restaurant when several fit the same meal type and tier. Setting it clears the star on the others.')}
                    </span>
                  </span>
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