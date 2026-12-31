'use client'
import LoadError from '@/components/LoadError'

import { todayLocal } from '@/lib/today'

import {
  Users, UserPlus, Star, TrendingUp,
  AlertCircle, CheckCircle, Trash2, SlidersHorizontal, X
} from 'lucide-react'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/app/supabase'
import { CLIENT_STAGES, clientStageBadge } from '@/lib/client-stage'
import Link from 'next/link'
import { showToast } from '@/app/contexts/ToastContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { LEAD_SOURCES, clientLeadSource, orSearchTerm } from '@/lib/clients/client-fields'
import { ClientCards, ClientCompact, PageBar, ViewSwitch, initials } from '@/components/clients/ClientListViews'
import { DEFAULT_PREFS, PREFS_KEY, pageOf, readPrefs, type ListPrefs } from '@/lib/clients/list-paging'
import { useClientWords } from '@/components/clients/useClientWords'
import { useClientRefusal } from '@/components/clients/useClientRefusal'

interface ClientSummary {
  id: string
  client_code: string | null
  full_name: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  nationality: string | null
  client_type: string | null
  vip_status: boolean | null
  status: string | null
  lead_source: string | null
  client_source: string | null
  total_bookings_count: number | null
  total_revenue_generated: number | null
  created_at: string | null
}

interface DeleteModalState {
  isOpen: boolean
  clientId: string
  clientName: string
}


const LIST_COLUMNS = 'id, client_code, full_name, email, phone, whatsapp, nationality, client_type, vip_status, status, lead_source, client_source, total_bookings_count, total_revenue_generated, created_at'

export default function ClientsPage() {
  const { tenant, isAdmin } = useTenant()
  const { t, tn, stage, clientType, amount } = useClientWords()
  const refusal = useClientRefusal()
  // Revenue is kept in the agency's own currency (migration 284).
  const agencyCurrency = tenant?.default_currency || 'EUR'
  const [clients, setClients] = useState<ClientSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    clientId: '',
    clientName: ''
  })
  const [deleting, setDeleting] = useState(false)
  
  // Enhanced Filters
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    clientType: 'all',
    leadSource: 'all',
    vipOnly: false,
    sortBy: 'recent',
    dateFrom: '',
    dateTo: ''
  })
  
  // Stats
  const [stats, setStats] = useState({
    total: 0,
    leads: 0,
    active: 0,
    vip: 0,
    newThisMonth: 0,
    totalRevenue: 0
  })

  const supabase = createClient()

  // Debounced search value
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search)

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search)
    }, 300) // 300ms debounce

    return () => clearTimeout(timer)
  }, [filters.search])

  // A page at a time, in the view chosen (lib/clients/list-paging): the view
  // and the page size are remembered on this browser.
  const [prefs, setPrefs] = useState<ListPrefs>(DEFAULT_PREFS)
  const [page, setPage] = useState(1)
  useEffect(() => {
    try { setPrefs(readPrefs(localStorage.getItem(PREFS_KEY))) } catch { /* private mode: the defaults */ }
  }, [])
  const choose = (next: Partial<ListPrefs>) => {
    const saved = { ...prefs, ...next }
    setPrefs(saved)
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(saved)) } catch { /* not remembered */ }
  }
  const shown = pageOf(clients, page, prefs.pageSize)
  const goToPage = (p: number) => {
    setPage(p)
    if (typeof window !== 'undefined') document.getElementById('clients-list')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  // Fetch clients when filters change (but use debounced search); a new
  // search, filter or sort starts again at page 1.
  useEffect(() => {
    setPage(1)
    fetchClients()
  }, [debouncedSearch, filters.status, filters.clientType, filters.leadSource, filters.vipOnly, filters.sortBy, filters.dateFrom, filters.dateTo])

  // Fetch stats only once on mount
  useEffect(() => {
    fetchStats()
  }, [])

  const fetchClients = async () => {
    try {
      setLoading(true)
      setLoadError(false)
      // Every matching client, a page at a time: one request stopped at the
      // database's 1000-row cap, so a large agency's list was silently cut.
      const { data, error } = await fetchAllPages<ClientSummary>((from, to) => {
      let query = supabase
        .from('clients')
        .select(LIST_COLUMNS)

      // Apply search filter (use debounced value). Escaped: a comma or a
      // bracket in the text broke the filter and % matched everything.
      const term = orSearchTerm(debouncedSearch)
      if (term) {
        query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%,client_code.ilike.%${term}%`)
      }

      // Apply status filter
      if (filters.status !== 'all') {
        query = query.eq('status', filters.status)
      }

      // Apply client type filter
      if (filters.clientType !== 'all') {
        query = query.eq('client_type', filters.clientType)
      }

      // Apply lead source filter — the source shown is the lead source, else
      // the one an automatic writer (WhatsApp, email, concierge) recorded.
      if (filters.leadSource !== 'all') {
        query = query.or(`lead_source.eq.${filters.leadSource},and(lead_source.is.null,client_source.eq.${filters.leadSource})`)
      }

      // Apply VIP filter
      if (filters.vipOnly) {
        query = query.eq('vip_status', true)
      }

      // Apply date range filter
      if (filters.dateFrom) {
        query = query.gte('created_at', filters.dateFrom)
      }
      if (filters.dateTo) {
        query = query.lte('created_at', filters.dateTo + 'T23:59:59')
      }

      // Apply sorting. Bookings and revenue are the counts the database keeps
      // (migrations 280 and 284); they sorted by date before.
      switch (filters.sortBy) {
        case 'name':
          query = query.order('full_name', { ascending: true })
          break
        case 'name_desc':
          query = query.order('full_name', { ascending: false })
          break
        case 'revenue':
          query = query.order('total_revenue_generated', { ascending: false, nullsFirst: false })
          break
        case 'revenue_asc':
          query = query.order('total_revenue_generated', { ascending: true, nullsFirst: false })
          break
        case 'bookings':
          query = query.order('total_bookings_count', { ascending: false, nullsFirst: false })
          break
        case 'oldest':
          query = query.order('created_at', { ascending: true })
          break
        default:
          query = query.order('created_at', { ascending: false })
      }

      return query.order('id', { ascending: true }).range(from, to)
      })

      if (error) throw error
      setClients(data)
    } catch (error) {
      console.error('Error fetching clients:', error)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  const openDeleteModal = (clientId: string, clientName: string) => {
    setDeleteModal({
      isOpen: true,
      clientId,
      clientName
    })
  }

  const closeDeleteModal = () => {
    setDeleteModal({
      isOpen: false,
      clientId: '',
      clientName: ''
    })
  }

  const confirmDelete = async () => {
    if (!deleteModal.clientId) return
    
    try {
      setDeleting(true)
      // Through the API, which refuses a client with trips, invoices,
      // payments, bookings or email history (deleting it would orphan them)
      // and says why — the direct delete failed on some and silently did
      // nothing for a role that may not delete.
      const res = await fetch(`/api/clients/${deleteModal.clientId}`, { method: 'DELETE' })
      const result = await res.json().catch(() => ({}))
      if (!res.ok || !result.success) {
        showToast('error', result.error ? await refusal(result.error) : t('Failed to delete client. Please try again.'))
        return
      }
      showToast('success', t('{name} deleted', { name: deleteModal.clientName || t('Client') }))

      closeDeleteModal()
      fetchClients()
      // Stat cards fetched "only once on mount" went stale the moment a
      // client was deleted (GET-M03): Total kept its old count until a
      // manual reload.
      fetchStats()
    } catch (error) {
      console.error('Error deleting client:', error)
      showToast('error', t('Failed to delete client. Please try again.'))
    } finally {
      setDeleting(false)
    }
  }

  const fetchStats = async () => {
    try {
      // Counted by the database: reading every row stopped at 1000.
      const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()
      const head = () => supabase.from('clients').select('id', { count: 'exact', head: true })
      const [total, leads, active, vip, newThisMonth] = (await Promise.all([
        head(),
        head().or('status.is.null,status.in.(lead,prospect)'),
        head().eq('status', 'active'),
        head().eq('vip_status', true),
        head().gte('created_at', firstDayOfMonth),
      ])).map(r => r.count ?? 0)
      setStats({ total, leads, active, vip, newThisMonth, totalRevenue: 0 })
    } catch (error) {
      console.error('Error fetching stats:', error)
    }
  }

  const handleFilterChange = (key: string, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }))
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      status: 'all',
      clientType: 'all',
      leadSource: 'all',
      vipOnly: false,
      sortBy: 'recent',
      dateFrom: '',
      dateTo: ''
    })
  }

  const hasActiveFilters = 
    filters.search || 
    filters.status !== 'all' || 
    filters.clientType !== 'all' || 
    filters.leadSource !== 'all' ||
    filters.vipOnly || 
    filters.dateFrom || 
    filters.dateTo ||
    filters.sortBy !== 'recent'

  // Lead → Customer (lib/client-stage): the badge colour and word in one place.
  const getStatusColor = (status: string | null) => clientStageBadge(status)

  const getTypeColor = (type: string | null) => {
    switch (type) {
      case 'individual': return 'bg-primary-100 text-primary-800'
      case 'family': return 'bg-primary-100 text-primary-800'
      case 'group': return 'bg-amber-100 text-amber-800'
      case 'corporate': return 'bg-primary-100 text-primary-800'
      case 'agent': return 'bg-primary-100 text-primary-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getLeadSourceConfig = (source: string | null) => {
    return LEAD_SOURCES.find(s => s.value === source) || null
  }

  return (
    <>
      <div className="min-h-screen bg-gray-50">
      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => !deleting && closeDeleteModal()}
        >
          {/* GET-H03: the dialog was invisible to the accessibility tree — a
              bare div with no role, no aria-modal, no name — and the backdrop
              swallowed clicks without closing. */}
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-client-title"
            className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className="flex-shrink-0 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 id="delete-client-title" className="text-lg font-semibold text-gray-900">{t('Delete Client')}</h3>
                  <p className="text-sm text-gray-500">{t('This action cannot be undone')}</p>
                </div>
              </div>
              
              <p className="text-sm text-gray-700 mb-4">
                {t('Are you sure you want to delete {name}?', { name: deleteModal.clientName })}
              </p>
              
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-sm text-red-800 font-medium mb-2">{t('This will also delete:')}</p>
                <ul className="text-sm text-red-700 space-y-1 ml-4 list-disc">
                  <li>{t('All client notes')}</li>
                  <li>{t('All communications history')}</li>
                  <li>{t('All follow-ups')}</li>
                  <li>{t('Client preferences')}</li>
                </ul>
                <p className="text-xs text-red-700 mt-2">
                  {t('A client with trips, bookings, invoices, payments or email history cannot be deleted.')}
                </p>
              </div>
              
              <div className="flex justify-end gap-3">
                <button
                  onClick={closeDeleteModal}
                  disabled={deleting}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
                >
                  {t('Cancel')}
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={deleting}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 shadow-sm flex items-center gap-2"
                >
                  {deleting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      {t('Deleting...')}
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      {t('Delete Client')}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-gray-400" />
                {t('Client Management')}
              </h1>
              <p className="mt-1 text-xs text-gray-500">
                {t('Manage your clients, track communications, and monitor relationships')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
            <Link
              href="/clients/past"
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
            >
              {t('Past clients')}
            </Link>
            {isAdmin && (
              <Link
                href="/clients/duplicates"
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-gray-300 bg-white text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
              >
                {t('Duplicates')}
              </Link>
            )}
            <Link
              href="/clients/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              {t('New Client')}
            </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
          {/* Total Clients */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-primary-600" />
              </div>
            </div>
            <p className="text-xs text-gray-600">{t('Total Clients')}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.total}</p>
          </div>

          {/* Active */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-green-600" />
              </div>
            </div>
            <p className="text-xs text-gray-600">{t('Customers')}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.active}</p>
          </div>

          {/* VIP */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              </div>
            </div>
            <p className="text-xs text-gray-600">{t('VIP Clients')}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.vip}</p>
          </div>

          {/* New This Month */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
              </div>
            </div>
            <p className="text-xs text-gray-600">{t('New (This Month)')}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.newThisMonth}</p>
          </div>

          {/* Total Revenue */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-gray-400" />
                <div className="w-1.5 h-1.5 rounded-full bg-primary-600" />
              </div>
            </div>
            <p className="text-xs text-gray-600">{t('Leads', undefined, 'client')}</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{stats.leads}</p>
          </div>
        </div>

        {/* Enhanced Filters */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-4">
          {/* Search Bar - Always Visible */}
          <div className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[14rem] relative">
                <input
                  type="text"
                  placeholder={t('Search by name, email, phone, or client code...')}
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="w-full pl-4 pr-4 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent shadow-sm"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors shadow-sm ${
                  showFilters || hasActiveFilters
                    ? 'bg-primary-50 border-primary-300 text-primary-700'
                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" />
                {t('Filters')}
                {hasActiveFilters && (
                  <span className="bg-primary-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {[filters.status !== 'all', filters.clientType !== 'all', filters.leadSource !== 'all', filters.vipOnly, filters.dateFrom, filters.dateTo, filters.sortBy !== 'recent'].filter(Boolean).length}
                  </span>
                )}
              </button>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                  {t('Clear')}
                </button>
              )}
              <ViewSwitch view={prefs.view} onChange={view => choose({ view })} />
            </div>
          </div>

          {/* Advanced Filters - Collapsible */}
          {showFilters && (
            <div className="px-4 pb-4 border-t border-gray-200 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Status Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Status')}
                  </label>
                  <select
                    value={filters.status}
                    onChange={(e) => handleFilterChange('status', e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white shadow-sm"
                  >
                    <option value="all">{t('All stages')}</option>
                    {CLIENT_STAGES.map(st => <option key={st.key} value={st.key}>{t(st.label, undefined, 'client')}</option>)}
                  </select>
                </div>

                {/* Client Type Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Client Type')}
                  </label>
                  <select
                    value={filters.clientType}
                    onChange={(e) => handleFilterChange('clientType', e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white shadow-sm"
                  >
                    <option value="all">{t('All Types')}</option>
                    <option value="individual">{t('Individual')}</option>
                    <option value="family">{t('Family', undefined, 'client')}</option>
                    <option value="corporate">{t('Corporate')}</option>
                    <option value="agent">{t('Travel Agent')}</option>
                    <option value="group">{t('Group')}</option>
                  </select>
                </div>

                {/* Lead Source Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Lead Source')}
                  </label>
                  <select
                    value={filters.leadSource}
                    onChange={(e) => handleFilterChange('leadSource', e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white shadow-sm"
                  >
                    <option value="all">{t('All Sources')}</option>
                    {LEAD_SOURCES.map(source => (
                      <option key={source.value} value={source.value}>
                        {source.icon} {t(source.label)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort By */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Sort By')}
                  </label>
                  <select
                    value={filters.sortBy}
                    onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white shadow-sm"
                  >
                    <option value="recent">{t('Most Recent')}</option>
                    <option value="oldest">{t('Oldest First')}</option>
                    <option value="name">{t('Name (A-Z)')}</option>
                    <option value="name_desc">{t('Name (Z-A)')}</option>
                    <option value="revenue">{t('Revenue (High to Low)')}</option>
                    <option value="revenue_asc">{t('Revenue (Low to High)')}</option>
                    <option value="bookings">{t('Bookings (Most)')}</option>
                  </select>
                </div>

                {/* VIP Toggle */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('VIP Clients')}
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 shadow-sm">
                    <input
                      type="checkbox"
                      checked={filters.vipOnly}
                      onChange={(e) => handleFilterChange('vipOnly', e.target.checked)}
                      className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-2 focus:ring-primary-500"
                    />
                    <Star className="w-4 h-4 text-amber-500" />
                    <span className="text-sm text-gray-700">{t('VIP Only')}</span>
                  </label>
                </div>
              </div>

              {/* Date Range */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Member Since (From)')}
                  </label>
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1.5">
                    {t('Member Since (To)')}
                  </label>
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                    max={todayLocal()}
                    className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent shadow-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clients: table, cards or compact, a page at a time */}
        <div id="clients-list" className="scroll-mt-4 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
              <p className="mt-3 text-sm text-gray-600">{t('Loading clients...')}</p>
            </div>
          ) : loadError ? (
            <LoadError what={t('your clients')} onRetry={fetchClients} />
          ) : clients.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h3 className="text-base font-semibold text-gray-900 mb-2">{t('No clients found')}</h3>
              <p className="text-sm text-gray-600 mb-4">
                {hasActiveFilters
                  ? t('Try adjusting your search or filters')
                  : t('Get started by adding your first client')}
              </p>
              {hasActiveFilters ? (
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 shadow-sm"
                >
                  <X className="w-4 h-4" />
                  {t('Clear Filters')}
                </button>
              ) : (
                <Link
                  href="/clients/new"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  {t('Add First Client')}
                </Link>
              )}
            </div>
          ) : prefs.view === 'cards' ? (
            <ClientCards clients={shown.rows} currency={agencyCurrency} sourceOf={c => getLeadSourceConfig(clientLeadSource(c as ClientSummary))}
              onDelete={c => openDeleteModal(c.id, c.full_name ?? '')} />
          ) : prefs.view === 'compact' ? (
            <ClientCompact clients={shown.rows} currency={agencyCurrency} />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Client')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Contact')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Type & Status')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Lead Source')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Bookings')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Revenue')}
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {shown.rows.map((client) => {
                    const leadSourceConfig = getLeadSourceConfig(clientLeadSource(client))
                    return (
                      <tr key={client.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="flex-shrink-0 h-9 w-9 rounded-full bg-primary-100 flex items-center justify-center">
                              <span className="text-primary-600 font-semibold text-xs">
                                {initials(client.full_name)}
                              </span>
                            </div>
                            <div className="ml-3">
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/clients/${client.id}`}
                                  className="text-sm font-medium text-gray-900 hover:text-primary-600"
                                >
                                  {client.full_name}
                                </Link>
                                {client.vip_status && (
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                )}
                              </div>
                              <div className="text-xs text-gray-500">{client.client_code}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{client.email}</div>
                          {client.phone && (
                            <div className="text-xs text-gray-500">{client.phone}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${getTypeColor(client.client_type)}`}>
                              {clientType(client.client_type)}
                            </span>
                            <span className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${getStatusColor(client.status)}`}>
                              {stage(client.status)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {leadSourceConfig ? (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full ${leadSourceConfig.color}`}>
                              <span>{leadSourceConfig.icon}</span>
                              {t(leadSourceConfig.label)}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                          <div className="font-semibold">{client.total_bookings_count ?? 0}</div>
                          <div className="text-xs text-gray-500">{client.total_bookings_count === 1 ? t('booking') : t('bookings')}</div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          {/* null = a booking in a currency that could not be converted (migration 284) */}
                          <div className="font-semibold text-green-600">
                            {client.total_revenue_generated == null ? '—' : amount(client.total_revenue_generated, agencyCurrency)}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/clients/${client.id}`}
                              className="text-primary-600 hover:text-primary-800 font-medium"
                            >
                              {t('View')}
                            </Link>
                            <span className="text-gray-300">|</span>
                            <Link
                              href={`/clients/${client.id}/edit`}
                              className="text-gray-600 hover:text-gray-800 font-medium"
                            >
                              {t('Edit')}
                            </Link>
                            <span className="text-gray-300">|</span>
                            <button
                              onClick={() => openDeleteModal(client.id, client.full_name ?? '')}
                              className="text-red-600 hover:text-red-800 font-medium"
                            >
                              {t('Delete')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !loadError && clients.length > 0 && (
            <PageBar page={shown.page} pages={shown.pages} first={shown.first} last={shown.last} total={shown.total}
              pageSize={prefs.pageSize} onPage={goToPage} onPageSize={pageSize => { choose({ pageSize }); setPage(1) }} />
          )}
        </div>

        {/* Results Count */}
        {!loading && clients.length > 0 && hasActiveFilters && (
          <div className="mt-3 text-center text-xs text-gray-600">{tn(clients.length, { one: 'Filtered: {count} client matches', other: 'Filtered: {count} clients match' })}</div>
        )}
      </div>
    </div>
    </>
  )
}