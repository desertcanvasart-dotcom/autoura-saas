'use client'

import { msg } from '@/lib/i18n/core'
import { describeBand } from '@/lib/usage-grace'
import { useState, useEffect } from 'react'
import { useTenant } from '@/app/contexts/TenantContext'
import Link from 'next/link'
import {
  CreditCard,
  TrendingUp,
  Calendar,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Zap,
  Package,
  Users,
  FileText,
  Handshake,
  Sparkles,
  ArrowRight,
  Loader2,
  Crown,
  ChevronRight,
} from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Subscription {
  plan_name: string
  plan_slug: string
  status: string
  current_period_end: string
  trial_end: string | null
  cancel_at_period_end: boolean
  days_until_renewal: number
}

interface UsageMetric {
  key: string
  label: string
  used: number
  /** null = unlimited. */
  limit: number | null
  percentage: number | null
  band: 'ok' | 'warning' | 'overage' | 'blocked'
  message: string | null
  undetermined: boolean
}

interface Usage {
  plan: { slug: string; name: string } | null
  metrics: UsageMetric[]
  warnings: string[]
  needs_upgrade: boolean
  upgrade_url: string
}

const USAGE_ICONS: Record<string, typeof Users> = {
  seats: Users,
  b2b_partners: Handshake,
  ai_generations: Sparkles,
  itineraries: FileText,
}

export default function BillingPage() {
  const { t, tn, language, locale } = useI18n()
  // The server's sentence about a limit, in the reader's language.
  const usageMessage = (m: UsageMetric) =>
    describeBand({ band: m.band }, { metricLabel: language === 'en' ? m.label.toLowerCase() : t(m.label), current: m.used, limit: m.limit }, t)

  const { tenant, tenantMember, isOwner, isAdmin } = useTenant()
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [usage, setUsage] = useState<Usage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  useEffect(() => {
    if (tenant) {
      fetchBillingData()
    }
  }, [tenant])

  // Back from Stripe Checkout (?success=true): the subscription is recorded
  // by Stripe's webhook, which can land a few seconds after the redirect —
  // the page showed "No active plan" to someone who had just paid. It says
  // the plan is being activated and checks again until it is there.
  const [activating, setActivating] = useState<'no' | 'waiting' | 'done' | 'slow'>('no')
  useEffect(() => {
    if (!tenant || new URLSearchParams(window.location.search).get('success') !== 'true') return
    let tries = 0
    let stopped = false
    setActivating('waiting')
    const check = async () => {
      if (stopped) return
      tries++
      const res = await fetch('/api/billing/subscription').catch(() => null)
      const data = res && res.ok ? await res.json().catch(() => null) : null
      if (data?.success && data.subscription) {
        setSubscription(data.subscription)
        fetchBillingData()
        setActivating('done')
        return
      }
      if (tries >= 10) { setActivating('slow'); return }
      setTimeout(check, 3000)
    }
    check()
    return () => { stopped = true }
  }, [tenant])

  const fetchBillingData = async () => {
    setLoading(true)
    setError(null)

    try {
      const subResponse = await fetch('/api/billing/subscription')
      if (subResponse.ok) {
        const subData = await subResponse.json()
        if (subData.success) {
          setSubscription(subData.subscription)
        }
      }

      const usageResponse = await fetch('/api/billing/usage')
      if (usageResponse.ok) {
        const usageData = await usageResponse.json()
        if (usageData.success) {
          setUsage(usageData)
        }
      }
    } catch (err: any) {
      console.error('Error fetching billing data:', err)
      setError(msg('Failed to load billing data'))
    } finally {
      setLoading(false)
    }
  }

  const handleManageBilling = async () => {
    if (!isOwner) return

    setActionLoading('portal')
    try {
      const response = await fetch('/api/billing/create-portal-session', {
        method: 'POST',
      })

      const data = await response.json()
      // The route answers portal_url; this read data.url, so the button
      // always failed and paying customers could not reach Stripe.
      const portal = data.portal_url || data.url
      if (data.success && portal) {
        window.location.href = portal
      } else {
        setError(data.error || msg('Failed to open billing portal'))
      }
    } catch (err) {
      setError(msg('Failed to open billing portal'))
    } finally {
      setActionLoading(null)
    }
  }

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return t('Not set')
    const date = new Date(dateStr)
    if (isNaN(date.getTime())) return t('Not set')
    return date.toLocaleDateString(language === 'en' ? 'en-US' : locale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
  }

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: 'bg-primary-50 text-primary-700 border-primary-200',
      trialing: 'bg-blue-50 text-blue-700 border-blue-200',
      past_due: 'bg-red-50 text-red-700 border-red-200',
      canceled: 'bg-gray-50 text-gray-700 border-gray-200',
    }
    const icons: Record<string, React.ReactNode> = {
      active: <CheckCircle2 className="w-3 h-3" />,
      trialing: <Zap className="w-3 h-3" />,
      past_due: <AlertCircle className="w-3 h-3" />,
    }
    const labels: Record<string, string> = {
      active: t('Active'),
      trialing: t('Trial'),
      past_due: t('Past Due'),
      canceled: t('Canceled'),
    }
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded border ${styles[status] || styles.canceled}`}>
        {icons[status]}
        {labels[status] || status}
      </span>
    )
  }

  // null limit = unlimited, so there is no bar to fill.
  const getUsagePercentage = (used: number, limit: number | null) => {
    if (limit === null || limit <= 0) return 0
    return Math.round((used / limit) * 100)
  }

  const getUsageColor = (percentage: number) => {
    if (percentage >= 90) return 'bg-red-500'
    if (percentage >= 75) return 'bg-amber-500'
    return 'bg-primary-500'
  }

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
        <div className="py-8 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-primary-500 animate-spin" />
        </div>
      </div>
    )
  }

  if (tenantMember && !isAdmin) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
        <div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-900">{t('Access Denied')}</p>
              <p className="text-xs text-amber-700 mt-0.5">{t('Only owners and admins can access billing.')}</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl">
      {/* Toolbar */}
      {isOwner && subscription && (
        <div className="flex items-center justify-end mb-4">
          <button
            type="button"
            onClick={handleManageBilling}
            disabled={actionLoading === 'portal'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-[#4f613a] disabled:opacity-50 transition-colors"
          >
            {actionLoading === 'portal' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ExternalLink className="w-3.5 h-3.5" />
            )}
            {t('Manage Billing')}
          </button>
        </div>
      )}

      <div className="space-y-4">
        {/* Error */}
        {activating === 'waiting' && (
          <div role="status" className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {t('Thanks — activating your plan. This takes a few seconds…')}
          </div>
        )}
        {activating === 'done' && (
          <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {t('Your plan is active.')}
          </div>
        )}
        {activating === 'slow' && (
          <div role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {t('Your payment went through; the plan is taking longer than usual to show. Refresh in a minute — if it is still missing, message us via the support chat.')}
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{t(error)}</p>
          </div>
        )}

        {/* Warnings */}
        {usage?.warnings && usage.warnings.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-900">{t('Usage Warnings')}</p>
                <ul className="mt-1 space-y-0.5">
                  {usage.metrics.filter(m => !m.undetermined && m.band !== 'ok').map((m, index) => (
                    <li key={index} className="text-xs text-amber-700">• {usageMessage(m)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Current Plan */}
        {subscription && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary-500/10 flex items-center justify-center">
                  <Package className="w-4.5 h-4.5 text-primary-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-gray-900">{subscription.plan_name}</span>
                    {getStatusBadge(subscription.status)}
                  </div>
                  <p className="text-xs text-gray-500">{t('Current plan')}</p>
                </div>
              </div>
              {subscription.plan_slug !== 'enterprise' && (
                <Link
                  href="/settings/billing/plans"
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-primary-500 bg-primary-500/10 rounded-lg hover:bg-primary-500/20 transition-colors"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {t('Upgrade', undefined, 'plan')}
                </Link>
              )}
            </div>

            <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {t('Renewal Date')}
                </p>
                <p className="text-sm font-medium text-gray-900 mt-0.5">
                  {formatDate(subscription.current_period_end)}
                </p>
                {subscription.days_until_renewal > 0 && (
                  <p className="text-xs text-gray-400">{tn(subscription.days_until_renewal, { one: '{count} days left', other: '{count} days left' })}</p>
                )}
              </div>

              {subscription.trial_end && (
                <div>
                  <p className="text-xs text-blue-600 flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    {t('Trial Ends')}
                  </p>
                  <p className="text-sm font-medium text-gray-900 mt-0.5">
                    {formatDate(subscription.trial_end)}
                  </p>
                </div>
              )}

              {subscription.cancel_at_period_end && (
                <div>
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {t('Cancels On')}
                  </p>
                  <p className="text-sm font-medium text-gray-900 mt-0.5">
                    {formatDate(subscription.current_period_end)}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Usage */}
        {usage && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">{t('Current Usage')}</h2>
                <p className="text-xs text-gray-500">
                  {usage.plan ? t('{name} plan', { name: usage.plan.name }) : t('No active plan')}
                </p>
              </div>
              <Link
                href="/settings/billing/usage"
                className="text-xs font-medium text-primary-500 hover:text-[#4f613a] flex items-center gap-0.5"
              >
                {t('Details', undefined, 'plan')} <ChevronRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="p-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
              {usage.metrics.map((m) => {
                const Icon = USAGE_ICONS[m.key] ?? FileText
                const percentage = getUsagePercentage(m.used, m.limit)
                const bounded = !m.undetermined && m.limit !== null
                return (
                  <div key={m.key} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs font-medium text-gray-600">{t(m.label)}</span>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {m.undetermined ? '—' : m.used.toLocaleString(locale)}
                      {bounded && (
                        <span className="text-xs font-normal text-gray-400 ml-1">/ {m.limit}</span>
                      )}
                    </p>
                    {bounded && (
                      <div className="mt-1.5 w-full bg-gray-200 rounded-full h-1">
                        <div
                          className={`h-1 rounded-full ${getUsageColor(percentage)}`}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            href="/settings/billing/plans"
            className="bg-white border border-gray-200 rounded-xl p-3 hover:border-primary-500/50 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{t('View Plans')}</p>
                <p className="text-xs text-gray-500">{t('Compare & upgrade')}</p>
              </div>
            </div>
          </Link>

          <Link
            href="/settings/billing/invoices"
            className="bg-white border border-gray-200 rounded-xl p-3 hover:border-primary-500/50 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center group-hover:bg-primary-100 transition-colors">
                <FileText className="w-4 h-4 text-primary-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Invoices')}</p>
                <p className="text-xs text-gray-500">{t('Download past invoices')}</p>
              </div>
            </div>
          </Link>

          <Link
            href="/settings/billing/usage"
            className="bg-white border border-gray-200 rounded-xl p-3 hover:border-primary-500/50 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center group-hover:bg-primary-100 transition-colors">
                <TrendingUp className="w-4 h-4 text-primary-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{t('Usage Details')}</p>
                <p className="text-xs text-gray-500">{t('Detailed statistics')}</p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
