'use client'

import { useVocabulary } from '@/hooks/useVocabulary'
import { isOnRequest, type PriceTable } from '@/lib/quotes/price-table'
import { QuoteList, QuoteViewSwitch, StatusTabs, useQuoteListPrefs, type QuoteRow } from '@/components/quotes/QuoteListViews'
import { PageBar } from '@/components/clients/ClientListViews'
import { pageOf } from '@/lib/clients/list-paging'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { msg } from '@/lib/i18n/core'
import { QUOTE_STATUS_LABEL } from '@/lib/quotes/quote-status'
import { useState, useEffect } from 'react'
import { todayLocal } from '@/lib/today'
import { createClient } from '@/app/supabase'
import Link from 'next/link'
import {
  FileText, AlertCircle, Loader2,
  Trash2, Download, Check, X, SlidersHorizontal
} from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import type { Json } from '@/types/database.types'
import { csvCell } from '@/lib/finance-export'

interface B2BQuote {
  id: string
  quote_number: string
  /** Set when an AI agent made the quote (migration 484). */
  agent_name?: string | null
  status: string
  tier: string
  tour_leader_included: boolean
  currency: string
  pricing_table: Json
  created_at: string | null
  valid_from: string | null
  valid_until: string | null
  season: string | null
  b2b_partners: {
    id: string
    company_name: string
    partner_code: string
    country: string | null
  } | null
  itineraries: {
    id: string
    itinerary_code: string
    trip_name: string | null
    start_date: string | null
    total_days: number | null
  } | null
}

export default function B2BQuotesPage() {
  const { items: tierItems, labelFor: tierLabel } = useVocabulary('tier')
  const supabase = createClient()
  const dialog = useConfirmDialog()
  const { t, tn, day, amount } = useQuoteWords()
  const [quotes, setQuotes] = useState<B2BQuote[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedQuotes, setSelectedQuotes] = useState<Set<string>>(new Set())
  const [bulkActionLoading, setBulkActionLoading] = useState(false)

  // Advanced filters
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [tierFilter, setTierFilter] = useState<string[]>([])
  const [currencyFilter, setCurrencyFilter] = useState<string[]>([])
  const [tourLeaderFilter, setTourLeaderFilter] = useState<string>('all') // all, yes, no
  const [createdFrom, setCreatedFrom] = useState<string>('')
  const [createdTo, setCreatedTo] = useState<string>('')
  const [validFrom, setValidFrom] = useState<string>('')
  const [validTo, setValidTo] = useState<string>('')

  // Pagination
  const [currentPage, setCurrentPage] = useState(1)
  const [prefs, setPrefs] = useQuoteListPrefs()

  useEffect(() => {
    fetchQuotes()
  }, [])

  const fetchQuotes = async () => {
    try {
      setLoading(true)
      // Always fetch all quotes to calculate status counts
      const { data, error } = await supabase
        .from('b2b_quotes')
        .select(`
          *,
          b2b_partners (
            id,
            company_name,
            partner_code,
            country
          ),
          itineraries (
            id,
            itinerary_code,
            trip_name,
            start_date,
            total_days
          )
        `)
        .order('created_at', { ascending: false })

      if (error) throw error
      setQuotes(data || [])
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const filteredQuotes = quotes.filter(quote => {
    // Filter by status
    if (statusFilter !== 'all' && quote.status !== statusFilter) return false

    // Filter by tier
    if (tierFilter.length > 0 && !tierFilter.includes(quote.tier)) return false

    // Filter by currency
    if (currencyFilter.length > 0 && !currencyFilter.includes(quote.currency)) return false

    // Filter by tour leader
    if (tourLeaderFilter === 'yes' && !quote.tour_leader_included) return false
    if (tourLeaderFilter === 'no' && quote.tour_leader_included) return false

    // Filter by created date range
    if (createdFrom) {
      const quoteDate = new Date(quote.created_at ?? 0)
      const filterDate = new Date(createdFrom)
      if (quoteDate < filterDate) return false
    }
    if (createdTo) {
      const quoteDate = new Date(quote.created_at ?? 0)
      const filterDate = new Date(createdTo)
      filterDate.setHours(23, 59, 59, 999)
      if (quoteDate > filterDate) return false
    }

    // Filter by valid from/until date range
    if (validFrom && quote.valid_from) {
      const quoteDate = new Date(quote.valid_from)
      const filterDate = new Date(validFrom)
      if (quoteDate < filterDate) return false
    }
    if (validTo && quote.valid_until) {
      const quoteDate = new Date(quote.valid_until)
      const filterDate = new Date(validTo)
      filterDate.setHours(23, 59, 59, 999)
      if (quoteDate > filterDate) return false
    }

    // Filter by search query
    if (!searchQuery) return true
    const search = searchQuery.toLowerCase()
    return (
      quote.quote_number.toLowerCase().includes(search) ||
      quote.b2b_partners?.company_name?.toLowerCase().includes(search) ||
      (quote.itineraries?.trip_name || (quote as any).trip_name)?.toLowerCase().includes(search)
    )
  })

  // Calculate status counts from all quotes
  const statusCounts = {
    all: quotes.length,
    draft: quotes.filter(q => q.status === 'draft').length,
    sent: quotes.filter(q => q.status === 'sent').length,
    accepted: quotes.filter(q => q.status === 'accepted').length,
    rejected: quotes.filter(q => q.status === 'rejected').length,
    expired: quotes.filter(q => q.status === 'expired').length
  }

  // Get unique tiers and currencies from quotes
  const availableTiers = Array.from(new Set(quotes.map(q => q.tier)))
  const availableCurrencies = Array.from(new Set(quotes.map(q => q.currency)))

  // Count active filters
  const activeFiltersCount =
    tierFilter.length +
    currencyFilter.length +
    (tourLeaderFilter !== 'all' ? 1 : 0) +
    (createdFrom ? 1 : 0) +
    (createdTo ? 1 : 0) +
    (validFrom ? 1 : 0) +
    (validTo ? 1 : 0)

  // Clear all filters
  const clearAllFilters = () => {
    setStatusFilter('all')
    setTierFilter([])
    setCurrencyFilter([])
    setTourLeaderFilter('all')
    setCreatedFrom('')
    setCreatedTo('')
    setValidFrom('')
    setValidTo('')
    setSearchQuery('')
  }

  // Toggle filter arrays
  const toggleTierFilter = (tier: string) => {
    setTierFilter(prev =>
      prev.includes(tier) ? prev.filter(t => t !== tier) : [...prev, tier]
    )
  }

  const toggleCurrencyFilter = (currency: string) => {
    setCurrencyFilter(prev =>
      prev.includes(currency) ? prev.filter(c => c !== currency) : [...prev, currency]
    )
  }

  // Pagination logic
  const paged = pageOf(filteredQuotes, currentPage, prefs.pageSize)
  const paginatedQuotes = paged.rows

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
    // See b2c: a selection made under one filter must not carry into another,
    // or a bulk action hits invisible, stale rows.
    setSelectedQuotes(new Set())
  }, [statusFilter, tierFilter, currencyFilter, tourLeaderFilter, createdFrom, createdTo, validFrom, validTo, searchQuery])

  const getLowestPPD = (pricingTableJson: Json) => {
    const pricingTable = (pricingTableJson ?? {}) as unknown as PriceTable
    const prices = Object.values(pricingTable).filter(p => !isOnRequest(p)).map(p => p.pp)
    return Math.min(...prices)
  }

  const getPaxRange = (pricingTableJson: Json) => {
    const pricingTable = (pricingTableJson ?? {}) as Record<string, { pp: number; total: number }>
    const paxCounts = Object.keys(pricingTable).map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b)
    if (paxCounts.length === 0) return 'N/A'
    return `${paxCounts[0]}-${paxCounts[paxCounts.length - 1]}`
  }

  // One quote as the list shows it: the lowest price of its rate sheet.
  const toRow = (quote: B2BQuote): QuoteRow => {
    const lowest = getLowestPPD(quote.pricing_table)
    const paxRange = getPaxRange(quote.pricing_table)
    return {
      id: quote.id,
      href: `/quotes/b2b/${quote.id}`,
      number: quote.quote_number,
      status: quote.status,
      tier: quote.tier,
      who: quote.b2b_partners?.company_name || null,
      trip: quote.itineraries?.trip_name || (quote as { trip_name?: string | null }).trip_name || null,
      startDate: quote.itineraries?.start_date ?? null,
      createdAt: quote.created_at,
      party: paxRange === 'N/A' ? '—' : t('{range} people', { range: paxRange }),
      price: amount(lowest, quote.currency),
      each: null,
      priceNote: paxRange === 'N/A' ? null : t('per person, {range} people', { range: paxRange }),
      tags: quote.tour_leader_included ? [t('+1 tour leader')] : [],
      agent: quote.agent_name ?? null,
    }
  }

  // Selection handlers
  // The header box selects the quotes on THIS page — the ones you can see.
  // It selected every filtered quote, so a bulk delete took quotes on other
  // pages nobody was looking at.
  const pageAllSelected = paginatedQuotes.length > 0 && paginatedQuotes.every(q => selectedQuotes.has(q.id))
  const handleSelectAll = () => {
    const next = new Set(selectedQuotes)
    if (pageAllSelected) paginatedQuotes.forEach(q => next.delete(q.id))
    else paginatedQuotes.forEach(q => next.add(q.id))
    setSelectedQuotes(next)
  }

  const handleSelectQuote = (quoteId: string) => {
    const newSelected = new Set(selectedQuotes)
    if (newSelected.has(quoteId)) {
      newSelected.delete(quoteId)
    } else {
      newSelected.add(quoteId)
    }
    setSelectedQuotes(newSelected)
  }

  const handleBulkStatusChange = async (newStatus: string) => {
    if (selectedQuotes.size === 0) return

    const confirmed = await dialog.confirm({
      message: tn(selectedQuotes.size, { one: 'Change {count} quote to “{status}”?', other: 'Change {count} quotes to “{status}”?' }, { status: t(QUOTE_STATUS_LABEL[newStatus] ?? newStatus) })
    })
    if (!confirmed) return

    try {
      setBulkActionLoading(true)

      const response = await fetch('/api/quotes/b2b/bulk-update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quote_ids: Array.from(selectedQuotes),
          status: newStatus,
        }),
      })

      if (!response.ok) {
        throw new Error(t('Failed to update quotes'))
      }

      // The database may change fewer than were picked (e.g. no permission):
      // say so, rather than reloading as if every one was updated.
      const result = await response.json().catch(() => ({}))
      const changed = Number(result?.updated_count ?? 0)
      const asked = selectedQuotes.size
      if (changed < asked) {
        showToast('error', t('Only {changed} of {asked} quotes were updated', { changed, asked }))
      } else {
        showToast('success', tn(changed, { one: '{count} quote updated', other: '{count} quotes updated' }))
      }

      await fetchQuotes()
      setSelectedQuotes(new Set())
    } catch (err: any) {
      showToast('error', t('Error: {message}', { message: t(err.message) }))
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedQuotes.size === 0) return

    const confirmed = await dialog.confirm({
      message: tn(selectedQuotes.size, { one: 'Delete {count} quote? This cannot be undone.', other: 'Delete {count} quotes? This cannot be undone.' }),
      variant: 'danger',
      confirmText: t('Delete')
    })
    if (!confirmed) return

    try {
      setBulkActionLoading(true)

      const response = await fetch('/api/quotes/b2b/bulk-delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quote_ids: Array.from(selectedQuotes),
        }),
      })

      if (!response.ok) {
        throw new Error(t('Failed to delete quotes'))
      }

      // The database may change fewer than were picked (e.g. no permission):
      // say so, rather than reloading as if every one was deleted.
      const result = await response.json().catch(() => ({}))
      const changed = Number(result?.deleted_count ?? 0)
      const asked = selectedQuotes.size
      if (changed < asked) {
        showToast('error', t('Only {changed} of {asked} quotes were deleted', { changed, asked }))
      } else {
        showToast('success', tn(changed, { one: '{count} quote deleted', other: '{count} quotes deleted' }))
      }

      await fetchQuotes()
      setSelectedQuotes(new Set())
    } catch (err: any) {
      showToast('error', t('Error: {message}', { message: t(err.message) }))
    } finally {
      setBulkActionLoading(false)
    }
  }

  const handleExportCSV = () => {
    const quotesToExport = filteredQuotes.filter(q => selectedQuotes.has(q.id))
    if (quotesToExport.length === 0) return

    const csvHeaders = [
      msg('Quote Number'),
      msg('Partner'),
      msg('Country'),
      msg('Trip'),
      msg('Start Date'),
      msg('Days'),
      msg('Tier'),
      msg('Tour Leader'),
      msg('Status'),
      msg('Currency'),
      msg('Created At'),
      msg('Valid From'),
      msg('Valid Until'),
      msg('Season')
    ]

    const csvRows = quotesToExport.map(quote => [
      quote.quote_number,
      quote.b2b_partners?.company_name || '',
      quote.b2b_partners?.country || '',
      quote.itineraries?.trip_name || (quote as any).trip_name || '',
      quote.itineraries?.start_date || '',
      quote.itineraries?.total_days || '',
      quote.tier,
      quote.tour_leader_included ? t('Yes') : t('No'),
      quote.status,
      quote.currency,
      new Date(quote.created_at ?? 0).toLocaleDateString(),
      quote.valid_from ? new Date(quote.valid_from).toLocaleDateString() : '',
      quote.valid_until ? new Date(quote.valid_until).toLocaleDateString() : '',
      quote.season || ''
    ])

    const csvContent = [
      csvHeaders.map(h => csvCell(t(h))).join(','),
      // Quotes and formula characters escaped (a name like Smith "Jr" broke the row).
      ...csvRows.map(row => row.map(csvCell).join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `b2b-quotes-${todayLocal()}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{t('B2B quotes')}</h1>
          <p className="text-sm text-gray-500 mt-0.5">{t('Rate sheets for tour operators, priced by group size')}</p>
        </div>
        <Link
          href="/pricing-grid?type=b2b"
          className="h-10 px-4 bg-primary-600 text-white rounded-lg text-sm font-medium whitespace-nowrap hover:bg-primary-700 inline-flex items-center gap-2"
        >
          <FileText className="w-4 h-4" />
          {t('New Quote')}
        </Link>
      </div>

      <div>
        <div className="space-y-3">
          <StatusTabs counts={statusCounts} value={statusFilter} onChange={setStatusFilter} />

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              placeholder={t('Search by quote number, partner or trip')}
              aria-label={t('Search quotes')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 min-w-[12rem] h-10 px-4 text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />

            {/* Advanced Filters Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`h-10 px-4 border rounded-lg text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                activeFiltersCount > 0
                  ? 'border-primary-500 bg-primary-50 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              {t('Filters')}
              {activeFiltersCount > 0 && (
                <span className="px-2 py-0.5 bg-primary-600 text-white text-xs rounded-full">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <QuoteViewSwitch view={prefs.view} onChange={(view) => setPrefs({ view })} />
          </div>
        </div>

        {/* Advanced Filters Panel */}
        {showAdvancedFilters && (
          <div className="bg-white rounded-xl border border-gray-200 p-4 mt-4">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Tier Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Tier')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {tierItems.map(({ key: tier, label }) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => toggleTierFilter(tier)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 transition-colors ${
                        tierFilter.includes(tier)
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Currency Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Currency')}
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableCurrencies.map((currency) => (
                    <button
                      key={currency}
                      type="button"
                      onClick={() => toggleCurrencyFilter(currency)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 transition-colors ${
                        currencyFilter.includes(currency)
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {currency}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tour Leader Filter */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Tour Leader')}
                </label>
                <div className="flex gap-2">
                  {[
                    { value: 'all', label: msg('All') },
                    { value: 'yes', label: msg('Included') },
                    { value: 'no', label: msg('Not Included') }
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTourLeaderFilter(option.value)}
                      className={`px-3 py-1.5 rounded-lg text-sm font-medium border-2 transition-colors ${
                        tourLeaderFilter === option.value
                          ? 'border-primary-500 bg-primary-50 text-primary-700'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {t(option.label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Created Date Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Created Date')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={createdFrom}
                    onChange={(e) => setCreatedFrom(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    aria-label={t('Created from date')}
                  />
                  <span className="text-gray-500 text-sm">{t('to')}</span>
                  <input
                    type="date"
                    value={createdTo}
                    onChange={(e) => setCreatedTo(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    aria-label={t('Created to date')}
                  />
                </div>
              </div>

              {/* Valid From/Until Date Range */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('Validity Period')}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    aria-label={t('Valid from date')}
                  />
                  <span className="text-gray-500 text-sm">{t('to')}</span>
                  <input
                    type="date"
                    value={validTo}
                    onChange={(e) => setValidTo(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    aria-label={t('Valid to date')}
                  />
                </div>
              </div>
            </div>

            {/* Clear Filters Button */}
            {activeFiltersCount > 0 && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900"
                >
                  {t('Clear all filters')}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Filter Chips */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {tierFilter.map((tier) => (
              <div
                key={tier}
                className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm"
              >
                <span>{t('Tier: {name}', { name: t(tierLabel(tier)) })}</span>
                <button
                  type="button"
                  onClick={() => toggleTierFilter(tier)}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove tier filter: {name}', { name: t(tierLabel(tier)) })}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {currencyFilter.map((currency) => (
              <div
                key={currency}
                className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm"
              >
                <span>{t('Currency: {name}', { name: currency })}</span>
                <button
                  type="button"
                  onClick={() => toggleCurrencyFilter(currency)}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove currency filter: {name}', { name: currency })}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {tourLeaderFilter !== 'all' && (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm">
                <span>{t('Tour Leader:')} {tourLeaderFilter === 'yes' ? t('Included') : t('Not Included')}</span>
                <button
                  type="button"
                  onClick={() => setTourLeaderFilter('all')}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove tour leader filter')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {createdFrom && (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm">
                <span>{t('Created from {date}', { date: day(createdFrom) })}</span>
                <button
                  type="button"
                  onClick={() => setCreatedFrom('')}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove created from date filter')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {createdTo && (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm">
                <span>{t('Created up to {date}', { date: day(createdTo) })}</span>
                <button
                  type="button"
                  onClick={() => setCreatedTo('')}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove created to date filter')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {validFrom && (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm">
                <span>{t('Valid from {date}', { date: day(validFrom) })}</span>
                <button
                  type="button"
                  onClick={() => setValidFrom('')}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove valid from date filter')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
            {validTo && (
              <div className="flex items-center gap-1 px-3 py-1.5 bg-primary-100 text-primary-700 rounded-lg text-sm">
                <span>{t('Valid to {date}', { date: day(validTo) })}</span>
                <button
                  type="button"
                  onClick={() => setValidTo('')}
                  className="hover:bg-primary-200 rounded p-0.5"
                  aria-label={t('Remove valid to date filter')}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Bulk Actions Bar */}
        {selectedQuotes.size > 0 && (
          <div className="bg-primary-50 border border-primary-200 rounded-xl p-4 mt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-primary-600" />
                  <span className="font-medium text-primary-900">
                    {tn(selectedQuotes.size, { one: '{count} quote selected', other: '{count} quotes selected' })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedQuotes(new Set())}
                  className="text-sm text-primary-600 hover:text-primary-700"
                >
                  {t('Clear selection')}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Change Status Dropdown */}
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkStatusChange(e.target.value)
                      e.target.value = ''
                    }
                  }}
                  disabled={bulkActionLoading}
                  className="h-10 w-44 px-3 bg-white border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                  aria-label={t('Change status for selected quotes')}
                >
                  <option value="">{t('Change Status...')}</option>
                  <option value="draft">{t('Draft')}</option>
                  <option value="sent">{t('Sent')}</option>
                  <option value="accepted">{t('Accepted')}</option>
                  <option value="rejected">{t('Rejected')}</option>
                  <option value="expired">{t('Expired')}</option>
                </select>

                {/* Export CSV */}
                <button
                  type="button"
                  onClick={handleExportCSV}
                  disabled={bulkActionLoading}
                  className="h-10 w-36 px-4 bg-white border border-gray-300 rounded-lg text-sm font-medium whitespace-nowrap hover:bg-gray-50 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  {t('Export CSV')}
                </button>

                {/* Delete */}
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  disabled={bulkActionLoading}
                  className="h-10 w-36 px-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm font-medium whitespace-nowrap hover:bg-red-100 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {t('Delete')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quotes List */}
      <div>
        {loading ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <Loader2 className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500">{t('Loading quotes...')}</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-800">{t('Error loading quotes')}</p>
              <p className="text-xs text-red-600 mt-1">{t(error)}</p>
            </div>
          </div>
        ) : filteredQuotes.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <h3 className="text-sm font-medium text-gray-600 mb-1">
              {quotes.length > 0 ? t('No quotes found') : t('No B2B quotes yet')}
            </h3>
            <p className="text-xs text-gray-400">
              {quotes.length > 0 ? t('Try another status, search or filter') : t('Create your first quote with New Quote, or open a WhatsApp chat or an email and price from it')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <QuoteList
              rows={paginatedQuotes.map(toRow)}
              view={prefs.view}
              words={{ who: t('Partner'), noWho: t('No partner'), party: t('Group size'), price: t('From, per person') }}
              selected={selectedQuotes}
              onSelect={handleSelectQuote}
              selectAll={
                <input
                  type="checkbox"
                  checked={pageAllSelected}
                  onChange={handleSelectAll}
                  className="block h-4 w-4 cursor-pointer text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500"
                  aria-label={t('Select all quotes on this page')}
                />
              }
            />
            <div className="bg-white rounded-lg border border-gray-200">
              <PageBar page={paged.page} pages={paged.pages} first={paged.first} last={paged.last} total={paged.total} pageSize={prefs.pageSize}
                onPage={setCurrentPage} onPageSize={(pageSize) => { setPrefs({ pageSize }); setCurrentPage(1) }} what={t('Quotes')} frame="" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
