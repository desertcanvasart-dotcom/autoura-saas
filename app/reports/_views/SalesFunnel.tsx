'use client'

// How far requests get, and why they are lost (docs/plans/SALES-BOARD.md,
// stage C). Nothing is shown where the sales board is off.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useVocabulary } from '@/hooks/useVocabulary'
import type { SalesReport, Step } from '@/lib/sales/funnel'

const STEP: Record<Step, string> = {
  asked: 'Asked', answered: 'Answered', quoted: 'Got a price', booked: 'Booked', deposit: 'Paid the deposit',
}
const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '—')
const th = 'py-2 text-xs font-medium text-gray-500'

export default function SalesFunnel({ range }: { range: string }) {
  const { labelFor } = useVocabulary('lost_reason')
  const [data, setData] = useState<(SalesReport & { since: string | null }) | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'off'>('loading')

  const load = useCallback(async (signal?: AbortSignal) => {
    setState('loading')
    try {
      const res = await fetch(`/api/analytics/sales?range=${range}`, { signal })
      const json = await res.json().catch(() => ({}))
      if (signal?.aborted) return
      if (json.success) { setData(json.data); setState('ready') } else setState(res.status === 403 ? 'off' : 'failed')
    } catch {
      if (!signal?.aborted) setState('failed')
    }
  }, [range])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  if (state === 'off') return null
  const asked = data?.steps[0].count ?? 0

  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4" aria-labelledby="sales-funnel">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="sales-funnel" className="text-base font-semibold text-gray-900">From enquiry to booking</h3>
        <Link href="/sales-board" className="text-sm text-primary-600 hover:underline whitespace-nowrap">Sales board</Link>
      </div>

      {state === 'failed' ? (
        <p className="text-sm text-red-700 mt-4">
          This report could not be loaded. <button type="button" onClick={() => load()} className="font-medium hover:underline">Retry</button>
        </p>
      ) : state === 'loading' || !data ? (
        <p className="text-sm text-gray-500 mt-4">Loading…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 mt-3">
          <div>
            <h4 className="text-sm font-medium text-gray-900">How far they got</h4>
            <p className="text-xs text-gray-500 mt-1">
              People who first asked {data.since ? `since ${new Date(data.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, when the board’s records begin` : 'in this period'}.
              {data.stillOpen > 0 && ` ${data.stillOpen} still open, so these figures can rise.`}
              {data.notEnquiries > 0 && ` ${data.notEnquiries} marked “Not an enquiry” left out.`}
            </p>
            {asked === 0 ? <p className="text-sm text-gray-500 mt-3">No requests in this period.</p> : (
              <table className="w-full text-sm mt-2">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className={`${th} text-left`}>Step</th>
                    <th className={`${th} text-right`}>Requests</th>
                    <th className={`${th} text-right`}>Of all</th>
                    <th className={`${th} text-right`}>Of the step before</th>
                  </tr>
                </thead>
                <tbody>
                  {data.steps.map((s, i) => (
                    <tr key={s.step} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                      <td className="py-2 pr-3">
                        {STEP[s.step]}
                        <span className="block h-1.5 mt-1 rounded bg-primary-600" style={{ width: `${(s.count / asked) * 100}%` }} aria-hidden />
                      </td>
                      <td className="py-2 text-right">{s.count}</td>
                      <td className="py-2 text-right">{share(s.count, asked)}</td>
                      <td className="py-2 text-right">{i === 0 ? '' : share(s.count, data.steps[i - 1].count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="text-xs text-gray-500 mt-2">Replies and prices given outside Autoura are not seen, unless marked “Quoted by message”.</p>
          </div>

          <div>
            <h4 className="text-sm font-medium text-gray-900">Why they were lost</h4>
            <p className="text-xs text-gray-500 mt-1">Closed as lost in this period, whenever they asked.</p>
            {data.lost.total === 0 ? <p className="text-sm text-gray-500 mt-3">Nothing was closed as lost.</p> : (
              <table className="w-full text-sm mt-2">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className={`${th} text-left`}>Reason</th>
                    <th className={`${th} text-right`}>Lost</th>
                    <th className={`${th} text-right`}>Share</th>
                    <th className={`${th} text-right`}>Had a price</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lost.reasons.map(r => (
                    <tr key={r.reason} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                      <td className="py-2 pr-3">{labelFor(r.reason)}</td>
                      <td className="py-2 text-right">{r.count}</td>
                      <td className="py-2 text-right">{share(r.count, data.lost.total)}</td>
                      <td className="py-2 text-right">{r.quoted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
