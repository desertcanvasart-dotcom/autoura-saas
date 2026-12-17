'use client'

// Whether following up brings silent customers back (docs/plans/
// ENQUIRY-AGENT.md, stage C). Nothing is shown where the sales board is off.

import { useCallback, useEffect, useState } from 'react'
import type { FollowUpReport, Group } from '@/lib/sales/follow-ups'

const Share = ({ n, of }: { n: number; of: number }) => (of ? <span className="block text-xs text-gray-500 sm:inline sm:ml-1">{Math.round((n / of) * 100)}%</span> : null)
const pad = '!px-1 sm:!px-4'
const th = `${pad} py-2 text-xs font-medium text-gray-500`

export default function FollowUps({ range }: { range: string }) {
  const [data, setData] = useState<(FollowUpReport & { since: string | null }) | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'off'>('loading')

  const load = useCallback(async (signal?: AbortSignal) => {
    setState('loading')
    try {
      const res = await fetch(`/api/analytics/follow-ups?range=${range}`, { signal })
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
  const rows: Array<[string, Group]> = data ? [['You wrote again', data.followed], ['Nobody wrote again', data.notFollowed]] : []
  const waiting = data ? data.followed.waiting + data.notFollowed.waiting : 0

  return (
    <section className="bg-white rounded-lg shadow-sm border border-gray-200 p-4" aria-labelledby="follow-ups">
      <h3 id="follow-ups" className="text-base font-semibold text-gray-900">When customers go silent</h3>
      <p className="text-xs text-gray-500 mt-1">
        Requests where the customer did not answer for 3 days, counted once, and whether they answered in the next 14 days.{data?.since ? ` Since ${new Date(data.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, when the board’s records begin.` : ''}
      </p>
      {state === 'failed' ? (
        <p className="text-sm text-red-700 mt-4">
          This report could not be loaded. <button type="button" onClick={() => load()} className="font-medium hover:underline">Retry</button>
        </p>
      ) : state === 'loading' || !data ? (
        <p className="text-sm text-gray-500 mt-4">Loading…</p>
      ) : data.followed.requests + data.notFollowed.requests === 0 ? (
        <p className="text-sm text-gray-500 mt-3">Nobody went silent in this period.</p>
      ) : (
        <>
          <table className="w-full text-sm mt-2">
            <thead>
              <tr className="border-b border-gray-200">
                <th className={`${th} text-left`}>After 3 days</th>
                <th className={`${th} text-right`}>Requests</th>
                <th className={`${th} text-right`}>Answered</th>
                <th className={`${th} text-right`}>Booked</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, g]) => (
                <tr key={label} className="border-b border-gray-100 last:border-0 tabular-nums text-gray-900">
                  <td className={`${pad} py-2`}>{label}</td>
                  <td className={`${pad} py-2 text-right`}>{g.requests}</td>
                  <td className={`${pad} py-2 text-right`}>{g.answered}<Share n={g.answered} of={g.requests} /></td>
                  <td className={`${pad} py-2 text-right`}>{g.booked}<Share n={g.booked} of={g.requests} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-500 mt-2">
            {data.byAgent.requests > 0 && `An AI agent prepared ${data.byAgent.requests} of these follow-ups: ${data.byAgent.answered} answered, ${data.byAgent.booked} booked. `}
            {waiting > 0 && `${waiting} went silent or got a follow-up less than 14 days ago, so the figures can rise. `}
            People often write again to the customers most likely to book, so part of the difference may come from that.
          </p>
        </>
      )}
    </section>
  )
}
