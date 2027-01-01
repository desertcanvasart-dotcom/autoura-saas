'use client'
// @bulk-import
import { cityOptionsFor } from '@/components/CitySelect'
import { SentenceWith } from '@/components/tours/SentenceWith'
import RatePageHeader from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

import { useEffect, useState } from 'react'
import { DollarSign, Edit, Trash2, X, Check, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { VocabSelect, VocabLabel, useVocabulary } from '@/components/vocabulary'
import { useCurrency } from '@/hooks/useCurrency'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { useDestinationCities } from '@/hooks/useDestinationCities'
import { whyTipRowIsNotPriced, howTipIsCounted } from '@/lib/pricing/tipping'
import { isGuideTip } from '@/app/pricing-grid/lib/guide-rule'
import { uniqueServiceCode, codePart } from '@/lib/rates/unique-code'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// CONSTANTS
// ============================================

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

// ============================================
// INTERFACES
// ============================================

interface TippingRate {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  role_type: string
  /** Where this tip applies; blank = anywhere. */
  city?: string | null
  /** Only for guides of this language; blank = any guide. */
  guide_language?: string | null
  context: string | null
  rate_unit: string
  rate_eur: number
  description: string | null
  notes: string | null
  is_active: boolean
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
            className="px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-green-600 bg-white"
          >
            {ITEMS_PER_PAGE_OPTIONS.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
          <span className="text-sm text-gray-500">{t('per page')}</span>
        </div>
        <span className="text-sm text-gray-500">
          {t('Showing {from}-{to} of {total} rates', { from: startIndex + 1, to: endIndex, total: totalItems })}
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
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-600 hover:bg-primary-700'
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

export default function TippingPage() {
  const { t, tn } = useI18n()
  const dialog = useConfirmDialog()
  const { loading: currencyLoading } = useCurrency()
  
  const { fmtRate, fmtAverage } = useRateRowFormat()
  const [rates, setRates] = useState<TippingRate[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState('all')
  // The agency's words for roles and contexts (Settings → Your vocabulary), for the delete prompt.
  const { labelFor: roleLabel } = useVocabulary('tipping_role')
  const { labelFor: languageLabel } = useVocabulary('guide_language')
  const { labelFor: contextLabel } = useVocabulary('tipping_context')
  const [showInactive, setShowInactive] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingRate, setEditingRate] = useState<TippingRate | null>(null)
  // Which currency this rate's amounts are entered in ('' = EUR default)
  const [rateCurrency, setRateCurrency] = useState('')
  // Labels must name the currency the amounts are actually in (C3.4b).
  const { symbol: rateSymbol } = useRateCurrency(rateCurrency)
  const [toasts, setToasts] = useState<Toast[]>([])

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  const { cities: cityOptions } = useDestinationCities()
  const [formData, setFormData] = useState({
    service_code: '',
    role_type: 'guide',
    city: '',
    guide_language: '',
    context: 'day_tour',
    rate_unit: 'per_day',
    rate_eur: 0,
    description: '',
    notes: '',
    is_active: true
  })

  const showToast = (type: 'success' | 'error', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  const fetchRates = async () => {
    try {
      const response = await fetch('/api/rates/tipping')
      const data = await response.json()
      if (data.success) setRates(data.data)
    } catch (error) {
      showToast('error', t('Failed to load tipping rates'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRates() }, [])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedRole, showInactive, itemsPerPage])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? parseFloat(value) || 0 : value
    }))
  }

  const handleCheckbox = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.checked }))
  }

  const generateCode = () => {
    // The city is part of the rate (a Cairo and a Luxor guide tip are two
    // rates); the code steps past any already taken (lib/rates/unique-code).
    const city = codePart((formData as { city?: string | null }).city)
    const base = `TIP-${formData.role_type.toUpperCase()}-${formData.context?.toUpperCase() || 'GEN'}${city ? `-${city}` : ''}${formData.guide_language ? `-${codePart(formData.guide_language)}` : ''}`
    return uniqueServiceCode(base, rates.filter(r => r.id !== editingRate?.id).map(r => r.service_code))
  }

  const handleAddNew = () => {
    setRateCurrency('')
    setEditingRate(null)
    setFormData({ 
      service_code: '', 
      role_type: 'guide',
      city: '', 
      guide_language: '', 
      context: 'day_tour', 
      rate_unit: 'per_day', 
      rate_eur: 0, 
      description: '', 
      notes: '', 
      is_active: true 
    })
    setShowModal(true)
  }

  const handleEdit = (rate: TippingRate) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingRate(rate)
    setFormData({
      service_code: rate.service_code,
      role_type: rate.role_type,
      city: rate.city || '',
      guide_language: rate.guide_language || '',
      context: rate.context || '',
      rate_unit: rate.rate_unit,
      rate_eur: rate.rate_eur,
      description: rate.description || '',
      notes: rate.notes || '',
      is_active: rate.is_active
    })
    setShowModal(true)
  }

  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    guard(async () => {  const submitData = { ...formData, guide_language: (isGuideTip({ rateId: '', tipRole: formData.role_type }) && formData.guide_language) || null, service_code: formData.service_code || generateCode(), ...rateCurrencyPatch(rateCurrency, (editingRate as { rate_currency?: string | null } | null)?.rate_currency) }

      try {
        const url = editingRate ? `/api/rates/tipping/${editingRate.id}` : '/api/rates/tipping'
        const response = await fetch(url, {
          method: editingRate ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(submitData)
        })
        const data = await response.json()
      
        if (data.success) {
          showToast('success', editingRate ? t('Rate updated!') : t('Rate created!'))
          setShowModal(false)
          fetchRates()
        } else {
          showToast('error', t(data.error || 'Failed to save'))
        }
      } catch (error) {
        showToast('error', t('Failed to save rate'))
      }
  })
  }

  const handleDelete = async (rate: TippingRate) => {
    const roleName = roleLabel(rate.role_type)
    const contextName = rate.context ? ` (${t(contextLabel(rate.context))})` : ''

    const confirmed = await dialog.confirmDelete(t('Tipping Rate', undefined, 'delete'),
      t('Are you sure you want to delete the tipping rate for {role}? This action cannot be undone.', { role: `"${t(roleName)}"${contextName}` })
    )

    if (!confirmed) return

    try {
      const response = await fetch(`/api/rates/tipping/${rate.id}`, { method: 'DELETE' })
      const data = await response.json()

      if (data.success) {
        showToast('success', t('Tipping rate deleted!'))
        fetchRates()
      } else {
        await dialog.alert(t('Error'), t(data.error || 'Failed to delete tipping rate'), 'warning')
      }
    } catch {
      await dialog.alert(t('Error'), t('Failed to delete tipping rate. Please try again.'), 'warning')
    }
  }

  const handleClone = (rate: TippingRate) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingRate(null)
    setFormData({
      service_code: '',
      role_type: rate.role_type,
      city: rate.city || '',
      guide_language: rate.guide_language || '',
      context: rate.context || '',
      rate_unit: rate.rate_unit,
      rate_eur: rate.rate_eur,
      description: rate.description || '',
      notes: rate.notes || '',
      is_active: rate.is_active
    })
    setShowModal(true)
    showToast('success', t('Rate cloned! Modify and save as new.'))
  }

  const filteredRates = rates.filter(rate => {
    const matchesSearch = searchTerm === '' || 
      rate.role_type.toLowerCase().includes(searchTerm.toLowerCase()) || 
      rate.context?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.description?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesRole = selectedRole === 'all' || rate.role_type === selectedRole
    const matchesActive = showInactive || rate.is_active
    return matchesSearch && matchesRole && matchesActive
  })

  // Bulk selection helpers
  const allFilteredSelected = filteredRates.length > 0 && filteredRates.every(r => selectedIds.has(r.id))

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    setSelectedIds(allFilteredSelected ? new Set() : new Set(filteredRates.map(r => r.id)))
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return

    const confirmed = await dialog.confirmDelete(t('Tipping Rates', undefined, 'delete'),
      tn(ids.length, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })
    )

    if (!confirmed) return

    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/rates/tipping/${id}`, { method: 'DELETE' }))
      )
      const deletedIds = ids.filter((id, i) => {
        const result = results[i]
        return result.status === 'fulfilled' && result.value.ok
      })
      const failed = ids.length - deletedIds.length

      setSelectedIds(prev => {
        const next = new Set(prev)
        deletedIds.forEach(id => next.delete(id))
        return next
      })

      if (failed === 0) {
        showToast('success', tn(deletedIds.length, { one: 'Deleted {count} rate!', other: 'Deleted {count} rates!' }))
      } else {
        showToast('error', t('Deleted {done} of {total} — {failed} failed', { done: deletedIds.length, total: ids.length, failed: ids.length - deletedIds.length }))
      }
      fetchRates()
    } finally {
      setBulkDeleting(false)
    }
  }

  // Pagination calculations
  const totalItems = filteredRates.length
  const totalPages = Math.ceil(totalItems / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems)
  const paginatedRates = filteredRates.slice(startIndex, endIndex)

  // Stats
  const stats = {
    total: rates.length,
    active: rates.filter(r => r.is_active).length,
    guides: rates.filter(r => r.role_type === 'guide').length,
    drivers: rates.filter(r => r.role_type === 'driver').length,
    avgTip: averageRateInOneCurrency(rates, r => r.rate_eur, r => r.rate_currency)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading tipping rates...')}</p>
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
        icon={DollarSign}
        title={t('Tipping')}
        subtitle={tn(stats.total, { one: '{count} rate', other: '{count} rates' })}
        table="tipping_rates"
        onImported={fetchRates}
        addLabel={t('Add rate')}
        onAdd={handleAddNew}
      />

      <div className="container mx-auto px-4 lg:px-6 py-6">
        <RateStats stats={[
          { label: t('Rates'), value: stats.total },
          { label: t('Active', undefined, 'several'), value: stats.active, tone: 'green' },
          { label: t('Guide tips'), value: stats.guides, tone: 'blue' },
          { label: t('Driver tips'), value: stats.drivers, tone: 'amber' },
          { label: t('Avg. tip'), value: fmtAverage(stats.avgTip), tone: 'green' },
        ]} />

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-md border p-3 mb-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative min-w-[14rem]">
              <input 
                type="text" 
                placeholder={t('Search roles, contexts, or descriptions...')} 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 focus:border-transparent" 
              />
            </div>
            <VocabSelect kind="tipping_role" value={selectedRole} onChange={setSelectedRole} placeholder={t("All Roles")} emptyValue="all"
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" />
            <button 
              onClick={() => setShowInactive(!showInactive)} 
              className={`px-3 py-2 text-sm rounded-lg font-medium ${
                showInactive ? 'bg-gray-100 text-gray-700' : 'bg-green-50 text-green-700 border border-green-200'
              }`}
            >
              {showInactive ? t('Show All') : t('Active Only')}
            </button>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            {t('Showing {shown} of {total} tipping rates', { shown: filteredRates.length, total: rates.length })}
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-white rounded-lg shadow-md border p-3 mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-900">{t('{count} selected', { count: selectedIds.size })}</span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-sm text-green-600 hover:text-green-700 hover:underline"
              >
                {t('Clear selection')}
              </button>
            </div>
            <button
              type="button"
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" />
              {bulkDeleting ? t('Deleting...') : t('Delete Selected')}
            </button>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow-md border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-green-50 border-b border-green-100">
                <tr>
                  <th className="px-4 py-2 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500 cursor-pointer"
                      aria-label={t('Select all tipping rates')}
                    />
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-green-800">{t('Role')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-green-800">{t('Context')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-green-800">{t('City')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-green-800">{t('Unit')}</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-green-800">{t('Rate', undefined, 'price')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-green-800">{t('Description')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-green-800">{t('Status')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-green-800">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedRates.map((rate, idx) => (
                  <tr key={rate.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-green-50 transition-colors`}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(rate.id)}
                        onChange={() => toggleSelect(rate.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500 cursor-pointer"
                        aria-label={t('Select rate {name}', { name: rate.service_code })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        rate.role_type === 'guide' ? 'bg-blue-100 text-blue-800' :
                        rate.role_type === 'driver' ? 'bg-amber-100 text-amber-800' :
                        rate.role_type === 'boat_crew' ? 'bg-primary-100 text-primary-800' :
                        rate.role_type === 'porter' ? 'bg-primary-100 text-primary-800' :
                        rate.role_type === 'hotel_staff' ? 'bg-primary-100 text-primary-800' :
                        rate.role_type === 'restaurant' ? 'bg-amber-100 text-amber-800' :
                        'bg-gray-100 text-gray-700'
                      }`}>
                        <VocabLabel kind="tipping_role" value={rate.role_type} />
                      </span>
                      {rate.guide_language && (
                        <div className="mt-1 text-xs text-gray-600"><SentenceWith text={t('{language} guides only')} parts={{ language: <VocabLabel kind="guide_language" value={rate.guide_language} /> }} /></div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-gray-600">
                      {rate.context ? <VocabLabel kind="tipping_context" value={rate.context} /> : '-'}
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-gray-600">
                      {rate.city || <span className="text-gray-400">{t('Any city')}</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded text-xs font-medium">
                        <VocabLabel kind="tipping_unit" value={rate.rate_unit} />
                      </span>
                      {/* A row pricing can never charge says so here, rather
                          than sitting in the list looking like it counts. */}
                      {rate.is_active !== false && whyTipRowIsNotPriced(rate) && (
                        <div className="mt-1 text-xs leading-tight text-amber-700" title={whyTipRowIsNotPriced(rate, t) ?? undefined}>
                          {t('Not priced — hover for why')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-green-600">
                      {fmtRate(Number(rate.rate_eur), rate, 2)}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 max-w-[200px] truncate">
                      {rate.description || '-'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        rate.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {rate.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleEdit(rate)}
                          className="p-1 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded"
                          title={t('Edit')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleClone(rate)}
                          className="p-1 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title={t('Clone')}
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(rate)}
                          className="p-1 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded"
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
                    <td colSpan={8} className="px-4 py-12 text-center text-gray-500">
                      <DollarSign className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="font-medium">{t('No tipping rates found')}</p>
                      <button onClick={handleAddNew} className="mt-2 text-sm text-green-600 hover:underline">
                        {t('Add your first tipping rate')}
                      </button>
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">{editingRate ? t('Edit') : t('Add')} {t('Tipping Rate')}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Role Type *')}</label>
                  <VocabSelect kind="tipping_role" value={formData.role_type} onChange={v => setFormData(prev => ({ ...prev, role_type: v }))} placeholder={null} name="role_type"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Context')}</label>
                  <VocabSelect kind="tipping_context" value={formData.context} onChange={v => setFormData(prev => ({ ...prev, context: v }))} placeholder={t("No specific context")} name="context"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" />
                </div>
              </div>
              <div>
                {/* What a driver is tipped in Cairo is not what a driver is
                    tipped in Aswan. Blank means the country-wide rate, which
                    every row meant before this field existed — the engine
                    prefers a city match and falls back to it. */}
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('City')}</label>
                <select
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600"
                >
                  <option value="">{t('Any city (country-wide)')}</option>
                  {cityOptionsFor(cityOptions, formData.city || '').map(city => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>
              {isGuideTip({ rateId: '', tipRole: formData.role_type }) && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Only for guides who speak')}</label>
                  <VocabSelect kind="guide_language" value={formData.guide_language} onChange={v => setFormData(prev => ({ ...prev, guide_language: v }))} placeholder={t("Any language")} name="guide_language"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" />
                </div>
              )}
              {/* How THIS combination is counted — the same rule pricing uses
                  (lib/pricing/tipping.ts), so the form cannot promise what
                  the engine does not do. */}
              <p className={`text-xs rounded-lg px-3 py-2 ${whyTipRowIsNotPriced({ ...formData, rate_eur: Number(formData.rate_eur) || 1 }) ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'}`}>
                {whyTipRowIsNotPriced({ ...formData, rate_eur: Number(formData.rate_eur) || 1 }, t) ?? `${howTipIsCounted(formData, t)}${isGuideTip({ rateId: '', tipRole: formData.role_type }) && formData.guide_language ? ` ${t('Only when the guide works in {language}.', { language: t(languageLabel(formData.guide_language)) })}` : ''}`}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Rate Unit *')}</label>
                  <VocabSelect kind="tipping_unit" value={formData.rate_unit} onChange={v => setFormData(prev => ({ ...prev, rate_unit: v }))} placeholder={null} name="rate_unit"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Amount ({currency}) *', { currency: rateSymbol })}</label>
                  <input 
                    type="number" 
                    name="rate_eur" 
                    value={formData.rate_eur} 
                    onChange={handleChange} 
                    min="0" 
                    step="0.5" 
                    required 
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" 
                  />
                </div>
                <RateCurrencyField compact value={rateCurrency} onChange={setRateCurrency} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Description')}</label>
                <input 
                  type="text" 
                  name="description" 
                  value={formData.description} 
                  onChange={handleChange} 
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" 
                  placeholder={t('e.g., Full day tour guide tip')} 
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Code')}</label>
                <input 
                  type="text" 
                  name="service_code" 
                  value={formData.service_code} 
                  onChange={handleChange} 
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600 font-mono" 
                  placeholder={t('Auto-generated if empty')}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Notes')}</label>
                <textarea 
                  name="notes" 
                  value={formData.notes} 
                  onChange={handleChange} 
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-600" 
                  placeholder={t('Additional notes...')}
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  name="is_active" 
                  checked={formData.is_active} 
                  onChange={handleCheckbox} 
                  className="w-4 h-4 text-green-600 rounded focus:ring-green-500" 
                />
                <span className="text-sm text-gray-700">{t('Active')}</span>
              </label>
              <div className="flex gap-2 pt-3 border-t">
                <button 
                  type="button" 
                  onClick={() => setShowModal(false)} 
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 font-medium"
                >
                  {t('Cancel')}
                </button>
                <button 
                  type="submit" disabled={submitting} 
                  className="flex-1 px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 font-medium flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  {editingRate ? t('Update') : t('Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}