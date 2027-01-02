'use client'

import { useReportWords } from '@/components/reports/useReportWords'
import { msg } from '@/lib/i18n/core'
import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { 
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  ChevronLeft,
  ChevronRight,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  Eye,
  BarChart3,
  PieChart,
  Calendar,
  AlertTriangle,
  Target,
  Wallet,
  Handshake,
  CheckCircle2
} from 'lucide-react'

interface FxSummary {
  same_currency: number
  historical: number
  live: number
  unconverted: number
  all_historical: boolean
}

interface FxHole {
  kind: string
  reference: string
  amount: number
  fromCurrency: string
  toCurrency: string
  date: string | null
  message: string
}

interface TripPnL {
  itinerary_id: string
  itinerary_code: string
  trip_name: string
  client_name: string
  start_date: string
  end_date: string
  status: string
  currency: string
  quoted_amount: number
  total_revenue: number
  total_paid: number
  revenue_basis: 'invoiced' | 'quoted' | 'none'
  revenue_for_margin: number
  extras_supplier_cost: number
  total_expenses: number
  expenses_paid: number
  expenses_pending: number
  commissions_receivable: number
  commissions_payable: number
  net_commission: number
  disputed_receivable: number
  commission_breakdown: Record<string, { receivable: number; payable: number }>
  gross_profit: number
  profit_margin: number
  expense_breakdown: Record<string, number>
  invoice_count: number
  expense_count: number
  commission_count: number
  fx: FxSummary
  complete: boolean
  holes: FxHole[]
}

interface Summary {
  total_trips: number
  reporting_currency: string
  total_revenue: number
  total_expenses: number
  total_commissions_receivable: number
  total_commissions_payable: number
  total_disputed_receivable: number
  total_profit: number
  average_margin: number
  profitable_trips: number
  loss_trips: number
  incomplete_trips: number
  untranslated_trips: number
  trip_profit_reporting: Record<string, number | null>
  fx: FxSummary
}

interface PnlMeta {
  reporting_currency: string
  fx_history_available: boolean
  snapshot_count: number
  commissions_available: boolean
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: msg('Draft'), color: 'text-gray-600', bg: 'bg-gray-100' },
  sent: { label: msg('Sent'), color: 'text-blue-600', bg: 'bg-blue-100' },
  confirmed: { label: msg('Confirmed'), color: 'text-green-600', bg: 'bg-green-100' },
  completed: { label: msg('Completed'), color: 'text-primary-600', bg: 'bg-primary-100' },
  cancelled: { label: msg('Cancelled'), color: 'text-red-600', bg: 'bg-red-100' }
}

const ITEMS_PER_PAGE = 15

/** A YYYY-MM-DD day as written — new Date('2026-03-04') is UTC midnight,
 *  which showed the day before west of Greenwich. */
function englishDay(day: string): string {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return ''
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export default function ProfitLossPage() {
  const { t, tn, date, amount, pct, hole, language } = useReportWords()
  const [data, setData] = useState<TripPnL[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [meta, setMeta] = useState<PnlMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [sortField, setSortField] = useState<'profit_margin' | 'gross_profit' | 'start_date'>('start_date')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [loadError, setLoadError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (startDate) params.append('startDate', startDate)
      if (endDate) params.append('endDate', endDate)

      const response = await fetch(`/api/profit-loss?${params}`)
      const result = await response.json().catch(() => ({}))
      if (response.ok && result.success) {
        setData(result.data)
        setSummary(result.summary)
        setMeta(result.meta || null)
        setLoadError(null)
      } else {
        // Shown, and the previous figures cleared — they belonged to another filter.
        setData([]); setSummary(null); setMeta(null)
        setLoadError(result.error || msg('Could not load the report'))
      }
    } catch (error) {
      console.error('Error fetching P&L data:', error)
      setLoadError(msg('Could not load the report'))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, startDate, endDate])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter, startDate, endDate, sortField, sortOrder])

  const filteredData = data
    .filter(trip => {
      const matchesSearch = 
        trip.itinerary_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        trip.trip_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        trip.client_name?.toLowerCase().includes(searchTerm.toLowerCase())
      return matchesSearch
    })
    .sort((a, b) => {
      let aVal: number, bVal: number
      switch (sortField) {
        case 'profit_margin':
          aVal = a.profit_margin
          bVal = b.profit_margin
          break
        case 'gross_profit':
          // In the reporting currency: 50,000 EGP is not more than 5,000 EUR.
          aVal = summary?.trip_profit_reporting?.[a.itinerary_id] ?? -Infinity
          bVal = summary?.trip_profit_reporting?.[b.itinerary_id] ?? -Infinity
          break
        case 'start_date':
        default:
          aVal = a.start_date ? Date.parse(a.start_date) : 0
          bVal = b.start_date ? Date.parse(b.start_date) : 0
      }
      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal
    })

  const totalPages = Math.ceil(filteredData.length / ITEMS_PER_PAGE)
  const paginatedData = filteredData.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )


  const getProfitColor = (profit: number) => {
    if (profit > 0) return 'text-green-600'
    if (profit < 0) return 'text-red-600'
    return 'text-gray-600'
  }

  const getProfitBg = (profit: number) => {
    if (profit > 0) return 'bg-green-50'
    if (profit < 0) return 'bg-red-50'
    return 'bg-gray-50'
  }

  const getMarginColor = (margin: number) => {
    if (margin >= 30) return 'text-green-600 bg-green-100'
    if (margin >= 15) return 'text-amber-600 bg-amber-100'
    if (margin >= 0) return 'text-amber-600 bg-amber-100'
    return 'text-red-600 bg-red-100'
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('')
    setStartDate('')
    setEndDate('')
  }

  const hasActiveFilters = statusFilter || startDate || endDate

  // Summary figures are stated in one reporting currency; per-trip figures
  // stay in the trip's own currency.
  const total = (n: number) => amount(n, summary?.reporting_currency)
  const fmtDay = (day: string | null | undefined) =>
    !day ? '' : language === 'en' ? englishDay(day) : date(day.slice(0, 10), { day: 'numeric', month: 'short' })
  const netCommissionTotal = summary
    ? summary.total_commissions_receivable - summary.total_commissions_payable
    : 0
  const hasFxCaveat = Boolean(
    summary &&
    (summary.fx.live > 0 ||
      summary.fx.unconverted > 0 ||
      summary.untranslated_trips > 0 ||
      (meta && !meta.commissions_available))
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-lg">
            <BarChart3 className="w-5 h-5 text-gray-500" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Profit & Loss', undefined, 'report')}</h1>
            <p className="text-sm text-gray-500">{t('Trip profitability analysis')}</p>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{t(loadError)}</div>
      )}

      {/* Summary Cards */}
      {summary && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-8 gap-4">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-5 h-5 text-gray-500" />
                <span className="w-1.5 h-1.5 rounded-full bg-gray-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Total Trips')}</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.total_trips}</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className="w-5 h-5 text-blue-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Total Revenue')}</p>
              <p className="text-2xl font-semibold text-blue-600">
                {total(summary.total_revenue)}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Receipt className="w-5 h-5 text-red-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Total Expenses')}</p>
              <p className="text-2xl font-semibold text-red-600">
                {total(summary.total_expenses)}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Handshake className="w-5 h-5 text-amber-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Net Commission')}</p>
              <p className={`text-2xl font-semibold ${getProfitColor(netCommissionTotal)}`}>
                {netCommissionTotal >= 0 ? '+' : '−'}{total(Math.abs(netCommissionTotal))}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                {t('in {amount}', { amount: total(summary.total_commissions_receivable) })} · {t('out {amount}', { amount: total(summary.total_commissions_payable) })}
              </p>
              {summary.total_disputed_receivable > 0 && (
                <p
                  className="text-xs text-amber-600 mt-0.5"
                  title={t('Disputed receivable commission may never be collected, so it is deliberately left out of margin.')}
                >
                  {t('{amount} disputed, not in margin', { amount: total(summary.total_disputed_receivable) })}
                </p>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-green-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Gross Profit')}</p>
              <p className={`text-2xl font-semibold ${getProfitColor(summary.total_profit)}`}>
                {total(summary.total_profit)}
              </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <PieChart className="w-5 h-5 text-primary-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Avg Margin')}</p>
              <p className="text-2xl font-semibold text-primary-600">{pct(summary.average_margin, 1)}</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-5 h-5 text-primary-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Profitable')}</p>
              <p className="text-2xl font-semibold text-primary-600">{summary.profitable_trips}</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              </div>
              <p className="text-xs text-gray-500 mb-1">{t('Loss-Making')}</p>
              <p className="text-2xl font-semibold text-amber-600">{summary.loss_trips}</p>
            </div>
          </div>

          {/* Provenance: say plainly which figures are exact and which are not */}
          {(hasFxCaveat || summary.incomplete_trips > 0) && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-amber-900 space-y-1">
                  <p className="font-medium">
                    {t('These totals are shown in {currency} and are not fully exact.', { currency: summary.reporting_currency })}
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-800 text-xs">
                    {summary.fx.live > 0 && (
                      <li>
                        {tn(summary.fx.live, { one: "{count} amount was converted at today's rate because no exchange rate was on file for the transaction date.", other: "{count} amounts were converted at today's rate because no exchange rate was on file for the transaction date." })}
                        {meta && !meta.fx_history_available &&
                          ` ${t('Rate history starts building from the next exchange-rate refresh.')}`}
                      </li>
                    )}
                    {summary.fx.unconverted > 0 && (
                      <li>
                        {tn(summary.fx.unconverted, { one: '{count} amount is missing from these totals entirely — no exchange rate is available for them, so the margin shown is', other: '{count} amounts are missing from these totals entirely — no exchange rate is available for them, so the margin shown is' })}{' '}
                        <strong>{t('better than reality')}</strong>{t('.')}
                      </li>
                    )}
                    {summary.untranslated_trips > 0 && (
                      <li>
                        {tn(summary.untranslated_trips, { one: '{count} trip could not be expressed in {currency} and is excluded from the totals above.', other: '{count} trips could not be expressed in {currency} and are excluded from the totals above.' }, { currency: summary.reporting_currency })}
                      </li>
                    )}
                    {meta && !meta.commissions_available && (
                      <li>{t('Commissions could not be read, so they are not reflected in these margins.')}</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder={t('Search trips...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortField}
            onChange={(e) => setSortField(e.target.value as any)}
            className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
          >
            <option value="start_date">{t('Sort by Date')}</option>
            <option value="gross_profit">{t('Sort by Profit')}</option>
            <option value="profit_margin">{t('Sort by Margin')}</option>
          </select>

          <button
            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            className="p-2 border border-gray-200 rounded-lg hover:bg-gray-50"
            title={sortOrder === 'asc' ? t('Ascending') : t('Descending')}
          >
            {sortOrder === 'asc' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
          </button>

          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-3 py-2 text-sm font-medium border rounded-lg transition-colors ${
              hasActiveFilters 
                ? 'border-primary-500 text-primary-500 bg-primary-500/5' 
                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            <Filter className="h-4 w-4" />
            {t('Filters')}
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-primary-500"></span>}
          </button>

          {hasActiveFilters && (
            <button onClick={clearFilters} className="text-sm text-gray-500 hover:text-gray-700">
              {t('Clear', undefined, 'filters')}
            </button>
          )}
        </div>
      </div>

      {/* Expanded Filters */}
      {showFilters && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Trip Status')}</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Statuses')}</option>
                <option value="draft">{t('Draft')}</option>
                <option value="sent">{t('Sent')}</option>
                <option value="confirmed">{t('Confirmed', undefined, 'trip')}</option>
                <option value="completed">{t('Completed', undefined, 'trip')}</option>
                <option value="cancelled">{t('Cancelled', undefined, 'trip')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('From Date')}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('To Date')}</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Trip')}</th>
                <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Date')}</th>
                <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Revenue')}</th>
                <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Expenses')}</th>
                <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Commission')}</th>
                <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Profit')}</th>
                <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Margin')}</th>
                <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Status')}</th>
                <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-500">
                    {t('No trips found')}
                  </td>
                </tr>
              ) : (
                paginatedData.map((trip) => {
                  const statusConfig = STATUS_CONFIG[trip.status] || STATUS_CONFIG.draft
                  const revenue = trip.revenue_for_margin
                  return (
                    <tr key={trip.itinerary_id} className={`hover:bg-gray-50 ${getProfitBg(trip.gross_profit)}`}>
                      <td className="px-4 py-3">
                        <div>
                          <Link 
                            href={`/profit-loss/${trip.itinerary_id}`}
                            className="text-sm font-medium text-gray-900 hover:text-primary-500"
                          >
                            {trip.itinerary_code}
                          </Link>
                          <p className="text-xs text-gray-500 truncate max-w-[200px]">{trip.client_name}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm text-gray-600">
                          {fmtDay(trip.start_date)}
                        </div>
                        <div className="text-xs text-gray-400">
                          {trip.end_date && t('to {date}', { date: fmtDay(trip.end_date) })}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-sm font-medium text-gray-900">
                          {amount(revenue, trip.currency)}
                        </div>
                        {trip.invoice_count > 0 && (
                          <div className="text-xs text-gray-500">
                            {tn(trip.invoice_count, { one: '{count} invoice', other: '{count} invoices' })}
                          </div>
                        )}
                        {trip.revenue_basis === 'quoted' && (
                          <div className="text-xs text-gray-400 italic">{t('quoted')}</div>
                        )}
                        {trip.revenue_basis === 'none' && (
                          <div className="text-xs text-gray-400 italic">{t('cancelled · nothing invoiced')}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-sm font-medium text-gray-900">
                          {amount(trip.total_expenses + (trip.extras_supplier_cost || 0), trip.currency)}
                        </div>
                        {trip.expense_count > 0 && (
                          <div className="text-xs text-gray-500">
                            {tn(trip.expense_count, { one: '{count} expense', other: '{count} expenses' })}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {trip.commission_count === 0 ? (
                          <span className="text-sm text-gray-300">—</span>
                        ) : (
                          <>
                            <div
                              className={`text-sm font-medium ${
                                trip.net_commission >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}
                            >
                              {trip.net_commission >= 0 ? '+' : '−'}
                              {amount(Math.abs(trip.net_commission), trip.currency)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {tn(trip.commission_count, { one: '{count} record', other: '{count} records' })}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className={`text-sm font-semibold ${getProfitColor(trip.gross_profit)}`}>
                          {trip.gross_profit >= 0 ? '+' : ''}{amount(trip.gross_profit, trip.currency)}
                        </div>
                        {!trip.complete && (
                          <div
                            className="inline-flex items-center gap-1 text-xs text-amber-700 mt-0.5"
                            title={trip.holes.map(hole).join('\n')}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {tn(trip.holes.length, { one: '{count} cost not converted', other: '{count} costs not converted' })}
                          </div>
                        )}
                        {trip.complete && trip.fx.live > 0 && (
                          <div
                            className="text-xs text-gray-400 mt-0.5"
                            title={t("No exchange rate was on file for the transaction date, so today's rate was used.")}
                          >
                            {t("today's FX rate")}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getMarginColor(trip.profit_margin)}`}>
                          {trip.profit_margin >= 0 ? '+' : ''}{pct(trip.profit_margin, 1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.color}`}>
                          {t(statusConfig.label, undefined, 'trip')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/profit-loss/${trip.itinerary_id}`}
                            className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                            title={t('View Details')}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/itineraries/${trip.itinerary_id}`}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title={t('View Itinerary')}
                          >
                            <Calendar className="h-4 w-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {t('Showing {from} to {to} of {total} trips', { from: ((currentPage - 1) * ITEMS_PER_PAGE) + 1, to: Math.min(currentPage * ITEMS_PER_PAGE, filteredData.length), total: filteredData.length })}
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum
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
                  className={`w-8 h-8 text-sm rounded-lg ${
                    currentPage === pageNum
                      ? 'bg-primary-500 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {pageNum}
                </button>
              )
            })}
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center pt-4">
        <p className="text-xs text-gray-400">{t('© {year} Autoura Operations System', { year: new Date().getFullYear() })}</p>
      </div>
    </div>
  )
}