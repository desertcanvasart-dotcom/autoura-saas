'use client'

// ============================================
// The versions of one trip, with their prices, on the quote's page
// ============================================
// docs/plans/QUOTE-VERSIONS.md. Staff tick what is different; the Quote Builder
// opens with those changes made, and nothing is saved until they save it there.

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Layers } from 'lucide-react'
import { askOf, variantAddress, type VariantAsk } from '@/app/pricing-grid/lib/make-variant'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { QUOTE_STATUS_LABEL } from '@/lib/quotes/quote-status'
import type { QuoteGroup, Variant } from '@/lib/quotes/quote-variants'
import { hotelLevel, inside, MAX_VARIANTS, variantLabels } from '@/lib/quotes/variant-choices'

/** A level of the company's, and whether its rates have hotels or ships at it. */
export interface OfferedLevel { key: string; label: string; hotels: boolean; ships: boolean }

const NOTHING: VariantAsk = { hotels: false, level: null, ship: false, guide: null, restaurants: false, start: null }
/** The version that has these differences already. A trip with only a ship, or
 *  none, stores one of the two levels, so they are compared as they were asked. */
const sameAsk = (a: VariantAsk, b: VariantAsk) =>
  a.hotels === b.hotels && a.level === b.level && a.ship === b.ship && a.restaurants === b.restaurants
  && (a.guide ?? '').toLowerCase() === (b.guide ?? '').toLowerCase() && a.start === b.start

/** "+120.00", in its currency, beside the main quote's price; nothing across currencies. */
function difference(v: Variant, group: QuoteGroup, t: (english: string) => string, money: (amount: unknown, currency: unknown) => string): string | null {
  const { main } = group
  if (v.total == null || main.total == null || v.currency !== main.currency) return null
  const by = Math.round((v.total - main.total) * 100) / 100
  return by === 0 ? t('same price') : `${by > 0 ? '+' : '−'}${money(Math.abs(by), v.currency)}`
}

export default function QuoteVariantsCard({ quoteId, group, languages, levels, onPage }: {
  quoteId: string; group: QuoteGroup; languages: string[]; levels: OfferedLevel[]
  /** The quotes the customer can switch between on their page now. */
  onPage: string[]
}) {
  const { t, money, longDay } = useQuoteWords()
  const [open, setOpen] = useState(false)
  const [ask, setAsk] = useState<VariantAsk>(NOTHING)
  const { main, variants } = group
  const labels = variantLabels([null, ...variants.map(v => v.choices)], t, longDay)
  if (variants.length === 0 && !group.canMake) return null

  const button = 'inline-flex w-full sm:w-auto items-center justify-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50'
  const accepted = [main, ...variants].find(q => q.status === 'accepted')
  const same = variants.find(v => sameAsk(askOf(v.choices), ask))
  const offered = levels.filter(l => (l.hotels || l.ships) && l.key !== main.tier)
  const chosen = ask.hotels || !!ask.level || !!ask.guide || ask.restaurants || !!ask.start

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Layers className="h-4 w-4 text-gray-500" />{t('Versions of this trip')}</h3>
      {variants.length === 0 ? (
        <p className="mt-2 text-xs text-gray-600">{t('Give the customer the same trip at other prices: with hotels of another level or without hotels, with a guide in another language, without restaurants, or on another date. They accept one.')}</p>
      ) : (
        <ul className="mt-2 space-y-2 text-sm">
          {[main, ...variants].map((q, at) => {
            const variant = variants.find(v => v.id === q.id)
            const by = variant ? difference(variant, group, t, money) : null
            return (
              <li key={q.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={q.id === quoteId ? 'font-medium text-gray-900' : 'text-gray-700'}>{labels[at]}</span>
                  <span className="shrink-0 tabular-nums text-gray-900">{money(q.total, q.currency)}</span>
                </div>
                <div className="flex items-baseline justify-between gap-3 text-xs text-gray-500">
                  <span>
                    {q.id === quoteId ? t('{number} (this quote)', { number: q.number }) : <Link href={`/quotes/b2c/${q.id}`} className="text-primary-600 hover:underline">{q.number}</Link>}
                    {' · '}<span className="capitalize">{t(QUOTE_STATUS_LABEL[q.status] ?? q.status)}</span>{!variant && ` · ${t('Main quote')}`}{onPage.length > 1 && onPage.includes(q.id) && ` · ${t('On their page')}`}
                  </span>
                  {by && <span className="shrink-0 tabular-nums">{by}</span>}
                </div>
                {[hotelLevel(variant?.choices), variant?.choices.ship].map((l, i) => l && l.except.length > 0 && (
                  <p key={i} className="text-xs text-gray-500">{t(i ? 'Ship not {level} on day {days}' : 'Hotel not {level} on day {days}', { level: t(l.name), days: l.except.join(', ') })}</p>
                ))}
                {variant?.choices.guide && variant.choices.guide.except.length > 0 && (
                  <p className="text-xs text-gray-500">{t('Guide not in {language} on day {days}', { language: inside(t, variant.choices.guide.language), days: variant.choices.guide.except.join(', ') })}</p>
                )}
                {variant?.choices.restaurants && variant.choices.restaurants.except.length > 0 && (
                  <p className="text-xs text-gray-500">{t('Still has a restaurant on day {days}', { days: variant.choices.restaurants.except.join(', ') })}</p>
                )}
                {variant?.outOfDate && (
                  <p className="mt-0.5 flex items-start gap-1 text-xs text-amber-700">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{t('Out of date: {number} changed after it was made.', { number: main.number })}</span>
                  </p>
                )}
                {variant && group.canMake && (variant.outOfDate || ['rejected', 'expired'].includes(variant.status)) && (
                  <Link href={variantAddress(main.id, askOf(variant.choices))} className="text-xs font-medium text-primary-600 hover:underline">{t('Make it again')}</Link>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {!accepted && variants.length > 0 && (
        <p className="mt-2 text-xs text-gray-600">{t('The customer switches between the versions you have sent on one page.')}</p>
      )}
      {accepted && variants.length > 0 && <p className="mt-2 text-xs text-gray-600">{t('{number} was accepted, so the others are closed.', { number: accepted.number })}</p>}
      {group.canMake && variants.length > 0 && main.id !== quoteId && (
        <p className="mt-2 text-xs text-gray-600">{t('To send several prices together, send from')} <Link href={`/quotes/b2c/${main.id}`} className="text-primary-600 hover:underline">{main.number}</Link>.</p>
      )}

      {group.canMake && !group.hasRoom && <p className="mt-2 text-xs text-gray-600">{t('A quote can have {n} other versions.', { n: MAX_VARIANTS })}</p>}
      {group.canMake && group.hasRoom && !open && (
        <button type="button" onClick={() => setOpen(true)} className={`mt-3 ${button}`}>{t('Make another version')}</button>
      )}
      {group.canMake && group.hasRoom && open && (
        <fieldset className="mt-3 space-y-2 rounded-md border border-gray-200 p-3 text-sm text-gray-800">
          <legend className="px-1 text-xs font-medium text-gray-600">{t('What is different from {number}?', { number: main.number })}</legend>
          <label className="block">
            <span className="mb-1 block">{t('Hotels')}</span>
            <select
              value={ask.hotels ? 'without' : ask.level ? `level:${ask.level}` : ''}
              onChange={e => {
                const level = e.target.value.startsWith('level:') ? e.target.value.slice(6) : null
                setAsk({ ...ask, hotels: e.target.value === 'without', level, ship: ask.ship && !!levels.find(l => l.key === level)?.ships })
              }}
              className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            >
              <option value="">{t('Same as the main quote')}</option>
              {offered.map(l => <option key={l.key} value={`level:${l.key}`}>{t(l.label)}</option>)}
              <option value="without">{t('Without hotels')}</option>
            </select>
          </label>
          {offered.some(l => l.key === ask.level && l.ships) && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={ask.ship} onChange={e => setAsk({ ...ask, ship: e.target.checked })} />
              {t('Change the ship too')}
            </label>
          )}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={ask.restaurants} onChange={e => setAsk({ ...ask, restaurants: e.target.checked })} />
            {t('Without restaurants')}
          </label>
          <label className="block">
            <span className="mb-1 block">{t('Guide language')}</span>
            <select value={ask.guide ?? ''} onChange={e => setAsk({ ...ask, guide: e.target.value || null })} className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm">
              <option value="">{t('Same as the main quote')}</option>
              {languages.map(l => <option key={l} value={l}>{t(l)}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block">{t('Start date')}</span>
            <input
              type="date"
              value={ask.start ?? ''}
              onChange={e => setAsk({ ...ask, start: e.target.value && e.target.value !== main.start ? e.target.value : null })}
              className="w-full rounded-md border border-gray-300 px-2 py-1.5 text-sm"
            />
            <span className="mt-1 block text-xs text-gray-500">
              {ask.start
                ? t('Every line is priced at the rates of {date}.', { date: longDay(ask.start) })
                : main.start ? t('Empty: the same as the main quote, {date}.', { date: longDay(main.start) }) : t('Empty: the same as the main quote.')}
            </span>
          </label>
          {same && <p className="text-xs text-gray-600">{t('{number} is already this version. It will be made again from the main quote.', { number: same.number })}</p>}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={() => { setOpen(false); setAsk(NOTHING) }} className={button}>{t('Cancel')}</button>
            {chosen
              ? <Link href={variantAddress(main.id, ask)} className="inline-flex w-full items-center justify-center rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700">{t('Continue')}</Link>
              : <button type="button" disabled className="w-full rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white opacity-50">{t('Continue')}</button>}
          </div>
          <p className="text-xs text-gray-500">{t('The Quote Builder opens with the changes made. Nothing is saved or sent until you save it there.')}</p>
        </fieldset>
      )}
    </div>
  )
}
