'use client'

// ============================================
// The same trip with hotels and without: both prices on the quote's page
// ============================================
// docs/plans/WITH-WITHOUT-HOTEL.md. The button opens the Quote Builder with
// the hotels taken out; nothing is saved until staff save it there.

import Link from 'next/link'
import { Hotel, AlertTriangle } from 'lucide-react'
import { formatMoney } from '@/lib/currency-totals'
import type { QuotePair } from '@/lib/quotes/quote-pair'

export default function QuotePairCard({ quoteId, pair }: { quoteId: string; pair: QuotePair }) {
  const { main, without } = pair
  if (!without && !pair.canMake) return null
  const make = `/pricing-grid?without_hotels=${main.id}`
  const button = 'mt-3 inline-flex w-full items-center justify-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50'
  const accepted = [main, without].find(q => q?.status === 'accepted')

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Hotel className="h-4 w-4 text-gray-500" />With and without hotels</h3>
      {!without ? (
        <>
          <p className="mt-2 text-xs text-gray-600">For a customer who wants to book their own hotel, or compare. Cruise nights, transfers and everything else stay in the price.</p>
          <Link href={make} className={button}>Make a version without hotels</Link>
        </>
      ) : (
        <>
          <ul className="mt-2 space-y-1.5 text-sm">
            {[{ label: 'With hotels', q: main }, { label: 'Without hotels', q: without }].map(({ label, q }) => (
              <li key={q.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className={q.id === quoteId ? 'font-medium text-gray-900' : 'text-gray-700'}>{label}</span>
                  <span className="tabular-nums text-gray-900">{formatMoney(q.total, q.currency)}</span>
                </div>
                <div className="text-xs text-gray-500">
                  {q.id === quoteId ? `${q.number} (this quote)` : <Link href={`/quotes/b2c/${q.id}`} className="text-primary-600 hover:underline">{q.number}</Link>}
                  {' · '}<span className="capitalize">{q.status}</span>
                </div>
              </li>
            ))}
          </ul>
          {accepted && <p className="mt-2 text-xs text-gray-600">{accepted.number} was accepted, so the other one is closed.</p>}
          {pair.outOfDate && (
            <p className="mt-2 flex items-start gap-1 text-xs text-amber-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{main.number} changed after {without.number} was made, so the price without hotels is out of date.</span>
            </p>
          )}
          {pair.canMake && without.status !== 'accepted' && (pair.outOfDate || ['rejected', 'expired'].includes(without.status)) && (
            <Link href={make} className={button}>Make it again</Link>
          )}
        </>
      )}
    </div>
  )
}
