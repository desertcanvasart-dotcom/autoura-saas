'use client'

// How fast new leads are answered (docs/plans/SALES-BOARD.md, stage A).

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { formatWait, type ReplyFigures, type ReplySummary } from '@/lib/reports/reply-times'

const SOURCE: Record<string, string> = { website: 'Website', email: 'Email', whatsapp: 'WhatsApp', concierge: 'AI Concierge' }
const percent = (n: number | null) => (n == null ? '—' : `${n}%`)
const day = (iso: string, opts: Intl.DateTimeFormatOptions = {}) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...opts })

function Figures({ head, rows }: { head: string; rows: Array<ReplyFigures & { key: string; label: string }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-gray-500 border-b border-gray-200">
            <th className="py-2 pr-3 text-left font-medium">{head}</th>
            <th className="py-2 px-3 text-right font-medium">New leads</th>
            <th className="py-2 px-3 text-right font-medium">Not answered</th>
            <th className="py-2 px-3 text-right font-medium whitespace-nowrap">Typical first reply</th>
            <th className="py-2 pl-3 text-right font-medium whitespace-nowrap">Within 2 hours</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key} className="border-b border-gray-100 last:border-0 tabular-nums">
              <td className="py-2 pr-3 text-gray-900 whitespace-nowrap">{r.label}</td>
              <td className="py-2 px-3 text-right text-gray-900">{r.leads}</td>
              <td className={`py-2 px-3 text-right ${r.unanswered ? 'text-red-700 font-medium' : 'text-gray-500'}`}>{r.unanswered}</td>
              <td className="py-2 px-3 text-right text-gray-900 whitespace-nowrap">{formatWait(r.medianMinutes)}</td>
              <td className="py-2 pl-3 text-right text-gray-900">{percent(r.fastPercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function ReplyTimes({ range }: { range: string }) {
  const [data, setData] = useState<ReplySummary | null>(null)
  const [error, setError] = useState(false)

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(false)
    try {
      const res = await fetch(`/api/analytics/reply-times?range=${range}`, { signal })
      const json = await res.json()
      if (!json.success) throw new Error(json.error)
      if (!signal?.aborted) setData(json.data)
    } catch {
      if (!signal?.aborted) { setData(null); setError(true) }
    }
  }, [range])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4" aria-labelledby="reply-times">
      <h3 id="reply-times" className="text-base font-semibold text-gray-900">Reply times</h3>
      <p className="text-xs text-gray-500 mt-1">
        From a new lead&apos;s first message or form to our first email or WhatsApp reply, nights included. People we wrote to first are not counted, and replies sent outside Autoura are not seen.
      </p>

      {error ? (
        <p className="text-sm text-red-700 mt-4">
          Reply times could not be loaded. <button onClick={() => load()} className="font-medium hover:underline">Retry</button>
        </p>
      ) : !data ? (
        <p className="text-sm text-gray-500 mt-4">Loading…</p>
      ) : data.total.leads === 0 ? (
        <p className="text-sm text-gray-500 mt-4">No new leads in this period.</p>
      ) : (
        <div className="mt-3 space-y-5">
          <Figures head="Source" rows={[
            ...data.bySource.map(s => ({ ...s, key: s.source, label: SOURCE[s.source] ?? s.source })),
            ...(data.bySource.length > 1 ? [{ ...data.total, key: 'all', label: 'All leads' }] : []),
          ]} />
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 max-h-80 overflow-y-auto">
              <Figures head="Week of" rows={data.byWeek.map(w => ({ ...w, key: w.weekStart, label: day(w.weekStart, { timeZone: 'UTC' }) }))} />
            </div>
            <div>
              <h4 className="text-xs font-medium text-gray-500 py-2 border-b border-gray-200">Not answered yet, newest first</h4>
              {data.waiting.length === 0 ? (
                <p className="text-sm text-gray-500 py-2">Everyone has been answered.</p>
              ) : (
                <ul>
                  {data.waiting.map(w => (
                    <li key={w.clientId} className="flex items-baseline justify-between gap-3 py-2 border-b border-gray-100 text-sm">
                      <Link href={`/clients/${w.clientId}`} className="text-primary-600 hover:underline truncate">{w.name}</Link>
                      <span className="text-xs text-gray-500 whitespace-nowrap">{SOURCE[w.source] ?? w.source} · {day(w.askedAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {data.total.unanswered > data.waiting.length && (
                <p className="text-xs text-gray-500 py-2">and {data.total.unanswered - data.waiting.length} more</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
