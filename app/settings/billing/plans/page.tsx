'use client'
import { isLive } from '@/lib/billing/subscription-sync'

import { useState, useEffect } from 'react'
import { useTenant } from '@/app/contexts/TenantContext'
import {
  Check,
  AlertCircle,
  Loader2,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import { PRICING_TIERS, TIER_ORDER, TRIAL_DAYS, compareTiers, getColorClasses } from '@/lib/pricing-config'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Subscription {
  plan_name: string
  plan_slug: string
  status: string
}

export default function BillingPlansPage() {
  const { t, language, locale } = useI18n()
  const { tenant, isOwner } = useTenant()
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly')
  const [loading, setLoading] = useState(true)
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The plan the company is actually on — from a live subscription only.
  // It defaulted to "professional" (as did the pricing-tier column), so a new
  // company with no subscription saw Professional marked "Current Plan" with
  // its button disabled, and could not start that plan.
  const [currentTier, setCurrentTier] = useState<string>('')

  useEffect(() => {
    if (tenant) {
      fetchData()
    }
  }, [tenant])

  const fetchData = async () => {
    setLoading(true)
    try {
      const subResponse = await fetch('/api/billing/subscription')
      if (subResponse.ok) {
        const subData = await subResponse.json()
        if (subData.success && subData.subscription) {
          setCurrentSubscription(subData.subscription)
          if (subData.subscription.plan_slug && isLive(subData.subscription.status)) {
            setCurrentTier(subData.subscription.plan_slug)
          }
        }
      }
    } catch (err) {
      console.error('Error fetching subscription:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectPlan = async (planSlug: string) => {
    if (!isOwner) {
      setError(t('Only owners can change the subscription'))
      return
    }
    if (planSlug === 'enterprise') {
      // Contact-sales by design — there is deliberately no Stripe price.
      setError(t('Enterprise is set up personally — message us via the support chat and we will get you started.'))
      return
    }

    setCheckoutLoading(planSlug)
    setError(null)

    try {
      // Subscriptions are created by Stripe Checkout (14-day trial, no card
      // required) and recorded by the billing webhook — never by writing a
      // tier label locally. The old handler here POSTed to
      // /api/settings/pricing-tier, which meant no trial, no subscription,
      // and no Stripe anything.
      const response = await fetch('/api/billing/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_slug: planSlug, billing_cycle: billingCycle }),
      })

      const data = await response.json()

      if (data.success && data.checkout_url) {
        // Keep the spinner on while the browser navigates to Stripe.
        window.location.href = data.checkout_url
      } else {
        setError(t(data.error || 'Could not start checkout'))
        setCheckoutLoading(null)
      }
    } catch (err) {
      console.error('Error starting checkout:', err)
      setError(t('Could not start checkout'))
      setCheckoutLoading(null)
    }
  }

  const formatPrice = (price: number) => language === 'en' ? `$${price.toLocaleString()}` : `${price.toLocaleString(locale)} $`
  // null means unlimited — the sentinel numbers (999 / 9999) are gone, so a
  // large real cap can no longer be mistaken for "no cap".
  const formatLimit = (limit: number | null) =>
    limit === null ? t('Unlimited') : limit.toLocaleString(locale)

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary-500 animate-spin" />
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl">
      {/* Toolbar */}
      <div>
        <div>
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="text-base font-semibold text-gray-900">{t('Choose your plan')}</h2>

            {/* Billing Toggle */}
            <div className="flex items-center bg-gray-100 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  billingCycle === 'monthly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {t('Monthly')}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('yearly')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                  billingCycle === 'yearly'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {t('Yearly')}
                <span className="px-1.5 py-0.5 bg-primary-100 text-primary-700 text-xs rounded-full font-semibold">
                  -17%
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div>
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {TIER_ORDER.map((tierKey) => {
            const tier = PRICING_TIERS[tierKey]
            const TierIcon = tier.icon
            const comparison = compareTiers(currentTier, tierKey)
            const isCurrentPlan = comparison === 'current'
            const isUpgrade = comparison === 'upgrade'

            // In-app, ANY tier with a real price is purchasable. `publiclyPriced`
            // governs the public marketing page only — gating this on it meant
            // Agency showed "Talk to us" to an operator already inside the
            // product, with no way to upgrade themselves. Enterprise still has
            // no price, so it remains a conversation.
            const monthlyEquivalent = billingCycle === 'yearly'
              ? (tier.annualPrice === null ? null : Math.round(tier.annualPrice / 12))
              : tier.monthlyPrice
            const showsPrice = monthlyEquivalent !== null

            return (
              <div
                key={tierKey}
                className={`relative bg-white rounded-xl border overflow-hidden transition-all hover:shadow-md ${
                  isCurrentPlan
                    ? 'border-primary-500 ring-1 ring-primary-500'
                    : tier.popular
                      ? 'border-primary-500/50'
                      : 'border-gray-200'
                }`}
              >
                {/* Popular Badge */}
                {tier.popular && (
                  <div className="bg-primary-500 text-white text-center py-1.5 text-xs font-semibold">
                    {t('Most Popular')}
                  </div>
                )}

                <div className="p-4">
                  {/* Plan Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isCurrentPlan ? 'bg-primary-500/10' : 'bg-gray-100'
                      }`}>
                        <TierIcon className={`w-4 h-4 ${isCurrentPlan ? 'text-primary-500' : 'text-gray-600'}`} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900">{tier.name}</h3>
                        {isCurrentPlan && (
                          <span className="text-xs font-medium text-primary-500 bg-primary-500/10 px-1.5 py-0.5 rounded">
                            {t('Current', undefined, 'plan')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-gray-500 mb-3 line-clamp-2">{t(tier.description)}</p>

                  {/* Price */}
                  <div className="mb-4">
                    {showsPrice ? (
                      <>
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-bold text-gray-900">
                            {formatPrice(monthlyEquivalent as number)}
                          </span>
                          <span className="text-xs text-gray-500">{t('/mo')}</span>
                        </div>
                        {billingCycle === 'yearly' && tier.annualPrice !== null && (
                          <p className="text-xs text-gray-400">
                            {t('Billed {price}/year', { price: formatPrice(tier.annualPrice) })}
                          </p>
                        )}
                        {tier.onboardingFeeUsd !== null && (
                          <p className="text-xs text-gray-500 mt-1.5">
                            {t('+ {price} one-time onboarding', { price: formatPrice(tier.onboardingFeeUsd) })}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-gray-900">{t('Talk to us')}</span>
                      </div>
                    )}
                  </div>

                  {/* Limits */}
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{t('Includes')}</p>
                    <ul className="space-y-1.5">
                      <li className="flex items-center gap-1.5 text-xs text-gray-700">
                        <Check className="w-3 h-3 text-primary-500 flex-shrink-0" />
                        <span className="font-medium">{formatLimit(tier.limits.users)}</span> {t('users')}
                      </li>
                      <li className="flex items-center gap-1.5 text-xs text-gray-700">
                        <Check className="w-3 h-3 text-primary-500 flex-shrink-0" />
                        <span className="font-medium">{formatLimit(tier.limits.itinerariesPerYear)}</span> {t('itineraries/yr')}
                      </li>
                      <li className="flex items-center gap-1.5 text-xs text-gray-700">
                        <Check className="w-3 h-3 text-primary-500 flex-shrink-0" />
                        <span className="font-medium">{formatLimit(tier.limits.aiGenerationsPerMonth)}</span> {t('AI generations/mo')}
                      </li>
                      <li className="flex items-center gap-1.5 text-xs text-gray-700">
                        <Check className="w-3 h-3 text-primary-500 flex-shrink-0" />
                        <span className="font-medium">{formatLimit(tier.limits.b2bPartners)}</span> {t('B2B partners')}
                      </li>
                    </ul>
                  </div>


                  {/* CTA */}
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(tierKey)}
                    disabled={isCurrentPlan || !isOwner || checkoutLoading === tierKey}
                    className={`w-full py-2 px-3 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 ${
                      isCurrentPlan
                        ? 'bg-gray-100 text-gray-500'
                        : isUpgrade
                          ? 'bg-primary-500 text-white hover:bg-[#4f613a]'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {checkoutLoading === tierKey ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        {t('Loading...')}
                      </>
                    ) : isCurrentPlan ? (
                      t('Current Plan')
                    ) : !isOwner ? (
                      t('Owner Only')
                    ) : isUpgrade ? (
                      <>
                        <ArrowUp className="w-3 h-3" />
                        {t('Upgrade', undefined, 'plan')}
                      </>
                    ) : (
                      <>
                        <ArrowDown className="w-3 h-3" />
                        {t('Downgrade')}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {/* Trial Notice */}
        <div className="mt-6 bg-primary-500/5 border border-primary-500/20 rounded-lg p-3 flex items-center justify-center gap-2">
          <Check className="w-4 h-4 text-primary-500" />
          <p className="text-xs font-medium text-gray-700">
            {t('All plans include a {days}-day free trial. No credit card required.', { days: TRIAL_DAYS })}
          </p>
        </div>

        {/* Additional Info */}
        <div className="mt-6 bg-white rounded-xl border border-gray-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <p className="font-semibold text-gray-900 mb-1.5">{t('All Plans Include')}</p>
              <ul className="space-y-0.5 text-gray-600">
                <li>{t('• SSL Security')}</li>
                <li>{t('• Daily Backups')}</li>
                <li>{t('• 99.9% Uptime SLA')}</li>
              </ul>
            </div>
            <div>
              {/* Checkout is created with payment_method_types: ['card']
                  (lib/stripe.ts), so card is the only method a subscription can
                  actually be paid with. Bank transfer and PayPal were listed
                  here but are not enabled on the Stripe session — the bank
                  transfer option elsewhere in the app records a CLIENT paying
                  the operator, which is a different thing entirely. */}
              <p className="font-semibold text-gray-900 mb-1.5">{t('Payment Methods')}</p>
              <ul className="space-y-0.5 text-gray-600">
                <li>{t('• Credit/Debit Cards')}</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-gray-900 mb-1.5">{t('Support')}</p>
              <ul className="space-y-0.5 text-gray-600">
                <li>{t('• Email support (all plans)')}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
