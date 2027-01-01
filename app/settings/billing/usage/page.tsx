'use client'

import { describeBand } from '@/lib/usage-grace'
import { msg } from '@/lib/i18n/core'
import { useState, useEffect, useCallback } from 'react'
import { useTenant } from '@/app/contexts/TenantContext'
import Link from 'next/link'
import {
  AlertCircle,
  FileText,
  Users,
  Sparkles,
  Handshake,
  Loader2,
  CheckCircle2,
  XCircle,
  HelpCircle,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

/**
 * Usage against plan.
 *
 * The numbers here come from the same four checks the create paths gate on, so
 * this page and the gate can never disagree. It previously read a shape the API
 * did not return (`usage.metrics.quotes_created`), which threw on render.
 */

type Band = 'ok' | 'warning' | 'overage' | 'blocked'

interface Metric {
  key: string
  label: string
  used: number
  /** null = unlimited. */
  limit: number | null
  percentage: number | null
  band: Band
  message: string | null
  window: { start: string; end: string } | null
  undetermined: boolean
}

interface UsageResponse {
  plan: { slug: string; name: string } | null
  metrics: Metric[]
  warnings: string[]
  needs_upgrade: boolean
  upgrade_url: string
}

const ICONS: Record<string, typeof Users> = {
  seats: Users,
  b2b_partners: Handshake,
  ai_generations: Sparkles,
  itineraries: FileText,
}

const BAND_STYLE: Record<Band, { bar: string; text: string; border: string; bg: string }> = {
  ok: { bar: 'bg-green-500', text: 'text-green-700', border: 'border-green-200', bg: 'bg-green-50' },
  warning: { bar: 'bg-amber-500', text: 'text-amber-700', border: 'border-amber-200', bg: 'bg-amber-50' },
  overage: { bar: 'bg-amber-500', text: 'text-amber-700', border: 'border-amber-200', bg: 'bg-amber-50' },
  blocked: { bar: 'bg-red-500', text: 'text-red-700', border: 'border-red-200', bg: 'bg-red-50' },
}

function bandStatus(m: Metric): { icon: typeof CheckCircle2; text: string; color: string } {
  if (m.undetermined) return { icon: HelpCircle, text: msg('Not determined'), color: 'text-gray-500' }
  if (m.limit === null) return { icon: CheckCircle2, text: msg('Unlimited'), color: 'text-green-600' }
  switch (m.band) {
    case 'blocked':
      return { icon: XCircle, text: msg('Limit reached'), color: 'text-red-600' }
    case 'overage':
      return { icon: AlertCircle, text: msg('Over plan'), color: 'text-amber-600' }
    case 'warning':
      return { icon: AlertCircle, text: msg('Approaching'), color: 'text-amber-600' }
    default:
      return { icon: CheckCircle2, text: msg('Good'), color: 'text-green-600' }
  }
}

function formatWindow(w: { start: string; end: string }, locale: string): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
  // `end` is exclusive — show the last day inside the window, not the next
  // window's first day, which reads as an off-by-one to an operator.
  const lastDay = new Date(new Date(w.end).getTime() - 86_400_000)
  return `${new Date(w.start).toLocaleDateString(locale, opts)} – ${lastDay.toLocaleDateString(locale, opts)}`
}

export default function BillingUsagePage() {
  const { t, language, locale } = useI18n()
  // The server's sentence about a limit, in the reader's language.
  const usageMessage = (m: Metric) =>
    describeBand({ band: m.band }, { metricLabel: language === 'en' ? m.label.toLowerCase() : t(m.label), current: m.used, limit: m.limit }, t)

  const { tenant, tenantMember, isAdmin } = useTenant()
  const [usage, setUsage] = useState<UsageResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchUsage = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/billing/usage')
      const data = await response.json()
      if (data.success) setUsage(data)
      else setError(data.error || msg('Failed to load usage data'))
    } catch (err) {
      console.error('Error fetching usage:', err)
      setError(msg('Failed to load usage data'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tenant) fetchUsage()
  }, [tenant, fetchUsage])

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      </div>
    )
  }

  // Only after the role has actually loaded — otherwise every admin sees a
  // flash of "access denied" on the way in.
  if (tenantMember && !isAdmin) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
        <div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-900">{t('Access Denied')}</h3>
              <p className="text-sm text-amber-700 mt-1">
                {t('Only owners and admins can access usage information.')}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !usage) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
        <div>
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">{t('Error')}</h3>
              <p className="text-sm text-red-700 mt-1">{t(error || 'Failed to load usage data')}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
      <div className="space-y-6">
        <div>
          <h2 className="text-base font-semibold text-gray-900">{t('Usage details')}</h2>
          <p className="text-sm text-gray-600 mt-1">
            {usage.plan
              ? t('What you are using on the {name} plan.', { name: usage.plan.name })
              : t('What you are using. No active plan is attached, so nothing is being enforced.')}
          </p>
        </div>

        {usage.warnings.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="font-semibold text-amber-900">{t('Worth a look')}</h3>
                <ul className="mt-2 space-y-1">
                  {usage.metrics.filter(m => !m.undetermined && m.band !== 'ok').map((m, i) => (
                    <li key={i} className="text-sm text-amber-800">• {usageMessage(m)}</li>
                  ))}
                </ul>
                {usage.needs_upgrade && (
                  <Link
                    href={usage.upgrade_url}
                    className="inline-block mt-3 px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    {t('View plans')}
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {usage.metrics.map((m) => {
            const Icon = ICONS[m.key] ?? FileText
            const status = bandStatus(m)
            const StatusIcon = status.icon
            const style = BAND_STYLE[m.band]
            const showBar = !m.undetermined && m.limit !== null

            return (
              <div key={m.key} className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center">
                      <Icon className="w-6 h-6 text-gray-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{t(m.label)}</h3>
                      <p className="text-sm text-gray-600">
                        {m.undetermined
                          ? t('Could not be determined — nothing is being blocked.')
                          : m.limit === null ? t('{used} of unlimited used', { used: m.used.toLocaleString(locale) }) : t('{used} of {limit} used', { used: m.used.toLocaleString(locale), limit: m.limit.toLocaleString(locale) })}
                      </p>
                      {m.window && (
                        <p className="text-xs text-gray-500 mt-0.5">{formatWindow(m.window, language === 'en' ? 'en-US' : locale)}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusIcon className={`w-5 h-5 ${status.color}`} />
                    <span className={`text-sm font-medium ${status.color}`}>{t(status.text)}</span>
                  </div>
                </div>

                {showBar && (
                  <>
                    <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
                      <div
                        className={`h-3 rounded-full transition-all ${style.bar}`}
                        style={{ width: `${Math.min(m.percentage ?? 0, 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>{t('{percent}% used', { percent: m.percentage ?? 0 })}</span>
                      <span>
                        {m.limit !== null && m.limit - m.used > 0
                          ? t('{count} remaining', { count: (m.limit - m.used).toLocaleString(locale) })
                          : t('Over plan')}
                      </span>
                    </div>
                  </>
                )}

                {m.message && (
                  <div className={`mt-3 p-3 ${style.bg} border ${style.border} rounded-lg`}>
                    <p className={`text-sm ${style.text}`}>{usageMessage(m)}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {usage.needs_upgrade && (
          <div className="bg-gradient-to-r from-blue-50 to-primary-50 border border-blue-200 rounded-lg p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{t('Need more room?')}</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {t('Nothing stops working the moment you pass a limit — but a bigger plan will fit better.')}
                </p>
              </div>
              <Link
                href={usage.upgrade_url}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-primary-600 text-white font-medium rounded-lg hover:from-blue-700 hover:to-primary-700 transition-all whitespace-nowrap"
              >
                {t('View plans')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
