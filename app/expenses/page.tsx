'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { todayLocal } from '@/lib/today'
import { CurrencyTotals, sumByCurrency } from '@/lib/currency-totals'
import { 
  Plus, 
  Eye,
  Edit2,
  Trash2, 
  X,
  Receipt,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  ExternalLink,
  CheckCircle,
  Clock,
  AlertCircle,
  Wallet,
  Download,
  BarChart3,
  List,
  Grid3X3,
  Calendar,
  Filter,
  Hourglass,
  Banknote,
  Package
} from 'lucide-react'
import Link from 'next/link'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import ExpenseSupplierPicker from '@/components/expenses/ExpenseSupplierPicker'
import { EXPENSE_CATEGORIES, expenseCategory } from '@/lib/expense-categories'
import { getCurrencySymbol, SUPPORTED_CURRENCIES } from '@/lib/currency'
import { useTenant } from '@/app/contexts/TenantContext'
import { csvCell } from '@/lib/finance-export'
import { msg } from '@/lib/i18n/core'
import { TRIP_PICKER_URL } from '@/lib/itineraries/picker'
import { canonicalCategory, PAYMENT_METHODS, SUPPLIER_TYPES, useExpenseWords } from './useExpenseWords'

interface Expense {
  id: string
  expense_number: string
  itinerary_id: string | null
  supplier_id: string | null
  category: string
  description: string | null
  amount: number
  currency: string
  expense_date: string
  supplier_name: string | null
  supplier_type: string | null
  receipt_url: string | null
  receipt_filename: string | null
  status: string
  payment_method: string | null
  payment_date: string | null
  payment_reference: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

interface Itinerary {
  id: string
  itinerary_code: string
  trip_name: string
  client_name: string
}

interface FormData {
  itinerary_id: string
  category: string
  description: string
  amount: number
  currency: string
  expense_date: string
  supplier_id: string | null
  supplier_name: string
  supplier_type: string
  receipt_url: string
  receipt_filename: string
  status: string
  payment_method: string
  payment_date: string
  payment_reference: string
  notes: string
}

const initialFormData: FormData = {
  itinerary_id: '',
  category: '',
  description: '',
  amount: 0,
  currency: 'EUR',
  expense_date: todayLocal(),
  supplier_id: null,
  supplier_name: '',
  supplier_type: '',
  receipt_url: '',
  receipt_filename: '',
  status: 'pending',
  payment_method: '',
  payment_date: '',
  payment_reference: '',
  notes: ''
}

// One list with the itinerary's Add Expense (lib/expense-categories).
const CATEGORIES = EXPENSE_CATEGORIES

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: any }> = {
  pending: { color: 'text-amber-700', bg: 'bg-amber-100', icon: Clock },
  approved: { color: 'text-blue-700', bg: 'bg-blue-100', icon: CheckCircle },
  paid: { color: 'text-green-700', bg: 'bg-green-100', icon: CheckCircle },
  rejected: { color: 'text-red-700', bg: 'bg-red-100', icon: AlertCircle }
}

const ITEMS_PER_PAGE = 15

export default function ExpensesPage() {
  const { t, tn, money, totals, statusName, categoryName, supplierType, dayOf } = useExpenseWords()
  // Read when a load fails, so a language that arrives late does not load twice.
  const tRef = useRef(t)
  useEffect(() => { tRef.current = t }, [t])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [itineraries, setItineraries] = useState<Itinerary[]>([])
  const [loading, setLoading] = useState(true)
  const [supplierCity, setSupplierCity] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [supplierTypeFilter, setSupplierTypeFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [formData, setFormData] = useState<FormData>(initialFormData)
  const [saving, setSaving] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'grid' | 'chart'>('list')
  const [currentPage, setCurrentPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const dialog = useConfirmDialog()
  const { tenant } = useTenant()
  // A new expense starts in the agency's currency (it was EUR for everyone).
  const agencyCurrency = tenant?.default_currency || 'EUR'

  const fetchExpenses = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (statusFilter) params.append('status', statusFilter)
      if (categoryFilter) params.append('category', categoryFilter)
      if (supplierTypeFilter) params.append('supplierType', supplierTypeFilter)
      if (startDate) params.append('startDate', startDate)
      if (endDate) params.append('endDate', endDate)
      
      const response = await fetch(`/api/expenses?${params}`)
      if (response.ok) {
        const data = await response.json()
        setExpenses(data)
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', tRef.current(err.error || 'Could not load expenses'))
      }
    } catch (error) {
      console.error('Error fetching expenses:', error)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, categoryFilter, supplierTypeFilter, startDate, endDate])

  const fetchItineraries = async () => {
    try {
      const response = await fetch(TRIP_PICKER_URL)
      if (response.ok) {
        const data = await response.json()
        const itinerariesData = data.success ? data.data : (Array.isArray(data) ? data : [])
        setItineraries(itinerariesData || [])
      }
    } catch (error) {
      console.error('Error fetching itineraries:', error)
    }
  }

  useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses])

  // The trip list does not depend on the filters: it was fetched again on
  // every filter change.
  useEffect(() => {
    fetchItineraries()
  }, [])

  // The expense page's Edit button links to /expenses?edit=<id>; nothing
  // read it, so the button opened the list and nothing else.
  const [editHandled, setEditHandled] = useState(false)
  useEffect(() => {
    if (editHandled || loading) return
    const id = new URLSearchParams(window.location.search).get('edit')
    if (!id) { setEditHandled(true); return }
    const found = expenses.find(e => e.id === id)
    setEditHandled(true)
    if (found) openEditModal(found)
    else showToast('error', tRef.current(msg('That expense is not in this list — clear the filters and try again')))
  }, [loading, expenses, editHandled])

  // Reset to first page when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, statusFilter, categoryFilter, supplierTypeFilter, startDate, endDate])

  const openAddModal = () => {
    setEditingExpense(null)
    setFormData({ ...initialFormData, currency: agencyCurrency })
    setSupplierCity('')
    setIsModalOpen(true)
  }

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense)
    setSupplierCity('')
    setFormData({
      itinerary_id: expense.itinerary_id || '',
      category: expense.category,
      description: expense.description || '',
      amount: expense.amount,
      currency: expense.currency,
      expense_date: expense.expense_date,
      supplier_id: expense.supplier_id || null,
      supplier_name: expense.supplier_name || '',
      supplier_type: expense.supplier_type || '',
      receipt_url: expense.receipt_url || '',
      receipt_filename: expense.receipt_filename || '',
      status: expense.status,
      payment_method: expense.payment_method || '',
      payment_date: expense.payment_date || '',
      payment_reference: expense.payment_reference || '',
      notes: expense.notes || ''
    })
    setIsModalOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      const url = editingExpense 
        ? `/api/expenses/${editingExpense.id}`
        : '/api/expenses'
      
      const response = await fetch(url, {
        method: editingExpense ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        setIsModalOpen(false)
        fetchExpenses()
      } else {
        const error = await response.json()
        showToast('error', t(error.error || 'Failed to save expense'))
      }
    } catch (error) {
      console.error('Error saving expense:', error)
      showToast('error', t('Failed to save expense'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await dialog.confirm({ message: t('Are you sure you want to delete this expense?'), variant: 'danger', confirmText: t('Delete') }))) return

    try {
      const response = await fetch(`/api/expenses/${id}`, { method: 'DELETE' })
      if (response.ok) {
        fetchExpenses()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Failed to delete expense'))
      }
    } catch (error) {
      console.error('Error deleting expense:', error)
      showToast('error', t('Failed to delete expense'))
    }
  }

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
        fetchExpenses()
      } else {
        const err = await response.json().catch(() => ({}))
        showToast('error', t(err.error || 'Could not mark the expense paid'))
      }
    } catch (error) {
      console.error('Error updating expense:', error)
      showToast('error', t('Could not mark the expense paid'))
    }
  }

  const exportToCSV = () => {
    const headers = [
      'Expense #',
      'Date',
      'Category',
      'Description',
      'Supplier',
      'Supplier Type',
      'Amount',
      'Currency',
      'Status',
      'Payment Method',
      'Payment Date',
      'Payment Reference',
      'Notes'
    ]

    const rows = filteredExpenses.map(exp => [
      exp.expense_number,
      exp.expense_date,
      getCategoryLabel(exp.category),
      exp.description || '',
      exp.supplier_name || '',
      exp.supplier_type || '',
      exp.amount,
      exp.currency,
      exp.status,
      exp.payment_method || '',
      exp.payment_date || '',
      exp.payment_reference || '',
      exp.notes || ''
    ])

    const csvContent = [
      headers.join(','),
      // csvCell: a description beginning with = + - @ ran as a formula in Excel.
      ...rows.map(row => row.map(csvCell).join(','))
    ].join('\n')

    // The BOM tells Excel the file is UTF-8 (Arabic text was garbled).
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `expenses_${todayLocal()}.csv`
    link.click()
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('')
    setCategoryFilter('')
    setSupplierTypeFilter('')
    setStartDate('')
    setEndDate('')
  }


  const getCategoryIcon = (category: string, className = 'w-4 h-4 text-gray-500') => {
    const Icon = expenseCategory(canonicalCategory(category))?.icon ?? Package
    return <Icon className={className} />
  }

  const getCategoryLabel = (category: string) => {
    const cat = CATEGORIES.find(c => c.value === category)
    return cat?.label || category
  }

  const filteredExpenses = expenses.filter(expense => {
    const matchesSearch = 
      expense.expense_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      expense.supplier_name?.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesSearch
  })

  // Pagination
  const totalPages = Math.ceil(filteredExpenses.length / ITEMS_PER_PAGE)
  const paginatedExpenses = filteredExpenses.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

  // Stats
  // Per currency — a $500 hotel bill and a €300 guide fee are not €800 of
  // expenses (lib/currency-totals.ts).
  const totalExpenses = sumByCurrency(expenses, e => e.amount, e => e.currency)
  const pendingExpenses = sumByCurrency(expenses.filter(e => e.status === 'pending'), e => e.amount, e => e.currency)
  const approvedExpenses = sumByCurrency(expenses.filter(e => e.status === 'approved'), e => e.amount, e => e.currency)
  const paidExpenses = sumByCurrency(expenses.filter(e => e.status === 'paid'), e => e.amount, e => e.currency)
  // Percentage bars only make sense when everything shares one currency.
  const expenseCurrencies = [...new Set(expenses.map(e => e.currency || 'EUR'))]
  const singleCurrency = expenseCurrencies.length === 1 ? expenseCurrencies[0] : (expenseCurrencies.length === 0 ? 'EUR' : null)
  const mag = (sums: CurrencyTotals) => Object.values(sums).reduce((x, v) => x + Math.abs(v), 0)

  // Category breakdown for chart
  const categoryBreakdown = CATEGORIES.map(cat => {
    const total = sumByCurrency(
      expenses.filter(e => canonicalCategory(e.category) === cat.value),
      e => e.amount, e => e.currency)
    return { ...cat, total }
  }).filter(c => mag(c.total) > 0).sort((a, b) => mag(b.total) - mag(a.total))

  const hasActiveFilters = statusFilter || categoryFilter || supplierTypeFilter || startDate || endDate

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
            <Wallet className="w-5 h-5 text-gray-500" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{t('Expenses')}</h1>
            <p className="text-sm text-gray-500">{t('Track operational costs and supplier payments')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportToCSV}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Download className="h-4 w-4" />
            {t('Export CSV')}
          </button>
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            {t('Add Expense')}
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-5 h-5 text-gray-500" />
            <span className="w-1.5 h-1.5 rounded-full bg-gray-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Total Expenses')}</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums break-words text-gray-900">{totals(totalExpenses)}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Hourglass className="w-5 h-5 text-amber-600" />
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Pending')}</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums break-words text-amber-600">{totals(pendingExpenses)}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle className="w-5 h-5 text-blue-600" />
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{statusName('approved')}</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums break-words text-blue-600">{totals(approvedExpenses)}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Banknote className="w-5 h-5 text-green-600" />
            <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
          </div>
          <p className="text-xs text-gray-500 mb-1">{t('Paid')}</p>
          <p className="text-lg sm:text-xl font-semibold tabular-nums break-words text-green-600">{totals(paidExpenses)}</p>
        </div>
      </div>

      {/* View Toggle & Search */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
          <button
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-md transition-colors ${viewMode === 'list' ? 'bg-white shadow-sm' : 'hover:bg-gray-200'}`}
            title={t('List View')}
          >
            <List className="h-4 w-4 text-gray-600" />
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-white shadow-sm' : 'hover:bg-gray-200'}`}
            title={t('Grid View')}
          >
            <Grid3X3 className="h-4 w-4 text-gray-600" />
          </button>
          <button
            onClick={() => setViewMode('chart')}
            className={`p-2 rounded-md transition-colors ${viewMode === 'chart' ? 'bg-white shadow-sm' : 'hover:bg-gray-200'}`}
            title={t('Chart View')}
          >
            <BarChart3 className="h-4 w-4 text-gray-600" />
          </button>
        </div>

        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder={t('Search expenses...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* Filter Toggle */}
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
          {hasActiveFilters && (
            <span className="w-2 h-2 rounded-full bg-primary-500"></span>
          )}
        </button>

        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            {t('Clear all')}
          </button>
        )}
      </div>

      {/* Expanded Filters */}
      {showFilters && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Status')}</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Status')}</option>
                <option value="pending">{statusName('pending')}</option>
                <option value="approved">{statusName('approved')}</option>
                <option value="paid">{statusName('paid')}</option>
                <option value="rejected">{statusName('rejected')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Category')}</label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Categories')}</option>
                {CATEGORIES.map(cat => (
                  <option key={cat.value} value={cat.value}>{t(cat.label)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Supplier Type')}</label>
              <select
                value={supplierTypeFilter}
                onChange={(e) => setSupplierTypeFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="">{t('All Suppliers')}</option>
                {SUPPLIER_TYPES.map(type => (
                  <option key={type.value} value={type.value}>{t(type.label)}</option>
                ))}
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

      {/* Chart View */}
      {viewMode === 'chart' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Breakdown */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Expenses by Category')}</h3>
            <div className="space-y-3">
              {categoryBreakdown.slice(0, 10).map(cat => {
                // Width by single-currency share when unambiguous; by magnitude otherwise
                // (ordering signal only — the label shows the real per-currency figures).
                const percentage = singleCurrency
                  ? ((cat.total[singleCurrency] || 0) / (totalExpenses[singleCurrency] || 1)) * 100
                  : (mag(totalExpenses) > 0 ? (mag(cat.total) / mag(totalExpenses)) * 100 : 0)
                return (
                  <div key={cat.value}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <div className="flex items-center gap-2">
                        {getCategoryIcon(cat.value)}
                        <span className="text-gray-700">{t(cat.label)}</span>
                      </div>
                      <span className="font-medium text-gray-900">{totals(cat.total)}</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary-500 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Status Breakdown */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Expenses by Status')}</h3>
            <div className="space-y-4">
              {Object.entries(STATUS_CONFIG).map(([key, config]) => {
                const amount = sumByCurrency(expenses.filter(e => e.status === key), e => e.amount, e => e.currency)
                const count = expenses.filter(e => e.status === key).length
                // Same rule as the category bars: real share in a single currency,
                // magnitude-based ordering signal when currencies are mixed.
                const percentage = singleCurrency
                  ? ((amount[singleCurrency] || 0) / (totalExpenses[singleCurrency] || 1)) * 100
                  : (mag(totalExpenses) > 0 ? (mag(amount) / mag(totalExpenses)) * 100 : 0)
                
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${config.bg} ${config.color}`}>
                          {statusName(key)}
                        </span>
                        <span className="text-gray-500">{tn(count, { one: '{count} expense', other: '{count} expenses' })}</span>
                      </div>
                      <span className="font-medium text-gray-900">{totals(amount)}</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all ${
                          key === 'paid' ? 'bg-green-500' :
                          key === 'approved' ? 'bg-blue-500' :
                          key === 'pending' ? 'bg-amber-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedExpenses.map((expense) => {
            const statusConfig = STATUS_CONFIG[expense.status] || STATUS_CONFIG.pending
            const StatusIcon = statusConfig.icon
            return (
              <div key={expense.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:border-primary-500 transition-colors">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {getCategoryIcon(expense.category, 'w-5 h-5 text-gray-500')}
                    <div>
                      <p className="text-sm font-medium text-gray-900">{expense.expense_number}</p>
                      <p className="text-xs text-gray-500">{categoryName(expense.category)}</p>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.color}`}>
                    <StatusIcon className="h-3 w-3" />
                    {statusName(STATUS_CONFIG[expense.status] ? expense.status : 'pending')}
                  </span>
                </div>
                
                <p className="text-sm text-gray-600 mb-3 line-clamp-2">{expense.description || t('No description')}</p>
                
                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <div>
                    <p className="text-xs text-gray-500">{dayOf(expense.expense_date)}</p>
                    {expense.supplier_name && (
                      <p className="text-xs text-gray-500">{expense.supplier_name}</p>
                    )}
                  </div>
                  <p className="text-lg font-semibold text-gray-900">
                    {money(Number(expense.amount), expense.currency)}
                  </p>
                </div>

                <div className="flex items-center gap-1 mt-3 pt-3 border-t border-gray-100">
                  <Link
                    href={`/expenses/${expense.id}`}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs text-gray-600 hover:text-primary-500 hover:bg-gray-50 rounded transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {t('View')}
                  </Link>
                  <button
                    onClick={() => openEditModal(expense)}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    {t('Edit')}
                  </button>
                  <button
                    onClick={() => handleDelete(expense.id)}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs text-gray-600 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('Delete')}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* List View (Table) */}
      {viewMode === 'list' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Expense')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Category')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Supplier')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Date')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Amount')}</th>
                  <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Status')}</th>
                  <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Receipt')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-500">
                      {t('No expenses found')}
                    </td>
                  </tr>
                ) : (
                  paginatedExpenses.map((expense) => {
                    const statusConfig = STATUS_CONFIG[expense.status] || STATUS_CONFIG.pending
                    const StatusIcon = statusConfig.icon
                    return (
                      <tr key={expense.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div>
                            <Link href={`/expenses/${expense.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                              {expense.expense_number}
                            </Link>
                            <p className="text-xs text-gray-500 truncate max-w-[200px]">{expense.description || '-'}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {getCategoryIcon(expense.category)}
                            <span className="text-sm text-gray-700">{categoryName(expense.category)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div>
                            <p className="text-sm text-gray-900">{expense.supplier_name || '-'}</p>
                            {expense.supplier_type && (
                              <p className="text-xs text-gray-500">{supplierType(expense.supplier_type)}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-sm text-gray-600">
                            {dayOf(expense.expense_date)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="text-sm font-semibold text-gray-900">
                            {money(Number(expense.amount), expense.currency)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bg} ${statusConfig.color}`}>
                            <StatusIcon className="h-3 w-3" />
                            {statusName(STATUS_CONFIG[expense.status] ? expense.status : 'pending')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {expense.receipt_url ? (
                            <a
                              href={expense.receipt_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              {t('View')}
                            </a>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/expenses/${expense.id}`}
                              className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                              title={t('View')}
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            {expense.status === 'approved' && (
                              <button
                                onClick={() => handleMarkAsPaid(expense)}
                                className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded transition-colors"
                                title={t('Mark as Paid')}
                              >
                                <Wallet className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => openEditModal(expense)}
                              className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                              title={t('Edit')}
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(expense.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                              title={t('Delete')}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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

      {/* Pagination */}
      {totalPages > 1 && (viewMode === 'list' || viewMode === 'grid') && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {t('Showing {from} to {to} of {total} expenses', {
              from: (currentPage - 1) * ITEMS_PER_PAGE + 1,
              to: Math.min(currentPage * ITEMS_PER_PAGE, filteredExpenses.length),
              total: filteredExpenses.length,
            })}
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

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-gray-50 rounded-t-xl">
              <h2 className="text-base font-semibold text-gray-900">
                {editingExpense ? t('Edit Expense') : t('Add Expense')}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-5">
              {/* Category & Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Category')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value, supplier_id: null, supplier_name: '', supplier_type: '' }))}
                    required
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white"
                  >
                    <option value="">{t('Select Category')}</option>
                    {/* Trip costs only: Autoura keeps no office expenses (owner, 2026-12-18).
                        An old office entry being edited keeps its own category. */}
                    {CATEGORIES.filter(cat => !cat.overhead || cat.value === formData.category).map(cat => (
                      <option key={cat.value} value={cat.value}>{t(cat.label)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Amount')} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                      className="w-24 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                    >
                      {SUPPORTED_CURRENCIES.map(c => <option key={c} value={c}>{c} {getCurrencySymbol(c)}</option>)}
                    </select>
                    <input
                      type="number"
                      value={formData.amount}
                      onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                      step="0.01"
                      min="0"
                      required
                      className="flex-1 min-w-0 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Description')}</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder={t('What was this expense for?')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              {/* Date & Itinerary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    {t('Expense Date')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.expense_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, expense_date: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Link to Trip (Optional)')}</label>
                  <select
                    value={formData.itinerary_id}
                    onChange={(e) => setFormData(prev => ({ ...prev, itinerary_id: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                  >
                    <option value="">{t('No Trip Link')}</option>
                    {itineraries.map(it => (
                      <option key={it.id} value={it.id}>
                        {it.itinerary_code} - {it.client_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Supplier: location, then one of the agency's suppliers for this category */}
              <ExpenseSupplierPicker
                key={editingExpense?.id ?? 'new'}
                category={formData.category}
                city={supplierCity}
                onCityChange={setSupplierCity}
                value={{ supplier_id: formData.supplier_id, supplier_name: formData.supplier_name, supplier_type: formData.supplier_type }}
                onChange={v => setFormData(prev => ({ ...prev, ...v }))}
              />

              {/* Status */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Status')}</label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, status: key }))}
                      className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors ${
                        formData.status === key
                          ? `${config.bg} ${config.color} border-current`
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {statusName(key)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Info (if paid/approved) */}
              {(formData.status === 'paid' || formData.status === 'approved') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Payment Method')}</label>
                    <select
                      value={formData.payment_method}
                      onChange={(e) => setFormData(prev => ({ ...prev, payment_method: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                    >
                      <option value="">{t('Select Method')}</option>
                      {PAYMENT_METHODS.map(method => (
                        <option key={method.value} value={method.value}>{t(method.label)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Payment Date')}</label>
                    <input
                      type="date"
                      value={formData.payment_date}
                      onChange={(e) => setFormData(prev => ({ ...prev, payment_date: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Reference')}</label>
                    <input
                      type="text"
                      value={formData.payment_reference}
                      onChange={(e) => setFormData(prev => ({ ...prev, payment_reference: e.target.value }))}
                      placeholder={t('TXN-12345')}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
              )}

              {/* Receipt URL */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Receipt URL')}</label>
                <input
                  type="url"
                  value={formData.receipt_url}
                  onChange={(e) => setFormData(prev => ({ ...prev, receipt_url: e.target.value }))}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <p className="text-xs text-gray-400 mt-1">{t('Upload receipt to Google Drive and paste the link')}</p>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">{t('Notes')}</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  placeholder={t('Additional notes...')}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {t('Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium bg-primary-500 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
                >
                  {saving ? t('Saving...') : (editingExpense ? t('Update Expense') : t('Add Expense'))}
                </button>
              </div>
            </form>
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