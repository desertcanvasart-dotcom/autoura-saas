'use client'
// @bulk-import
import { msg } from '@/lib/i18n/core'
import RatePageHeader from '@/components/rates/RatePageHeader'
import RateStats from '@/components/rates/RateStats'
import { useSubmitGuard } from '@/app/hooks/useSubmitGuard'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Plane, Edit, Trash2, X, Check, AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { VocabSelect, useVocabulary } from '@/components/vocabulary'
import { useCurrency } from '@/hooks/useCurrency'
import RateCurrencyField, { rateCurrencyPatch } from '@/app/components/RateCurrencyField'
import PricingBasisField from '@/components/rates/PricingBasisField'
import { pricingBasisLabel, toPricingBasis, type PricingBasis } from '@/lib/pricing/pricing-basis'
import { useRateCurrency, useRateRowFormat } from '@/hooks/useRateCurrencySymbol'
import { averageRateInOneCurrency } from '@/lib/currency-totals'
import { uniqueServiceCode } from '@/lib/rates/unique-code'
import { useI18n } from '@/components/i18n/LanguageProvider'

// ============================================
// CONSTANTS
// ============================================

// Suggestions in the airport field, not a fixed list.
const AIRPORTS = [
  { code: 'CAI', name: msg('Cairo International') },
  { code: 'LXR', name: msg('Luxor International') },
  { code: 'ASW', name: msg('Aswan International') },
  { code: 'HRG', name: msg('Hurghada International') },
  { code: 'SSH', name: msg('Sharm El-Sheikh') }
]
const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

// ============================================
// INTERFACES
// ============================================

interface AirportStaffRate {
  // The currency this row's amounts are in; blank means the tenant's.
  rate_currency?: string | null
  id: string
  service_code: string
  airport_code: string
  service_type: string
  /** A key from the agency's Airport directions vocabulary; the engine selects on arrival / departure / both. */
  direction: string
  rate_eur: number
  description: string | null
  notes: string | null
  is_active: boolean
  /** The outside company this service is bought from (migration 339); null = in-house. */
  supplier_id?: string | null
  supplier_name?: string | null
  /** Per group (flat) / per person / per unit — migration 393. */
  pricing_type?: string | null
  max_capacity?: number | null
}

interface Toast { 
  id: string
  type: 'success' | 'error'
  message: string 
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function getAirportName(code: string): string {
  return AIRPORTS.find(a => a.code === code)?.name || code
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
            className="px-2 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-primary-600 bg-white"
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

export default function AirportServicesPage() {
  const { t, tn } = useI18n()
  const dialog = useConfirmDialog()
  const { loading: currencyLoading } = useCurrency()
  
  const { fmtRate, fmtAverage } = useRateRowFormat()
  const [rates, setRates] = useState<AirportStaffRate[]>([])
  // The suggested airports plus every code the agency's rates already use.
  const airportOptions = useMemo(() => {
    const known = new Map(AIRPORTS.map(a => [a.code, a.name]))
    for (const r of rates) if (r.airport_code && !known.has(r.airport_code)) known.set(r.airport_code, r.airport_code)
    return [...known].map(([code, name]) => ({ code, name }))
  }, [rates])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedAirport, setSelectedAirport] = useState('all')
  const [selectedService, setSelectedService] = useState('all')
  // The agency's words for the service levels (Settings → Your vocabulary).
  const { labelFor: formatServiceType } = useVocabulary('airport_service_type')
  const { labelFor: formatDirection } = useVocabulary('airport_direction')
  const [showInactive, setShowInactive] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [editingRate, setEditingRate] = useState<AirportStaffRate | null>(null)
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

  const [formData, setFormData] = useState({
    service_code: '',
    airport_code: '',
    service_type: 'meet_greet',
    direction: 'arrival',
    rate_eur: 0,
    description: '',
    notes: '',
    is_active: true,
    supplier_id: '',
    supplier_name: '',
    pricing_type: 'flat' as PricingBasis,
    max_capacity: '' as number | ''
  })

  const showToast = (type: 'success' | 'error', message: string) => {
    const id = Date.now().toString()
    setToasts(prev => [...prev, { id, type, message }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }

  // The outside companies this service can be bought from: every supplier whose
  // type behaves as ground handler (an agency's own "Airport assistant" or
  // "Hotel assistant" type, Settings → Your vocabulary).
  const [suppliers, setSuppliers] = useState<{ id: string; name: string; city?: string | null }[]>([])
  useEffect(() => {
    fetch('/api/suppliers?type=ground_handler&status=active')
      .then(r => r.json())
      .then(j => setSuppliers(Array.isArray(j?.data) ? j.data : []))
      .catch(() => setSuppliers([]))
  }, [])
  const handleSupplierChange = (supplierId: string) => {
    const s = suppliers.find(x => x.id === supplierId)
    setFormData(prev => ({ ...prev, supplier_id: supplierId, supplier_name: s?.name || '' }))
  }

  const fetchRates = async () => {
    try {
      const response = await fetch('/api/rates/airport-services')
      const data = await response.json()
      if (data.success) setRates(data.data)
    } catch (error) {
      showToast('error', t('Failed to load airport service rates'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRates() }, [])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, selectedAirport, selectedService, showInactive, itemsPerPage])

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
    const svc = formData.service_type.replace('_', '').toUpperCase().substring(0, 6)
    // Steps past a code another rate has (two handlers at one airport).
    return uniqueServiceCode(`AIR-${formData.airport_code}-${svc}-${formData.direction.substring(0, 3).toUpperCase()}`, rates.filter(r => r.id !== editingRate?.id).map(r => r.service_code))
  }

  const handleAddNew = () => {
    setRateCurrency('')
    setEditingRate(null)
    setFormData({
      service_code: '',
      airport_code: '',
      service_type: 'meet_greet',
      direction: 'arrival',
      rate_eur: 0,
      description: '',
      notes: '',
      is_active: true,
      supplier_id: '',
      supplier_name: '',
      pricing_type: 'flat' as PricingBasis,
      max_capacity: '' as number | ''
    })
    setShowModal(true)
  }

  const handleEdit = (rate: AirportStaffRate) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingRate(rate)
    setFormData({
      service_code: rate.service_code,
      airport_code: rate.airport_code,
      service_type: rate.service_type,
      direction: rate.direction,
      rate_eur: rate.rate_eur,
      description: rate.description || '',
      notes: rate.notes || '',
      is_active: rate.is_active,
      supplier_id: rate.supplier_id || '',
      supplier_name: rate.supplier_name || '',
      pricing_type: toPricingBasis(rate.pricing_type) ?? 'flat',
      max_capacity: rate.max_capacity ?? ''
    })
    setShowModal(true)
  }

  const { submitting, guard } = useSubmitGuard()
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    guard(async () => {  const submitData = { ...formData, service_code: formData.service_code || generateCode(), ...rateCurrencyPatch(rateCurrency, (editingRate as { rate_currency?: string | null } | null)?.rate_currency) }

      try {
        const url = editingRate ? `/api/rates/airport-services/${editingRate.id}` : '/api/rates/airport-services'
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

  const handleDelete = async (rate: AirportStaffRate) => {
    const serviceName = formatServiceType(rate.service_type)
    const airportName = getAirportName(rate.airport_code)

    const confirmed = await dialog.confirmDelete(t('Airport Service Rate', undefined, 'delete'),
      t('Are you sure you want to delete the "{service}" service at {airport} ({direction})? This action cannot be undone.', { service: t(serviceName), airport: t(airportName), direction: t(formatDirection(rate.direction)) })
    )

    if (!confirmed) return

    try {
      const response = await fetch(`/api/rates/airport-services/${rate.id}`, { method: 'DELETE' })
      const data = await response.json()

      if (data.success) {
        showToast('success', t('Airport service rate deleted!'))
        fetchRates()
      } else {
        await dialog.alert(t('Error'), t(data.error || 'Failed to delete airport service rate'), 'warning')
      }
    } catch {
      await dialog.alert(t('Error'), t('Failed to delete airport service rate. Please try again.'), 'warning')
    }
  }

  const handleClone = (rate: AirportStaffRate) => {
    setRateCurrency((rate as { rate_currency?: string | null }).rate_currency || '')
    setEditingRate(null)
    setFormData({
      service_code: '',
      airport_code: rate.airport_code,
      service_type: rate.service_type,
      direction: rate.direction,
      rate_eur: rate.rate_eur,
      description: rate.description || '',
      notes: rate.notes || '',
      is_active: rate.is_active,
      supplier_id: rate.supplier_id || '',
      supplier_name: rate.supplier_name || '',
      pricing_type: toPricingBasis(rate.pricing_type) ?? 'flat',
      max_capacity: rate.max_capacity ?? ''
    })
    setShowModal(true)
    showToast('success', t('Rate cloned - modify and save as new'))
  }

  const filteredRates = rates.filter(rate => {
    const matchesSearch = searchTerm === '' || 
      rate.airport_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.service_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getAirportName(rate.airport_code).toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.service_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      rate.description?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesAirport = selectedAirport === 'all' || rate.airport_code === selectedAirport
    const matchesService = selectedService === 'all' || rate.service_type === selectedService
    const matchesActive = showInactive || rate.is_active
    return matchesSearch && matchesAirport && matchesService && matchesActive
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

    const confirmed = await dialog.confirmDelete(t('Airport Service Rates', undefined, 'delete'),
      tn(ids.length, { one: 'Delete {count} selected rate(s)? This action cannot be undone.', other: 'Delete {count} selected rate(s)? This action cannot be undone.' })
    )

    if (!confirmed) return

    setBulkDeleting(true)
    try {
      const results = await Promise.allSettled(
        ids.map(id => fetch(`/api/rates/airport-services/${id}`, { method: 'DELETE' }))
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
  const uniqueAirports = new Set(rates.map(r => r.airport_code)).size
  const stats = {
    total: rates.length,
    active: rates.filter(r => r.is_active).length,
    airports: uniqueAirports,
    vipServices: rates.filter(r => r.service_type === 'vip_service').length,
    avgRate: averageRateInOneCurrency(rates, r => r.rate_eur, r => r.rate_currency)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm text-gray-600">{t('Loading airport service rates...')}</p>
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
        icon={Plane}
        title={t('Airport services')}
        subtitle={`${tn(stats.total, { one: '{count} rate', other: '{count} rates' })} · ${tn(stats.airports, { one: '{count} airport', other: '{count} airports' })}`}
        table="airport_staff_rates"
        onImported={fetchRates}
        addLabel={t('Add rate')}
        onAdd={handleAddNew}
      />

      <div className="container mx-auto px-4 lg:px-6 py-6">
        <RateStats stats={[
          { label: t('Rates'), value: stats.total },
          { label: t('Active', undefined, 'several'), value: stats.active, tone: 'green' },
          { label: t('Airports'), value: stats.airports, tone: 'primary' },
          { label: t('VIP services'), value: stats.vipServices, tone: 'amber' },
          { label: t('Avg. rate'), value: fmtAverage(stats.avgRate), tone: 'green' },
        ]} />

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-md border p-3 mb-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative min-w-[14rem]">
              <input 
                type="text" 
                placeholder={t('Search airports, services, or descriptions...')} 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
                className="w-full pl-3 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 focus:border-transparent" 
              />
            </div>
            <select 
              value={selectedAirport} 
              onChange={(e) => setSelectedAirport(e.target.value)} 
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
            >
              <option value="all">{t('All Airports')}</option>
              {airportOptions.map(a => (
                <option key={a.code} value={a.code}>{a.code} - {t(a.name)}</option>
              ))}
            </select>
            <VocabSelect kind="airport_service_type" value={selectedService} onChange={setSelectedService} placeholder={t("All Services")} emptyValue="all"
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" />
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
            {t('Showing {shown} of {total} airport service rates', { shown: filteredRates.length, total: rates.length })}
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
                className="text-sm text-primary-600 hover:text-primary-700 hover:underline"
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
              <thead className="bg-primary-50 border-b border-primary-100">
                <tr>
                  <th className="px-4 py-2 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 cursor-pointer"
                      aria-label={t('Select all airport service rates')}
                    />
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-primary-800">{t('Airport')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-primary-800">{t('Service')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-primary-800">{t('Direction')}</th>
                  <th className="px-4 py-2 text-right text-xs font-semibold text-primary-800">{t('Rate', undefined, 'price')}</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-primary-800">{t('Description')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-primary-800">{t('Status')}</th>
                  <th className="px-4 py-2 text-center text-xs font-semibold text-primary-800">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedRates.map((rate, idx) => (
                  <tr key={rate.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'} hover:bg-primary-50 transition-colors`}>
                    <td className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(rate.id)}
                        onChange={() => toggleSelect(rate.id)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 cursor-pointer"
                        aria-label={t('Select rate {name}', { name: rate.service_code })}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-900">{rate.airport_code}</p>
                      <p className="text-xs text-gray-500">{t(getAirportName(rate.airport_code))}</p>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        rate.service_type === 'vip_service' ? 'bg-amber-100 text-amber-800' :
                        rate.service_type === 'full_service' ? 'bg-blue-100 text-blue-800' :
                        rate.service_type === 'customs_assist' ? 'bg-primary-100 text-primary-800' :
                        'bg-primary-100 text-primary-800'
                      }`}>
                        {t(formatServiceType(rate.service_type))}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        rate.direction === 'both' ? 'bg-green-100 text-green-800' :
                        rate.direction === 'arrival' ? 'bg-blue-100 text-blue-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {t(formatDirection(rate.direction))}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold text-green-600">
                      {fmtRate(Number(rate.rate_eur), rate, 2)}
                      <span className="block text-xs font-normal text-gray-500">
                        {pricingBasisLabel(toPricingBasis(rate.pricing_type), rate.max_capacity, { t, tn })}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600 max-w-[200px] truncate">
                      {rate.description || '-'}
                      {rate.supplier_name && <span className="block text-xs text-gray-400 truncate">{t('via {name}', { name: rate.supplier_name })}</span>}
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
                          className="p-1 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded"
                          title={t('Edit')}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleClone(rate)}
                          className="p-1 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded"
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
                      <Plane className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p className="font-medium">{t('No airport service rates found')}</p>
                      <button onClick={handleAddNew} className="mt-2 text-sm text-primary-600 hover:underline">
                        {t('Add your first airport service rate')}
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
              <h2 className="text-lg font-bold text-gray-900">{editingRate ? t('Edit') : t('Add')} {t('Airport Service Rate')}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Airport *')}</label>
                  {/* Any airport's code — the five Egyptian ones were the only
                      choice, so another country's agency could not price its
                      own airports. They stay as suggestions. */}
                  <input
                    name="airport_code"
                    value={formData.airport_code}
                    onChange={e => setFormData(prev => ({ ...prev, airport_code: e.target.value.toUpperCase().slice(0, 4) }))}
                    list="airport-code-options"
                    placeholder={t('IATA code, e.g. CAI')}
                    required
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
                  />
                  <datalist id="airport-code-options">
                    {airportOptions.map(a => (
                      <option key={a.code} value={a.code}>{t(a.name)}</option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Type *')}</label>
                  <VocabSelect kind="airport_service_type" value={formData.service_type} onChange={v => setFormData(prev => ({ ...prev, service_type: v }))} placeholder={null} name="service_type"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Direction *')}</label>
                  <VocabSelect kind="airport_direction" value={formData.direction} onChange={v => setFormData(prev => ({ ...prev, direction: v }))} placeholder={null} name="direction"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Supplier')}</label>
                  <select
                    value={formData.supplier_id}
                    onChange={e => handleSupplierChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
                  >
                    <option value="">{t('In-house / no supplier')}</option>
                    {suppliers.map(s => (
                      <option key={s.id} value={s.id}>{s.name}{s.city ? ` (${s.city})` : ''}</option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-400 mt-1">
                    {t('The company you buy this airport assistance from — any supplier whose type behaves as ground handler.')}{' '}
                    <Link href="/suppliers?type=ground_handler" className="text-primary-600 hover:underline">{t('Manage suppliers →')}</Link>
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">{t('Rate ({currency}) *', { currency: rateSymbol })}</label>
                  <div className="relative">
                    <input
                      type="number"
                      name="rate_eur"
                      value={formData.rate_eur}
                      onChange={handleChange}
                      min="0"
                      step="0.01"
                      required
                      placeholder="0.00"
                      title={t('Rate', undefined, 'price')}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600"
                    />
                    <RateCurrencyField compact className="mt-2" value={rateCurrency} onChange={setRateCurrency} />
                  </div>
                  <p className="text-xs text-gray-400 mt-1">{t('Entered and shown in the rate’s own currency')}</p>
                </div>
                <PricingBasisField
                  basis={formData.pricing_type}
                  capacity={formData.max_capacity}
                  onChange={next => setFormData(prev => ({ ...prev, ...next }))}
                  focusRing="focus:ring-primary-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Description')}</label>
                <input 
                  type="text" 
                  name="description" 
                  value={formData.description} 
                  onChange={handleChange} 
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" 
                  placeholder={t('e.g., VIP meet & greet with lounge access')} 
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">{t('Service Code')}</label>
                <input 
                  type="text" 
                  name="service_code" 
                  value={formData.service_code} 
                  onChange={handleChange} 
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600 font-mono" 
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
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-600" 
                  placeholder={t('Internal notes...')}
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  name="is_active" 
                  checked={formData.is_active} 
                  onChange={handleCheckbox} 
                  className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500" 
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