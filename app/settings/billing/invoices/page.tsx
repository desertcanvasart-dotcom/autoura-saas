'use client'

import { msg } from '@/lib/i18n/core'
import { useState, useEffect } from 'react'
import { useTenant } from '@/app/contexts/TenantContext'
import {
  FileText,
  Download,
  ExternalLink,
  AlertCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  Calendar,
  CreditCard,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Invoice {
  id: string
  stripe_invoice_id: string
  subscription_id: string
  amount_due: number
  amount_paid: number
  currency: string
  status: string
  invoice_date: string
  due_date: string | null
  paid_at: string | null
  invoice_pdf: string | null
  hosted_invoice_url: string | null
}

export default function BillingInvoicesPage() {
  const { t, money, language, locale } = useI18n()
  const { tenant, tenantMember, isAdmin } = useTenant()
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | 'paid' | 'open' | 'void'>('all')

  useEffect(() => {
    if (tenant) {
      fetchInvoices()
    }
  }, [tenant, filter])

  const fetchInvoices = async () => {
    setLoading(true)
    setError(null)

    try {
      const params = new URLSearchParams()
      if (filter !== 'all') {
        params.set('status', filter)
      }

      const response = await fetch(`/api/billing/invoices?${params.toString()}`)
      const data = await response.json()

      if (data.success) {
        setInvoices(data.invoices || [])
      } else {
        setError(data.error || msg('Failed to load invoices'))
      }
    } catch (err: any) {
      console.error('Error fetching invoices:', err)
      setError(msg('Failed to load invoices'))
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 border border-green-200 rounded-md text-xs font-medium">
            <CheckCircle2 className="w-3 h-3" />
            {t('Paid', undefined, 'invoice')}
          </span>
        )
      case 'open':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 border border-blue-200 rounded-md text-xs font-medium">
            <Clock className="w-3 h-3" />
            {t('Open', undefined, 'invoice')}
          </span>
        )
      case 'void':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-800 border border-gray-200 rounded-md text-xs font-medium">
            <XCircle className="w-3 h-3" />
            {t('Void')}
          </span>
        )
      case 'uncollectible':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 border border-red-200 rounded-md text-xs font-medium">
            <XCircle className="w-3 h-3" />
            {t('Uncollectible')}
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-800 border border-gray-200 rounded-md text-xs font-medium">
            {status}
          </span>
        )
    }
  }

  const formatAmount = (amount: number, currency: string) => {
    if (language !== 'en') return money(amount / 100, currency.toUpperCase())
    const symbol = currency === 'eur' ? '€' : currency === 'usd' ? '$' : currency.toUpperCase()
    return `${symbol}${(amount / 100).toFixed(2)}`
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(language === 'en' ? 'en-US' : locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  // Only show access denied AFTER we've confirmed the user's role is loaded
  if (tenantMember && !isAdmin) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
        <div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-900">{t('Access Denied')}</h3>
              <p className="text-sm text-amber-700 mt-1">
                {t('Only owners and admins can access invoice information.')}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h2 className="text-base font-semibold text-gray-900">{t('Invoice history')}</h2>
        </div>

        {/* Filter Tabs */}
        <div className="bg-white border border-gray-200 rounded-lg p-1 inline-flex flex-wrap gap-1">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              filter === 'all'
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            {t('All Invoices')}
          </button>
          <button
            onClick={() => setFilter('paid')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              filter === 'paid'
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            {t('Paid', undefined, 'invoice')}
          </button>
          <button
            onClick={() => setFilter('open')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              filter === 'open'
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            {t('Open', undefined, 'invoice')}
          </button>
          <button
            onClick={() => setFilter('void')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              filter === 'void'
                ? 'bg-primary-600 text-white'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            {t('Void')}
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{t(error)}</p>
          </div>
        )}

        {/* Invoices List */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
              <p className="text-sm text-gray-600 mt-2">{t('Loading invoices...')}</p>
            </div>
          ) : invoices.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600">{t('No invoices found')}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('Invoices will appear here once you have a subscription')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Invoice')}
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Status')}
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Amount')}
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Date')}
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      {t('Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                            <FileText className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {t('Invoice #{number}', { number: invoice.stripe_invoice_id.slice(-8) })}
                            </p>
                            <p className="text-xs text-gray-500">
                              {formatDate(invoice.invoice_date)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(invoice.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {formatAmount(invoice.amount_paid || invoice.amount_due, invoice.currency)}
                          </p>
                          {invoice.status === 'paid' && invoice.paid_at && (
                            <p className="text-xs text-gray-500">
                              {t('Paid {date}', { date: formatDate(invoice.paid_at) })}
                            </p>
                          )}
                          {invoice.status === 'open' && invoice.due_date && (
                            <p className="text-xs text-gray-500">
                              {t('Due {date}', { date: formatDate(invoice.due_date) })}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Calendar className="w-4 h-4" />
                          {formatDate(invoice.invoice_date)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {invoice.invoice_pdf && (
                            <a
                              href={invoice.invoice_pdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title={t('Download PDF')}
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          {invoice.hosted_invoice_url && (
                            <a
                              href={invoice.hosted_invoice_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                              title={t('View online')}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Summary Stats */}
        {invoices.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {invoices.filter((inv) => inv.status === 'paid').length}
                  </p>
                  <p className="text-sm text-gray-600">{t('Paid Invoices')}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {invoices.filter((inv) => inv.status === 'open').length}
                  </p>
                  <p className="text-sm text-gray-600">{t('Open Invoices')}</p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-primary-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatAmount(
                      invoices
                        .filter((inv) => inv.status === 'paid')
                        .reduce((sum, inv) => sum + inv.amount_paid, 0),
                      invoices[0]?.currency || 'eur'
                    )}
                  </p>
                  <p className="text-sm text-gray-600">{t('Total Paid')}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
