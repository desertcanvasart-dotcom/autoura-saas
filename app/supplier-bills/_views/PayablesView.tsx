'use client'

import { useState, useEffect, useCallback } from 'react'
import { todayLocal } from '@/lib/today'
import type { CurrencyTotals } from '@/lib/currency-totals'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { showToast } from '@/app/contexts/ToastContext'
import { msg } from '@/lib/i18n/core'
import { useSupplierBillWords } from '../useSupplierBillWords'
import { 
  DollarSign,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Eye,
  Building,
  Receipt,
  Calendar,
  Wallet,
  CheckCircle,
  CreditCard,
  TrendingDown,
  Users,
  UserRound,
  Car,
  Hotel,
  UtensilsCrossed,
  Bus,
  Plane,
  ConciergeBell,
  Luggage,
  Landmark,
  Package,
  Ticket,
  Banknote,
  ClipboardList,
  Milestone,
  SquareParking,
  Fuel,
  HandCoins,
  Hourglass,
  AlarmClock,
  type LucideIcon
} from 'lucide-react'

interface AgingBucket {
  current: CurrencyTotals
  days30: CurrencyTotals
  days60: CurrencyTotals
  days90Plus: CurrencyTotals
}

interface SupplierPayable {
  supplier_name: string
  supplier_type: string
  total_expenses: CurrencyTotals
  total_paid: CurrencyTotals
  total_outstanding: CurrencyTotals
  expense_count: number
  oldest_expense_date: string
  aging: AgingBucket
  expenses: Expense[]
}

interface Expense {
  id: string
  expense_number: string
  category: string
  description: string
  amount: number
  currency: string
  expense_date: string
  supplier_name: string
  supplier_type: string
  status: string
  payment_method: string
  payment_date: string
  days_outstanding: number
  due_date: string
  due_from_invoice: string | null
  days_past_due: number
  aging_bucket: string
  is_overdue: boolean
}

interface Summary {
  total_outstanding: CurrencyTotals
  supplier_count: number
  expense_count: number
  aging: AgingBucket
  pending_count: number
  pending_amount: CurrencyTotals
  approved_count: number
  approved_amount: CurrencyTotals
  overdue_count: number
  overdue_amount: CurrencyTotals
  single_currency: string | null
}

// Bars/percentages only when every expense shares one currency — a percentage
// of mixed-currency money is not a number.
const nonZero = (t: CurrencyTotals) => Object.values(t).some(v => v !== 0)

const SUPPLIER_TYPES: Record<string, { label: string; icon: LucideIcon }> = {
  guide: { label: msg('Tour Guide'), icon: UserRound },
  driver: { label: msg('Driver'), icon: Car },
  hotel: { label: msg('Hotel'), icon: Hotel },
  restaurant: { label: msg('Restaurant'), icon: UtensilsCrossed },
  transport_company: { label: msg('Transport Company'), icon: Bus },
  airport_staff: { label: msg('Airport Staff'), icon: Plane },
  hotel_staff: { label: msg('Hotel Staff'), icon: ConciergeBell },
  ground_handler: { label: msg('Ground Handler'), icon: Luggage },
  government: { label: msg('Government'), icon: Landmark },
  other: { label: msg('Other'), icon: Package }
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: LucideIcon }> = {
  guide: { label: msg('Tour Guide'), icon: UserRound },
  driver: { label: msg('Driver'), icon: Car },
  hotel: { label: msg('Hotel'), icon: Hotel },
  transportation: { label: msg('Transportation'), icon: Bus },
  entrance: { label: msg('Entrance Fees'), icon: Ticket },
  meal: { label: msg('Meals'), icon: UtensilsCrossed },
  airport_staff: { label: msg('Airport Staff'), icon: Plane },
  hotel_staff: { label: msg('Hotel Staff'), icon: ConciergeBell },
  ground_handler: { label: msg('Ground Handler'), icon: Luggage },
  tipping: { label: msg('Tipping'), icon: Banknote },
  permits: { label: msg('Permits'), icon: ClipboardList },
  toll: { label: msg('Toll Fees'), icon: Milestone },
  parking: { label: msg('Parking'), icon: SquareParking },
  fuel: { label: msg('Fuel'), icon: Fuel },
  other: { label: msg('Other'), icon: Package }
}

const ITEMS_PER_PAGE = 15

export default function AccountsPayablePage() {
  const router = useRouter()
  const { t, tn, money, totals, plainDay, late, method, locale } = useSupplierBillWords()
  const share = (part: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(part)
  const { user, loading: authLoading } = useAuth()
  const { tenant, loading: tenantLoading, isManager } = useTenant()

  const [suppliers, setSuppliers] = useState<SupplierPayable[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [recentPayments, setRecentPayments] = useState<Expense[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [categoryBreakdown, setCategoryBreakdown] = useState<Record<string, number>>({})
  const [supplierTypeBreakdown, setSupplierTypeBreakdown] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [agingFilter, setAgingFilter] = useState('')
  const [supplierTypeFilter, setSupplierTypeFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [viewMode, setViewMode] = useState<'suppliers' | 'expenses' | 'payments'>('suppliers')
  const [currentPage, setCurrentPage] = useState(1)
  const [expandedSupplier, setExpandedSupplier] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (agingFilter) params.append('aging', agingFilter)
      if (supplierTypeFilter) params.append('supplierType', supplierTypeFilter)
      if (statusFilter) params.append('status', statusFilter)

      const response = await fetch(`/api/accounts-payable?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setSuppliers(result.data)
          setExpenses(result.expenses)
          setRecentPayments(result.recentPayments || [])
          setSummary(result.summary)
          setCategoryBreakdown(result.categoryBreakdown || {})
          setSupplierTypeBreakdown(result.supplierTypeBreakdown || {})
        }
      }
    } catch (error) {
      console.error('Error fetching AP data:', error)
    } finally {
      setLoading(false)
    }
  }, [agingFilter, supplierTypeFilter, statusFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, agingFilter, supplierTypeFilter, statusFilter, viewMode])

  // Authentication check
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  const handleMarkAsPaid = async (expense: Expense) => {
    try {
      const response = await fetch(`/api/expenses/${expense.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          status: 'paid', 
          payment_date: todayLocal()
        })
      })
      if (response.ok) {
        fetchData()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not mark the expense paid'))
      }
    } catch (error) {
      console.error('Error marking as paid:', error)
      showToast('error', t('Could not mark the expense paid'))
    }
  }

  const handleApprove = async (expense: Expense) => {
    try {
      const response = await fetch(`/api/expenses/${expense.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'approved' })
      })
      if (response.ok) {
        fetchData()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not approve the expense'))
      }
    } catch (error) {
      console.error('Error approving expense:', error)
      showToast('error', t('Could not approve the expense'))
    }
  }


  const getAgingColor = (bucket: string) => {
    switch (bucket) {
      case 'current': return 'text-green-600 bg-green-100'
      case '30': return 'text-amber-600 bg-amber-100'
      case '60': return 'text-amber-600 bg-amber-100'
      case '90plus': return 'text-red-600 bg-red-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const getAgingLabel = (bucket: string) => {
    switch (bucket) {
      case 'current': return t('Not due yet')
      case '30': return t('1-30 days overdue')
      case '60': return t('31-60 days overdue')
      case '90plus': return t('60+ days overdue')
      default: return bucket
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'text-amber-600 bg-amber-100'
      case 'approved': return 'text-blue-600 bg-blue-100'
      case 'paid': return 'text-green-600 bg-green-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const filteredSuppliers = suppliers.filter(supplier => {
    return supplier.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const filteredExpenses = expenses.filter(expense => {
    return expense.expense_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           expense.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           expense.description?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const getDisplayData = () => {
    if (viewMode === 'suppliers') return filteredSuppliers
    if (viewMode === 'payments') return recentPayments
    return filteredExpenses
  }

  const displayData = getDisplayData()
  const totalPages = Math.ceil(displayData.length / ITEMS_PER_PAGE)
  const paginatedData = displayData.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  const hasActiveFilters = agingFilter || supplierTypeFilter || statusFilter

  const clearFilters = () => {
    setAgingFilter('')
    setSupplierTypeFilter('')
    setStatusFilter('')
  }

  // Show loading during authentication check
  if (authLoading || tenantLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#2d3b2d]"></div>
      </div>
    )
  }

  // Redirect if not authenticated (will be handled by useEffect)
  if (!user) {
    return null
  }

  // Check authorization
  if (!isManager) {
    return (
      <div className="p-8">
        <div className="max-w-md mx-auto text-center">
          <div className="mb-4">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 mb-4">{t('Access Denied')}</h1>
          <p className="text-gray-600 mb-6">
            {t("You don't have permission to view accounts payable. Manager access is required.")}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#2d3b2d] text-white rounded-lg hover:bg-[#3d4b3d] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            {t('Back to Dashboard')}
          </Link>
        </div>
      </div>
    )
  }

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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-lg">
            <HandCoins className="w-5 h-5 text-gray-500" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">{t('Accounts Payable')}</h1>
              {tenant && (
                <span className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-full">
                  {tenant.company_name}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500">{t('Track outstanding supplier payments')}</p>
          </div>
        </div>
        <Link
          href="/expenses"
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Receipt className="h-4 w-4" />
          {t('View All Expenses')}
        </Link>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Wallet className="w-5 h-5 text-red-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Total Payable')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-red-600">{totals(summary.total_outstanding)}</p>
            <p className="text-xs text-gray-400 mt-1">{tn(summary.expense_count, { one: '{count} expense', other: '{count} expenses' })}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Hourglass className="w-5 h-5 text-amber-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Pending Approval')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-amber-600">{totals(summary.pending_amount)}</p>
            <p className="text-xs text-gray-400 mt-1">{tn(summary.pending_count, { one: '{count} expense', other: '{count} expenses' })}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-5 h-5 text-blue-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Approved to Pay')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-blue-600">{totals(summary.approved_amount)}</p>
            <p className="text-xs text-gray-400 mt-1">{tn(summary.approved_count, { one: '{count} expense', other: '{count} expenses' })}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Not due yet')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-green-600">{totals(summary.aging.current)}</p>
          </div>

          {/* The cards add up to the total: 1-30 days was missing. */}
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Hourglass className="w-5 h-5 text-amber-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('1-30 days overdue')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-amber-600">{totals(summary.aging.days30)}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlarmClock className="w-5 h-5 text-amber-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('31-60 days overdue')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-amber-600">{totals(summary.aging.days60)}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('60+ days overdue')}</p>
            <p className="text-xl font-semibold tabular-nums break-words text-red-600">{totals(summary.aging.days90Plus)}</p>
          </div>
        </div>
      )}

      {/* Aging Report Visual */}
      {/* Only meaningful in one currency; hidden when mixed. */}
      {summary && summary.single_currency && nonZero(summary.total_outstanding) && (
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Aging Report')}</h3>
          <div className="flex h-8 rounded-lg overflow-hidden">
            {(summary.aging.current[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-green-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.current[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('Not due yet')}: ${totals(summary.aging.current)}`}
              >
                {share((summary.aging.current[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1))}
              </div>
            )}
            {(summary.aging.days30[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-amber-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days30[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('1-30 days overdue')}: ${totals(summary.aging.days30)}`}
              >
                {share((summary.aging.days30[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1))}
              </div>
            )}
            {(summary.aging.days60[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-amber-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days60[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('31-60 days overdue')}: ${totals(summary.aging.days60)}`}
              >
                {share((summary.aging.days60[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1))}
              </div>
            )}
            {(summary.aging.days90Plus[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-red-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days90Plus[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('60+ days overdue')}: ${totals(summary.aging.days90Plus)}`}
              >
                {share((summary.aging.days90Plus[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-6 mt-3 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-green-500"></div>
              <span className="text-gray-600">{t('Not due yet')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-amber-500"></div>
              <span className="text-gray-600">{t('1-30 days overdue')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-amber-500"></div>
              <span className="text-gray-600">{t('31-60 days overdue')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-red-500"></div>
              <span className="text-gray-600">{t('60+ days overdue')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder={t('Search suppliers or expenses...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
          <button
            onClick={() => setViewMode('suppliers')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              viewMode === 'suppliers' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('By Supplier')}
          </button>
          <button
            onClick={() => setViewMode('expenses')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              viewMode === 'expenses' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('By Expense')}
          </button>
          <button
            onClick={() => setViewMode('payments')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              viewMode === 'payments' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('Payment History')}
          </button>
        </div>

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
            {t('Clear')}
          </button>
        )}
      </div>

      {/* Expanded Filters */}
      {showFilters && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Aging')}</label>
              <select
                value={agingFilter}
                onChange={(e) => setAgingFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Aging')}</option>
                <option value="current">{t('Not due yet')}</option>
                <option value="30">{t('1-30 days overdue')}</option>
                <option value="60">{t('31-60 days overdue')}</option>
                <option value="90">{t('60+ days overdue')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Supplier Type')}</label>
              <select
                value={supplierTypeFilter}
                onChange={(e) => setSupplierTypeFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Types')}</option>
                {Object.entries(SUPPLIER_TYPES).map(([key, val]) => (
                  <option key={key} value={key}>{t(val.label)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Status')}</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Statuses')}</option>
                <option value="pending">{t('Pending Approval')}</option>
                <option value="approved">{t('Approved', undefined, 'expense')}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Supplier View */}
      {viewMode === 'suppliers' && (
        <div className="space-y-3">
          {(paginatedData as SupplierPayable[]).length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
              <CheckCircle className="h-12 w-12 text-green-400 mx-auto mb-3" />
              <p className="text-gray-500">{t('No outstanding payables')}</p>
            </div>
          ) : (
            (paginatedData as SupplierPayable[]).map((supplier) => {
              const typeConfig = SUPPLIER_TYPES[supplier.supplier_type] || SUPPLIER_TYPES.other
              return (
                <div key={supplier.supplier_name} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setExpandedSupplier(expandedSupplier === supplier.supplier_name ? null : supplier.supplier_name)}
                    className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-xl">
                        <typeConfig.icon className="w-5 h-5 text-gray-500" />
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-semibold text-gray-900">{supplier.supplier_name}</p>
                        <p className="text-xs text-gray-500">{t(typeConfig.label)}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-6">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">{totals(supplier.total_outstanding)}</p>
                        <p className="text-xs text-gray-500">{tn(supplier.expense_count, { one: '{count} expense', other: '{count} expenses' })}</p>
                      </div>
                      
                      {/* Mini aging bars */}
                      <div className="hidden md:flex items-center gap-1">
                        {nonZero(supplier.aging.current) && (
                          <div className="px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded">
                            {totals(supplier.aging.current)}
                          </div>
                        )}
                        {nonZero(supplier.aging.days30) && (
                          <div className="px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded">
                            {totals(supplier.aging.days30)}
                          </div>
                        )}
                        {nonZero(supplier.aging.days60) && (
                          <div className="px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded">
                            {totals(supplier.aging.days60)}
                          </div>
                        )}
                        {nonZero(supplier.aging.days90Plus) && (
                          <div className="px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded">
                            {totals(supplier.aging.days90Plus)}
                          </div>
                        )}
                      </div>

                      <ChevronRight className={`h-5 w-5 text-gray-400 transition-transform ${expandedSupplier === supplier.supplier_name ? 'rotate-90' : ''}`} />
                    </div>
                  </button>

                  {/* Expanded expenses */}
                  {expandedSupplier === supplier.supplier_name && (
                    <div className="border-t border-gray-200 bg-gray-50 p-4">
                      <div className="space-y-2">
                        {supplier.expenses.map((expense: Expense) => {
                          const catConfig = CATEGORY_CONFIG[expense.category] || CATEGORY_CONFIG.other
                          return (
                            <div key={expense.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                              <div className="flex items-center gap-3">
                                <catConfig.icon className="w-5 h-5 text-gray-500" />
                                <div>
                                  <Link href={`/expenses/${expense.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                                    {expense.expense_number}
                                  </Link>
                                  <p className="text-xs text-gray-500">
                                    {expense.description || t(catConfig.label)} • {plainDay(expense.expense_date)}
                                    {expense.is_overdue && (
                                      <span className="text-amber-500 ml-2">({late(expense.days_past_due)})</span>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  <p className="text-sm font-semibold text-gray-900">
                                    {money(expense.amount, expense.currency)}
                                  </p>
                                  <div className="flex items-center gap-2">
                                    <span className={`text-xs px-2 py-0.5 rounded ${getStatusColor(expense.status)}`}>
                                      {expense.status === 'pending' ? t('Pending') : t('Approved', undefined, 'expense')}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1">
                                  {expense.status === 'pending' && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleApprove(expense); }}
                                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                      title={t('Approve')}
                                    >
                                      <CheckCircle className="h-4 w-4" />
                                    </button>
                                  )}
                                  {expense.status === 'approved' && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleMarkAsPaid(expense); }}
                                      className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                                      title={t('Mark as Paid')}
                                    >
                                      <Wallet className="h-4 w-4" />
                                    </button>
                                  )}
                                  <Link
                                    href={`/expenses/${expense.id}`}
                                    className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                                    title={t('View Expense')}
                                  >
                                    <Eye className="h-4 w-4" />
                                  </Link>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Expense View */}
      {viewMode === 'expenses' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Expense')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Supplier')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Date')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Amount')}</th>
                  <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Status')}</th>
                  <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Aging')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(paginatedData as Expense[]).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">
                      {t('No outstanding expenses')}
                    </td>
                  </tr>
                ) : (
                  (paginatedData as Expense[]).map((expense) => {
                    const catConfig = CATEGORY_CONFIG[expense.category] || CATEGORY_CONFIG.other
                    return (
                      <tr key={expense.id} className={`hover:bg-gray-50 ${expense.is_overdue ? 'bg-amber-50/50' : ''}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <catConfig.icon className="w-4 h-4 text-gray-500" />
                            <div>
                              <Link href={`/expenses/${expense.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                                {expense.expense_number}
                              </Link>
                              <p className="text-xs text-gray-500">{expense.description || t(catConfig.label)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-900">{expense.supplier_name || '-'}</p>
                          {expense.supplier_type && (
                            <p className="text-xs text-gray-500">{t(SUPPLIER_TYPES[expense.supplier_type]?.label || expense.supplier_type)}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-600">{plainDay(expense.expense_date)}</p>
                          <p className={`text-xs ${expense.is_overdue ? 'text-amber-500' : 'text-gray-400'}`}>
                            {expense.due_from_invoice
                              ? t('Due {date} (bill {number})', { date: plainDay(expense.due_date), number: expense.due_from_invoice })
                              : t('Due {date}', { date: plainDay(expense.due_date) })}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-sm font-semibold text-gray-900">
                            {money(expense.amount, expense.currency)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(expense.status)}`}>
                            {expense.status === 'pending' ? t('Pending') : t('Approved', undefined, 'expense')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getAgingColor(expense.aging_bucket)}`}>
                            {getAgingLabel(expense.aging_bucket)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {expense.status === 'pending' && (
                              <button
                                onClick={() => handleApprove(expense)}
                                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title={t('Approve')}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </button>
                            )}
                            {expense.status === 'approved' && (
                              <button
                                onClick={() => handleMarkAsPaid(expense)}
                                className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                                title={t('Mark as Paid')}
                              >
                                <Wallet className="h-4 w-4" />
                              </button>
                            )}
                            <Link
                              href={`/expenses/${expense.id}`}
                              className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                              title={t('View')}
                            >
                              <Eye className="h-4 w-4" />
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
      )}

      {/* Payment History View */}
      {viewMode === 'payments' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Expense')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Supplier')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Payment Date')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Method')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Amount')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(paginatedData as Expense[]).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">
                      {t('No recent payments')}
                    </td>
                  </tr>
                ) : (
                  (paginatedData as Expense[]).map((expense) => {
                    const catConfig = CATEGORY_CONFIG[expense.category] || CATEGORY_CONFIG.other
                    return (
                      <tr key={expense.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <catConfig.icon className="w-4 h-4 text-gray-500" />
                            <div>
                              <Link href={`/expenses/${expense.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                                {expense.expense_number}
                              </Link>
                              <p className="text-xs text-gray-500">{expense.description || t(catConfig.label)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-900">{expense.supplier_name || '-'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-600">
                            {expense.payment_date ? plainDay(expense.payment_date) : '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm text-gray-600">
                            {method(expense.payment_method) || '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-sm font-semibold text-green-600">
                            {money(expense.amount, expense.currency)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            href={`/expenses/${expense.id}`}
                            className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors inline-block"
                            title={t('View')}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {t('Showing {from} to {to} of {total}', { from: ((currentPage - 1) * ITEMS_PER_PAGE) + 1, to: Math.min(currentPage * ITEMS_PER_PAGE, displayData.length), total: displayData.length })}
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