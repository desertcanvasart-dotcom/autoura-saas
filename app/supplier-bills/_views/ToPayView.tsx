'use client'

// ============================================
// Supplier bills › To pay (docs/plans/SUPPLIER-PAYMENTS.md)
// ============================================
// What is owed to each supplier and by when, from the bookings' supplier
// lines and each supplier's payment term. Mark paid records a payment (one
// line or several of one supplier, part payments, an optional proof); the
// trip's cost follows. Nothing is paid by Autoura.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  AlertTriangle, BedDouble, Bus, ChevronDown, ChevronLeft, ChevronRight, Copy, FileText, Loader2, Package, Paperclip, Pencil, Plane, Printer,
  Search, Ship, Sparkles, Ticket, Undo2, UserRound, Utensils, X, type LucideIcon,
} from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { showToast } from '@/app/contexts/ToastContext'
import {
  PAY_METHODS, PAY_RULES, PAY_TYPES, payTypeOf,
  type PayTerm, type PayType, type ToPayLine, type ToPaySupplier,
} from '@/lib/supplier-payments'
import { todayLocal } from '@/lib/today'
import { msg } from '@/lib/i18n/core'
import { shiftMonth, type Statement } from '@/lib/supplier-statement'
import { BUCKETS, BUCKET_LABEL, bucketCounts, inBucket, oldOwed, sumMoney, type Bucket } from '@/lib/supplier-payments-view'
import { useSupplierBillWords } from '../useSupplierBillWords'

type Money = Array<{ currency: string; amount: number }>
interface Payment {
  id: string; supplier_name: string; currency: string; amount: number | string; paid_on: string; method: string
  reference: string | null; note: string | null; proof_path: string | null; supplier_payment_lines: Array<{ line_id: string; amount: number }>
}
interface Data {
  today: string
  suppliers: ToPaySupplier[]
  totals: Record<'overdue' | 'week' | 'month' | 'later', Money>
  noPrice: number
  payments: Payment[]
}

const RULE_LABEL: Record<PayTerm['rule'], string> = {
  before: msg('Days before the service'), on_day: msg('On the day'), after: msg('Days after the service'), monthly: msg('Monthly, by day'), when_booked: msg('When confirmed'),
}

async function call(url: string, init: RequestInit): Promise<{ ok: boolean; error?: string; warning?: string }> {
  try {
    const res = await fetch(url, init)
    const body = await res.json().catch(() => ({}))
    return res.ok && body?.success ? { ok: true, warning: body.warning } : { ok: false, error: body?.error || msg('It did not work. Try again.') }
  } catch {
    return { ok: false, error: msg('No connection. Try again.') }
  }
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export default function ToPayView() {
  const { t, tn, cash, several } = useSupplierBillWords()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState<'error' | 'off' | null>(null)
  const [bucket, setBucket] = useState<Bucket | null>(null)
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  const [statementFor, setStatementFor] = useState<{ key: string; name: string } | null>(null)
  const [paying, setPaying] = useState<{ supplier: ToPaySupplier; lines: ToPayLine[] } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/supplier-payments?paid=1', { cache: 'no-store' })
      if (res.status === 403) { setFailed('off'); return }
      const body = await res.json().catch(() => ({}))
      if (!res.ok || !body?.success) throw new Error()
      setData(body.data)
      setFailed(null)
    } catch {
      setFailed('error')
    }
  }, [])
  useEffect(() => { void load() }, [load])

  if (failed === 'off') return <p className="text-sm text-gray-600">{t('What is owed to suppliers is for managers and admins.')}</p>
  if (failed === 'error') {
    return (
      <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-red-700">
        {t('What is owed to suppliers could not be loaded.')} <button type="button" onClick={() => void load()} className="font-medium underline">{t('Retry')}</button>
      </p>
    )
  }
  if (!data) return <p className="flex items-center gap-2 text-sm text-gray-500 p-2" role="status"><Loader2 className="w-4 h-4 animate-spin" />{t('Loading…')}</p>

  const q = query.trim().toLowerCase()
  const matches = (s: ToPaySupplier) => !q || s.name.toLowerCase().includes(q)
    || s.lines.some(l => [l.bookingNumber, l.tripName, l.service].some(v => (v ?? '').toLowerCase().includes(q)))
  // Paid lines come too, for statements; the list shows what is still owed.
  const owing = data.suppliers.filter(s => s.state !== 'paid').map(s => ({ ...s, lines: s.lines.filter(l => l.state !== 'paid') }))
  const named = data.suppliers.filter(s => s.chosen).sort((a, z) => a.name.localeCompare(z.name))
  const counts = bucketCounts(owing)
  const inView = owing.filter(matches).map(s => inBucket(s, bucket)).filter((s): s is ToPaySupplier => !!s)
  const shown = inView.filter(s => s.chosen)
  const unchosen = inView.filter(s => !s.chosen)
  const old = oldOwed(owing, data.today)

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" role="group" aria-label={t('Show what is due')}>
        {BUCKETS.map(k => {
          const on = bucket === k
          const total = data.totals[k]
          const late = k === 'overdue' && total.length > 0
          return (
            <button key={k} type="button" onClick={() => setBucket(on ? null : k)} aria-pressed={on}
              className={`rounded-xl border px-4 py-3 min-w-0 text-left transition ${late ? 'bg-red-50/70 border-red-200 hover:border-red-300' : 'bg-white border-gray-200 hover:border-gray-300'} ${on ? `ring-2 ring-offset-2 ring-offset-gray-50 ${late ? 'ring-red-500' : 'ring-gray-800'}` : bucket ? 'opacity-60 hover:opacity-100' : ''}`}>
              <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className={`text-xs font-medium uppercase tracking-wide whitespace-nowrap ${late ? 'text-red-700' : 'text-gray-500'}`}>{t(BUCKET_LABEL[k], undefined, 'amount')}</span>
                {counts[k] > 0 && <span className="text-xs text-gray-500 whitespace-nowrap">{tn(counts[k], { one: '{count} supplier', other: '{count} suppliers' })}</span>}
              </span>
              <Amounts list={total} className={`mt-1 text-base font-semibold ${late ? 'text-red-700' : 'text-gray-900'}`} empty={<span className="text-gray-300">—</span>} />
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-gray-600 mr-auto" role="status">
          {bucket
            ? <>{t('Showing only: {what}.', { what: t(BUCKET_LABEL[bucket], undefined, 'amount').toLowerCase() })} <button type="button" onClick={() => setBucket(null)} className="underline">{t('Show all')}</button></>
            : t('Everything still owed. Click a box above to see only that.')}
        </p>
        {named.length > 0 && (
          <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
            <FileText className="w-4 h-4" aria-hidden />{t('Statement')}
          </button>
        )}
        <div className="relative flex-1 min-w-[12rem] sm:flex-none sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" aria-hidden />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('Supplier, booking or service')} aria-label={t('Search')}
            className="w-full rounded-lg border border-gray-300 bg-white py-1.5 pl-8 pr-2 text-sm" />
        </div>
      </div>

      {/* One place, so its Undo survives the list changing under it. */}
      <SettleOld today={data.today} reload={load} old={old} />

      {unchosen.length > 0 && <Unassigned groups={unchosen} reload={load} today={data.today} onPay={(s, lines) => setPaying({ supplier: s, lines })} />}

      {shown.length === 0 ? (
        <p className="bg-white rounded-xl border border-gray-200 p-4 text-sm text-gray-600">
          {owing.length ? (unchosen.length ? t('Nothing else in this view.') : t('Nothing in this view.')) : t('Nothing is owed to suppliers. Supplier lines appear here once a booking has them.')}
        </p>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_15rem_10rem] gap-4 border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-gray-500">
            <span>{t('Supplier')}</span><span>{t('Next due')}</span><span className="text-right">{t('Left to pay')}</span>
          </div>
          <ul className="divide-y divide-gray-100">
            {shown.map(s => (
              <SupplierRow key={s.key} s={s} reload={load} today={data.today} startOpen={!!q && shown.length <= 3}
                onPay={lines => setPaying({ supplier: s, lines })} />
            ))}
          </ul>
        </div>
      )}
      {data.noPrice > 0 && <p className="text-xs text-gray-500">{tn(data.noPrice, { one: '{count} line has no price yet and is not counted.', other: '{count} lines have no price yet and are not counted.' })}</p>}

      <div className="space-y-2 pt-2">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{t('Records and settings')}</p>
        <Payments payments={data.payments} reload={load} />
        <CompanyTerms />
      </div>

      {picking && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={t('Statement for a supplier')}>
          <div className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl bg-white p-5 space-y-3">
            <h2 className="text-base font-semibold text-gray-900">{t('Statement for a month')}</h2>
            <label className="block text-sm text-gray-700">{t('Supplier')}
              <select defaultValue="" onChange={e => { const g = named.find(n => n.key === e.target.value); if (g) { setStatementFor({ key: g.key, name: g.name }); setPicking(false) } }}
                className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
                <option value="" disabled>{t('Choose…')}</option>
                {named.map(n => <option key={n.key} value={n.key}>{n.name}</option>)}
              </select>
            </label>
            <div className="flex justify-end"><button type="button" onClick={() => setPicking(false)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button></div>
          </div>
        </div>
      )}
      {statementFor && <StatementDialog supplierKey={statementFor.key} name={statementFor.name} onClose={() => setStatementFor(null)} />}
      {paying && <PayDialog supplier={paying.supplier} lines={paying.lines} onClose={() => setPaying(null)} onDone={() => { setPaying(null); void load() }} />}
    </div>
  )
}

/** Amounts, one currency per line. */
function Amounts({ list, className = '', empty = '—' }: { list: Money; className?: string; empty?: ReactNode }) {
  const { cash } = useSupplierBillWords()
  if (!list.length) return <span className={`block ${className}`}>{empty}</span>
  return <span className={`block tabular-nums ${className}`}>{list.map(m => <span key={m.currency} className="block whitespace-nowrap">{cash(m.amount, m.currency)}</span>)}</span>
}

const TYPE_ICON: Record<PayType, LucideIcon> = {
  hotel: BedDouble, cruise: Ship, guide: UserRound, transport: Bus, restaurant: Utensils,
  activity: Sparkles, entrance: Ticket, flight: Plane, other: Package,
}
function TypeIcon({ type, className = '' }: { type: string; className?: string }) {
  const { payType } = useSupplierBillWords()
  const Icon = TYPE_ICON[payTypeOf(type)]
  return <span title={payType(type)} className={`inline-flex shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-500 w-7 h-7 ${className}`}><Icon className="w-4 h-4" aria-hidden /></span>
}

/** Lines whose supplier is not chosen yet: a to-do, not a supplier. */
function Unassigned({ groups, reload, today, onPay }: { groups: ToPaySupplier[]; reload: () => Promise<void>; today: string; onPay: (s: ToPaySupplier, lines: ToPayLine[]) => void }) {
  const { t, tn, several, payType, language } = useSupplierBillWords()
  const [open, setOpen] = useState(false)
  const n = groups.reduce((sum, g) => sum + g.lines.length, 0)
  const total = sumMoney(groups.flatMap(g => g.lines))
  const kind = groups.length === 1 ? payType(groups[0].type) : null
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" aria-hidden />
        <p className="min-w-0 flex-1 basis-60 text-sm text-amber-900">
          <span className="font-medium">
            {kind
              ? tn(n, { one: '{count} {kind} line has no supplier chosen', other: '{count} {kind} lines have no supplier chosen' }, { kind: language === 'en' ? kind.toLowerCase() : kind })
              : tn(n, { one: '{count} service line has no supplier chosen', other: '{count} service lines have no supplier chosen' })}
          </span>
          {total.length > 0 && <> ({several(total)})</>}{t('.')} {t('Choose one on each booking so they can be paid.')}
        </p>
        <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1 text-sm font-medium text-amber-900 hover:bg-amber-100">
          {open ? t('Hide') : t('Choose suppliers')}<ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>
      {open && (
        <ul className="divide-y divide-amber-100 border-t border-amber-200 bg-white rounded-b-xl">
          {groups.map(g => <SupplierRow key={g.key} s={g} reload={reload} today={today} startOpen onPay={lines => onPay(g, lines)} />)}
        </ul>
      )}
    </div>
  )
}
/** One supplier on one row; its lines open below it. */
function SupplierRow({ s, reload, onPay, startOpen, today }: { s: ToPaySupplier; reload: () => Promise<void>; onPay: (lines: ToPayLine[]) => void; startOpen: boolean; today: string }) {
  const { t, tn, date, several, hint, term, supplierTitle } = useSupplierBillWords()
  const [open, setOpen] = useState(startOpen)
  useEffect(() => { if (startOpen) setOpen(true) }, [startOpen])
  const payable = s.lines.filter(l => l.left > 0)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [editingTerm, setEditingTerm] = useState(false)
  const [statement, setStatement] = useState(false)
  const chosen = payable.filter(l => picked.has(l.lineId))
  const currencies = new Set(chosen.map(l => l.currency))
  const toggle = (id: string) => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const allPicked = payable.length > 0 && chosen.length === payable.length
  const overdue = s.state === 'overdue'
  const soon = s.state === 'week'
  const lineCount = tn(s.lines.length, { one: '{count} line', other: '{count} lines' })
  return (
    <li className={overdue ? 'shadow-[inset_3px_0_0_#ef4444]' : undefined}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="w-full grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_15rem_10rem] items-center gap-x-4 gap-y-0.5 px-4 py-3 text-left hover:bg-gray-50">
        <span className="flex items-center gap-3 min-w-0">
          <ChevronDown className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
          <TypeIcon type={s.type} />
          <span className="min-w-0">
            <span className={`block truncate text-sm font-medium ${s.chosen ? 'text-gray-900' : 'text-gray-600 italic'}`}>{supplierTitle(s)}</span>
            <span className="block text-xs text-gray-500">
              {lineCount}
              {s.state === 'no_price' && <span className="ml-1.5 rounded-full bg-gray-100 px-1.5 py-px text-gray-500">{t('No price yet')}</span>}
              {s.next && <span className={`sm:hidden ${overdue ? 'text-red-700' : ''}`}> · {t('due {date}', { date: date(s.next) })} ({hint(s.next, today)})</span>}
            </span>
          </span>
        </span>
        <span className="hidden sm:block text-sm">
          {s.next ? (
            <>
              <span className={`block ${overdue ? 'text-red-700 font-medium' : 'text-gray-800'}`}>{date(s.next)}</span>
              <span className={`block text-xs ${overdue ? 'text-red-600' : soon ? 'text-amber-700' : 'text-gray-500'}`}>{hint(s.next, today)}</span>
            </>
          ) : <span className="text-gray-400">—</span>}
        </span>
        <Amounts list={s.left} className="text-right text-sm font-semibold text-gray-900" />
      </button>
      {open && (
        <div className="border-t border-gray-100 bg-gray-50/60 px-4 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-gray-500">
            <span>
              {s.lines[0] && t('Term: {term}', { term: term(s.lines[0].term) })}
              {s.supplierId && <button type="button" onClick={() => setEditingTerm(e => !e)} className="ml-2 text-gray-700 underline">{t('change')}</button>}
            </span>
            {s.chosen && (
              <button type="button" onClick={() => setStatement(true)} className="inline-flex items-center gap-1 text-gray-700 underline">
                <FileText className="w-3.5 h-3.5" aria-hidden />{t('Statement')}
              </button>
            )}
            {payable.length > 1 && (
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={allPicked} onChange={() => setPicked(allPicked ? new Set() : new Set(payable.map(l => l.lineId)))} className="h-3.5 w-3.5 rounded border-gray-300" />
                {t('Select all')}
              </label>
            )}
          </div>
          {statement && <StatementDialog supplierKey={s.key} name={s.name} onClose={() => setStatement(false)} />}
          {editingTerm && s.supplierId && <SupplierTerm supplierId={s.supplierId} onDone={() => { setEditingTerm(false); void reload() }} />}
          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
            {s.lines.map(l => <LineRow key={l.lineId} l={l} picked={picked.has(l.lineId)} toggle={() => toggle(l.lineId)} reload={reload} />)}
          </ul>
          {chosen.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" disabled={currencies.size > 1} onClick={() => onPay(chosen)}
                className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
                {t('Mark paid ({count})', { count: chosen.length })}
              </button>
              {currencies.size > 1
                ? <span className="text-xs text-amber-800">{t('One payment is in one currency: tick lines of one currency.')}</span>
                : <span className="text-xs text-gray-600">{t('{amount} selected', { amount: several([...currencies].map(c => ({ currency: c, amount: chosen.reduce((sum, l) => sum + l.left, 0) }))) })}</span>}
            </div>
          )}
          {chosen.length === 0 && payable.length > 0 && <p className="mt-2 text-xs text-gray-500">{t('Tick the lines a payment is for, then Mark paid.')}</p>}
        </div>
      )}
    </li>
  )
}

/** One line on one row: what, which booking, due when, how much. */
function LineRow({ l, picked, toggle, reload }: { l: ToPayLine; picked: boolean; toggle: () => void; reload: () => Promise<void> }) {
  const { t, date, cash, service } = useSupplierBillWords()
  const [editing, setEditing] = useState(false)
  const [due, setDue] = useState(l.next?.on ?? '')
  const save = async (v: string | null) => {
    const r = await call(`/api/supplier-payments/lines/${l.lineId}`, json('PATCH', { pay_due_on: v }))
    if (!r.ok) { showToast('error', t(r.error!)); return }
    setEditing(false)
    await reload()
  }
  const part = l.next && l.next.amount < l.left - 0.005
  const what = service({ service_description: l.service })
  return (
    <li className="grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_9rem_8rem] items-start gap-x-3 px-3 py-2 text-sm">
      {l.left > 0
        ? <input type="checkbox" checked={picked} onChange={toggle} aria-label={t('Pay {service}, {booking}', { service: what, booking: l.bookingNumber ?? '' })} className="mt-0.5 h-4 w-4 rounded border-gray-300" />
        : <span className="w-4" />}
      <div className="min-w-0">
        <p className="truncate text-gray-900" title={what}>{what}</p>
        <p className="truncate text-xs text-gray-500" title={l.tripName ?? undefined}>
          <Link href={`/bookings/${l.bookingId}?tab=suppliers`} className="hover:underline">{l.bookingNumber ?? t('Booking')}</Link>
          {l.serviceDate ? ` · ${date(l.serviceDate)}` : ''}
        </p>
      </div>
      <div className="row-start-2 col-start-2 sm:row-start-auto sm:col-start-auto text-xs sm:text-sm">
        {editing ? (
          <div className="flex flex-wrap items-center gap-1.5 py-0.5">
            <input type="date" value={due} onChange={e => setDue(e.target.value)} aria-label={t('Due date')} className="rounded border border-gray-300 px-1.5 py-0.5 text-xs" />
            <button type="button" disabled={!due} onClick={() => void save(due)} className="rounded bg-green-700 px-2 py-0.5 text-xs text-white">{t('Save')}</button>
            {l.byHand && <button type="button" onClick={() => void save(null)} className="text-xs underline text-gray-600">{t('Use the term')}</button>}
            <button type="button" onClick={() => setEditing(false)} className="text-xs text-gray-600">{t('Cancel')}</button>
          </div>
        ) : l.next ? (
          <span className="inline-flex items-center gap-1">
            <span className={l.state === 'overdue' ? 'text-red-700 font-medium' : 'text-gray-700'}>
              {l.next.kind === 'deposit' ? t('Deposit {date}', { date: date(l.next.on) }) : date(l.next.on)}
            </span>
            {l.byHand && <span className="text-xs text-gray-400" title={t('Set by hand')}>•</span>}
            <button type="button" onClick={() => setEditing(true)} aria-label={t('Change the due date')} title={t('Change the due date')} className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
              <Pencil className="w-3 h-3" />
            </button>
          </span>
        ) : l.state === 'no_price' ? <span className="text-gray-400">{t('No price yet')}</span> : null}
      </div>
      <div className="text-right tabular-nums">
        {l.left > 0 ? (
          <>
            <p className="text-gray-900">{cash(l.left, l.currency)}</p>
            <p className="text-xs text-gray-500">
              {[part ? t('{amount} now', { amount: cash(l.next!.amount, l.currency) }) : '', l.paid > 0 ? t('{amount} paid', { amount: cash(l.paid, l.currency) }) : '', l.estimate ? t('estimate') : ''].filter(Boolean).join(' · ')}
            </p>
          </>
        ) : l.state === 'paid' ? <p className="text-xs text-green-700">{t('Paid')}</p> : null}
      </div>
    </li>
  )
}

/** A supplier's month: every service, paid and left, to print or send on WhatsApp. */
function StatementDialog({ supplierKey, name, onClose }: { supplierKey: string; name: string; onClose: () => void }) {
  const { t, tn, date, dayMonth, cash, payMethod, service } = useSupplierBillWords()
  const [month, setMonth] = useState(() => shiftMonth(todayLocal().slice(0, 7), -1))
  const [data, setData] = useState<{ statement: Statement; text: string } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    setData(null); setFailed(false)
    void fetch(`/api/supplier-payments/statement?key=${encodeURIComponent(supplierKey)}&month=${month}`, { cache: 'no-store' })
      .then(r => r.json()).then(b => { if (!live) return; if (b?.success) setData(b.data); else setFailed(true) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [supplierKey, month])
  const copy = async () => {
    if (!data) return
    try { await navigator.clipboard.writeText(data.text); showToast('success', t('Copied: paste it in WhatsApp')) } catch { showToast('error', t('It could not be copied.')) }
  }
  const print = () => {
    if (!data) return
    const w = window.open('', '_blank', 'width=800,height=900')
    if (!w) { showToast('error', t('Allow pop-ups to print.')); return }
    w.document.write(printable(data.statement))
    w.document.close()
    w.focus()
    w.print()
  }
  const st = data?.statement
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={t('Statement: {name}', { name })}>
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900 break-words">{t('Statement: {name}', { name })}</h2>
            <div className="mt-1 flex items-center gap-1 text-sm text-gray-700">
              <button type="button" onClick={() => setMonth(m => shiftMonth(m, -1))} aria-label={t('Month before')} className="rounded p-1 hover:bg-gray-100"><ChevronLeft className="w-4 h-4" /></button>
              <span className="min-w-[8.5rem] text-center font-medium">{date(`${month}-01`, { month: 'long', year: 'numeric' })}</span>
              <button type="button" onClick={() => setMonth(m => shiftMonth(m, 1))} aria-label={t('Month after')} className="rounded p-1 hover:bg-gray-100"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('Close')} className="rounded p-1 text-gray-500 hover:bg-gray-100"><X className="w-5 h-5" /></button>
        </div>
        {failed ? <p className="text-sm text-red-700">{t('The statement could not be made. Try again.')}</p>
          : !st ? <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />{t('Loading…')}</p>
          : (
            <>
              {st.lines.length === 0 ? <p className="text-sm text-gray-600">{t('No services this month.')}</p> : (
                <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 text-sm">
                  {st.lines.map((l, i) => (
                    <li key={i} className="grid grid-cols-[4.5rem_1fr_auto] gap-x-3 px-3 py-2">
                      <span className="text-gray-500">{dayMonth(l.date) || '—'}</span>
                      <span className="min-w-0"><span className="block truncate text-gray-900" title={service({ service_description: l.service })}>{service({ service_description: l.service })}</span>
                        <span className="block text-xs text-gray-500">{l.bookingNumber ?? ''}</span></span>
                      <span className="text-right tabular-nums">
                        {l.total === null ? <span className="text-gray-400">{t('No price')}</span> : <>
                          <span className="block text-gray-900">{cash(l.total, l.currency)}</span>
                          <span className={`block text-xs ${l.left <= 0 ? 'text-green-700' : 'text-gray-500'}`}>
                            {l.left <= 0 ? t('Paid') : l.paid > 0 ? t('{amount} paid', { amount: cash(l.paid, l.currency) }) : l.estimate ? t('estimate') : t('not paid', undefined, 'bill')}
                          </span></>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {st.totals.length > 0 && (
                <div className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
                  {st.totals.map(sum => (
                    <p key={sum.currency} className="flex flex-wrap justify-between gap-x-4 tabular-nums">
                      <span className="text-gray-900 font-medium">{t('Total {amount}', { amount: cash(sum.total, sum.currency) })}</span>
                      <span className="text-gray-600">{t('paid {amount}', { amount: cash(sum.paid, sum.currency) })} · <span className={sum.left > 0 ? 'text-gray-900 font-medium' : ''}>{t('left {amount}', { amount: cash(sum.left, sum.currency) })}</span></span>
                    </p>
                  ))}
                  {st.noPrice > 0 && <p className="text-xs text-gray-500">{tn(st.noPrice, { one: '{count} service with no price yet, not counted.', other: '{count} services with no price yet, not counted.' })}</p>}
                </div>
              )}
              {st.payments.length > 0 && (
                <div className="text-sm">
                  <p className="font-medium text-gray-900">{t('Paid this month')}</p>
                  <ul className="text-gray-700">
                    {st.payments.map((p, i) => <li key={i}>{date(p.date)}: {cash(p.amount, p.currency)} ({payMethod(p.how)}{p.reference ? ` ${p.reference}` : ''})</li>)}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-800 hover:bg-gray-50"><Copy className="w-4 h-4" />{t('Copy for WhatsApp')}</button>
                <button type="button" onClick={print} className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white"><Printer className="w-4 h-4" />{t('Print')}</button>
              </div>
            </>
          )}
      </div>
    </div>
  )
}

// The printed statement is for the supplier, so it does not follow the office's language.
const money = (n: number, c: string) => `${c} ${Math.round(n).toLocaleString('en-GB')}`
const day = (iso: string | null | undefined) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '')
const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

/** The statement as a page of its own, to print. */
function printable(st: Statement): string {
  const rows = st.lines.map(l => `<tr><td>${esc(day(l.date) || '')}</td><td>${esc(l.bookingNumber ?? '')}</td><td>${esc(l.service)}</td><td class="n">${l.total === null ? 'No price' : esc(money(l.total, l.currency)) + (l.estimate ? ' *' : '')}</td><td class="n">${l.total === null ? '' : esc(money(l.paid, l.currency))}</td><td class="n">${l.total === null ? '' : esc(money(l.left, l.currency))}</td></tr>`).join('')
  const totals = st.totals.map(t => `<tr class="t"><td colspan="3">Total ${esc(t.currency)}</td><td class="n">${esc(money(t.total, t.currency))}</td><td class="n">${esc(money(t.paid, t.currency))}</td><td class="n">${esc(money(t.left, t.currency))}</td></tr>`).join('')
  const pays = st.payments.length ? `<h2>Paid this month</h2><ul>${st.payments.map(p => `<li>${esc(day(p.date) || '')}: ${esc(money(p.amount, p.currency))} (${esc(p.how)}${p.reference ? ' ' + esc(p.reference) : ''})</li>`).join('')}</ul>` : ''
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(st.supplierName)}: ${esc(st.monthLabel)}</title><style>
body{font-family:system-ui,sans-serif;color:#111;margin:32px}h1{font-size:20px;margin:0 0 4px}p.m{color:#555;margin:0 0 20px}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ddd}th{color:#555;font-weight:600}
td.n,th.n{text-align:right;white-space:nowrap}tr.t td{font-weight:600;border-top:2px solid #111}h2{font-size:15px;margin:24px 0 6px}small{color:#666}
</style></head><body><h1>${esc(st.supplierName)}</h1><p class="m">Statement for ${esc(st.monthLabel)}</p>
${st.lines.length ? `<table><thead><tr><th>Date</th><th>Booking</th><th>Service</th><th class="n">Amount</th><th class="n">Paid</th><th class="n">Left</th></tr></thead><tbody>${rows}${totals}</tbody></table>${st.lines.some(l => l.estimate) ? '<small>* estimate</small>' : ''}` : '<p>No services this month.</p>'}
${pays}</body></html>`
}

function PayDialog({ supplier, lines, onClose, onDone }: { supplier: ToPaySupplier; lines: ToPayLine[]; onClose: () => void; onDone: () => void }) {
  const { t, tn, cash, payMethod, service, supplierTitle } = useSupplierBillWords()
  const currency = lines[0].currency
  const left = Math.round(lines.reduce((sum, l) => sum + l.left, 0) * 100) / 100
  const [amount, setAmount] = useState(String(left))
  const [paidOn, setPaidOn] = useState(todayLocal())
  const [method, setMethod] = useState<string>('transfer')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [settle, setSettle] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const n = Number(amount)
  const short = Number.isFinite(n) && n > 0 && n < left - 0.005
  const save = async () => {
    setBusy(true)
    const form = new FormData()
    form.set('lines', JSON.stringify(lines.map(l => l.lineId)))
    form.set('amount', amount)
    form.set('paid_on', paidOn)
    form.set('method', method)
    if (reference.trim()) form.set('reference', reference)
    if (note.trim()) form.set('note', note)
    if (short && settle) form.set('settle', '1')
    if (file) form.set('proof', file)
    const r = await call('/api/supplier-payments', { method: 'POST', body: form })
    setBusy(false)
    if (!r.ok) { showToast('error', t(r.error!)); return }
    showToast(r.warning ? 'info' : 'success', t(r.warning ?? 'Payment recorded'))
    onDone()
  }
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={t('Payment to {name}', { name: supplierTitle(supplier) })}>
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-gray-900">{t('Payment to {name}', { name: supplierTitle(supplier) })}</h2>
          <p className="text-xs text-gray-500">
            {t('{what}: {amount} left.', { what: lines.length === 1 ? service({ service_description: lines[0].service }) : tn(lines.length, { one: '{count} line', other: '{count} lines' }), amount: cash(left, currency) })} {t('A payment over several lines goes to the earliest due first.')}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-gray-700">{t('Amount, {currency}', { currency })}
            <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
          </label>
          <label className="text-sm text-gray-700">{t('Paid on')}
            <input type="date" value={paidOn} onChange={e => setPaidOn(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
          </label>
          <label className="text-sm text-gray-700">{t('How')}
            <select value={method} onChange={e => setMethod(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
              {PAY_METHODS.map(m => <option key={m} value={m}>{payMethod(m)}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-700">{t('Reference')}
            <input value={reference} onChange={e => setReference(e.target.value)} placeholder={t('Optional')} className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
          </label>
        </div>
        <label className="block text-sm text-gray-700">{t('Note')}
          <input value={note} onChange={e => setNote(e.target.value)} placeholder={t('Optional')} className="mt-1 w-full rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        </label>
        <label className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          <Paperclip className="w-4 h-4" />{t('Proof (optional)')}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        </label>
        {short && (
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={settle} onChange={e => setSettle(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-gray-300" />
            <span>{lines.length === 1 ? t('Nothing more to pay on this line (a discount). Otherwise the rest stays due.') : t('Nothing more to pay on these lines (a discount). Otherwise the rest stays due.')}</span>
          </label>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
          <button type="button" disabled={busy || !(n > 0)} onClick={() => void save()} className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
            {busy ? t('Saving…') : t('Record payment')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Trips paid before payments were kept here: take their lines off the list at once. */
function SettleOld({ today, reload, old }: { today: string; reload: () => Promise<void>; old: number }) {
  const { t, tn, several } = useSupplierBillWords()
  const [open, setOpen] = useState(false)
  const [before, setBefore] = useState(() => new Date(Date.parse(`${today}T00:00:00Z`) - 60 * 864e5).toISOString().slice(0, 10))
  const [preview, setPreview] = useState<{ count: number; left: Money; ids: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  const [undoIds, setUndoIds] = useState<string[] | null>(null)
  useEffect(() => {
    if (!open || !before) return
    let live = true
    setPreview(null)
    void fetch('/api/supplier-payments/settle-old', json('POST', { before, dry_run: true })).then(r => r.json()).then(b => {
      if (live && b?.success) setPreview(b.data)
    }).catch(() => {})
    return () => { live = false }
  }, [open, before])
  const run = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/supplier-payments/settle-old', json('POST', { before }))
      const b = await res.json().catch(() => ({}))
      if (!res.ok || !b?.success) { showToast('error', t(b?.error || 'It did not work. Try again.')); return }
      setUndoIds(b.data.ids)
      setOpen(false)
      showToast('success', tn(b.data.count, { one: '{count} line marked as already paid', other: '{count} lines marked as already paid' }))
      await reload()
    } finally { setBusy(false) }
  }
  const undo = async () => {
    const r = await call('/api/supplier-payments/settle-old', json('DELETE', { ids: undoIds }))
    if (!r.ok) { showToast('error', t(r.error!)); return }
    setUndoIds(null)
    showToast('success', t('Undone: those lines are owed again'))
    await reload()
  }
  if (undoIds) {
    return (
      <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
        {tn(undoIds.length, { one: '{count} line marked as already paid', other: '{count} lines marked as already paid' })}{t('.')}{' '}
        <button type="button" onClick={() => void undo()} className="font-medium underline">{t('Undo')}</button>
      </p>
    )
  }
  if (!open && old > 0) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-red-200 bg-white px-4 py-3">
        <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" aria-hidden />
        <p className="min-w-0 flex-1 basis-60 text-sm text-gray-800">
          <span className="font-medium">{tn(old, { one: '{count} line is for a service more than 2 months ago and still shows as owed.', other: '{count} lines are for services more than 2 months ago and still show as owed.' })}</span> {t('Paid before you kept payments here?')}
        </p>
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg border border-gray-300 bg-white px-3 py-1 text-sm font-medium text-gray-800 hover:bg-gray-50">{t('Mark them as already paid')}</button>
      </div>
    )
  }
  if (!open) {
    return (
      <p className="text-sm text-gray-600">
        {t('Old trips still showing as owed?')}{' '}
        <button type="button" onClick={() => setOpen(true)} className="font-medium text-green-800 underline">{t('Mark them as already paid')}</button>
      </p>
    )
  }
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-3">
      <div>
        <p className="text-sm font-medium text-gray-900">{t('Already paid before you kept payments here')}</p>
        <p className="text-xs text-gray-500">{t('Every line still owed for a service before this day leaves the list as paid. No payment is recorded and trip costs do not change.')}</p>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
        {t('Services before')}
        <input type="date" value={before} max={today} onChange={e => setBefore(e.target.value)} className="!w-44 rounded-lg border border-gray-300 px-2 py-1 text-sm" />
      </label>
      <p className="text-sm text-gray-700" role="status">
        {!preview ? t('Counting…') : preview.count === 0 ? t('No open lines before that day.')
          : <>{tn(preview.count, { one: '{count} line', other: '{count} lines' })}{preview.left.length ? `, ${several(preview.left)}` : ''}{t('.')}</>}
      </p>
      <div className="flex gap-2">
        <button type="button" disabled={busy || !preview?.count} onClick={() => void run()}
          className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {busy ? t('Saving…') : t('Mark {count} as already paid', { count: preview?.count ?? '' })}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
      </div>
    </div>
  )
}

function Payments({ payments, reload }: { payments: Payment[]; reload: () => Promise<void> }) {
  const { t, tn, date, cash, payMethod } = useSupplierBillWords()
  const { confirm } = useConfirmDialog()
  const [open, setOpen] = useState(false)
  if (!payments.length) return null
  const undo = async (p: Payment) => {
    if (!(await confirm({ title: t('Undo this payment?'), message: t('{amount} to {name} on {date}. Its lines will be owed again.', { amount: cash(Number(p.amount), p.currency), name: p.supplier_name, date: date(p.paid_on) }), confirmText: t('Undo'), variant: 'danger' }))) return
    const r = await call(`/api/supplier-payments/${p.id}`, { method: 'DELETE' })
    if (!r.ok) { showToast('error', t(r.error!)); return }
    showToast('success', t('Payment undone'))
    await reload()
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between py-3 text-sm font-medium text-gray-900">
        {t('Payments in the last 90 days ({count})', { count: payments.length })}
        <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ul className="divide-y divide-gray-100 pb-2 text-sm">
          {payments.map(p => (
            <li key={p.id} className="flex items-start gap-3 py-2">
              <span className="w-24 shrink-0 text-xs text-gray-500">{date(p.paid_on)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-gray-900 break-words">{p.supplier_name}</span>
                <span className="block text-xs text-gray-500">
                  {payMethod(p.method)}{p.reference ? ` · ${p.reference}` : ''} · {tn(p.supplier_payment_lines.length, { one: '{count} line', other: '{count} lines' })}
                </span>
              </span>
              {p.proof_path && <a href={`/api/supplier-payments/${p.id}/proof`} target="_blank" rel="noreferrer" aria-label={t('Open the proof')} className="text-blue-700"><Paperclip className="w-4 h-4" /></a>}
              <span className="shrink-0 tabular-nums text-gray-900">{cash(Number(p.amount), p.currency)}</span>
              <button type="button" onClick={() => void undo(p)} aria-label={t('Undo this payment')} className="text-gray-400 hover:text-red-600"><Undo2 className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TermFields({ term, onChange }: { term: PayTerm; onChange: (t: PayTerm) => void }) {
  const { t } = useSupplierBillWords()
  const needsDays = term.rule === 'before' || term.rule === 'after' || term.rule === 'monthly'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={term.rule} onChange={e => onChange({ ...term, rule: e.target.value as PayTerm['rule'], days: e.target.value === 'monthly' ? Math.max(1, Math.min(28, term.days || 5)) : term.days })}
        aria-label={t('When')} className="rounded-lg border border-gray-300 px-2 py-1 text-sm">
        {PAY_RULES.map(r => <option key={r} value={r}>{t(RULE_LABEL[r])}</option>)}
      </select>
      {needsDays && (
        <input value={term.days} onChange={e => onChange({ ...term, days: Number(e.target.value.replace(/\D/g, '')) || 0 })} inputMode="numeric"
          aria-label={term.rule === 'monthly' ? t('Day of the month') : t('Days')} className="w-16 rounded-lg border border-gray-300 px-2 py-1 text-sm" />
      )}
      {term.rule !== 'when_booked' && (
        <label className="flex items-center gap-1 text-xs text-gray-600">{t('deposit')}
          <input value={term.deposit} onChange={e => onChange({ ...term, deposit: Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0) })} inputMode="numeric"
            aria-label={t('Deposit percent')} className="w-14 rounded-lg border border-gray-300 px-2 py-1 text-sm" />%
        </label>
      )}
    </div>
  )
}

function SupplierTerm({ supplierId, onDone }: { supplierId: string; onDone: () => void }) {
  const { t, term: inWords } = useSupplierBillWords()
  const [term, setTerm] = useState<PayTerm>({ rule: 'before', days: 14, deposit: 0 })
  const save = async (own: PayTerm | null) => {
    const r = await call(`/api/suppliers/${supplierId}/pay-terms`, json('PUT', { term: own }))
    if (!r.ok) { showToast('error', t(r.error!)); return }
    showToast('success', own ? t('Term saved for this supplier') : t('Back to the company term'))
    onDone()
  }
  return (
    <div className="border-b border-gray-100 bg-gray-50 px-4 py-3 space-y-2">
      <p className="text-xs text-gray-600">{t("This supplier's own term:")} <span className="font-medium">{inWords(term)}</span></p>
      <TermFields term={term} onChange={setTerm} />
      <div className="flex gap-2">
        <button type="button" onClick={() => void save(term)} className="rounded-lg bg-green-700 px-3 py-1 text-xs font-medium text-white">{t('Save')}</button>
        <button type="button" onClick={() => void save(null)} className="text-xs text-gray-600 underline">{t('Use the company term')}</button>
      </div>
    </div>
  )
}

function CompanyTerms() {
  const { t, term: inWords, payType } = useSupplierBillWords()
  const [open, setOpen] = useState(false)
  const [terms, setTerms] = useState<Record<PayType, PayTerm> | null>(null)
  const [canEdit, setCanEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open || terms) return
    void fetch('/api/supplier-payments/terms', { cache: 'no-store' }).then(r => r.json()).then(b => {
      if (b?.success) { setTerms(b.data.terms); setCanEdit(b.data.canEdit) }
    }).catch(() => {})
  }, [open, terms])
  const types = useMemo(() => PAY_TYPES, [])
  const save = async () => {
    setBusy(true)
    const r = await call('/api/supplier-payments/terms', json('PUT', { terms }))
    setBusy(false)
    if (!r.ok) { showToast('error', t(r.error!)); return }
    showToast('success', t('Payment terms saved'))
  }
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="w-full flex items-center justify-between py-3 text-sm font-medium text-gray-900">
        {t('Payment terms by type of service')}
        <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (!terms ? <p className="pb-3 text-sm text-gray-500">{t('Loading…')}</p> : (
        <div className="pb-3 space-y-2">
          <p className="text-xs text-gray-500">{t('Used for every supplier that has no term of its own.')} {canEdit ? '' : t('Only admins can change them.')}</p>
          <ul className="divide-y divide-gray-100">
            {types.map(k => (
              <li key={k} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm text-gray-900 w-36">{payType(k)}</span>
                {canEdit ? <TermFields term={terms[k]} onChange={v => setTerms({ ...terms, [k]: v })} /> : <span className="text-sm text-gray-700">{inWords(terms[k])}</span>}
              </li>
            ))}
          </ul>
          {canEdit && <button type="button" disabled={busy} onClick={() => void save()} className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">{busy ? t('Saving…') : t('Save terms')}</button>}
        </div>
      ))}
    </div>
  )
}
