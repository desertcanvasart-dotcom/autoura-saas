'use client'

import { useState, useEffect, useCallback } from 'react'
import type { CurrencyTotals } from '@/lib/currency-totals'
import { createClient } from '@/app/supabase'
import { loadDocumentLanguage } from '@/lib/customer-language/document-language'
import { paymentReminderMail } from '@/lib/customer-language/document-words'
import { msg } from '@/lib/i18n/core'
import { useInvoiceWords } from '@/app/invoices/useInvoiceWords'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/app/contexts/AuthContext'
import { useTenant } from '@/app/contexts/TenantContext'
import { showToast } from '@/app/contexts/ToastContext'
import { 
  DollarSign,
  Clock,
  AlertTriangle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Send,
  Eye,
  User,
  FileText,
  Calendar,
  Mail,
  Phone,
  ExternalLink,
  TrendingUp,
  CheckCircle,
  CreditCard,
  Wallet,
  CalendarDays,
  AlarmClock
} from 'lucide-react'

interface AgingBucket {
  current: CurrencyTotals
  days30: CurrencyTotals
  days60: CurrencyTotals
  days90Plus: CurrencyTotals
}

interface ClientReceivable {
  client_id: string
  client_name: string
  client_email: string
  total_invoiced: CurrencyTotals
  total_paid: CurrencyTotals
  total_outstanding: CurrencyTotals
  invoice_count: number
  oldest_invoice_date: string
  aging: AgingBucket
  invoices: Invoice[]
}

interface Invoice {
  /** The invoice's own currency — the API returns full rows (select('*')). */
  currency?: string
  id: string
  invoice_number: string
  client_id: string
  client_name: string
  client_email: string
  total_amount: number
  amount_paid: number
  balance_due: number
  status: string
  issue_date: string
  due_date: string
  days_past_due: number
  aging_bucket: string
  is_overdue: boolean
}

interface Summary {
  total_outstanding: CurrencyTotals
  total_invoiced: CurrencyTotals
  total_paid: CurrencyTotals
  client_count: number
  invoice_count: number
  aging: AgingBucket
  overdue_count: number
  overdue_amount: CurrencyTotals
  single_currency: string | null
}

// Bars and percentages are only drawn when every invoice shares one currency —
// a percentage of mixed-currency money is not a number. `val` reads that single
// currency's bucket; `nonZero` says whether a per-currency total has anything.
const nonZero = (t: CurrencyTotals) => Object.values(t).some(v => v !== 0)

const ITEMS_PER_PAGE = 15

/** A client group's key: its id, else its name (a group with no client id
 *  matched the null "nothing open" state and could not be collapsed). */
const clientKey = (c: { client_id: string | null; client_name: string | null }) => c.client_id || `name:${c.client_name || ''}`

export default function AccountsReceivablePage() {
  const { t, tn, sum, plainDay, totals, late } = useInvoiceWords()
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const { tenant, loading: tenantLoading, isManager } = useTenant()

  const [clients, setClients] = useState<ClientReceivable[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [agingFilter, setAgingFilter] = useState('')
  const [viewMode, setViewMode] = useState<'clients' | 'invoices'>('clients')
  const [currentPage, setCurrentPage] = useState(1)
  const [expandedClient, setExpandedClient] = useState<string | null>(null)
  const [sendingReminder, setSendingReminder] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (agingFilter) params.append('aging', agingFilter)

      const response = await fetch(`/api/accounts-receivable?${params}`)
      if (response.ok) {
        const result = await response.json()
        if (result.success) {
          setClients(result.data)
          setInvoices(result.invoices)
          setSummary(result.summary)
        }
      }
    } catch (error) {
      console.error('Error fetching AR data:', error)
    } finally {
      setLoading(false)
    }
  }, [agingFilter])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, agingFilter, viewMode])

  // Authentication check
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login')
    }
  }, [user, authLoading, router])

  const handleSendReminder = async (invoice: Invoice) => {
    if (!invoice.client_email) {
      showToast('error', t('No email address for this client'))
      return
    }

    setSendingReminder(invoice.id)
    
    // In a real implementation, this would call an API to send the email
    // For now, we'll open the mailto link
    // In the client's language (lib/customer-language), with its amounts in
    // the INVOICE's currency — a USD invoice reminded in euros told the client
    // to pay a different amount of money.
    const customerLanguage = await loadDocumentLanguage(createClient(), tenant?.id, { invoiceId: invoice.id })
    const mail = paymentReminderMail({
      number: invoice.invoice_number,
      name: invoice.client_name,
      currency: invoice.currency || 'EUR',
      total: Number(invoice.total_amount),
      paid: Number(invoice.amount_paid),
      balance: Number(invoice.balance_due),
      dueDate: invoice.due_date ? String(invoice.due_date).slice(0, 10) : null,
      daysOverdue: invoice.days_past_due,
      company: tenant?.company_name || '',
    }, customerLanguage)
    const subject = encodeURIComponent(mail.subject)
    const body = encodeURIComponent(mail.body)

    window.open(`mailto:${invoice.client_email}?subject=${subject}&body=${body}`, '_blank')
    setSendingReminder(null)
  }


  const getAgingColor = (bucket: string) => {
    switch (bucket) {
      case 'current': return 'text-green-600 bg-green-100'
      case 'overdue':
      case '30': return 'text-amber-600 bg-amber-100'
      case '60': return 'text-amber-600 bg-amber-100'
      case '90plus': return 'text-red-600 bg-red-100'
      default: return 'text-gray-600 bg-gray-100'
    }
  }

  const getAgingLabel = (bucket: string) => {
    switch (bucket) {
      case 'current': return msg('Current')
      case '30': return msg('1-30 Days')
      case '60': return msg('31-60 Days')
      case '90plus': return msg('Over 60 Days')
      default: return bucket
    }
  }

  const filteredClients = clients.filter(client => {
    return client.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           client.client_email?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const filteredInvoices = invoices.filter(invoice => {
    return invoice.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
           invoice.client_name?.toLowerCase().includes(searchTerm.toLowerCase())
  })

  const displayData = viewMode === 'clients' ? filteredClients : filteredInvoices
  const totalPages = Math.ceil(displayData.length / ITEMS_PER_PAGE)
  const paginatedData = displayData.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  )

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
            {t("You don't have permission to view accounts receivable. Manager access is required.")}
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
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-lg">
            <CreditCard className="w-5 h-5 text-gray-500" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold text-gray-900">{t('Accounts Receivable')}</h1>
              {tenant && (
                <span className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-full">
                  {tenant.company_name}
                </span>
              )}
            </div>
            <p className="text-sm text-gray-500">{t('Track outstanding client payments')}</p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-4">
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Wallet className="w-5 h-5 text-blue-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Total Outstanding')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-blue-600">{totals(summary.total_outstanding)}</p>
            <p className="text-xs text-gray-400 mt-1">{tn(summary.invoice_count, { one: '{count} invoice', other: '{count} invoices' })}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Overdue', undefined, 'amount')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-red-600">{totals(summary.overdue_amount)}</p>
            <p className="text-xs text-gray-400 mt-1">{tn(summary.overdue_count, { one: '{count} invoice', other: '{count} invoices' })}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Current')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-green-600">{totals(summary.aging.current)}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <CalendarDays className="w-5 h-5 text-amber-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('1-30 Days')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-amber-600">{totals(summary.aging.days30)}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlarmClock className="w-5 h-5 text-amber-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('31-60 Days')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-amber-600">{totals(summary.aging.days60)}</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
            </div>
            <p className="text-xs text-gray-500 mb-1">{t('Over 60 Days')}</p>
            <p className="text-xl sm:text-2xl font-semibold text-red-600">{totals(summary.aging.days90Plus)}</p>
          </div>
        </div>
      )}

      {/* Aging Report Visual */}
      {/* Percentage bars only make sense in ONE currency; hidden when mixed. */}
      {summary && summary.single_currency && nonZero(summary.total_outstanding) && (
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">{t('Aging Report')}</h3>
          <div className="flex h-8 rounded-lg overflow-hidden">
            {(summary.aging.current[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-green-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.current[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('Current')}: ${totals(summary.aging.current)}`}
              >
                {t('{percent}%', { percent: (((summary.aging.current[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100).toFixed(0) })}
              </div>
            )}
            {(summary.aging.days30[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-amber-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days30[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('1-30 Days')}: ${totals(summary.aging.days30)}`}
              >
                {t('{percent}%', { percent: (((summary.aging.days30[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100).toFixed(0) })}
              </div>
            )}
            {(summary.aging.days60[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-amber-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days60[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('31-60 Days')}: ${totals(summary.aging.days60)}`}
              >
                {t('{percent}%', { percent: (((summary.aging.days60[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100).toFixed(0) })}
              </div>
            )}
            {(summary.aging.days90Plus[summary.single_currency!] || 0) > 0 && (
              <div 
                className="bg-red-500 flex items-center justify-center text-white text-xs font-medium"
                style={{ width: `${((summary.aging.days90Plus[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100}%` }}
                title={`${t('Over 60 Days')}: ${totals(summary.aging.days90Plus)}`}
              >
                {t('{percent}%', { percent: (((summary.aging.days90Plus[summary.single_currency!] || 0) / (summary.total_outstanding[summary.single_currency!] || 1)) * 100).toFixed(0) })}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-green-500"></div>
              <span className="text-gray-600">{t('Current')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-amber-500"></div>
              <span className="text-gray-600">{t('1-30 Days')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-amber-500"></div>
              <span className="text-gray-600">{t('31-60 Days')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded bg-red-500"></div>
              <span className="text-gray-600">{t('Over 60 Days')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder={viewMode === 'clients' ? t('Search clients...') : t('Search invoices...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-4 pr-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
          <button
            onClick={() => setViewMode('clients')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              viewMode === 'clients' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('By Client')}
          </button>
          <button
            onClick={() => setViewMode('invoices')}
            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
              viewMode === 'invoices' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {t('By Invoice')}
          </button>
        </div>

        {/* Aging Filter */}
        <select
          value={agingFilter}
          onChange={(e) => setAgingFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
        >
          <option value="">{t('All Aging')}</option>
          <option value="current">{t('Current (Not Due)')}</option>
          <option value="30">{t('1-30 Days Overdue')}</option>
          <option value="60">{t('31-60 Days Overdue')}</option>
          <option value="90">{t('Over 60 Days Overdue')}</option>
        </select>
      </div>

      {/* Client View */}
      {viewMode === 'clients' && (
        <div className="space-y-3">
          {(paginatedData as ClientReceivable[]).length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
              <CheckCircle className="h-12 w-12 text-green-400 mx-auto mb-3" />
              <p className="text-gray-500">{t('No outstanding receivables')}</p>
            </div>
          ) : (
            (paginatedData as ClientReceivable[]).map((client) => (
              <div key={client.client_id || client.client_name} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedClient(expandedClient === clientKey(client) ? null : clientKey(client))}
                  className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                      <User className="h-5 w-5 text-gray-500" />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold text-gray-900">{client.client_name}</p>
                      <p className="text-xs text-gray-500">{client.client_email || t('No email')}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">{totals(client.total_outstanding)}</p>
                      <p className="text-xs text-gray-500">{tn(client.invoice_count, { one: '{count} invoice', other: '{count} invoices' })}</p>
                    </div>
                    
                    {/* Mini aging bars */}
                    <div className="hidden md:flex items-center gap-1">
                      {nonZero(client.aging.current) && (
                        <div className="px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded">
                          {totals(client.aging.current)}
                        </div>
                      )}
                      {nonZero(client.aging.days30) && (
                        <div className="px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded">
                          {totals(client.aging.days30)}
                        </div>
                      )}
                      {nonZero(client.aging.days60) && (
                        <div className="px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded">
                          {totals(client.aging.days60)}
                        </div>
                      )}
                      {nonZero(client.aging.days90Plus) && (
                        <div className="px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded">
                          {totals(client.aging.days90Plus)}
                        </div>
                      )}
                    </div>

                    <ChevronRight className={`h-5 w-5 text-gray-400 transition-transform ${expandedClient === clientKey(client) ? 'rotate-90' : ''}`} />
                  </div>
                </button>

                {/* Expanded invoices */}
                {expandedClient === clientKey(client) && (
                  <div className="border-t border-gray-200 bg-gray-50 p-4">
                    <div className="space-y-2">
                      {client.invoices.map((invoice: Invoice) => (
                        <div key={invoice.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                          <div className="flex items-center gap-3">
                            <FileText className="h-4 w-4 text-gray-400" />
                            <div>
                              <Link href={`/invoices/${invoice.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                                {invoice.invoice_number}
                              </Link>
                              <p className="text-xs text-gray-500">
                                {t('Due: {day}', { day: invoice.due_date ? plainDay(String(invoice.due_date)) : t('none', undefined, 'day') })}
                                {invoice.days_past_due > 0 && (
                                  <span className="text-red-500 ml-2">({late(invoice.days_past_due)})</span>
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-sm font-semibold text-gray-900">{sum(Number(invoice.balance_due), invoice.currency || 'EUR')}</p>
                              <span className={`text-xs px-2 py-0.5 rounded ${getAgingColor(invoice.aging_bucket)}`}>
                                {t(getAgingLabel(invoice.aging_bucket))}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={(e) => { e.stopPropagation(); handleSendReminder(invoice); }}
                                disabled={sendingReminder === invoice.id}
                                className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                                title={t('Send Reminder')}
                              >
                                <Mail className="h-4 w-4" />
                              </button>
                              <Link
                                href={`/invoices/${invoice.id}`}
                                className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                                title={t('View Invoice')}
                              >
                                <Eye className="h-4 w-4" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {client.client_id && (
                      <div className="mt-3 pt-3 border-t border-gray-200">
                        <Link
                          href={`/clients/${client.client_id}`}
                          className="text-sm text-primary-500 hover:underline flex items-center gap-1"
                        >
                          {t('View client profile')}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Invoice View */}
      {viewMode === 'invoices' && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Invoice')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Client')}</th>
                  <th className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Due Date')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Total')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Paid', undefined, 'client')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Balance')}</th>
                  <th className="text-center text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Aging')}</th>
                  <th className="text-right text-xs font-semibold text-gray-600 uppercase tracking-wide px-4 py-3">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(paginatedData as Invoice[]).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-500">
                      {t('No outstanding invoices')}
                    </td>
                  </tr>
                ) : (
                  (paginatedData as Invoice[]).map((invoice) => (
                    <tr key={invoice.id} className={`hover:bg-gray-50 ${invoice.is_overdue ? 'bg-red-50/50' : ''}`}>
                      <td className="px-4 py-3">
                        <Link href={`/invoices/${invoice.id}`} className="text-sm font-medium text-gray-900 hover:text-primary-500">
                          {invoice.invoice_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-900">{invoice.client_name}</p>
                        {invoice.client_email && (
                          <p className="text-xs text-gray-500">{invoice.client_email}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-600">{invoice.due_date ? plainDay(String(invoice.due_date)) : t('none', undefined, 'day')}</p>
                        {invoice.days_past_due > 0 && (
                          <p className="text-xs text-red-500">{late(invoice.days_past_due)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm text-gray-900">{sum(Number(invoice.total_amount), invoice.currency || 'EUR')}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm text-green-600">{sum(Number(invoice.amount_paid), invoice.currency || 'EUR')}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-sm font-semibold text-gray-900">{sum(Number(invoice.balance_due), invoice.currency || 'EUR')}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getAgingColor(invoice.aging_bucket)}`}>
                          {t(getAgingLabel(invoice.aging_bucket))}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleSendReminder(invoice)}
                            disabled={sendingReminder === invoice.id}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            title={t('Send Reminder')}
                          >
                            <Mail className="h-4 w-4" />
                          </button>
                          <Link
                            href={`/invoices/${invoice.id}`}
                            className="p-1.5 text-gray-400 hover:text-primary-500 hover:bg-gray-100 rounded transition-colors"
                            title={t('View Invoice')}
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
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