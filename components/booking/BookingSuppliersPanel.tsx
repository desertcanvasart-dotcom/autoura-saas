'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Loader2, RefreshCw, AlertTriangle } from 'lucide-react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { supplierBacking, supplierCostCurrency } from '@/lib/bookings/booking-suppliers'
import CoverLinePicker from '@/components/booking/CoverLinePicker'
import RequestOnWhatsApp from '@/components/booking/RequestOnWhatsApp'
import LineHistory from '@/components/booking/LineHistory'
import LineWhenWhere from '@/components/booking/LineWhenWhere'
import { msg } from '@/lib/i18n/core'
import { lineSupplier } from '@/lib/bookings/service-label'
import RequestByEmail from '@/components/booking/RequestByEmail'
import ClientDayMessage from '@/components/booking/ClientDayMessage'
import {
  SERVICE_BOOKING_STATUSES, STATUS_LABEL, canTransition, normalizeStatus, type CoveredBy, type ServiceBookingStatus,
} from '@/lib/bookings/service-booking-states'

// The booking's service bookings (booking_supplier_status): one row per
// service line, filled from the itinerary when the booking is made; "Sync
// from itinerary" adds anything new. Move each line on as it is requested,
// accepted and assigned — the list offers only the moves a line may make;
// "Not needed" takes it out of the count.
// Confirming a row with a cost records it as a pending expense (what the trip
// owes that supplier); the Expense column links to it.

interface SupplierRow {
  id: string
  supplier_type: string
  supplier_name: string
  service_date: string | null
  service_description: string | null
  pickup_location: string | null
  /** Currency of quoted/confirmed cost (the supplier's own); null = the booking's. */
  cost_currency?: string | null
  dropoff_location: string | null
  quoted_cost: number | null
  confirmed_cost: number | null
  status: string
  resource_kind: CoveredBy | null
  service_time: string | null
  assigned_vehicle_plate: string | null
  assigned_guide_name: string | null
  driver_note: string | null
  reply_deadline: string | null
  requested_at: string | null
  supplier_day_off?: boolean
  /** When the supplier last opened the request or their page; null = not yet; absent = nothing sent. */
  seen?: string | null
  confirmation_number: string | null
  expense: { id: string; expense_number: string; status: string } | null
  /** When it is due and what is paid (Supplier bills › To pay); null: not owed or unknown. */
  pay?: { state: string; left: number; paid: number; next: { on: string; amount: number; kind: string } | null; currency: string; estimate: boolean } | null
}

// The line's status, then only the moves it may make (service-booking-states).
function statusChoices(status: string, coveredBy: CoveredBy): ServiceBookingStatus[] {
  const current = normalizeStatus(status)
  return [current, ...SERVICE_BOOKING_STATUSES.filter(s => canTransition(current, s, coveredBy).ok)]
}

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-gray-100 text-gray-700',
  requested: 'bg-blue-50 text-blue-700',
  accepted: 'bg-green-50 text-green-700',
  assigned: 'bg-green-50 text-green-700',
  done: 'bg-green-100 text-green-800',
  declined: 'bg-red-50 text-red-700',
  expired: 'bg-amber-50 text-amber-700',
  cancelled: 'bg-gray-50 text-gray-400 line-through',
}

// The EXPENSE's state (what the agency owes this supplier), not the
// supplier's: a fresh expense still has to be approved, then paid.
/** Said inside a sentence: "Expense 12 is already approved". */
const EXPENSE_WORD: Record<string, string> = { pending: msg('pending'), approved: msg('approved'), paid: msg('paid'), rejected: msg('rejected') }
const EXPENSE_STATE: Record<string, { label: string; style: string }> = {
  pending: { label: msg('To approve'), style: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
  approved: { label: msg('To pay'), style: 'bg-blue-50 text-blue-800 ring-1 ring-blue-200' },
  paid: { label: msg('Paid'), style: 'bg-green-50 text-green-800 ring-1 ring-green-200' },
  rejected: { label: msg('Rejected'), style: 'bg-gray-100 text-gray-500 ring-1 ring-gray-200' },
}

export default function BookingSuppliersPanel({
  bookingId,
  currency,
  hasItinerary,
  canEdit,
  notify,
  focusLineId,
}: {
  bookingId: string
  currency: string
  hasItinerary: boolean
  canEdit: boolean
  /** The line a bell item points at (?line=): highlighted and scrolled to. */
  focusLineId?: string | null
  notify: (type: 'success' | 'error' | 'info', message: string) => void
}) {
  const { t, tn, amount, dayMonth, moment, service, supplierKind } = useBookingWords()
  const [rows, setRows] = useState<SupplierRow[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/suppliers`)
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.success) setRows(data.data)
      else notify('error', t(data.error || 'Could not load the suppliers'))
    } finally {
      setLoading(false)
    }
  // notify is the page's toast helper, recreated every render: keeping it
  // out of the deps stops a reload loop.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!focusLineId || rows.length === 0) return
    document.getElementById(`service-line-${focusLineId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focusLineId, rows.length])

  const sync = async () => {
    setSyncing(true)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/sync-suppliers`, { method: 'POST' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { notify('error', t(data.error || 'Could not sync the suppliers')); return }
      const { added = 0, replaced = 0, expenses_added = 0 } = data.data ?? {}
      notify(added ? 'success' : 'info', [
        added ? tn(added, { one: 'Listed {count} service from the itinerary', other: 'Listed {count} services from the itinerary' }) : t('Every service is already listed'),
        replaced ? tn(replaced, { one: 'replaced {count} older row', other: 'replaced {count} older rows' }) : '',
        expenses_added ? tn(expenses_added, { one: 'recorded {count} expense for accepted services', other: 'recorded {count} expenses for accepted services' }) : '',
      ].filter(Boolean).join('; '))
      await load()
    } finally {
      setSyncing(false)
    }
  }

  const update = async (row: SupplierRow, patch: Partial<Pick<SupplierRow, 'status' | 'confirmation_number' | 'confirmed_cost'>>) => {
    setSavingId(row.id)
    try {
      const res = await fetch(`/api/bookings/${bookingId}/suppliers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, ...patch }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { notify('error', t(data.error || 'Could not update the supplier')); return }
      setRows(prev => prev.map(r => (r.id === row.id ? { ...r, ...data.data } : r)))
      const exp = data.data?.expense as SupplierRow['expense']
      if (data.expense_error) notify('error', t(data.expense_error))
      else if (data.expense_action === 'create' && exp) notify('success', t('Expense {number} recorded for {name}', { number: exp.expense_number, name: row.supplier_name }))
      else if (data.expense_action === 'update' && exp) notify('info', t('Expense {number} updated', { number: exp.expense_number }))
      else if (data.expense_action === 'remove') notify('info', t('Pending expense for {name} removed', { name: row.supplier_name }))
      else if (data.expense_action === 'kept' && exp && (patch.status !== undefined || patch.confirmed_cost !== undefined)) {
        notify('info', t('Expense {number} is already {status} — change it on the Expenses page', { number: exp.expense_number, status: t(EXPENSE_WORD[exp.status] ?? exp.status) }))
      }
    } finally {
      setSavingId(null)
    }
  }

  const backing = supplierBacking(rows)

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{t('Suppliers')}</h3>
          <p className={`text-sm mt-0.5 flex items-center gap-1 ${backing.backed ? 'text-green-700' : 'text-gray-500'}`}>
            {backing.backed && <CheckCircle2 className="w-4 h-4" />}
            {backing.total === 0
              ? t('No suppliers listed yet')
              : t('{confirmed} of {total} covered', { confirmed: backing.confirmed, total: backing.total })}
          </p>
        </div>
        {hasItinerary && canEdit && (
          <button
            onClick={sync}
            disabled={syncing}
            className="px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 disabled:opacity-50"
          >
            {syncing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {t('Sync from itinerary')}
          </button>
        )}
      </div>

      {canEdit && rows.length > 0 && (
        <div className="mb-4 rounded-lg bg-gray-50 px-3 py-2">
          <ClientDayMessage bookingId={bookingId} notify={notify} refreshKey={rows.length} />
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">{t('Loading…')}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-gray-500">
          {hasItinerary ? t('Nothing listed — use “Sync from itinerary”.') : t('This booking has no itinerary to list suppliers from.')}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-gray-200">
                <th className="py-2 pr-3 font-medium">{t('Date')}</th>
                <th className="py-2 pr-3 font-medium">{t('Supplier')}</th>
                <th className="py-2 pr-3 font-medium">{t('Type')}</th>
                <th className="py-2 pr-3 font-medium text-right">{t('Cost')}</th>
                <th className="py-2 pr-3 font-medium">{t('Status')}</th>
                <th className="py-2 pr-3 font-medium">{t('Confirmation no.')}</th>
                <th className="py-2 font-medium" title={t('What the agency owes this supplier, recorded when the supplier accepts')}>{t('Expense')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} id={`service-line-${r.id}`} className={`border-b border-gray-100 last:border-0 ${r.id === focusLineId ? 'bg-amber-50' : ''}`}>
                  <td className="py-2 pr-3 whitespace-nowrap text-gray-600">
                    {r.service_date ? dayMonth(r.service_date) : '—'}
                    {r.service_time && <div className="text-xs text-gray-400">{r.service_time.slice(0, 5)}</div>}
                  </td>
                  <td className="py-2 pr-3 text-gray-900">
                    {lineSupplier(r) ?? <span className="text-gray-400 italic">{['accepted', 'assigned', 'done'].includes(normalizeStatus(r.status)) ? t('Supplier not recorded') : t('No supplier yet')}</span>}
                    {r.resource_kind === 'own' && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-primary-50 text-primary-700 text-xs font-medium">{t('Your team')}</span>}
                    {r.assigned_vehicle_plate && <span className="ml-1.5 text-xs text-gray-500">{r.assigned_vehicle_plate}</span>}
                    <div className="text-xs text-gray-500">{service(r)}</div>
                    {(r.pickup_location || r.dropoff_location) && (
                      <div className="text-xs text-gray-500">{r.pickup_location && r.dropoff_location
                        ? t('From {pickup} to {dropoff}', { pickup: r.pickup_location, dropoff: r.dropoff_location })
                        : r.pickup_location ? t('From {place}', { place: r.pickup_location }) : t('to {place}', { place: r.dropoff_location ?? '' })}</div>
                    )}
                    {r.assigned_guide_name && r.resource_kind !== 'own' && <div className="text-xs text-gray-600">{t('Guide: {name}', { name: r.assigned_guide_name })}</div>}
                    {r.driver_note && <div className="text-xs text-gray-600">{t('Driver: {name}', { name: r.driver_note })}</div>}
                    {r.supplier_day_off && normalizeStatus(r.status) !== 'cancelled' && (
                      <div className="flex items-center gap-1 text-xs text-amber-700"><AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> {t('This supplier marked this day off')}</div>
                    )}
                    {normalizeStatus(r.status) === 'requested' && r.reply_deadline && (
                      <div className={`text-xs ${new Date(r.reply_deadline) < new Date() ? 'text-amber-700' : 'text-gray-500'}`}>
                        {t('Answer by {when}', { when: moment(r.reply_deadline) })}
                        {r.seen !== undefined && (
                          <span className="ml-1.5 text-gray-400">· {r.seen ? t('seen {when}', { when: moment(r.seen) }) : t('not opened yet')}</span>
                        )}
                      </div>
                    )}
                    {canEdit && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-3">
                        <CoverLinePicker bookingId={bookingId} lineId={r.id} currency={supplierCostCurrency(r, currency)} onSaved={load} notify={notify} />
                        {r.resource_kind !== 'own' && lineSupplier(r) && ['pending', 'requested', 'declined', 'expired'].includes(normalizeStatus(r.status)) && (
                          <>
                            <RequestOnWhatsApp bookingId={bookingId} lineId={r.id} requested={normalizeStatus(r.status) === 'requested'} onSent={load} notify={notify} />
                            <RequestByEmail bookingId={bookingId} lineId={r.id} requested={normalizeStatus(r.status) === 'requested'} onSent={load} notify={notify} />
                          </>
                        )}
                        {!lineSupplier(r) && normalizeStatus(r.status) === 'pending' && (
                          <span className="text-xs text-gray-400">{t('Choose who covers it, then ask them')}</span>
                        )}
                        <LineWhenWhere key={`${r.id}:${r.service_time ?? ''}:${r.pickup_location ?? ''}:${r.dropoff_location ?? ''}`} bookingId={bookingId} line={r} onSaved={load} notify={notify} />
                        {r.resource_kind !== 'own' && normalizeStatus(r.status) === 'cancelled' && r.requested_at && (
                          <>
                            <RequestOnWhatsApp bookingId={bookingId} lineId={r.id} requested={false} notice="cancelled" onSent={load} notify={notify} />
                            <RequestByEmail bookingId={bookingId} lineId={r.id} requested={false} notice="cancelled" onSent={load} notify={notify} />
                          </>
                        )}
                        <LineHistory bookingId={bookingId} lineId={r.id} />
                      </div>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-gray-500">{supplierKind(r.supplier_type)}</td>
                  <td className="py-2 pr-3 text-right text-gray-700 whitespace-nowrap">
                    {canEdit ? (
                      // The cost the supplier confirmed (defaults to the quote);
                      // it is what the expense records.
                      <span className="inline-flex items-center gap-1">
                        <span className="text-xs text-gray-400">{supplierCostCurrency(r, currency)}</span>
                        <input
                          key={`${r.id}:${r.confirmed_cost ?? ''}:${r.quoted_cost ?? ''}:${r.supplier_name}`}
                          aria-label={t('Confirmed cost for {name}', { name: service(r) })}
                          type="number"
                          step="0.01"
                          min="0"
                          defaultValue={r.confirmed_cost ?? r.quoted_cost ?? ''}
                          disabled={savingId === r.id}
                          onBlur={e => {
                            const raw = e.target.value.trim()
                            const v = raw === '' ? null : Math.round(Number(raw) * 100) / 100
                            if (v !== null && !Number.isFinite(v)) return
                            const current = r.confirmed_cost ?? r.quoted_cost ?? null
                            if (v !== (current === null ? null : Number(current))) update(r, { confirmed_cost: v })
                          }}
                          className="!w-24 !px-2 !py-1 !text-xs text-right border border-gray-200 rounded-md"
                        />
                      </span>
                    ) : (r.confirmed_cost ?? r.quoted_cost) != null ? amount(r.confirmed_cost ?? r.quoted_cost, supplierCostCurrency(r, currency)) : '—'}
                    {r.confirmed_cost != null && r.quoted_cost != null && Number(r.confirmed_cost) !== Number(r.quoted_cost) && (
                      <div className="text-xs text-gray-400">{t('quoted {amount}', { amount: amount(r.quoted_cost, supplierCostCurrency(r, currency)) ?? '' })}</div>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <select
                      aria-label={t('Status of {name}', { name: service(r) })}
                      value={normalizeStatus(r.status)}
                      disabled={!canEdit || savingId === r.id}
                      onChange={e => update(r, { status: e.target.value })}
                      // ! — globals.css gives every <select> width:100% and wide
                      // padding outside Tailwind's layers, crushing this pill.
                      className={`!w-32 !px-2 !py-1 rounded-md text-xs font-medium !border-0 ${STATUS_STYLE[normalizeStatus(r.status)] ?? ''}`}
                    >
                      {statusChoices(r.status, r.resource_kind ?? 'supplier').map(s => (
                        <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      aria-label={t('Confirmation number for {name}', { name: service(r) })}
                      defaultValue={r.confirmation_number ?? ''}
                      disabled={!canEdit}
                      onBlur={e => {
                        const v = e.target.value.trim()
                        if (v !== (r.confirmation_number ?? '')) update(r, { confirmation_number: v || null })
                      }}
                      placeholder="—"
                      className="!w-32 !px-2 !py-1 !text-xs border border-gray-200 rounded-md"
                    />
                  </td>
                  <td className="py-2 whitespace-nowrap text-xs">
                    {r.expense ? (
                      <Link
                        href={`/expenses/${r.expense.id}`}
                        title={t('Open the expense')}
                        className="inline-flex items-center gap-2 group"
                      >
                        <span className="font-medium text-gray-900 group-hover:underline">{r.expense.expense_number}</span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${EXPENSE_STATE[r.expense.status]?.style ?? 'bg-gray-100 text-gray-700'}`}>
                          {t(EXPENSE_STATE[r.expense.status]?.label ?? r.expense.status)}
                        </span>
                      </Link>
                    ) : <span className="text-gray-300">—</span>}
                    <PayNote pay={r.pay} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

/** Under the expense: when the supplier is to be paid, or that it is paid. */
function PayNote({ pay }: { pay: SupplierRow['pay'] }) {
  const { t, dayMonth, cash } = useBookingWords()
  if (!pay || pay.state === 'no_price') return null
  const m = (n: number) => cash(n, pay.currency)
  if (pay.state === 'paid') return <p className="mt-1 text-xs text-green-700">{t('Paid')} {pay.paid > 0 ? m(pay.paid) : ''}</p>
  if (!pay.next) return null
  return (
    <p className={`mt-1 text-xs ${pay.state === 'overdue' ? 'text-red-700 font-medium' : 'text-gray-600'}`}>
      <Link href="/supplier-bills?tab=to-pay" className="hover:underline">
        {pay.next.kind === 'deposit'
          ? t('Deposit {amount} by {day}', { amount: m(pay.next.amount), day: dayMonth(pay.next.on) })
          : t('Pay {amount} by {day}', { amount: m(pay.next.amount), day: dayMonth(pay.next.on) })}{pay.state === 'overdue' ? ` ${t('(overdue)')}` : ''}
      </Link>
      {pay.paid > 0 && <span className="text-green-700"> · {t('{amount} paid', { amount: m(pay.paid) })}</span>}
    </p>
  )
}
