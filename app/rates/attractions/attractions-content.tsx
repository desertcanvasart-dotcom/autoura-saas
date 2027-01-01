'use client'
// @bulk-import
import { cityOptionsFor } from '@/components/CitySelect'
import { SentenceWith } from '@/components/tours/SentenceWith'
import RatePageHeader from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'
import { todayLocal } from '@/lib/today'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Edit, Trash2, X, Check, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Building2, Sparkles, Copy, Ticket } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { VocabSelect, VocabLabel } from '@/components/vocabulary'
import { useCurrency } from '@/hooks/useCurrency'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import { officialUrlPatch } from '@/lib/rates/official-url'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { useMapSites, SiteMapCell, SitePinDialog } from '@/components/maps/SitePins'
import { useSitePhotos, SitePhotoCell } from '@/components/maps/SitePhotos'
import { siteKey, type MapSite } from '@/lib/maps/sites'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// CONSTANTS
// ============================================

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

// ============================================
// INTERFACES
// ============================================

interface Attraction {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  attraction_name: string
  city: string
  fee_type?: string
  eur_rate: number
  non_eur_rate: number
  student_discount_percentage?: number
  child_discount_percent?: number
  season?: string
  rate_valid_from: string
  rate_valid_to: string
  category?: string
  notes?: string
  is_active: boolean
  is_addon: boolean  // NEW: Add-on flag
  // A site the customer can pay to ADD after the sale (booking extras). Separate
  // from is_addon, which only keeps it out of the automatic price.
  is_sellable_extra?: boolean
  addon_note?: string  // NEW: Optional note for add-ons
  supplier_id?: string
  // The authority's own page stating this fee (migration 513).
  official_url?: string | null
  supplier?: { id: string; name: string }
  created_at?: string
  updated_at?: string
}

interface Supplier {
  id: string
  name: string
  type: string
  city?: string
  status: string
}

interface Toast {
  id: string
  type: 'success' | 'error'
  message: string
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
            className="px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-amber-600 bg-white"
          >
            {ITEMS_PER_PAGE_OPTIONS.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <span className="text-sm text-gray-500">{t('per page')}</span>
        </div>
        <span className="text-sm text-gray-500">
          {t('Showing {from}-{to} of {total} attractions', { from: startIndex + 1, to: endIndex, total: totalItems })}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => goToPage(1)}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('First page')}
        >
          <ChevronsLeft className="h-4 w-4" />
        </button>
        <button
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('Previous page')}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Page numbers */}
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
                    ? 'bg-amber-600 text-white'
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
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          title={t('Next page')}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => goToPage(totalPages)}
          disabled={currentPage === totalPages}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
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

export default function AttractionsContent() {
  const { t, tn } = useI18n()
  // City vocabulary from the destination catalog (Egypt fallback pre-migration).
  const { cities: cityOptions } = useDestinationCities()
  const searchParams = useSearchParams()
  const dialog = useConfirmDialog()
  const { loading: currencyLoading } = useCurrency()

  const { fmtRate, fmtAverage } = useRateRowFormat()
  const [attractions, setAttractions] = useState<Attraction[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCity, setSelectedCity] = useState('all')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [showInactive, setShowInactive] = useState(false)
  const [showAddonsOnly, setShowAddonsOnly] = useState(false)  // NEW: Filter for add-ons
  // Where each site is: the shared list (docs/integrations/LOCATIONS.md, stage B).
  const { byKey: siteByKey, loaded: sitesLoaded, reload: reloadSites } = useMapSites()
  const [missingOnly, setMissingOnly] = useState(false)
  const [pinSite, setPinSite] = useState<MapSite | null>(null)
  // A photo of each site, shown to the client on the days that visit it (migration 503).
  const { byKey: photoByKey, reload: reloadPhotos } = useSitePhotos()
  const [showModal, setShowModal] = useState(false)
  const [editingAttraction, setEditingAttraction] = useState<Attraction | null>(null)
  // Which currency this rate's amounts are entered in ('' = EUR default)
  const [rateCurrency, setRateCurrency] = useState('')
  // Labels must name the currency the amounts are actually in (C3.4b).
  const { symbol: rateSymbol } = useRateCurrency(rateCurrency)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [togglingAddon, setTogglingAddon] = useState<string | null>(null)  // NEW: Track which row is toggling

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)
  
  const today = todayLocal()
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0]
  
  const [formData, setFormData] = useState({
    service_code: '',
    attraction_name: '',
    city: '',
    fee_type: 'standard',
    eur_rate: 0,
    non_eur_rate: 0,
    student_discount_percentage: 0,
    child_discount_percent: 0,
    season: 'all_year',
    rate_valid_from: today,
    rate_valid_to: nextYear,
    category: '',
    notes: '',
    is_active: true,
    is_addon: false,  // NEW
    addon_note: '',   // NEW
    official_url: '',
    supplier_id: ''
  })

  // Toast helper
  const showToast = (type: 'success' | 'error', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  // Fetch attractions
  const fetchAttractions = async () => {
    try {
      const response = await fetch('/api/rates/attractions')
      const data = await response.json()
      if (data.success) {
        setAttractions(data.data)
      }
      setLoading(false)
    } catch (error) {
      console.error('Error fetching attractions:', error)
      showToast('error', t('Failed to load attractions'))
      setLoading(false)
    }
  }

  // Fetch suppliers
  const fetchSuppliers = async () => {
    try {
      // Only suppliers that fill the Attraction role — as their main type or
      // any other (the API matches every role and the agency's own type
      // words). It used to add Activity Providers and "Other" and, failing
      // those, every supplier: felucca and camel companies in the list
      // (operator, 2026-11-07). Activity providers belong on Activities.
      // Inactive ones are kept so a fee linked to one still shows its name.
      const response = await fetch('/api/suppliers?type=attraction')
      const data = await response.json()
      if (data.success && Array.isArray(data.data)) setSuppliers(data.data)
    } catch (error) {
      console.error('Error fetching suppliers:', error)
    }
  }

  useEffect(() => {
    fetchAttractions()
    fetchSuppliers()
    
    const editId = searchParams.get('edit')
    if (editId) {
      const attraction = attractions.find(a => a.id === editId)
      if (attraction) {
        handleEdit(attraction)
      }
    }
  }, [searchParams])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
    // A selection made under one filter must not carry into another,
    // or a bulk action hits invisible, stale rows.
    setSelectedIds(new Set())
  }, [searchTerm, selectedCity, selectedCategory, showInactive, showAddonsOnly, itemsPerPage])

  // Generate service code
  const generateServiceCode = () => {
    const prefix = 'ENT'
    const random = Math.random().toString(36).substring(2, 8).toUpperCase()
    return `${prefix}-${random}`
  }

  // Handle form changes
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }))
  }

  // Handle checkbox for active status
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: checked
    }))
  }

  // NEW: Toggle add-on status directly from table

  // Sellable extra: can the customer pay to ADD this site after the sale? A
  // different decision from is_addon (which only keeps it out of the automatic
  // price), so it is its own toggle.
  const toggleSellable = async (attraction: Attraction) => {
    try {
      const response = await fetch(`/api/rates/attractions/${attraction.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...attraction, is_sellable_extra: !attraction.is_sellable_extra })
      })
      const data = await response.json()
      if (data.success) {
        showToast('success', !attraction.is_sellable_extra ? t('{name} is now a sellable extra', { name: attraction.attraction_name }) : t('{name} is no longer a sellable extra', { name: attraction.attraction_name }))
        fetchAttractions()
      } else showToast('error', t(data.error || 'Could not update'))
    } catch { showToast('error', t('Could not update')) }
  }

  const toggleAddonStatus = async (attraction: Attraction) => {
    setTogglingAddon(attraction.id)
    try {
      const response = await fetch(`/api/rates/attractions/${attraction.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...attraction,
          is_addon: !attraction.is_addon
        })
      })
      
      const data = await response.json()
      
      if (data.success) {
        showToast('success', !attraction.is_addon ? t('{name} is now an add-on', { name: attraction.attraction_name }) : t('{name} is now standard', { name: attraction.attraction_name }))
        fetchAttractions()
      } else {
        showToast('error', t(data.error || 'Failed to update'))
      }
    } catch (error) {
      console.error('Error toggling add-on:', error)
      showToast('error', t('Failed to update add-on status'))
    } finally {
      setTogglingAddon(null)
    }
  }

  // Open modal for new attraction
  const handleAddNew = () => {
    setRateCurrency('')
    setEditingAttraction(null)
    setFormData({
      service_code: generateServiceCode(),
      attraction_name: '',
      city: '',
      fee_type: 'standard',
      eur_rate: 0,
      non_eur_rate: 0,
      student_discount_percentage: 0,
      child_discount_percent: 0,
      season: 'all_year',
      rate_valid_from: today,
      rate_valid_to: nextYear,
      category: '',
      notes: '',
      is_active: true,
      is_addon: false,
      addon_note: '',
      official_url: '',
      supplier_id: ''
    })
    setShowModal(true)
  }

  // Open modal for editing
  const handleEdit = (attraction: Attraction) => {
    setRateCurrency((attraction as { rate_currency?: string | null }).rate_currency || '')
    setEditingAttraction(attraction)
    setFormData({
      service_code: attraction.service_code,
      attraction_name: attraction.attraction_name,
      city: attraction.city,
      fee_type: attraction.fee_type || 'standard',
      eur_rate: attraction.eur_rate,
      non_eur_rate: attraction.eur_rate,
      student_discount_percentage: attraction.student_discount_percentage || 0,
      child_discount_percent: attraction.child_discount_percent || 0,
      season: attraction.season || 'all_year',
      rate_valid_from: attraction.rate_valid_from,
      rate_valid_to: attraction.rate_valid_to,
      category: attraction.category || '',
      notes: attraction.notes || '',
      is_active: attraction.is_active,
      is_addon: attraction.is_addon || false,
      addon_note: attraction.addon_note || '',
      official_url: attraction.official_url || '',
      supplier_id: attraction.supplier_id || ''
    })
    setShowModal(true)
  }

  // Submit form
  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    guard(async () => {  try {
        const url = editingAttraction 
          ? `/api/rates/attractions/${editingAttraction.id}`
          : '/api/rates/attractions'
      
        const method = editingAttraction ? 'PUT' : 'POST'
      
        // Clean up empty supplier_id
        // Single-rate entry: non_eur_rate mirrors eur_rate so both DB columns stay
        // filled — except an older row that kept a separate non-EU price, which
        // the engine still charges: an edit that leaves the price alone (a note,
        // a toggle) keeps it rather than cutting it to the EU figure.
        const keptNonEu = editingAttraction
          && editingAttraction.non_eur_rate != null
          && editingAttraction.non_eur_rate !== editingAttraction.eur_rate
          && Number(formData.eur_rate) === Number(editingAttraction.eur_rate)
        const { official_url, ...fields } = formData
        const submitData = {
          ...fields,
          ...officialUrlPatch(official_url, editingAttraction?.official_url),
          non_eur_rate: keptNonEu ? editingAttraction.non_eur_rate : formData.eur_rate,
          supplier_id: formData.supplier_id || null,
          ...rateCurrencyPatch(rateCurrency, (editingAttraction as { rate_currency?: string | null } | null)?.rate_currency),
        }
      
        const response = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(submitData)
        })
      
        const data = await response.json()
      
        if (data.success) {
          showToast('success', editingAttraction ? t('Attraction updated!') : t('Attraction created!'))
          setShowModal(false)
          fetchAttractions()
        } else {
          showToast('error', t(data.error || 'Failed to save'))
        }
      } catch (error) {
        console.error('Error saving attraction:', error)
        showToast('error', t('Failed to save attraction'))
      }
  })
  }

  // Delete attraction
  const handleDelete = async (id: string, name: string) => {
    const confirmed = await dialog.confirmDelete(t('Attraction', undefined, 'delete'),
      t('Are you sure you want to delete "{name}"? This action cannot be undone.', { name: name })
    )
    
    if (!confirmed) return
    
    try {
      const response = await fetch(`/api/rates/attractions/${id}`, {
        method: 'DELETE'
      })
      
      const data = await response.json()
      
      if (data.success) {
        showToast('success', t('Attraction deleted!'))
        fetchAttractions()
      } else {
        await dialog.alert(t('Error'), t(data.error || 'Failed to delete attraction'), 'warning')
      }
    } catch (error) {
      console.error('Error deleting attraction:', error)
      await dialog.alert(t('Error'), t('Failed to delete attraction. Please try again.'), 'warning')
    }
  }

  // Bulk selection handlers
  const handleSelectAttraction = (id: string) => {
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

  const handleSelectAll = () => {
    if (filteredAttractions.length > 0 && filteredAttractions.every(a => selectedIds.has(a.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredAttractions.map(a => a.id)))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return

    const confirmed = await dialog.confirmDelete(t('Attractions', undefined, 'delete'),
      tn(selectedIds.size, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })
    )

    if (!confirmed) return

    setBulkDeleting(true)
    try {
      const ids = Array.from(selectedIds)
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/rates/attractions/${id}`, { method: 'DELETE' }))
      )
      const deletedIds = ids.filter((_, i) => {
        const result = results[i]
        return result.status === 'fulfilled' && result.value.ok
      })

      fetchAttractions()
      setSelectedIds(prev => {
        const next = new Set(prev)
        deletedIds.forEach(id => next.delete(id))
        return next
      })

      if (deletedIds.length === ids.length) {
        showToast('success', tn(deletedIds.length, { one: '{count} attraction(s) deleted!', other: '{count} attraction(s) deleted!' }))
      } else {
        showToast('error', t('Deleted {done} of {total} — {failed} failed', { done: deletedIds.length, total: ids.length, failed: ids.length - deletedIds.length }))
      }
    } catch (error) {
      console.error('Error bulk deleting attractions:', error)
      showToast('error', t('Failed to delete attractions'))
    } finally {
      setBulkDeleting(false)
    }
  }

  // Clone attraction
  const handleClone = (rate: Attraction) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingAttraction(null)
    setFormData({
      service_code: generateServiceCode(),
      attraction_name: rate.attraction_name,
      city: rate.city,
      fee_type: rate.fee_type || 'standard',
      eur_rate: rate.eur_rate,
      non_eur_rate: rate.eur_rate,
      student_discount_percentage: rate.student_discount_percentage || 0,
      child_discount_percent: rate.child_discount_percent || 0,
      season: rate.season || 'all_year',
      rate_valid_from: rate.rate_valid_from,
      rate_valid_to: rate.rate_valid_to,
      category: rate.category || '',
      notes: rate.notes || '',
      is_active: rate.is_active,
      is_addon: rate.is_addon || false,
      addon_note: rate.addon_note || '',
      official_url: rate.official_url || '',
      supplier_id: rate.supplier_id || ''
    })
    setShowModal(true)
    showToast('success', t('Attraction duplicated - modify and save as new'))
  }

  // Export to CSV
  // Import from CSV
  // Get supplier name by ID
  const getSupplierName = (supplierId?: string) => {
    if (!supplierId) return null
    const supplier = suppliers.find(s => s.id === supplierId)
    return supplier?.name || null
  }

  // Filter attractions
  const filteredAttractions = attractions.filter(attraction => {
    const matchesSearch = searchTerm === '' || 
      attraction.attraction_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      attraction.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      attraction.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      attraction.category?.toLowerCase().includes(searchTerm.toLowerCase())
    
    const matchesCity = selectedCity === 'all' || attraction.city === selectedCity
    const matchesCategory = selectedCategory === 'all' || attraction.category === selectedCategory
    const matchesActive = showInactive || attraction.is_active
    const matchesAddon = !showAddonsOnly || attraction.is_addon  // NEW: Add-on filter
    const matchesMap = !missingOnly || siteByKey.get(siteKey(attraction.attraction_name, attraction.city))?.lat == null
    
    return matchesSearch && matchesCity && matchesCategory && matchesActive && matchesAddon && matchesMap
  })

  // Pagination calculations
  const totalItems = filteredAttractions.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedAttractions = filteredAttractions.slice(startIndex, endIndex)

  // Get unique values for filters
  const cities = Array.from(new Set(attractions.map(a => a.city))).filter(Boolean).sort()

  // Calculate stats
  const activeAttractions = attractions.filter(a => a.is_active).length
  const addonAttractions = attractions.filter(a => a.is_addon).length  // NEW
  const standardAttractions = attractions.filter(a => !a.is_addon).length  // NEW
  const avgRate = averageRateInOneCurrency(attractions, a => a.eur_rate, a => a.rate_currency)

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading attractions...')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map(toast => (
          <div key={toast.id} className={`flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg ${
            toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'
          }`}>
            {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        ))}
      </div>

      <RatePageHeader
        icon={Ticket}
        title={t('Attractions')}
        subtitle={`${tn(attractions.length, { one: '{count} attraction', other: '{count} attractions' })} · ${tn(cities.length, { one: '{count} city', other: '{count} cities' })}`}
        table="entrance_fees"
        onImported={fetchAttractions}
        addLabel={t('Add attraction', undefined, 'price')}
        onAdd={handleAddNew}
      />

      <div className="container mx-auto px-4 lg:px-6 py-6">
        <RateStats stats={[
          { label: t('Attractions'), value: attractions.length },
          { label: t('Active', undefined, 'several'), value: activeAttractions, tone: 'green' },
          { label: t('Standard'), value: standardAttractions },
          { label: t('Add-ons'), value: addonAttractions, tone: 'amber' },
          { label: t('Cities'), value: cities.length },
          { label: t('Avg. rate'), value: fmtAverage(avgRate, 2) },
        ]} />

        {/* Search and Filters - UPDATED */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-3 mb-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative min-w-[14rem]">
              <input
                type="text"
                placeholder={t('Search by name, city, code, or category...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
              />
            </div>
            <div className="md:w-40">
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
              >
                <option value="all">{t('All Cities')}</option>
                {cities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>
            <div className="md:w-40">
              <VocabSelect kind="attraction_category" value={selectedCategory} onChange={setSelectedCategory} placeholder={t("All Categories")} emptyValue="all"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
            </div>
            <button
              onClick={() => setShowInactive(!showInactive)}
              className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
                showInactive 
                  ? 'bg-white border border-red-300 text-red-700' 
                  : 'bg-white border border-green-300 text-green-700'
              }`}
            >
              {showInactive ? t('Active Only') : t('Show Inactive')}
            </button>
            {/* NEW: Add-on filter button */}
            <button
              onClick={() => setShowAddonsOnly(!showAddonsOnly)}
              className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                showAddonsOnly 
                  ? 'bg-amber-100 border border-amber-400 text-amber-700' 
                  : 'bg-white border border-gray-300 text-gray-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {showAddonsOnly ? t('All Types') : t('Add-ons Only')}
            </button>
            <button
              onClick={() => setMissingOnly(!missingOnly)}
              className={`px-3 py-2 text-sm rounded-lg font-medium transition-colors ${
                missingOnly
                  ? 'bg-amber-100 border border-amber-400 text-amber-700'
                  : 'bg-white border border-gray-300 text-gray-700'
              }`}
            >
              {missingOnly ? t('All sites') : t('Not on map')}
            </button>
          </div>
          
          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-600">
              <SentenceWith text={t('Showing {shown} of {total} attractions', { total: attractions.length })} parts={{ shown: <span className="font-bold text-gray-900">{filteredAttractions.length}</span> }} />
              {showAddonsOnly && <span className="ml-1 text-amber-600">{t('(add-ons only)')}</span>}
              {sitesLoaded && siteByKey.size > 0 && (() => {
                const missing = [...siteByKey.values()].filter(s => s.lat === null).length
                return missing > 0
                  ? <span className="ml-2 text-amber-700">{t('· {missing} of {total} sites not on the map', { missing, total: siteByKey.size })}</span>
                  : <span className="ml-2 text-green-700">{t('· every site is on the map')}</span>
              })()}
            </p>
          </div>
        </div>

        {/* Bulk action bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-3 px-4 py-2 bg-red-50 border border-red-200 rounded-lg shadow-md mb-4">
            <span className="text-sm font-medium text-gray-700">{t('{count} selected', { count: selectedIds.size })}</span>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-sm text-gray-500 hover:text-gray-700 underline"
            >
              {t('Clear selection')}
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="ml-auto flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" />
              {bulkDeleting ? t('Deleting...') : t('Delete Selected')}
            </button>
          </div>
        )}

        {/* Attractions Table - UPDATED with Add-on column */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="w-10 px-4 py-2">
                    <input
                      type="checkbox"
                      checked={filteredAttractions.length > 0 && filteredAttractions.every(a => selectedIds.has(a.id))}
                      onChange={handleSelectAll}
                      className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                      aria-label={t('Select all attractions')}
                    />
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Attraction', undefined, 'price')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Supplier')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Category')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('City')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600">{t('Map')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-gray-600" title={t('Shown to the client on the days that visit this site')}>{t('Photo')}</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-gray-600">{t('Rate', undefined, 'price')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">
                    <span className="flex items-center justify-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      {t('Add-on')}
                    </span>
                  </th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Status')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-gray-600">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedAttractions.map((attraction, index) => (
                  <tr key={attraction.id} className={`${
                    attraction.is_addon 
                      ? 'bg-amber-50/50 hover:bg-amber-50' 
                      : index % 2 === 0 ? 'bg-white hover:bg-gray-100' : 'bg-gray-50 hover:bg-gray-100'
                  } transition-colors`}>
                    <td className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(attraction.id)}
                        onChange={() => handleSelectAttraction(attraction.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                        aria-label={t('Select {name}', { name: attraction.attraction_name })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{attraction.attraction_name}</p>
                        <p className="text-xs text-gray-500 font-mono">{attraction.service_code}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {attraction.supplier_id ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                          <Building2 className="w-3 h-3" />
                          {getSupplierName(attraction.supplier_id) || attraction.supplier?.name || t('Unknown')}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {attraction.category && (
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-700 rounded text-xs font-medium">
                          <VocabLabel kind="attraction_category" value={attraction.category} />
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                        {attraction.city}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <SiteMapCell site={siteByKey.get(siteKey(attraction.attraction_name, attraction.city))} onOpen={setPinSite} />
                    </td>
                    <td className="px-4 py-3">
                      <SitePhotoCell name={attraction.attraction_name} city={attraction.city}
                        photo={photoByKey.get(siteKey(attraction.attraction_name, attraction.city))}
                        canEdit onChanged={() => void reloadPhotos()} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-bold text-green-600">
                      {attraction.fee_type === 'free' ? t('FREE') : `${fmtRate(attraction.eur_rate || 0, attraction, 2)}`}
                      </span>
                    </td>
                    {/* NEW: Add-on toggle column */}
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => toggleAddonStatus(attraction)}
                          disabled={togglingAddon === attraction.id}
                          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 ${
                            attraction.is_addon ? 'bg-amber-500' : 'bg-gray-200'
                          } ${togglingAddon === attraction.id ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
                          title={attraction.is_addon ? t('Currently excluded from the automatic price — click to include it') : t('Click to exclude from the automatic price (include only when the customer asks)')}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              attraction.is_addon ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSellable(attraction)}
                          title={attraction.is_sellable_extra ? t('Customers can add this after booking — click to stop offering it') : t('Let customers add this site after booking (a sellable extra)')}
                          className={`px-2 py-1 text-xs rounded border ${attraction.is_sellable_extra ? 'bg-primary-100 text-primary-700 border-primary-200' : 'bg-white text-gray-500 border-gray-300 hover:bg-gray-50'}`}
                        >
                          {attraction.is_sellable_extra ? t('Sellable') : t('Sell as extra')}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        attraction.is_active 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {attraction.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleEdit(attraction)}
                          className="p-1 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded"
                          title={t('Edit')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleClone(attraction)}
                          className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title={t('Clone')}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(attraction.id, attraction.attraction_name)}
                          className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
                          title={t('Delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {paginatedAttractions.length === 0 && (
                  <tr>
                    <td colSpan={11} className="px-4 py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center gap-2">
                        <Ticket className="w-8 h-8 text-gray-400" />
                        <p className="text-sm font-medium">{t('No attractions found')}</p>
                        <button
                          onClick={handleAddNew}
                          className="mt-2 px-3 py-1.5 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                        >
                          {t('Add Your First Attraction')}
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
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
      </div>

      {/* Add/Edit Modal - UPDATED with Add-on fields */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {editingAttraction ? t('Edit Attraction') : t('Add New Attraction')}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4">
              {/* Basic Information */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3">{t('Basic Information')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Attraction Name *')}
                    </label>
                    <input
                      type="text"
                      name="attraction_name"
                      value={formData.attraction_name}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      placeholder={t('e.g., Pyramids of Giza')}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Service Code')}
                    </label>
                    <input
                      type="text"
                      name="service_code"
                      value={formData.service_code}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm bg-gray-50"
                      placeholder={t('Auto-generated')}
                    />
                  </div>

                  {/* SUPPLIER FIELD */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        {t('Supplier')}
                      </span>
                    </label>
                    <select
                      name="supplier_id"
                      value={formData.supplier_id}
                      onChange={handleChange}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    >
                      <option value="">{t('No supplier linked')}</option>
                      {suppliers.filter(supplier => supplier.status === 'active' || supplier.id === formData.supplier_id).map(supplier => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name} {supplier.city && `(${supplier.city})`}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-1">{t('Link this attraction to a supplier for tracking')}</p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('City *')}
                    </label>
                    <select
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    >
                      <option value="">{t('Select city...')}</option>
                      {cityOptionsFor(cityOptions, formData.city || '').map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Category')}
                    </label>
                    <VocabSelect kind="attraction_category" value={formData.category} onChange={v => setFormData(prev => ({ ...prev, category: v }))} placeholder={t("Select category...")} name="category"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Fee Type')}
                    </label>
                    <VocabSelect kind="attraction_fee_type" value={formData.fee_type} onChange={v => setFormData(prev => ({ ...prev, fee_type: v }))} placeholder={null} name="fee_type"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Season')}
                    </label>
                    <VocabSelect kind="rate_season" value={formData.season} onChange={v => setFormData(prev => ({ ...prev, season: v }))} placeholder={null} name="season"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm" />
                  </div>
                </div>
              </div>

              {/* Pricing Information */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3">{t('Pricing')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Rate ({currency}) *', { currency: rateSymbol })}
                    </label>
                    <input
                      type="number"
                      name="eur_rate"
                      value={formData.eur_rate}
                      onChange={handleChange}
                      step="0.01"
                      min="0"
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      placeholder="0.00"
                    />
                    <RateCurrencyField compact className="mt-2" value={rateCurrency} onChange={setRateCurrency} />
                  </div>

                </div>
              </div>

              {/* Discounts */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3">{t('Discounts')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Child Discount (%)')}
                    </label>
                    <input
                      type="number"
                      name="child_discount_percent"
                      value={formData.child_discount_percent}
                      onChange={handleChange}
                      min="0"
                      max="100"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      placeholder={t('e.g., 50')}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Student Discount (%)')}
                    </label>
                    <input
                      type="number"
                      name="student_discount_percentage"
                      value={formData.student_discount_percentage}
                      onChange={handleChange}
                      min="0"
                      max="100"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                      placeholder={t('e.g., 25')}
                    />
                  </div>
                </div>
              </div>

              {/* Validity Period */}
              <div className="mb-4">
                <h3 className="text-base font-semibold text-gray-900 mb-3">{t('Rate Validity Period')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Valid From *')}
                    </label>
                    <input
                      type="date"
                      name="rate_valid_from"
                      value={formData.rate_valid_from}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      {t('Valid To *')}
                    </label>
                    <input
                      type="date"
                      name="rate_valid_to"
                      value={formData.rate_valid_to}
                      onChange={handleChange}
                      required
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                    />
                  </div>
                </div>
              </div>

              {/* NEW: Add-on Settings */}
              <div className="mb-4 p-4 bg-amber-50 rounded-lg border border-amber-200">
                <h3 className="text-base font-semibold text-amber-800 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {t('Add-on Settings')}
                </h3>
                <div className="space-y-3">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      name="is_addon"
                      checked={formData.is_addon}
                      onChange={handleCheckboxChange}
                      className="w-5 h-5 mt-0.5 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                    />
                    <div>
                      <span className="text-sm font-medium text-gray-900">{t('This is an optional add-on')}</span>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {t("Add-ons are not automatically included in itinerary pricing. They're only added when explicitly requested by the customer (e.g., pyramid interior entry, Sound & Light shows, camel rides).")}
                      </p>
                    </div>
                  </label>

                  {formData.is_addon && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        {t('Add-on Note (internal)')}
                      </label>
                      <input
                        type="text"
                        name="addon_note"
                        value={formData.addon_note}
                        onChange={handleChange}
                        className="w-full px-3 py-2 text-sm border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent shadow-sm bg-white"
                        placeholder={t('e.g., Only include if customer requests pyramid interior')}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Official price page */}
              <div className="mb-4">
                <label htmlFor="official_url" className="block text-xs font-medium text-gray-600 mb-1">
                  {t('Official price page (optional)')}
                </label>
                <input
                  id="official_url"
                  type="url"
                  name="official_url"
                  value={formData.official_url}
                  onChange={handleChange}
                  maxLength={2000}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                  placeholder={t('https://')}
                />
                <p className="text-xs text-gray-500 mt-1">{t("The authority's own page that states this fee. It does not change any price.")}</p>
              </div>

              {/* Notes */}
              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t('Notes')}
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={3}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent shadow-sm"
                  placeholder={t('Additional information about this attraction...')}
                />
              </div>

              {/* Active Status */}
              <div className="mb-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleCheckboxChange}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <span className="text-sm font-medium text-gray-700">{t('Active (available for itineraries)')}</span>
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
                  {editingAttraction ? t('Update Attraction') : t('Create Attraction')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pinSite && <SitePinDialog site={pinSite} onClose={() => setPinSite(null)} onSaved={() => void reloadSites()} />}
    </div>
  )
}