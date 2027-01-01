'use client'

// ============================================
// Rates check — rates likely saved under the wrong category
// ============================================
// The pricing grid and the itinerary parser trust a rate's tier and type, so
// a 5★ hotel saved as Standard never shows on a luxury trip, and an airport
// route saved as Full Day is priced as a day's hire. This lists the likely
// ones; each links to its rates page, filtered to it, to fix there.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Hotel, Truck } from 'lucide-react'
import { msg } from '@/lib/i18n/core'
import type { RateFinding } from '@/lib/rates/rate-checks'
import { useI18n } from '@/components/i18n/LanguageProvider'

// The tiers and transport types a finding names, as the check writes them.
const CHECKED_WORDS: Record<string, string> = {
  budget: msg('Budget'), standard: msg('Standard'), deluxe: msg('Deluxe'), luxury: msg('Luxury'),
  'airport transfer': msg('Airport Transfer'), 'full day': msg('Full Day'), 'half day': msg('Half Day'), 'day tour': msg('Day Tour'),
  'day tour half': msg('Half Day'), 'day tour full': msg('Full Day'), 'intercity transfer': msg('Intercity Transfer'), 'sound light': msg('Sound & Light'),
}

interface CheckData { hotels: RateFinding[]; transport: RateFinding[] }

function Section({ title, icon, empty, items, href, fix }: {
  title: string
  icon: React.ReactNode
  empty: string
  items: RateFinding[]
  href: string
  fix: string
}) {
  const { t, language } = useI18n()
  const keyWord = (key: string) => (language === 'en' ? key : t(CHECKED_WORDS[key] ?? key))
  return (
    <section className="bg-white rounded-lg border border-gray-200">
      <header className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        {icon}
        <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
        <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${items.length ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>
          {items.length}
        </span>
      </header>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-4 text-sm text-gray-600">
          <CheckCircle2 className="w-4 h-4 text-green-600" /> {empty}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map(f => (
            <li key={f.ids[0]} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-gray-900 truncate">{f.name}</p>
                <p className="text-xs text-gray-500">{[f.city, language === 'en' || !f.reasonPhrase ? f.reason : t(f.reasonPhrase.text, { ...f.reasonPhrase.vars, saved: keyWord(f.reasonPhrase.key) })].filter(Boolean).join(' · ')}</p>
              </div>
              <p className="text-xs text-gray-700">
                <span className="capitalize">{keyWord(f.current)}</span> → <span className={`font-medium ${language === 'en' ? 'capitalize' : ''}`}>{f.expected.split(' or ').map(keyWord).join(` ${t('or')} `)}</span>?
              </p>
              <Link href={`${href}?q=${encodeURIComponent(f.name)}`} className="text-xs font-medium text-primary-700 hover:underline">
                {fix}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function RatesCheckPage() {
  const { t } = useI18n()
  const [data, setData] = useState<CheckData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/rates/check')
      .then(r => r.json())
      .then(j => (j.success ? setData(j.data) : setError(j.error || msg('Could not check rates'))))
      .catch(() => setError(msg('Could not check rates')))
  }, [])

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{t('Rates check')}</h1>
        <p className="text-sm text-gray-600 mt-1">
          {t("Rates that look saved under the wrong category. The pricing grid and the itinerary parser go by a hotel's tier and a transport rate's type, so these give the wrong hotel or the wrong transport until they are fixed. Nothing here is changed for you.")}
        </p>
      </div>

      {error && (
        <p className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
          <AlertTriangle className="w-4 h-4" /> {t(error)}
        </p>
      )}
      {!data && !error && <p className="text-sm text-gray-500">{t('Checking rates…')}</p>}

      {data && (
        <>
          <Section
            title={t("Hotels whose tier doesn't fit their stars")}
            icon={<Hotel className="w-4 h-4 text-gray-500" />}
            empty={t('Every hotel with a star rating sits in a tier that fits it.')}
            items={data.hotels}
            href="/rates/hotels"
            fix={t('Fix in Hotels')}
          />
          <Section
            title={t('Transport whose type contradicts its route')}
            icon={<Truck className="w-4 h-4 text-gray-500" />}
            empty={t('No airport route or Full/Half day route is saved under another type.')}
            items={data.transport}
            href="/rates/transportation"
            fix={t('Fix in Transportation')}
          />
          <p className="text-xs text-gray-500">
            {t("Hotels without a star rating can't be checked: new hotels default to Standard, so give each its stars and the right tier in Rates → Hotels.")}
          </p>
        </>
      )}
    </div>
  )
}
