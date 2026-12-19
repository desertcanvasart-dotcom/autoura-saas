'use client'

// Reports > Analytics: the money, what needs somebody, and how a request
// becomes a booking. Each section reads its own report, so one that fails
// says so and the others still show.

import { useState, type ReactNode } from 'react'
import { AlertCircle } from 'lucide-react'
import { formatMoney } from '@/lib/currency-totals'
import type { AnalyticsSummary } from '@/lib/reports/analytics'
import { formatWait, type ReplySummary } from '@/lib/reports/reply-times'
import BookedChart from './BookedChart'
import FollowUps, { type Silent } from './FollowUps'
import PastClients from './PastClients'
import type { PastClientResults } from '@/lib/past-clients-results'
import NeedsAttention, { type ToDo } from './NeedsAttention'
import { BarRow, Section, shortDay } from './parts'
import ReplyTimes, { sourceLabel } from './ReplyTimes'
import SalesFunnel, { type Sales } from './SalesFunnel'
import { useReport, type Report } from './useReport'

interface Analytics extends AnalyticsSummary {
  currency: { reporting_currency: string; fx: { live: number }; complete: boolean; excluded_trips: number; fx_history_available: boolean }
}

const RANGES = [{ key: '7d', label: 'Last 7 days' }, { key: '30d', label: 'Last 30 days' }, { key: '90d', label: 'Last 90 days' }, { key: '1y', label: 'Last year' }]
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`

function Tile<T>({ label, report, value, note }: { label: string; report: Report<T>; value: (d: T) => ReactNode; note: (d: T) => ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 min-w-0">
      <p className="text-sm text-gray-600">{label}</p>
      {report.data ? (
        <>
          <p className="text-2xl font-semibold text-gray-900 tabular-nums mt-1 break-words">{value(report.data)}</p>
          <p className="text-xs text-gray-500 mt-1">{note(report.data)}</p>
        </>
      ) : report.state === 'failed'
        ? <p className="text-sm text-red-700 mt-1">Could not be loaded. <button type="button" onClick={report.retry} className="font-medium underline">Retry</button></p>
        : <p className="text-2xl text-gray-400 mt-1" role="status" aria-label="Loading">…</p>}
    </div>
  )
}

function Exactness({ c }: { c: Analytics['currency'] }) {
  if (c.complete && c.fx.live === 0) return null
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-sm text-amber-900">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
      <p>
        {c.fx.live > 0 && `${many(c.fx.live, 'trip was', 'trips were')} converted to ${c.reporting_currency} at today’s exchange rate: no rate was on file for the day of booking. `}
        {c.fx.live > 0 && !c.fx_history_available && 'Rate history starts building from the next exchange-rate refresh. '}
        {c.excluded_trips > 0 && `${many(c.excluded_trips, 'trip is', 'trips are')} left out of the money: no exchange rate is available.`}
      </p>
    </div>
  )
}

export default function AnalyticsView() {
  const [range, setRange] = useState('30d')
  const main = useReport<Analytics>('/api/analytics', range)
  const replies = useReport<ReplySummary>('/api/analytics/reply-times', range)
  const sales = useReport<Sales>('/api/analytics/sales', range)
  const silent = useReport<Silent>('/api/analytics/follow-ups', range)
  const past = useReport<PastClientResults>('/api/analytics/past-clients', range)

  const cur = main.data?.currency.reporting_currency ?? ''
  // Whole units: headline figures. Cents are on the trip.
  const money = (n: number) => formatMoney(Math.round(n), cur).replace(/\.0+$/, '')
  const bookedRequests = sales.data?.steps.find(s => s.step === 'booked')?.count ?? 0

  const todo: ToDo[] = []
  if (replies.data?.total.unanswered) {
    const n = replies.data.total.unanswered
    todo.push({ key: 'unanswered', text: `${many(n, 'new lead has', 'new leads have')} no answer yet`, more: n - replies.data.waiting.length,
      people: replies.data.waiting.map(w => ({ id: w.clientId, name: w.name, note: `${sourceLabel(w.source)} · ${shortDay(w.askedAt)}`, href: `/clients/${w.clientId}` })) })
  }
  if (silent.data?.toWrite.length) {
    todo.push({ key: 'silent', text: `${many(silent.data.toWrite.length, 'customer went', 'customers went')} silent and nobody wrote again`, more: 0,
      people: silent.data.toWrite.map((w, i) => ({ id: `${w.clientId}-${i}`, name: w.name, note: `Silent since ${shortDay(w.silentSince)}`, href: `/clients/${w.clientId}` })) })
  }
  if (main.data?.quotesWaiting.length) {
    todo.push({ key: 'quotes', text: `${many(main.data.quotesWaiting.length, 'quote is', 'quotes are')} waiting for the customer`, more: 0,
      people: main.data.quotesWaiting.map(q => ({ id: q.id, name: q.name, note: `Started ${shortDay(q.startedAt)}`, href: `/itineraries/${q.id}` })) })
  }

  return (
    <div className="p-4 lg:p-6 space-y-4 max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>
        <select aria-label="Period" value={range} onChange={e => setRange(e.target.value)}
          className="!w-auto px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white">
          {RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
      </div>

      {main.data && <Exactness c={main.data.currency} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Booked" report={main} value={d => money(d.booked.total)}
          note={d => d.booked.trips === 0 ? 'No trips booked yet'
            : `${d.booked.trips === 1 ? '1 trip' : `${d.booked.trips} trips, ${money(d.booked.average)} on average`}${d.booked.previous ? ` · ${money(d.booked.previous)} the period before` : ''}`} />
        {sales.state === 'off'
          ? <Tile label="New leads" report={replies} value={d => d.total.leads} note={d => `${d.total.answered} answered`} />
          : <Tile label="New requests" report={sales} value={d => d.steps[0].count} note={() => `${bookedRequests} booked so far`} />}
        <Tile label="Quotes waiting" report={main} value={d => d.quotesWaiting.length} note={() => 'Sent, no answer yet'} />
        <Tile label="Answered in 2 hours" report={replies} value={d => (d.total.fastPercent == null ? '—' : `${d.total.fastPercent}%`)}
          note={d => (d.total.medianMinutes == null ? 'No replies yet' : `Typical reply ${formatWait(d.total.medianMinutes)}`)} />
      </div>

      <NeedsAttention items={todo} loading={[main, replies, silent].some(r => r.state === 'loading')} failed={[main, replies, silent].some(r => r.state === 'failed')} />

      <div className="grid gap-4 lg:grid-cols-2">
        <SalesFunnel report={sales} />
        <Section id="booked-weeks" title="Booked per week" report={main} note="Confirmed and completed trips, in the week they were booked.">
          {d => <BookedChart weeks={d.weeks} currency={cur} />}
        </Section>
        <ReplyTimes report={replies} />
        <FollowUps report={silent} />
        <div className="lg:col-span-2"><PastClients report={past} /></div>
        <div className="lg:col-span-2">
        <Section id="cities" title="Most requested cities" report={main} note="Trips started in this period that visit each city.">
          {d => d.cities.length === 0 ? <p className="text-sm text-gray-500">No trips with cities in this period.</p> : (
            <ul className="grid gap-x-10 lg:grid-cols-2">{d.cities.map(c => <BarRow key={c.city} label={c.city} value={c.trips} of={d.cities[0].trips} figure={many(c.trips, 'trip', 'trips')} />)}</ul>
          )}
        </Section>
        </div>
      </div>
    </div>
  )
}
