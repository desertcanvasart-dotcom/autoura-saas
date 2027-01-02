'use client'
import CookieSettingsLink from '@/components/CookieSettingsLink'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, Check, Minus, HelpCircle } from 'lucide-react'
import {
  PRICING_TIERS,
  TIER_ORDER,
  TRIAL_DAYS,
  ROADMAP_CAPABILITIES,
  type PricingTier,
  type Limit,
} from '@/lib/pricing-config'
import { PRICING_FAQ as FAQ } from '@/lib/marketing/pricing-faq'
import { s, SiteLanguageLinks, useSite } from '@/lib/site/words'

// ============================================
// PUBLIC PRICING
// ============================================
// Every number on this page is READ FROM lib/pricing-config.ts — the same file
// that generates supabase/generated/plans.json, which the enforcement RPC
// reads. Nothing here is hardcoded, so the page cannot drift from what a
// customer is actually charged or actually allowed to do.
//
// Tiers without a published price render "Talk to us" rather than a number.
// That is driven by tier.publiclyPriced — flipping one boolean publishes it.

// Spain writes 1500 $ and 12 000, France 1 500 $; English keeps the visitor's own grouping.
const NUMBERS: Record<string, string | undefined> = { es: 'es-ES', fr: 'fr-FR' }
const formatMoney = (n: number, language = 'en') =>
  NUMBERS[language] ? `${n.toLocaleString(NUMBERS[language])} $` : `$${n.toLocaleString()}`

/** null means unlimited, everywhere in the config. */
const formatLimit = (v: Limit, language = 'en') => (v === null ? s('Unlimited') : v.toLocaleString(NUMBERS[language]))

interface ComparisonRow {
  label: string
  /** Read straight off the tier — never a literal. */
  value: (t: PricingTier, language: string) => string
  note?: string
}

const LIMIT_ROWS: ComparisonRow[] = [
  { label: s('Team members'), value: (t, l) => formatLimit(t.limits.users, l) },
  { label: s('Itineraries per year'), value: (t, l) => formatLimit(t.limits.itinerariesPerYear, l) },
  { label: s('AI generations per month'), value: (t, l) => formatLimit(t.limits.aiGenerationsPerMonth, l) },
  { label: s('B2B partners'), value: (t, l) => formatLimit(t.limits.b2bPartners, l) },
]

/** On every tier, at every price. Listed so nobody has to ask. */
const ALWAYS_INCLUDED = [
  s('Both B2C and B2B workflows — business model is never a paid feature'),
  s('The pricing integrity system: missing rates are flagged, and an incomplete quote is stopped until someone decides to send it anyway'),
  s('Invoices, payments, receipts, AR aging and per-trip profit & loss'),
  s('AI-drafted replies, Polish and translation, so you answer in the client’s language'),
  s('A quote page in your own look, where the client can accept, ask a question or decline'),
  s('Quotes, trip pages and messages in the client’s language: 11 languages, every translation checked and approved before it goes out'),
  s('One link for the whole trip: programme, payments, guide and driver, updates and chat'),
  s('Online answers from suppliers, with no login needed'),
  s('Every conversation tied to its trip request, with a task when a customer waits too long or goes silent'),
  s('A booking made by itself when the client accepts the quote'),
  s('WhatsApp and Gmail in one inbox — voice notes played, sent and transcribed automatically'),
  s('The full 15-category rate engine, with rate sheets for groups of 1 to 10'),
  s('AI that reads a supplier’s rate sheet into your rates, for you to check'),
  s('Child prices by age, and a markup for each type of service'),
  s('Up to three versions of one quote, such as without hotels, for the client to choose'),
  s('Sales and coupon codes on chosen tours, never below your cost or on peak dates'),
  s('Trip plans with no price and up to three options, for the client to agree before you price'),
  s('Hotel names hidden until the deposit is paid, if you choose'),
  s('Every email shown before it is sent, in your own look'),
  s('What each supplier is owed and by when, with reminders and monthly statements'),
  s('Trip cash for guides and representatives, with receipts from their phone'),
  s('Rooming lists, and one list per trip of what is still missing'),
]

/** Switched on by Autoura for the company that asks, on any plan. */
const ON_REQUEST = [
  s('AI agents that prepare work for your team: supplier rates, trip checks, enquiry follow-ups and past clients. A person approves before anything is sent'),
  s('An AI concierge on your website: it chats with visitors, and your team can answer in the same chat'),
  s('Trip details read from the chat (dates, travellers, cities, budget), for you to confirm'),
  s('Trip cost sheets saved to your Google Drive'),
  s('The Autoura API, to connect your own systems or your own AI agent'),
  s('Customer pages on your own web address, such as trips.youragency.com'),
]

/** Stated plainly, because finding out later is worse. */
const NOT_INCLUDED = [
  s('No GDS connection — flights are recorded, not booked'),
  s('No channel manager'),
  s('No OTA connectivity (Booking.com, Expedia)'),
  s('Clients cannot pay by card in-app yet — you record payments made elsewhere'),
  s('No accounting sync yet — QuickBooks and Xero are planned for the first quarter of 2027'),
]

export default function PricingPage() {
  const site = useSite('/pricing')
  const { w, to, language } = site
  const [annual, setAnnual] = useState(false)

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href={to('/')} className="flex items-center gap-2">
              <Image src="/get-autoura-logo.png" alt="Autoura" width={560} height={219} className="h-9 w-auto max-w-none" />
            </Link>
            <Link href={to('/')} className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
              <ArrowLeft className="w-4 h-4" />
              {w('Back to Home')}
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-10 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 mb-4">{w('Pricing')}</h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            {w('Built by a tour operator in tourism since 1993. Plans differ by how much you run through them — never by which half of your business you are allowed to use.')}
          </p>
          <p className="text-sm text-gray-500 mt-4">
            {w('{days}-day free trial. No card required to start.', { days: TRIAL_DAYS })}
          </p>

          {/* Billing toggle */}
          <div className="inline-flex items-center bg-gray-100 rounded-lg p-1 mt-8">
            <button
              type="button"
              onClick={() => setAnnual(false)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                !annual ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {w('Monthly')}
            </button>
            <button
              type="button"
              onClick={() => setAnnual(true)}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-colors flex items-center gap-2 ${
                annual ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {w('Annual')}
              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 text-[10px] rounded-full font-semibold">
                {w('2 months free')}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Tier cards */}
      <section className="pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {TIER_ORDER.map(key => {
            const tier = PRICING_TIERS[key]
            const monthly = annual && tier.annualPrice !== null
              ? Math.round(tier.annualPrice / 12)
              : tier.monthlyPrice
            const showsPrice = tier.publiclyPriced && monthly !== null

            return (
              <div
                key={key}
                className={`relative bg-white rounded-xl border p-6 flex flex-col ${
                  tier.popular ? 'border-[#647C47] shadow-sm' : 'border-gray-200'
                }`}
              >
                {tier.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#647C47] text-white text-xs font-semibold px-3 py-1 rounded-full">
                    {w('Most popular')}
                  </span>
                )}

                <h2 className="text-lg font-semibold text-gray-900">{tier.name}</h2>
                <p className="text-sm text-gray-500 mt-1 min-h-[40px]">{w(tier.description)}</p>

                <div className="mt-5 mb-6">
                  {showsPrice ? (
                    <>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold text-gray-900">{formatMoney(monthly as number, language)}</span>
                        <span className="text-sm text-gray-500">{w('/month')}</span>
                      </div>
                      {annual && tier.annualPrice !== null && (
                        <p className="text-xs text-gray-400 mt-1">
                          {w('{price} billed yearly', { price: formatMoney(tier.annualPrice, language) })}
                        </p>
                      )}
                      {/* Per-plan, not a single global figure: onboarding scales
                          with the size of the rate sheet being set up. */}
                      {tier.onboardingFeeUsd !== null && (
                        <p className="text-xs text-gray-500 mt-2">
                          {w('+ {price} one-time onboarding', { price: formatMoney(tier.onboardingFeeUsd, language) })}
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="text-3xl font-bold text-gray-900">{w('Talk to us')}</div>
                  )}
                </div>

                <ul className="space-y-2 text-sm text-gray-700 flex-1">
                  <li><strong>{w(formatLimit(tier.limits.users, language))}</strong> {w('team members')}</li>
                  <li><strong>{w(formatLimit(tier.limits.itinerariesPerYear, language))}</strong> {w('itineraries/year')}</li>
                  <li><strong>{w(formatLimit(tier.limits.aiGenerationsPerMonth, language))}</strong> {w('AI generations/month')}</li>
                  <li><strong>{w(formatLimit(tier.limits.b2bPartners, language))}</strong> {w('B2B partners')}</li>
                </ul>

                <Link
                  href={to('/contact')}
                  className={`mt-6 block text-center px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    tier.popular
                      ? 'bg-[#647C47] text-white hover:bg-[#55683c]'
                      : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {showsPrice ? w('Apply for the assisted pilot') : w('Contact sales')}
                </Link>
                {showsPrice && (
                  <Link
                    href="/signup"
                    className="mt-2 block text-center text-xs text-gray-500 hover:text-[#647C47] transition-colors"
                  >
                    {w('or start a {days}-day self-serve trial →', { days: TRIAL_DAYS })}
                  </Link>
                )}
              </div>
            )
          })}
        </div>

        <p className="max-w-6xl mx-auto text-center text-sm text-gray-500 mt-6">
          {w('Onboarding covers rate-sheet setup and is charged once, at the start.')}
        </p>
        <p className="max-w-6xl mx-auto text-center text-sm text-gray-500 mt-2">
          {w('Prefer to run Autoura on your own servers? An on-premise installation starts from about $8,000.')}{' '}
          <Link href={to('/contact')} className="text-[#647C47] hover:underline">{w('Talk to us')}</Link>.
        </p>
      </section>

      {/* Always included */}
      <section className="py-14 bg-gray-50 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{w('On every plan')}</h2>
          <p className="text-gray-600 mb-6">
            {w('These are not upsells. A DMC doing both wholesale and direct should not have to buy a tier to do half its own business.')}
          </p>
          <ul className="space-y-3">
            {ALWAYS_INCLUDED.map(item => (
              <li key={item} className="flex items-start gap-3 text-gray-700">
                <Check className="w-5 h-5 text-[#647C47] flex-shrink-0 mt-0.5" />
                <span>{w(item)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* On request */}
      <section className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{w('Available on request')}</h2>
          <p className="text-gray-600 mb-6">
            {w('On any plan. We set these up with you.')}{' '}
            <Link href={to('/contact')} className="text-[#647C47] hover:underline">{w('Talk to us first')}</Link>.
          </p>
          <ul className="space-y-3">
            {ON_REQUEST.map(item => (
              <li key={item} className="flex items-start gap-3 text-gray-700">
                <Check className="w-5 h-5 text-[#647C47] flex-shrink-0 mt-0.5" />
                <span>{w(item)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Comparison table — every cell derived from pricing-config */}
      <section className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">{w('Compare plans')}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 pr-4 font-semibold text-gray-600">&nbsp;</th>
                  {TIER_ORDER.map(k => (
                    <th key={k} className="text-left py-3 px-4 font-semibold text-gray-900">
                      {PRICING_TIERS[k].name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {LIMIT_ROWS.map(row => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 text-gray-600 first-letter:uppercase">{w(row.label)}</td>
                    {TIER_ORDER.map(k => (
                      <td key={k} className="py-3 px-4 text-gray-900">{w(row.value(PRICING_TIERS[k], language))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Honest limitations */}
      <section className="py-14 bg-gray-50 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{w('What Autoura does not do')}</h2>
          <p className="text-gray-600 mb-6">
            {w('Better to know now than three weeks into an evaluation.')}
          </p>
          <ul className="space-y-3">
            {[...NOT_INCLUDED.map(item => w(item)), w('On the roadmap, not available today: {list}', { list: ROADMAP_CAPABILITIES.map(c => w(c)).join(', ') })].map(item => (
              <li key={item} className="flex items-start gap-3 text-gray-700">
                <Minus className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold text-gray-900 mb-8">{w('Questions')}</h2>
          <div className="space-y-7">
            {FAQ.map(item => (
              <div key={item.q}>
                <h3 className="flex items-start gap-2 font-semibold text-gray-900 mb-2">
                  <HelpCircle className="w-5 h-5 text-[#647C47] flex-shrink-0 mt-0.5" />
                  {w(item.q)}
                </h3>
                <p className="text-gray-600 pl-7">{w(item.a)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 bg-[#2d3b2d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-sm">{w('© {year} Autoura by Online Era. All rights reserved.', { year: new Date().getFullYear() })}</p>
            <div className="flex flex-wrap justify-center items-center gap-6">
              <Link href={to('/pricing')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Pricing')}</Link>
              <Link href={to('/docs')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Docs')}</Link>
              <Link href={to('/privacy')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Privacy')}</Link>
              <CookieSettingsLink className="text-gray-400 hover:text-white text-sm transition-colors" label={w('Cookie settings')} />
              <Link href={to('/terms')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Terms')}</Link>
              <Link href={to('/contact')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Contact')}</Link>
              <Link href={to('/supplier-login')} className="text-gray-400 hover:text-white text-sm transition-colors">{w('Supplier sign-in')}</Link>
              <SiteLanguageLinks site={site} className="text-gray-400 hover:text-white text-sm transition-colors" />
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
