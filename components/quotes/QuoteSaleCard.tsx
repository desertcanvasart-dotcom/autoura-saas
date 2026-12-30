'use client'

// The sale on a quote, on its staff page (lib/promotions/sale), and the coupon
// code the customer gave. Staff can always enter a code on an open quote.

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Tag } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'

interface View {
  canChange: boolean
  tour: { id: string; name: string } | null
  sale: { name: string; code: string | null; endsOn: string; ended: boolean } | null
  coupon: { code: string; problem: string | null; onQuote: boolean; allTours: boolean } | null
  tours: Array<{ id: string; name: string }>
}

export default function QuoteSaleCard({ quoteId, refreshKey, onChanged }: { quoteId: string; refreshKey: unknown; onChanged: () => void }) {
  const { t, day } = useQuoteWords()
  const [view, setView] = useState<View | null>(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')

  const load = useCallback(async () => {
    const data = await fetch(`/api/quotes/b2c/${quoteId}/sale`).then(r => r.json()).catch(() => null)
    setView(data?.success ? data : null)
  }, [quoteId])
  useEffect(() => { void load() }, [load, refreshKey])

  if (!view || (!view.sale && !view.coupon && !view.canChange)) return null

  const put = async (body: { tour_id?: string | null; coupon_code?: string | null }) => {
    setBusy(true)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/sale`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      if ('coupon_code' in body) setCode('')
      if (data.refused) showToast('warning', t(data.refused))
      else showToast('success', data.changed ? t('Price updated. If the customer already has this quote, send it again.') : t('Saved. No sale applies to this quote now.'))
      await load()
      onChanged()
    } catch (e) {
      showToast('error', t((e as Error).message || 'The sale could not be changed'))
    } finally {
      setBusy(false)
    }
  }

  const choose = (tourId: string | null) => put({ tour_id: tourId })
  const { sale, tour, tours, canChange, coupon } = view
  const options = tour && !tours.some(o => o.id === tour.id) ? [tour, ...tours] : tours
  // The trip's tour is on sale and the quote is not at that price yet.
  const offer = canChange && !sale && !!tour && tours.some(o => o.id === tour.id)

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2"><Tag className="w-4 h-4 text-gray-500" /> {t('Sale')}</h3>
      {sale && (
        <p className={`text-sm mb-3 ${sale.ended && canChange ? 'text-red-700' : 'text-gray-700'}`}>
          {sale.ended
            ? t('“{name}” ended on {date}. Its price no longer holds.', { name: sale.name, date: day(sale.endsOn) })
            : t('“{name}” is on this quote until {date}.', { name: sale.name, date: day(sale.endsOn) })}
        </p>
      )}
      {coupon && (
        <div className="mb-3 flex items-start justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm">
          <p className={coupon.onQuote ? 'text-gray-700' : 'text-amber-800'}>
            {t('Code')} <span className="font-mono font-medium">{coupon.code}</span>:{' '}
            {coupon.onQuote ? t('on this quote.') : t(coupon.problem ?? 'not on this quote: the sale gives a better price.')}
          </p>
          {canChange && (
            <button type="button" disabled={busy} onClick={() => put({ coupon_code: null })} className="shrink-0 text-xs font-medium text-gray-600 hover:text-gray-900 disabled:opacity-50">
              {t('Remove')}
            </button>
          )}
        </div>
      )}
      {canChange && !coupon && (
        <form className="mb-3 flex gap-2" onSubmit={e => { e.preventDefault(); if (code.trim()) void put({ coupon_code: code }) }}>
          <input
            aria-label={t("Customer's code")} value={code} maxLength={30} placeholder={t("Customer's code")} disabled={busy}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
            className="min-w-0 flex-1 px-3 py-2 text-sm font-mono border border-gray-300 rounded-lg disabled:opacity-50"
          />
          <button type="submit" disabled={busy || !code.trim()} className="px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            {t('Apply')}
          </button>
        </form>
      )}
      {canChange && (tours.length > 0 || tour) && (
        <>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="quote-sale-tour">{t('Which tour is this trip?')}</label>
          <select
            id="quote-sale-tour" value={tour?.id ?? ''} disabled={busy} onChange={e => choose(e.target.value || null)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg disabled:opacity-50"
          >
            <option value="">{t('None (regular price)')}</option>
            {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          <p className="text-xs text-gray-500 mt-1">{coupon && !coupon.allTours ? t('Only tours on sale now or in the code are listed.') : t('Only tours on sale now are listed.')}</p>
          {(offer || sale?.ended) && (
            <button
              type="button" disabled={busy} onClick={() => choose(tour?.id ?? null)}
              className="mt-3 w-full px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {sale?.ended ? t('Update the price') : t('Apply the sale')}
            </button>
          )}
        </>
      )}
    </div>
  )
}
