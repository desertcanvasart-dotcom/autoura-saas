'use client'

// Reports > Finance: the money of the trips — what was sold, what came in,
// what customers still owe, what is owed to suppliers, and each booked
// trip's profit. Built from bookings (lib/reports/finance.ts); office costs
// are not part of it.

import { useReportWords } from '@/components/reports/useReportWords'
import { msg } from '@/lib/i18n/core'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AlertCircle, ChevronDown, Download } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { FinanceReport, Money } from '@/lib/reports/finance'
import { ROLE_LABELS, type CashOutRow, type HolderRole } from '@/lib/trip-cash'
import { Section } from './parts'
import { useReport, type Report } from './useReport'

type Finance = FinanceReport & { range: string; from: string }

const RANGES = [{ key: 'ytd', label: msg('This year') }, { key: '30d', label: msg('Last 30 days') }, { key: '90d', label: msg('Last 90 days') }, { key: '1y', label: msg('Last 12 months') }]
const WINDOWS: Record<FinanceReport['goingOut'][number]['key'], string> = {
  past: msg('Trip started or over'), soon: msg('Next 30 days'), later: msg('In 31 to 90 days'), far: msg('Later'), undated: msg('No date yet'),
}
/** The same windows when they go by due date (supplier payment terms). */
const DUE_WINDOWS: typeof WINDOWS = {
  past: msg('Overdue'), soon: msg('Due in the next 30 days'), later: msg('Due in 31 to 90 days'), far: msg('Due later'), undated: msg('No date yet'),
}
const TYPES: Record<string, string> = {
  guide: msg('Guide'), driver: msg('Driver'), transport: msg('Transport'), hotel: msg('Hotel'), cruise: msg('Cruise'), flight: msg('Flight'),
  entrance: msg('Entrance'), restaurant: msg('Restaurant'), activity: msg('Activity'), other: msg('Other'),
}

export default function FinanceView() {
  const { t, tn, whole, pct, shortDay } = useReportWords()
  const [range, setRange] = useState('ytd')
  const report = useReport<Finance>('/api/reports/finance', range)
  const d = report.data
  const cur = d?.currency ?? ''
  // Whole units on the page; the bookings have the cents.
  const money = (n: number, c = cur) => whole(n, c)
  const several = (list: Money[]) => list.map(m => money(m.amount, m.currency)).join(' + ')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-gray-900">{t('Money')}</h1>
        <label className="text-sm text-gray-600 flex items-center gap-2">
          <span className="sr-only">{t('Period')}</span>
          <select value={range} onChange={e => setRange(e.target.value)} className="rounded-lg border-gray-300 text-sm py-1.5">
            {RANGES.map(r => <option key={r.key} value={r.key}>{t(r.label)}</option>)}
          </select>
        </label>
      </div>

      {report.state === 'off' && <p className="text-sm text-gray-600">{t('The finance figures are for managers and admins.')}</p>}
      {report.state === 'failed' && (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-red-700">
          {t('The finance figures could not be loaded.')} <button type="button" onClick={report.retry} className="font-medium underline">{t('Retry')}</button>
        </p>
      )}
      {report.state !== 'failed' && report.state !== 'off' && <>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label={t('Sold')} report={report} value={f => money(f.sold.total)} note={f => <>{tn(f.sold.trips, { one: '{count} trip booked', other: '{count} trips booked' })}<Change now={f.sold.total} before={f.sold.previous} /></>} />
        <Tile label={t('Received')} report={report} value={f => money(f.received.total)} note={f => f.sold.total ? t('{percent} of what was sold', { percent: pct(Math.round((f.received.total / f.sold.total) * 100)) }) : tn(f.received.payments, { one: '{count} payment', other: '{count} payments' })} />
        <Tile label={t('Customers still owe')} report={report} value={f => money(f.owedByCustomers.total)}
          note={f => f.owedByCustomers.late ? <span className="text-red-700">{tn(f.owedByCustomers.late, { one: '{count} payment is late', other: '{count} payments are late' })}</span>
            : f.comingIn[0]?.due ? t('next due {date}', { date: shortDay(f.comingIn[0].due) }) : tn(f.owedByCustomers.bookings, { one: '{count} booking', other: '{count} bookings' })} />
        <Tile label={t('You owe suppliers')} report={report} value={f => (f.owedToSuppliers.byCurrency.length > 1 || f.owedToSuppliers.byCurrency[0]?.currency !== f.currency ? '≈ ' : '') + money(f.owedToSuppliers.approx)}
          note={f => several(f.owedToSuppliers.byCurrency) || t('Nothing owed')} />
      </div>

      {d && d.leftOut > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2 text-sm text-amber-900">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden />
          <p>{tn(d.leftOut, { one: '{count} amount is left out: no exchange rate to {currency} was found.', other: '{count} amounts are left out: no exchange rate to {currency} was found.' }, { currency: cur })}</p>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <Section id="coming-in" title={t('Coming in')} note={t('What each booking still owes, by the date it is due.')} report={report}>
          {f => f.comingIn.length === 0 ? <p className="text-sm text-gray-500">{t('Every booking is paid in full.')}</p> : (
            <ul className="divide-y divide-gray-100 text-sm">
              {f.comingIn.map(c => (
                <li key={c.bookingId} className="flex items-baseline justify-between gap-3 py-2">
                  <Link href={`/bookings/${c.bookingId}`} className="min-w-0 hover:underline">
                    <span className="block truncate text-gray-900">{c.name}</span>
                    <span className="block text-xs text-gray-500">{c.number} · {c.kind === 'deposit' ? t('deposit not paid') : t('balance')}</span>
                  </Link>
                  <span className={`text-right shrink-0 tabular-nums ${c.late ? 'text-red-700' : 'text-gray-900'}`}>
                    {money(c.original.amount, c.original.currency)}
                    <span className="block text-xs">{c.due ? (c.late ? t('late since {date}', { date: shortDay(c.due) }) : t('due {date}', { date: shortDay(c.due) })) : t('no date')}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="going-out" title={t('Going out')} note={report.data?.goingOutByDue ? t('Supplier costs not paid yet, by when they are due (each supplier’s payment term), less part payments, in the supplier’s currency.') : t('Supplier costs not paid yet, by the date of the service, in the supplier’s currency.')} report={report}>
          {f => f.goingOut.length === 0 ? <p className="text-sm text-gray-500">{t('Nothing is owed to suppliers.')}</p> : (
            <>
              <ul className="divide-y divide-gray-100 text-sm">
                {f.goingOut.map(w => (
                  <li key={w.key} className="flex items-baseline justify-between gap-3 py-2">
                    <span className={f.goingOutByDue && w.key === 'past' ? 'text-red-700' : 'text-gray-900'}>{t((f.goingOutByDue ? DUE_WINDOWS : WINDOWS)[w.key], undefined, 'payables')}<span className="block text-xs text-gray-500">{tn(w.lines, { one: '{count} service', other: '{count} services' })}</span></span>
                    <span className="text-right tabular-nums text-gray-900">{several(w.byCurrency)}</span>
                  </li>
                ))}
              </ul>
              <Fold title={`${t('By supplier')} (${f.suppliers.filter(s => s.lines).length})`}>
                <ul className="divide-y divide-gray-100 text-sm">
                  {f.suppliers.filter(s => s.lines).map(s => (
                    <li key={s.name} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="min-w-0"><span className="block truncate text-gray-900">{s.name}</span>
                        <span className="block text-xs text-gray-500">{t(TYPES[s.type] ?? s.type)}{s.next ? ` · ${f.goingOutByDue ? t('due {date}', { date: shortDay(s.next) }) : t('next {date}', { date: shortDay(s.next) })}` : ''}</span></span>
                      <span className="text-right tabular-nums text-gray-900 shrink-0">{several(s.byCurrency)}</span>
                    </li>
                  ))}
                </ul>
              </Fold>
            </>
          )}
        </Section>
      </div>

      <Section id="trip-profit" title={t('Profit by trip')} report={report}
        note={t('Trips booked in this period. Costs are what suppliers were paid, else their confirmed price, else the price in the quote.')}
        action={d && d.trips.length > 0 ? <button type="button" onClick={() => download(d)} className="inline-flex items-center gap-1 text-sm text-primary-700 hover:underline"><Download className="w-4 h-4" aria-hidden /> {t('Download')}</button> : null}>
        {f => f.trips.length === 0 ? <p className="text-sm text-gray-500">{t('Nothing was booked in this period.')}</p> : (
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="font-normal py-1.5 !px-1 sm:!px-2">{t('Trip')}</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">{t('Sold')}</th>
                  <th className="hidden sm:table-cell font-normal py-1.5 !px-1 sm:!px-2 text-right">{t('Costs')}</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">{t('Profit')}</th>
                  <th className="font-normal py-1.5 !px-1 sm:!px-2 text-right">{t('Margin')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {f.trips.map(trip => (
                  <tr key={trip.bookingId}>
                    <td className="py-2 !px-1 sm:!px-2 max-w-[9rem] sm:max-w-none">
                      <Link href={trip.itineraryId ? `/profit-loss/${trip.itineraryId}` : `/bookings/${trip.bookingId}`} className="hover:underline">
                        <span className="block truncate text-gray-900">{trip.name}</span>
                        <span className="block text-xs text-gray-500">{trip.number}{trip.start ? ` · ${shortDay(trip.start)}` : ''}</span>
                      </Link>
                    </td>
                    <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(trip.sold)}</td>
                    <td className="hidden sm:table-cell py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(trip.costs)}{trip.estimated && <span className="block text-xs text-gray-500">{t('estimate')}</span>}</td>
                    <td className={`py-2 !px-1 sm:!px-2 text-right tabular-nums ${trip.profit < 0 ? 'text-red-700' : ''}`}>{money(trip.profit)}{trip.estimated && <span className="block sm:hidden text-xs text-gray-500">{t('estimate')}</span>}</td>
                    <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{trip.margin === null ? '—' : pct(Math.round(trip.margin))}</td>
                  </tr>
                ))}
              </tbody>
              {f.trips.length > 1 && (() => {
                const sold = f.trips.reduce((s, trip) => s + trip.sold, 0)
                const profit = f.trips.reduce((s, trip) => s + trip.profit, 0)
                return (
                  <tfoot>
                    <tr className="border-t border-gray-200 font-semibold">
                      <td className="py-2 !px-1 sm:!px-2">{t('Total')}</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(sold)}</td>
                      <td className="hidden sm:table-cell py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(sold - profit)}</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{money(profit)}</td>
                      <td className="py-2 !px-1 sm:!px-2 text-right tabular-nums">{sold ? pct(Math.round((profit / sold) * 100)) : '—'}</td>
                    </tr>
                  </tfoot>
                )
              })()}
            </table>
            {f.trips.some(trip => trip.unpriced) && (
              <p className="text-xs text-amber-800 mt-2">
                {tn(f.trips.reduce((s, trip) => s + trip.unpriced, 0), { one: '{count} supplier line has no price yet, so those costs are too low.', other: '{count} supplier lines have no price yet, so those costs are too low.' })}
              </p>
            )}
          </div>
        )}
      </Section>

      <Section id="in-out" title={t('Money in and out by month')} note={t('Received from customers and paid to suppliers. Pale bars are what is still due.')} report={report}>
        {f => <InOut months={f.months} currency={f.currency} />}
      </Section>

      {d && (
        <div className="bg-white rounded-xl border border-gray-200 px-4 sm:px-5">
          <Fold title={t('Trip cash with guides and representatives')} flat>
            <CashOut />
          </Fold>
          <Fold title={t('Guides, drivers and transport')} flat>
            <TeamList suppliers={d.suppliers.filter(s => ['guide', 'driver', 'transport'].includes(s.type))} money={money} several={several} />
          </Fold>
          <Fold title={t('VAT on invoices')} flat>
            {d.vat
              ? <p className="text-sm text-gray-700 pb-3">{tn(d.vat.invoices, { one: '{amount} of VAT on {count} invoice sent in this period.', other: '{amount} of VAT on {count} invoices sent in this period.' }, { amount: money(d.vat.collected) })}</p>
              : <p className="text-sm text-gray-500 pb-3">{t('No invoice was sent in this period.')}</p>}
          </Fold>
        </div>
      )}
      </>}
    </div>
  )
}

function Change({ now, before }: { now: number; before: number | null }) {
  const { t, pct } = useReportWords()
  if (before === null || before <= 0) return null
  const p = Math.round(((now - before) / before) * 100)
  return <span className={p >= 0 ? 'text-green-700' : 'text-red-700'}> · {t('{percent} on the period before', { percent: `${p >= 0 ? '+' : ''}${pct(p)}` })}</span>
}

function Tile<T>({ label, report, value, note }: { label: string; report: Report<T>; value: (d: T) => ReactNode; note: (d: T) => ReactNode }) {
  const { t } = useReportWords()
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
        ? <p className="text-sm text-red-700 mt-1">{t('Could not be loaded.')} <button type="button" onClick={report.retry} className="font-medium underline">{t('Retry')}</button></p>
        : <p className="text-2xl text-gray-400 mt-1" role="status" aria-label={t('Loading')}>…</p>}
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
  const { t, cash: m } = useReportWords()
  const [data, setData] = useState<{ rows: CashOutRow[]; totals: Array<{ currency: string; out: number; owed: number }> } | null | 'failed'>(null)
  useEffect(() => {
    let live = true
    fetch('/api/trip-cash', { cache: 'no-store' })
      .then(r => r.json().then(b => (r.ok && b?.success ? b.data : Promise.reject())))
      .then(d => { if (live) setData(d) }, () => { if (live) setData('failed') })
    return () => { live = false }
  }, [])
  if (data === null) return <p className="text-sm text-gray-500 pb-3" role="status">{t('Loading…')}</p>
  if (data === 'failed') return <p className="text-sm text-red-700 pb-3">{t('The trip cash could not be loaded.')}</p>
  if (!data.rows.length) return <p className="text-sm text-gray-500 pb-3">{t("Nobody is carrying trip cash. Hand it over on a booking's Trip cash tab.")}</p>
  return (
    <div className="pb-2">
      <p className="text-sm text-gray-700 pb-2">
        {data.totals.map(c => [t('{amount} out', { amount: m(c.out, c.currency) }), ...(c.owed ? [t('{amount} owed to them', { amount: m(c.owed, c.currency) })] : [])].join(', ')).join(' · ')}
      </p>
      <ul className="divide-y divide-gray-100 text-sm">
        {data.rows.map(r => (
          <li key={r.floatId}>
            <Link href={`/bookings/${r.bookingId}?tab=cash`} className="flex items-baseline justify-between gap-3 py-2 hover:bg-gray-50">
              <span className="min-w-0">
                <span className="block truncate text-gray-900">{r.name}</span>
                <span className="block text-xs text-gray-500">{t(ROLE_LABELS[r.role as HolderRole] ?? r.role)} · {r.bookingNumber}{r.state === 'to_settle' ? ` · ${t('trip ended, to settle')}` : ''}</span>
              </span>
              <span className={`text-right tabular-nums shrink-0 ${r.left < 0 ? 'text-red-700' : 'text-gray-900'}`}>
                {r.left < 0 ? t('{amount} owed to them', { amount: m(-r.left, r.currency) }) : t('{amount} left', { amount: m(r.left, r.currency) })}
                <span className="block text-xs text-gray-500">{t('{spent} of {given} spent', { spent: m(r.spent, r.currency), given: m(r.given, r.currency) })}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TeamList({ suppliers, money, several }: { suppliers: FinanceReport['suppliers']; money: (n: number) => string; several: (l: Money[]) => string }) {
  const { t } = useReportWords()
  if (suppliers.length === 0) return <p className="text-sm text-gray-500 pb-3">{t('No guide, driver or transport is on a booking.')}</p>
  return (
    <ul className="divide-y divide-gray-100 text-sm pb-2">
      {suppliers.map(s => (
        <li key={s.name} className="flex items-baseline justify-between gap-3 py-2">
          <span className="min-w-0"><span className="block truncate text-gray-900">{s.name}</span>
            <span className="block text-xs text-gray-500">{t(TYPES[s.type] ?? s.type)}</span></span>
          <span className="text-right tabular-nums shrink-0">
            {s.lines ? <span className="text-gray-900">{t('{amount} owed', { amount: several(s.byCurrency) })}</span> : <span className="text-gray-500">{t('Nothing owed')}</span>}
            {s.paid > 0 && <span className="block text-xs text-gray-500">{t('{amount} paid', { amount: money(s.paid) })}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}

function InOut({ months, currency }: { months: FinanceReport['months']; currency: string }) {
  const { t, language, date, money, short } = useReportWords()
  if (!months.some(m => m.in || m.out)) return <p className="text-sm text-gray-500">{t('No money moved in these months.')}</p>
  const rows = months.map(m => ({ ...m, name: date(`${m.month}-01`, { month: 'short' }) }))
  return (
    <div className="h-56 lg:h-64" role="img" aria-label={`${t('Money in and out')}: ${rows.filter(m => m.in || m.out).map(m => `${m.name} ${t('in {amount}', { amount: money(m.in, currency) })}, ${t('out {amount}', { amount: money(m.out, currency) })}${m.expected ? ` ${t('(due)')}` : ''}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={{ stroke: '#d1d5db' }} />
          <YAxis width={language === 'en' ? 52 : 68} tick={{ fontSize: 12, fill: '#6b7280' }} tickLine={false} axisLine={false} tickCount={4} tickFormatter={n => short(n, currency)} />
          <Tooltip cursor={{ fill: '#f3f4f6' }} formatter={(v, n) => [money(Number(v), currency), n]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="in" name={t('In', undefined, 'money')} fill="#15803d" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            {rows.map(m => <Cell key={m.month} fillOpacity={m.expected ? 0.35 : 1} />)}
          </Bar>
          <Bar dataKey="out" name={t('Out', undefined, 'money')} fill="#c2410c" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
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
