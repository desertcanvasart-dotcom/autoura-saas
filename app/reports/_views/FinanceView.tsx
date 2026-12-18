'use client'

// Reports > Finance: the money of the trips — what was sold, what came in,
// what customers still owe, what is owed to suppliers, and each booked
// trip's profit. Built from bookings (lib/reports/finance.ts); office costs
// are not part of it.

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, ChevronDown, Download } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney } from '@/lib/currency-totals'
import type { FinanceReport, Money } from '@/lib/reports/finance'
import { ROLE_LABELS, type CashOutRow, type HolderRole } from '@/lib/trip-cash'
import { Section, shortDay } from './parts'
import { useReport, type Report } from './useReport'

type Finance = FinanceReport & { range: string; from: string }

const RANGES = [{ key: 'ytd', label: 'This year' }, { key: '30d', label: 'Last 30 days' }, { key: '90d', label: 'Last 90 days' }, { key: '1y', label: 'Last 12 months' }]
const WINDOWS: Record<FinanceReport['goingOut'][number]['key'], string> = {
  past: 'Trip started or over', soon: 'Next 30 days', later: 'In 31 to 90 days', far: 'Later', undated: 'No date yet',
}
/** The same windows when they go by due date (supplier payment terms). */
const DUE_WINDOWS: typeof WINDOWS = {
  past: 'Overdue', soon: 'Due in the next 30 days', later: 'Due in 31 to 90 days', far: 'Due later', undated: 'No date yet',
}
const TYPES: Record<string, string> = {
  guide: 'Guide', driver: 'Driver', transport: 'Transport', hotel: 'Hotel', cruise: 'Cruise', flight: 'Flight',
  entrance: 'Entrance', restaurant: 'Restaurant', activity: 'Activity', other: 'Other',
}
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`

export default function FinanceView() {
  const [range, setRange] = useState('ytd')
  const report = useReport<Finance>('/api/reports/finance', range)
  const d = report.data
  const cur = d?.currency ?? ''
  // Whole units on the page; the bookings have the cents.
  const money = (n: number, c = cur) => formatMoney(Math.round(n), c).replace(/\.0+$/, '')
  const several = (list: Money[]) => list.map(m => money(m.amount, m.currency)).join(' + ')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-gray-900">Money</h1>
        <label className="text-sm text-gray-600 flex items-center gap-2">
          <span className="sr-only">Period</span>
          <select value={range} onChange={e => setRange(e.target.value)} className="rounded-lg border-gray-300 text-sm py-1.5">
            {RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
        </label>
      </div>

      {report.state === 'off' && <p className="text-sm text-gray-600">The finance figures are for managers and admins.</p>}
      {report.state === 'failed' && (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-red-700">
          The finance figures could not be loaded. <button type="button" onClick={report.retry} className="font-medium underline">Retry</button>
        </p>
      )}
      {report.state !== 'failed' && report.state !== 'off' && <>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Sold" report={report} value={f => money(f.sold.total)} note={f => <>{many(f.sold.trips, 'trip booked', 'trips booked')}{change(f.sold.total, f.sold.previous)}</>} />
        <Tile label="Received" report={report} value={f => money(f.received.total)} note={f => f.sold.total ? `${Math.round((f.received.total / f.sold.total) * 100)}% of what was sold` : many(f.received.payments, 'payment', 'payments')} />
        <Tile label="Customers still owe" report={report} value={f => money(f.owedByCustomers.total)}
          note={f => f.owedByCustomers.late ? <span className="text-red-700">{many(f.owedByCustomers.late, 'payment is', 'payments are')} late</span>
            : f.comingIn[0]?.due ? `next due ${shortDay(f.comingIn[0].due)}` : many(f.owedByCustomers.bookings, 'booking', 'bookings')} />
        <Tile label="You owe suppliers" report={report} value={f => (f.owedToSuppliers.byCurrency.length > 1 || f.owedToSuppliers.byCurrency[0]?.currency !== f.currency ? '≈ ' : '') + money(f.owedToSuppliers.approx)}
          note={f => several(f.owedToSuppliers.byCurrency) || 'Nothing owed'} />
      </div>

      {d && d.leftOut > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-sm text-amber-900">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <p>{many(d.leftOut, 'amount is', 'amounts are')} left out: no exchange rate to {cur} was found.</p>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Section id="coming-in" title="Coming in" note="What each booking still owes, by the date it is due." report={report}>
          {f => f.comingIn.length === 0 ? <p className="text-sm text-gray-500">Every booking is paid in full.</p> : (
            <ul className="divide-y divide-gray-100 text-sm">
              {f.comingIn.map(c => (
                <li key={c.bookingId} className="flex items-baseline justify-between gap-3 py-2">
                  <Link href={`/bookings/${c.bookingId}`} className="min-w-0 hover:underline">
                    <span className="block truncate text-gray-900">{c.name}</span>
                    <span className="block text-xs text-gray-500">{c.number} · {c.kind === 'deposit' ? 'deposit not paid' : 'balance'}</span>
                  </Link>
                  <span className={`text-right shrink-0 tabular-nums ${c.late ? 'text-red-700' : 'text-gray-900'}`}>
                    {money(c.original.amount, c.original.currency)}
                    <span className="block text-xs">{c.due ? (c.late ? `late since ${shortDay(c.due)}` : `due ${shortDay(c.due)}`) : 'no date'}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="going-out" title="Going out" note={report.data?.goingOutByDue ? "Supplier costs not paid yet, by when they are due (each supplier’s payment term), less part payments, in the supplier’s currency." : "Supplier costs not paid yet, by the date of the service, in the supplier’s currency."} report={report}>
          {f => f.goingOut.length === 0 ? <p className="text-sm text-gray-500">Nothing is owed to suppliers.</p> : (
            <>
              <ul className="divide-y divide-gray-100 text-sm">
                {f.goingOut.map(w => (
                  <li key={w.key} className="flex items-baseline justify-between gap-3 py-2">
                    <span className={f.goingOutByDue && w.key === 'past' ? 'text-red-700' : 'text-gray-900'}>{(f.goingOutByDue ? DUE_WINDOWS : WINDOWS)[w.key]}<span className="block text-xs text-gray-500">{many(w.lines, 'service', 'services')}</span></span>
                    <span className="text-right tabular-nums text-gray-900">{several(w.byCurrency)}</span>
                  </li>
                ))}
              </ul>
              <Fold title={`By supplier (${f.suppliers.filter(s => s.lines).length})`}>
                <ul className="divide-y divide-gray-100 text-sm">
                  {f.suppliers.filter(s => s.lines).map(s => (
                    <li key={s.name} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="min-w-0"><span className="block truncate text-gray-900">{s.name}</span>
                        <span className="block text-xs text-gray-500">{TYPES[s.type] ?? s.type}{s.next ? ` · ${f.goingOutByDue ? 'due' : 'next'} ${shortDay(s.next)}` : ''}</span></span>
                      <span className="text-right tabular-nums text-gray-900 shrink-0">{several(s.byCurrency)}</span>
                    </li>
                  ))}
                </ul>
              </Fold>
            </>
          )}
        </Section>
      </div>

      <Section id="trip-profit" title="Profit by trip" report={report}
        note="Trips booked in this period. Costs are what suppliers were paid, else their confirmed price, else the price in the quote."
        action={d && d.trips.length > 0 ? <button type="button" onClick={() => download(d)} className="inline-flex items-center gap-1 text-sm text-primary-700 hover:underline"><Download className="w-4 h-4" aria-hidden /> Download</button> : null}>
        {f => f.trips.length === 0 ? <p className="text-sm text-gray-500">Nothing was booked in this period.</p> : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="font-normal py-1.5 !px-1 sm:!px-2">Trip</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">Sold</th>
                  <th className="hidden sm:table-cell font-normal py-1.5 !px-1 sm:!px-2 text-right">Costs</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">Profit</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {f.trips.map(t => (
                  <tr key={t.bookingId}>
                    <td className="py-2 !px-1 sm:!px-2 max-w-[9rem] sm:max-w-none">
                      <Link href={t.itineraryId ? `/profit-loss/${t.itineraryId}` : `/bookings/${t.bookingId}`} className="hover:underline">
                        <span className="block truncate text-gray-900">{t.name}</span>
                        <span className="block text-xs text-gray-500">{t.number}{t.start ? ` · ${shortDay(t.start)}` : ''}</span>
                      </Link>
                    </td>
                    <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(t.sold)}</td>
                    <td className="hidden sm:table-cell py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(t.costs)}{t.estimated && <span className="block text-xs text-gray-500">estimate</span>}</td>
                    <td className={`py-2 !px-1 sm:!px-2 text-right tabular-nums ${t.profit < 0 ? 'text-red-700' : ''}`}>{money(t.profit)}{t.estimated && <span className="block sm:hidden text-xs text-gray-500">estimate</span>}</td>
                    <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{t.margin === null ? '—' : `${Math.round(t.margin)}%`}</td>
                  </tr>
                ))}
              </tbody>
              {f.trips.length > 1 && (() => {
                const sold = f.trips.reduce((s, t) => s + t.sold, 0)
                const profit = f.trips.reduce((s, t) => s + t.profit, 0)
                return (
                  <tfoot>
                    <tr className="border-t border-gray-200 font-semibold">
                      <td className="py-2 !px-1 sm:!px-2">Total</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(sold)}</td>
                      <td className="hidden sm:table-cell py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(sold - profit)}</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(profit)}</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{sold ? `${Math.round((profit / sold) * 100)}%` : '—'}</td>
                    </tr>
                  </tfoot>
                )
              })()}
            </table>
            {f.trips.some(t => t.unpriced) && (
              <p className="text-xs text-amber-800 mt-2">
                {many(f.trips.reduce((s, t) => s + t.unpriced, 0), 'supplier line has', 'supplier lines have')} no price yet, so those costs are too low.
              </p>
            )}
          </div>
        )}
      </Section>

      <Section id="in-out" title="Money in and out by month" note="Received from customers and paid to suppliers. Pale bars are what is still due." report={report}>
        {f => <InOut months={f.months} currency={f.currency} />}
      </Section>

      {d && (
        <div className="bg-white rounded-xl border border-gray-200 px-4 sm:px-5">
          <Fold title="Trip cash with guides and representatives" flat>
            <CashOut />
          </Fold>
          <Fold title="Guides, drivers and transport" flat>
            <TeamList suppliers={d.suppliers.filter(s => ['guide', 'driver', 'transport'].includes(s.type))} money={money} several={several} />
          </Fold>
          <Fold title="VAT on invoices" flat>
            {d.vat
              ? <p className="text-sm text-gray-700 pb-3">{money(d.vat.collected)} of VAT on {many(d.vat.invoices, 'invoice', 'invoices')} sent in this period.</p>
              : <p className="text-sm text-gray-500 pb-3">No invoice was sent in this period.</p>}
          </Fold>
        </div>
      )}
      </>}
    </div>
  )
}

function change(now: number, before: number | null): ReactNode {
  if (before === null || before <= 0) return null
  const p = Math.round(((now - before) / before) * 100)
  return <span className={p >= 0 ? 'text-green-700' : 'text-red-700'}> · {p >= 0 ? '+' : ''}{p}% on the period before</span>
}

function Tile<T>({ label, report, value, note }: { label: string; report: Report<T>; value: (d: T) => ReactNode; note: (d: T) => ReactNode }) {
  if (report.state === 'off') return null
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

function Fold({ title, flat, children }: { title: string; flat?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={flat ? 'border-b last:border-b-0 border-gray-100' : 'mt-2 border-t border-gray-100'}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-3 py-2.5 text-left text-sm text-gray-900">
        <span className={flat ? 'font-medium' : ''}>{title}</span>
        <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && children}
    </div>
  )
}

/** The cash still out on trips (migration 540): loads when the fold opens. */
function CashOut() {
  const [data, setData] = useState<{ rows: CashOutRow[]; totals: Array<{ currency: string; out: number; owed: number }> } | null | 'failed'>(null)
  useEffect(() => {
    let live = true
    fetch('/api/trip-cash', { cache: 'no-store' })
      .then(r => r.json().then(b => (r.ok && b?.success ? b.data : Promise.reject())))
      .then(d => { if (live) setData(d) }, () => { if (live) setData('failed') })
    return () => { live = false }
  }, [])
  const m = (n: number, c: string) => `${c} ${Math.round(n).toLocaleString('en-GB')}`
  if (data === null) return <p className="text-sm text-gray-500 pb-3" role="status">Loading…</p>
  if (data === 'failed') return <p className="text-sm text-red-700 pb-3">The trip cash could not be loaded.</p>
  if (!data.rows.length) return <p className="text-sm text-gray-500 pb-3">Nobody is carrying trip cash. Hand it over on a booking&apos;s Trip cash tab.</p>
  return (
    <div className="pb-2">
      <p className="text-sm text-gray-700 pb-2">
        {data.totals.map(t => `${m(t.out, t.currency)} out${t.owed ? `, ${m(t.owed, t.currency)} owed to them` : ''}`).join(' · ')}
      </p>
      <ul className="divide-y divide-gray-100 text-sm">
        {data.rows.map(r => (
          <li key={r.floatId}>
            <Link href={`/bookings/${r.bookingId}?tab=cash`} className="flex items-baseline justify-between gap-3 py-2 hover:bg-gray-50">
              <span className="min-w-0">
                <span className="block truncate text-gray-900">{r.name}</span>
                <span className="block text-xs text-gray-500">{ROLE_LABELS[r.role as HolderRole] ?? r.role} · {r.bookingNumber}{r.state === 'to_settle' ? ' · trip ended, to settle' : ''}</span>
              </span>
              <span className={`text-right tabular-nums shrink-0 ${r.left < 0 ? 'text-red-700' : 'text-gray-900'}`}>
                {r.left < 0 ? `${m(-r.left, r.currency)} owed to them` : `${m(r.left, r.currency)} left`}
                <span className="block text-xs text-gray-500">{m(r.spent, r.currency)} of {m(r.given, r.currency)} spent</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TeamList({ suppliers, money, several }: { suppliers: FinanceReport['suppliers']; money: (n: number) => string; several: (l: Money[]) => string }) {
  if (suppliers.length === 0) return <p className="text-sm text-gray-500 pb-3">No guide, driver or transport is on a booking.</p>
  return (
    <ul className="divide-y divide-gray-100 text-sm pb-2">
      {suppliers.map(s => (
        <li key={s.name} className="flex items-baseline justify-between gap-3 py-2">
          <span className="min-w-0"><span className="block truncate text-gray-900">{s.name}</span>
            <span className="block text-xs text-gray-500">{TYPES[s.type] ?? s.type}</span></span>
          <span className="text-right tabular-nums shrink-0">
            {s.lines ? <span className="text-gray-900">{several(s.byCurrency)} owed</span> : <span className="text-gray-500">Nothing owed</span>}
            {s.paid > 0 && <span className="block text-xs text-gray-500">{money(s.paid)} paid</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })

function InOut({ months, currency }: { months: FinanceReport['months']; currency: string }) {
  if (!months.some(m => m.in || m.out)) return <p className="text-sm text-gray-500">No money moved in these months.</p>
  const short = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n)
  const rows = months.map(m => ({ ...m, name: monthName(m.month) }))
  return (
    <div className="h-56 lg:h-64" role="img" aria-label={`Money in and out: ${rows.filter(m => m.in || m.out).map(m => `${m.name} in ${formatMoney(m.in, currency)}, out ${formatMoney(m.out, currency)}${m.expected ? ' (due)' : ''}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} />
          <YAxis width={52} tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={false} tickCount={4} tickFormatter={short} />
          <Tooltip cursor={{ fill: '#f3f4f6' }} formatter={(v, n) => [formatMoney(Number(v), currency), n]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="in" name="In" fill="#15803d" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {rows.map(m => <Cell key={m.month} fillOpacity={m.expected ? 0.35 : 1} />)}
          </Bar>
          <Bar dataKey="out" name="Out" fill="#c2410c" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {rows.map(m => <Cell key={m.month} fillOpacity={m.expected ? 0.35 : 1} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Profit by trip, what customers owe and what suppliers are owed, as one file for the accountant. */
function download(f: Finance) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows: unknown[][] = [
    ['Profit by trip', `from ${f.from}`, f.currency],
    ['Booking', 'Name', 'Start', 'Sold', 'Costs', 'Profit', 'Margin %', 'Costs estimated'],
    ...f.trips.map(t => [t.number, t.name, t.start, t.sold, t.costs, t.profit, t.margin ?? '', t.estimated ? 'yes' : 'no']),
    [],
    ['Customers still owe'],
    ['Booking', 'Name', 'Kind', 'Amount', 'Currency', 'Due'],
    ...f.comingIn.map(c => [c.number, c.name, c.kind, c.original.amount, c.original.currency, c.due]),
    [],
    ['Owed to suppliers'],
    ['Supplier', 'Type', 'Amount', 'Next service'],
    ...f.suppliers.filter(s => s.lines).map(s => [s.name, s.type, s.byCurrency.map(m => `${m.amount} ${m.currency}`).join(' + '), s.next]),
  ]
  const blob = new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `money-${f.from}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
