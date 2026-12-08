'use client'

// The sale on a quote, on its staff page (lib/promotions/sale). Nothing is
// shown while no tour is on sale and the quote has no sale of its own.

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Tag } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { formatDateOnly } from '@/lib/date-utils'

interface View {
  canChange: boolean
  tour: { id: string; name: string } | null
  sale: { name: string; endsOn: string; ended: boolean } | null
  tours: Array<{ id: string; name: string }>
}

export default function QuoteSaleCard({ quoteId, refreshKey, onChanged }: { quoteId: string; refreshKey: unknown; onChanged: () => void }) {
  const [view, setView] = useState<View | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const data = await fetch(`/api/quotes/b2c/${quoteId}/sale`).then(r => r.json()).catch(() => null)
    setView(data?.success ? data : null)
  }, [quoteId])
  useEffect(() => { void load() }, [load, refreshKey])

  if (!view || (!view.sale && (!view.canChange || view.tours.length === 0))) return null

  const choose = async (tourId: string | null) => {
    setBusy(true)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/sale`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tour_id: tourId }),
      })
      const data = await res.json()
      if (!data.success) throw new Error(data.error)
      if (data.refused) showToast('warning', data.refused)
      else showToast('success', data.changed ? 'Price updated. If the customer already has this quote, send it again.' : 'Saved. No sale applies to this quote now.')
      await load()
      onChanged()
    } catch (e) {
      showToast('error', (e as Error).message || 'The sale could not be changed')
    } finally {
      setBusy(false)
    }
  }

  const { sale, tour, tours, canChange } = view
  const options = tour && !tours.some(t => t.id === tour.id) ? [tour, ...tours] : tours
  // The trip's tour is on sale and the quote is not at that price yet.
  const offer = canChange && !sale && !!tour && tours.some(t => t.id === tour.id)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2"><Tag className="w-4 h-4 text-primary-600" /> Sale</h3>
      {sale && (
        <p className={`text-sm mb-3 ${sale.ended && canChange ? 'text-red-700' : 'text-gray-700'}`}>
          {sale.ended
            ? `“${sale.name}” ended on ${formatDateOnly(sale.endsOn)}. Its price no longer holds.`
            : `“${sale.name}” is on this quote until ${formatDateOnly(sale.endsOn)}.`}
        </p>
      )}
      {canChange && (
        <>
          <label className="block text-xs font-medium text-gray-600 mb-1" htmlFor="quote-sale-tour">Which tour is this trip?</label>
          <select
            id="quote-sale-tour" value={tour?.id ?? ''} disabled={busy} onChange={e => choose(e.target.value || null)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg disabled:opacity-50"
          >
            <option value="">None (regular price)</option>
            {options.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          {(offer || sale?.ended) && (
            <button
              type="button" disabled={busy} onClick={() => choose(tour?.id ?? null)}
              className="mt-3 w-full px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {sale?.ended ? 'Update the price' : 'Apply the sale'}
            </button>
          )}
        </>
      )}
    </div>
  )
}
