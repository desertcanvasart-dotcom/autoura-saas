'use client'

// ============================================
// Trip cash on a booking (docs/plans/TRIP-CASH.md, stage A)
// ============================================
// The cash the guide, the hotel and airport representatives, and the driver
// of the company's own car carry to pay on the spot. Autoura suggests the
// amounts from the services no supplier is booked for; the office hands the
// cash over, enters what was paid (with the receipt photo) and settles it
// after the trip. Pounds and dollars are kept apart, never converted.
// Every payment is a paid cost of the trip, in place of the quote's estimate.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, ChevronDown, ChevronRight, Copy, Link2, Loader2, Paperclip, Printer, Trash2, AlertTriangle } from 'lucide-react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { generateWhatsAppLink } from '@/lib/communication-utils'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import {
  CASH_CURRENCIES, HOLDER_ROLES, ROLE_LABELS, cashSheet, floatBalance, needsReceipt, settleChoices,
  type FloatRow, type HolderRole, type Suggestion,
} from '@/lib/trip-cash'
import { msg } from '@/lib/i18n/core'
import { todayLocal } from '@/lib/today'

interface Float extends FloatRow { holder_phone: string | null; note: string | null }
interface Spend {
  id: string; float_id: string; spent_on: string; description: string; amount: number | string
  itinerary_service_id: string | null; receipt_path: string | null; status: string; entered_via?: string
}
interface CashData {
  booking: { booking_number: string | null; trip_name: string | null; start_date: string | null; end_date: string | null }
  floats: Float[]
  spends: Spend[]
  receiptOver: Record<string, number>
  suggestion: { suggestions: Suggestion[]; unpriced: string[] }
  people: Array<{ role: HolderRole; name: string; phone: string | null }>
  services: Array<{ id: string; name: string | null; date: string | null; type: string | null }>
  /** People with their own link to add what they paid (stage B). */
  links?: Array<{ role: string; name: string }>
  canEdit: boolean
}

type Notify = (type: 'success' | 'error' | 'info', message: string) => void

/** On the sheet the holder gets, which is in English. */
const sheetDay = (iso: string | null) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '')

const SETTLE_LABEL = {
  returned: msg('Money came back'),
  kept: msg('Kept for their next trip'),
  paid: msg('Paid them the difference'),
  even: msg('Settle: nothing left'),
} as const

const STATE_STYLE = {
  planned: [msg('Planned'), 'bg-gray-100 text-gray-700'],
  carrying: [msg('Carrying'), 'bg-blue-50 text-blue-700'],
  to_settle: [msg('To settle'), 'bg-amber-50 text-amber-800'],
  settled: [msg('Settled'), 'bg-green-50 text-green-700'],
} as const

async function send(url: string, init: RequestInit): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, init)
    const data = await res.json().catch(() => ({}))
    return res.ok && data?.success ? { ok: true } : { ok: false, error: data?.error || msg('It did not work. Try again.') }
  } catch {
    return { ok: false, error: msg('No connection. Try again.') }
  }
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

export default function TripCashPanel({ bookingId, notify }: { bookingId: string; notify: Notify }) {
  const { t } = useI18n()
  const [data, setData] = useState<CashData | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const today = todayLocal()

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/trip-cash`, { cache: 'no-store' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || !body?.success) throw new Error(body?.error)
      setData(body.data)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [bookingId])
  useEffect(() => { void load() }, [load])

  const run = async (key: string, url: string, init: RequestInit, done?: string) => {
    setBusy(key)
    const r = await send(url, init)
    setBusy(null)
    if (!r.ok) { notify('error', t(r.error!)); return false }
    if (done) notify('success', done)
    await load()
    return true
  }

  if (failed) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-center justify-between gap-3">
        {t('The trip cash could not be loaded.')}
        <button onClick={() => void load()} className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm">{t('Retry')}</button>
      </div>
    )
  }
  if (!data) return <div className="flex items-center gap-2 text-sm text-gray-500 p-4"><Loader2 className="w-4 h-4 animate-spin" />{t('Loading trip cash…')}</div>

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <Banknote className="w-5 h-5 text-green-700 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900">{t('Trip cash')}</h2>
            <p className="text-sm text-gray-600">
              {t("Cash the guide, a representative or your own driver carries to pay on the spot. Pounds and dollars are kept apart. What they pay becomes a cost of the trip, in place of the quote's estimate.")}
            </p>
          </div>
        </div>
        <Totals floats={data.floats} spends={data.spends} />
      </div>

      {data.canEdit && <Suggestions data={data} busy={busy} run={run} bookingId={bookingId} />}

      {data.floats.length === 0 && !data.suggestion.suggestions.length && (
        <p className="text-sm text-gray-500 px-1">{t('Nothing on this trip is paid on the spot. Add someone below if they carry cash anyway.')}</p>
      )}

      {groupByPerson(data.floats).map(group => (
        <PersonCard key={group.key} group={group} data={data} today={today} busy={busy} run={run} notify={notify} bookingId={bookingId} reload={load} />
      ))}

      {data.canEdit && <AddPerson data={data} busy={busy} run={run} bookingId={bookingId} />}
    </div>
  )
}

function Totals({ floats, spends }: { floats: Float[]; spends: Spend[] }) {
  const { t, cash } = useBookingWords()
  const sums = new Map<string, { given: number; spent: number }>()
  for (const f of floats) {
    const b = floatBalance(f, spends, null, '9999-12-31')
    const s = sums.get(f.currency) ?? { given: 0, spent: 0 }
    s.given += Number(f.given)
    s.spent += b.spent
    sums.set(f.currency, s)
  }
  if (!sums.size) return null
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {[...sums].map(([c, s]) => (
        <div key={c} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
          <span className="font-medium text-gray-900">{c}</span>
          <span className="text-gray-600"> · {t('given {amount}', { amount: cash(s.given, c) })} · {t('spent {amount}', { amount: cash(s.spent, c) })} · </span>
          <span className={s.given - s.spent < 0 ? 'text-red-700 font-medium' : 'text-gray-900 font-medium'}>
            {s.given - s.spent < 0 ? t('owed {amount}', { amount: cash(s.spent - s.given, c) }) : t('left {amount}', { amount: cash(s.given - s.spent, c) })}
          </span>
        </div>
      ))}
    </div>
  )
}

type Run = (key: string, url: string, init: RequestInit, done?: string) => Promise<boolean>

/** The suggestion, for the people and currencies nobody has cash for yet. */
function Suggestions({ data, busy, run, bookingId }: { data: CashData; busy: string | null; run: Run; bookingId: string }) {
  const { t, tn, dayMonth, cash } = useBookingWords()
  const has = (s: Suggestion) => data.floats.some(f => f.holder_role === s.role && f.currency === s.currency)
  const open = data.suggestion.suggestions.filter(s => !has(s))
  const [names, setNames] = useState<Record<string, string>>({})
  const [shown, setShown] = useState<string | null>(null)
  if (!open.length && !data.suggestion.unpriced.length) return null
  const nameFor = (s: Suggestion) => names[`${s.role}|${s.currency}`]
    ?? data.floats.find(f => f.holder_role === s.role)?.holder_name
    ?? data.people.find(p => p.role === s.role)?.name ?? ''
  return (
    <div className="rounded-xl border border-green-200 bg-green-50/50 p-4">
      <h3 className="text-sm font-semibold text-gray-900">{t('Suggested from this trip')}</h3>
      <p className="text-xs text-gray-600 mb-3">{t('From the services no supplier is booked for. Change the amount after adding it.')}</p>
      <ul className="space-y-2">
        {open.map(s => {
          const key = `${s.role}|${s.currency}`
          const name = nameFor(s)
          return (
            <li key={key} className="rounded-lg bg-white border border-gray-200 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setShown(shown === key ? null : key)} className="flex items-center gap-1 text-sm font-medium text-gray-900">
                  {shown === key ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  {t(ROLE_LABELS[s.role])}: {cash(s.amount, s.currency)}
                </button>
                <span className="text-xs text-gray-500">{tn(s.items.length, { one: '{count} item', other: '{count} items' })}</span>
                <div className="flex flex-1 min-w-[220px] items-center gap-2 sm:justify-end">
                  <input
                    value={name} onChange={e => setNames({ ...names, [key]: e.target.value })}
                    placeholder={t("{role}'s name", { role: t(ROLE_LABELS[s.role]) })} aria-label={t("{role}'s name", { role: t(ROLE_LABELS[s.role]) })}
                    className="min-w-0 flex-1 sm:flex-none sm:w-48 rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
                  />
                  <button
                    type="button" disabled={!name.trim() || busy === key}
                    onClick={() => void run(key, `/api/bookings/${bookingId}/trip-cash`, json('POST', { holder_role: s.role, holder_name: name, currency: s.currency, planned: s.amount }), t('Added'))}
                    className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
                  >
                    {t('Add')}
                  </button>
                </div>
              </div>
              {shown === key && (
                <ul className="mt-2 space-y-0.5 text-xs text-gray-600">
                  {s.items.map(i => <li key={i.serviceId}>{i.date ? `${dayMonth(i.date)}: ` : ''}{i.name}, {cash(i.amount, i.currency)}</li>)}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      {data.suggestion.unpriced.length > 0 && (
        <p className="mt-3 flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {t('Left out, no rate to turn it into pounds: {names}.', { names: data.suggestion.unpriced.join(', ') })}
        </p>
      )}
    </div>
  )
}

interface PersonGroup { key: string; role: HolderRole; name: string; floats: Float[] }
function groupByPerson(floats: Float[]): PersonGroup[] {
  const out = new Map<string, PersonGroup>()
  for (const f of floats) {
    const key = `${f.holder_role}|${f.holder_name.trim().toLowerCase()}`
    const g = out.get(key) ?? { key, role: f.holder_role as HolderRole, name: f.holder_name, floats: [] }
    g.floats.push(f)
    out.set(key, g)
  }
  return [...out.values()]
}

function PersonCard({ group, data, today, busy, run, notify, bookingId, reload }: {
  group: PersonGroup; data: CashData; today: string; busy: string | null; run: Run; notify: Notify; bookingId: string; reload: () => Promise<void>
}) {
  const { t } = useI18n()
  const sheet = () => cashSheet({
    bookingNumber: data.booking.booking_number ?? '', tripName: data.booking.trip_name ?? '',
    holder: group.name, role: group.role,
    given: group.floats.map(f => ({ currency: f.currency, amount: Number(f.given) || Number(f.planned) })),
    items: data.suggestion.suggestions.filter(s => s.role === group.role && group.floats.some(f => f.currency === s.currency)).flatMap(s => s.items),
    dayLabel: sheetDay,
  })
  const copy = async () => {
    try { await navigator.clipboard.writeText(sheet()); notify('success', t('Copied. Paste it in WhatsApp.')) } catch { notify('error', t('Could not copy')) }
  }
  const print = () => {
    const w = window.open('', '_blank', 'width=600,height=700')
    if (!w) return
    const pre = w.document.createElement('pre')
    pre.style.cssText = 'font: 14px/1.5 system-ui, sans-serif; white-space: pre-wrap; padding: 24px'
    pre.textContent = sheet()
    w.document.body.appendChild(pre)
    w.document.title = `Trip cash, ${group.name}`
    w.print()
  }
  return (
    <div className="rounded-xl border border-gray-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-gray-900 truncate">{group.name}</p>
          <p className="text-xs text-gray-500">{t(ROLE_LABELS[group.role])}</p>
          <HolderPhone group={group} canEdit={data.canEdit} busy={busy} run={run} />
        </div>
        <div className="flex flex-wrap gap-2">
          {data.canEdit && <HolderLink group={group} data={data} bookingId={bookingId} notify={notify} reload={reload} />}
          <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
            <Copy className="w-3.5 h-3.5" />{t('Copy for WhatsApp')}
          </button>
          <button type="button" onClick={print} className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50">
            <Printer className="w-3.5 h-3.5" />{t('Print')}
          </button>
        </div>
      </div>
      <div className="divide-y divide-gray-100">
        {group.floats.map(f => <FloatBlock key={f.id} f={f} data={data} today={today} busy={busy} run={run} />)}
      </div>
    </div>
  )
}

function FloatBlock({ f, data, today, busy, run }: { f: Float; data: CashData; today: string; busy: string | null; run: Run }) {
  const { t, dayMonth, cash } = useBookingWords()
  const { confirm } = useConfirmDialog()
  const spends = data.spends.filter(s => s.float_id === f.id)
  const waiting = spends.filter(s => s.status === 'waiting').length
  const bal = floatBalance(f, data.spends, data.booking.end_date, today)
  const [label, style] = STATE_STYLE[bal.state]
  const [planned, setPlanned] = useState(String(Number(f.planned)))
  const [given, setGiven] = useState(String(Number(f.given) || ''))
  useEffect(() => { setPlanned(String(Number(f.planned))); setGiven(String(Number(f.given) || '')) }, [f.planned, f.given])
  const locked = !!f.settled_at || !data.canEdit
  // Settling is for after the trip; before it ends, only on purpose.
  const [settleEarly, setSettleEarly] = useState(false)
  const url = `/api/trip-cash/${f.id}`

  const settle = async (how: keyof typeof SETTLE_LABEL) => {
    const amount = cash(Math.abs(bal.left), f.currency)
    const message = how === 'returned' ? t('{name} gave back {amount}.', { name: f.holder_name, amount })
      : how === 'kept' ? t('{name} keeps {amount} for their next trip. It is recorded here.', { name: f.holder_name, amount })
      : how === 'paid' ? t('{name} was paid {amount} they spent over.', { name: f.holder_name, amount })
      : t('Nothing is left either way.')
    if (!(await confirm({ title: t(SETTLE_LABEL[how]), message, confirmText: t('Settle') }))) return
    await run(`settle-${f.id}`, url, json('PATCH', { settle: how }), t('Settled'))
  }

  return (
    <div className="px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-gray-900">{f.currency}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs ${style}`}>{t(label)}</span>
        {bal.over && !f.settled_at && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">{t('Spent more than planned')}</span>}
        {!locked && spends.length === 0 && (
          <button
            type="button" aria-label={t('Remove {currency} cash', { currency: f.currency })} disabled={busy === `del-${f.id}`}
            onClick={async () => { if (await confirm({ title: t('Remove this cash?'), message: `${f.holder_name}, ${f.currency}.`, confirmText: t('Remove'), variant: 'danger' })) void run(`del-${f.id}`, url, { method: 'DELETE' }) }}
            className="ml-auto text-gray-400 hover:text-red-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={t('Planned')}>
          {locked ? <span>{cash(f.planned, f.currency)}</span> : (
            <input inputMode="decimal" value={planned} onChange={e => setPlanned(e.target.value)} aria-label={t('Planned')}
              onBlur={() => { if (Number(planned) !== Number(f.planned)) void run(`plan-${f.id}`, url, json('PATCH', { planned: Number(planned) || 0 })) }}
              className="w-full rounded-lg border border-gray-300 px-2 py-1 text-sm" />
          )}
        </Field>
        <Field label={f.given_on ? t('Given {day}', { day: dayMonth(f.given_on) }) : t('Given')}>
          {locked ? <span>{cash(f.given, f.currency)}</span> : (
            <div className="flex gap-1">
              <input inputMode="decimal" value={given} onChange={e => setGiven(e.target.value)} placeholder="0" aria-label={t('Given')}
                className="w-full min-w-0 rounded-lg border border-gray-300 px-2 py-1 text-sm" />
              {Number(given || 0) !== Number(f.given) ? (
                <button type="button" disabled={busy === `give-${f.id}`} onClick={() => void run(`give-${f.id}`, url, json('PATCH', { given: Number(given) || 0 }), t('Saved'))}
                  className="rounded-lg bg-green-700 px-2 text-xs font-medium text-white">{t('Save')}</button>
              ) : Number(f.given) === 0 && Number(f.planned) > 0 ? (
                <button type="button" disabled={busy === `give-${f.id}`} onClick={() => void run(`give-${f.id}`, url, json('PATCH', { given: Number(f.planned) }), t('Handed over'))}
                  className="whitespace-nowrap rounded-lg border border-green-700 px-2 text-xs font-medium text-green-700">{t('Hand over')}</button>
              ) : null}
            </div>
          )}
        </Field>
        <Field label={t('Spent')}><span>{cash(bal.spent, f.currency)}</span></Field>
        <Field label={bal.left < 0 ? t('Owed to them') : t('Left')}>
          <span className={bal.left < 0 ? 'font-medium text-red-700' : 'font-medium text-gray-900'}>{cash(Math.abs(bal.left), f.currency)}</span>
        </Field>
      </div>

      {spends.length > 0 && (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-100">
          {spends.map(s => (
            <li key={s.id} className="flex flex-wrap items-start gap-2 px-3 py-2 text-sm">
              <span className="w-14 shrink-0 text-xs text-gray-500">{dayMonth(s.spent_on)}</span>
              <span className={`min-w-0 flex-1 break-words ${s.status === 'rejected' ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                {s.description}
                {s.status === 'waiting' && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">{s.entered_via === 'whatsapp' ? t('Read from their WhatsApp photo: check the amount: not counted yet') : t('Sent by {name}: not counted yet', { name: f.holder_name })}</span>}
                {s.status === 'rejected' && <span className="ml-2 text-xs text-red-700 no-underline">{t('rejected')}</span>}
              </span>
              {s.receipt_path ? (
                <a href={`/api/trip-cash/spends/${s.id}/receipt`} target="_blank" rel="noreferrer" aria-label={t('Open the receipt')} className="text-blue-700"><Paperclip className="w-4 h-4" /></a>
              ) : needsReceipt(Number(s.amount), f.currency, data.receiptOver) ? (
                <span className="text-xs text-amber-700">{t('no receipt')}</span>
              ) : null}
              <span className="shrink-0 tabular-nums text-gray-900">{cash(s.amount, f.currency)}</span>
              {!locked && (
                <button type="button" aria-label={t('Remove {name}', { name: s.description })} disabled={busy === `rm-${s.id}`}
                  onClick={async () => { if (await confirm({ title: t('Remove this payment?'), message: t('{name}, {amount}. Its cost and receipt are removed too.', { name: s.description, amount: cash(s.amount, f.currency) }), confirmText: t('Remove'), variant: 'danger' })) void run(`rm-${s.id}`, `/api/trip-cash/spends/${s.id}`, { method: 'DELETE' }, t('Removed')) }}
                  className="text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
              )}
              {!locked && s.status === 'waiting' && <Decide s={s} data={data} busy={busy} run={run} />}
            </li>
          ))}
        </ul>
      )}

      {!locked && <AddSpend f={f} data={data} today={today} busy={busy} run={run} />}

      {f.settled_at ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-green-800">
          {t('Settled {day}: {how}', { day: dayMonth(f.settled_at), how: t(SETTLE_LABEL[f.settle_how as keyof typeof SETTLE_LABEL] ?? String(f.settle_how)) })}
          {Number(f.settle_amount) > 0 && `, ${cash(Number(f.settle_amount), f.currency)}`}
          {data.canEdit && (
            <button type="button" onClick={() => void run(`unsettle-${f.id}`, url, json('PATCH', { unsettle: true }), t('Opened again'))} className="text-xs text-gray-600 underline">{t('Open again')}</button>
          )}
        </div>
      ) : data.canEdit && waiting > 0 ? (
        <p className="text-xs text-amber-800">{t('Accept or reject what {name} sent before settling.', { name: f.holder_name })}</p>
      ) : data.canEdit && (Number(f.given) > 0 || bal.spent > 0) && bal.state !== 'to_settle' && !settleEarly ? (
        <button type="button" onClick={() => setSettleEarly(true)} className="block text-xs text-gray-500 underline">
          {t('Settle now (before the trip ends)')}
        </button>
      ) : data.canEdit && (Number(f.given) > 0 || bal.spent > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {bal.state === 'to_settle' && <span className="text-xs text-amber-800">{t('The trip has ended: settle the cash.')}</span>}
          {settleChoices(bal.left).map(how => (
            <button key={how} type="button" disabled={busy === `settle-${f.id}`} onClick={() => void settle(how)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-800 hover:bg-gray-50">
              {t(SETTLE_LABEL[how])}{how !== 'even' ? `: ${cash(Math.abs(bal.left), f.currency)}` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Accept a payment the holder sent (optionally for a priced service), or reject it. */
function Decide({ s, data, busy, run }: { s: Spend; data: CashData; busy: string | null; run: Run }) {
  const { t, dayMonth } = useBookingWords()
  const [service, setService] = useState(s.itinerary_service_id ?? '')
  const url = `/api/trip-cash/spends/${s.id}`
  return (
    <div className="flex w-full flex-wrap items-center gap-2 pl-16">
      {data.services.length > 0 && (
        <select aria-label={t('What it paid for')} value={service} onChange={e => setService(e.target.value)} className="max-w-full rounded-lg border border-gray-300 px-2 py-1 text-xs">
          <option value="">{t('Not a priced service')}</option>
          {data.services.map(x => <option key={x.id} value={x.id}>{[dayMonth(x.date), x.name].filter(Boolean).join(' · ')}</option>)}
        </select>
      )}
      <button type="button" disabled={busy === `ok-${s.id}`} onClick={() => void run(`ok-${s.id}`, url, json('PATCH', { decide: 'accept', service_id: service || null }), t('Accepted: it is a cost of the trip now'))}
        className="rounded-lg bg-green-700 px-2.5 py-1 text-xs font-medium text-white">{t('Accept')}</button>
      <button type="button" disabled={busy === `no-${s.id}`} onClick={() => void run(`no-${s.id}`, url, json('PATCH', { decide: 'reject' }), t('Rejected'))}
        className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700">{t('Reject')}</button>
    </div>
  )
}

/**
 * Their WhatsApp number, saved on all their cash. A receipt photo sent from
 * it is read into a payment (stage C), and their link opens in WhatsApp.
 */
function HolderPhone({ group, canEdit, busy, run }: { group: PersonGroup; canEdit: boolean; busy: string | null; run: Run }) {
  const { t } = useI18n()
  const saved = group.floats.find(f => f.holder_phone)?.holder_phone ?? ''
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(saved)
  const key = `phone|${group.key}`
  const save = async () => {
    let ok = true
    // Settled cash is closed; only open cash is matched to their photos.
    const open = group.floats.filter(f => !f.settled_at)
    for (const f of open) {
      ok = (await run(key, `/api/trip-cash/${f.id}`, json('PATCH', { holder_phone: value.trim() }), f === open[open.length - 1] ? t('Number saved') : undefined)) && ok
      if (!ok) break
    }
    if (ok) setEditing(false)
  }
  if (!editing) {
    if (!saved && (!canEdit || group.floats.every(f => f.settled_at))) return null
    return (
      <p className="text-xs text-gray-500 mt-0.5">
        {saved ? <>WhatsApp {saved}</> : <span className="text-amber-700">{t('No WhatsApp number: their receipt photos can’t be read')}</span>}
        {canEdit && group.floats.some(f => !f.settled_at) && (
          <button type="button" onClick={() => { setValue(saved); setEditing(true) }} className="ml-2 text-green-700 hover:underline">
            {saved ? t('change') : t('Add number')}
          </button>
        )}
      </p>
    )
  }
  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        value={value} onChange={e => setValue(e.target.value)} inputMode="tel" placeholder="+20 100 123 4567" aria-label={t('Their WhatsApp number')}
        className="w-44 rounded-lg border border-gray-300 px-2 py-1 text-xs"
      />
      <button type="button" disabled={busy === key} onClick={() => void save()} className="rounded-lg bg-green-700 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50">{t('Save')}</button>
      <button type="button" onClick={() => setEditing(false)} className="text-xs text-gray-600">{t('Cancel')}</button>
    </div>
  )
}

/** The person's own link, to add what they paid from their phone (stage B). */
function HolderLink({ group, data, bookingId, notify, reload }: { group: PersonGroup; data: CashData; bookingId: string; notify: Notify; reload: () => Promise<void> }) {
  const { t, language } = useI18n()
  const { confirm } = useConfirmDialog()
  const [busy, setBusy] = useState(false)
  const has = (data.links ?? []).some(l => l.role === group.role && l.name.trim().toLowerCase() === group.name.trim().toLowerCase())
  const body = JSON.stringify({ holder_role: group.role, holder_name: group.name })
  const url = `/api/bookings/${bookingId}/trip-cash/link`

  const share = async () => {
    setBusy(true)
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
      const out = await res.json().catch(() => ({}))
      if (!res.ok || !out.success) throw new Error(out.error || msg('The link could not be made.'))
      // In the sender's language, as the page then opens; the page also offers English.
      const link = language === 'en' ? out.data.url : `${out.data.url}?lang=${language}`
      const text = `${t('{name}, this is your trip cash for {trip}. Add what you pay here, with a photo of the receipt:', { name: group.name, trip: data.booking.trip_name || data.booking.booking_number || t('the trip') })}\n${link}`
      try { await navigator.clipboard.writeText(text) } catch { /* the WhatsApp window still carries it */ }
      if (out.data.phone) window.open(generateWhatsAppLink(out.data.phone, text), '_blank', 'noopener')
      notify('success', out.data.phone ? t('Link copied. WhatsApp opened with it.') : t('Link copied. Paste it in WhatsApp.'))
      await reload()
    } catch (e) {
      notify('error', e instanceof Error ? t(e.message) : t('The link could not be made.'))
    } finally {
      setBusy(false)
    }
  }
  const stop = async () => {
    if (!(await confirm({ title: t('Stop their link?'), message: t("{name}'s link stops working. You can make a new one.", { name: group.name }), confirmText: t('Stop it'), variant: 'danger' }))) return
    setBusy(true)
    const res = await fetch(url, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body }).catch(() => null)
    setBusy(false)
    if (!res?.ok) { notify('error', t('The link could not be stopped.')); return }
    notify('success', t('Link stopped'))
    await reload()
  }
  return (
    <>
      <button type="button" disabled={busy} onClick={() => void share()} className="inline-flex items-center gap-1 rounded-lg border border-green-700 px-2.5 py-1.5 text-xs font-medium text-green-700 hover:bg-green-50">
        <Link2 className="w-3.5 h-3.5" />{has ? t('Send their link again') : t('Send them their link')}
      </button>
      {has && <button type="button" disabled={busy} onClick={() => void stop()} className="text-xs text-gray-500 underline">{t('Stop link')}</button>}
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-500">{label}</p>
      <div className="text-sm text-gray-900">{children}</div>
    </div>
  )
}

function AddSpend({ f, data, today, busy, run }: { f: Float; data: CashData; today: string; busy: string | null; run: Run }) {
  const { t, dayMonth, cash } = useBookingWords()
  const [open, setOpen] = useState(false)
  const [what, setWhat] = useState('')
  const [amount, setAmount] = useState('')
  const [on, setOn] = useState(today)
  const [service, setService] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const key = `spend-${f.id}`
  const receiptNeeded = needsReceipt(Number(amount), f.currency, data.receiptOver) && !file
  const pick = (id: string) => {
    setService(id)
    const s = data.services.find(x => x.id === id)
    if (s && !what) setWhat(s.name ?? '')
    if (s?.date && on === today) setOn(s.date.slice(0, 10))
  }
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-green-700 hover:underline">{`+ ${t('Add what they spent')}`}</button>
  }
  const save = async () => {
    const form = new FormData()
    form.set('description', what)
    form.set('amount', amount)
    form.set('spent_on', on)
    if (service) form.set('service_id', service)
    if (file) form.set('receipt', file)
    if (await run(key, `/api/trip-cash/${f.id}/spends`, { method: 'POST', body: form }, t('Payment added'))) {
      setWhat(''); setAmount(''); setService(''); setFile(null); setOpen(false)
    }
  }
  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_8rem_9rem]">
        <select value={service} onChange={e => pick(e.target.value)} aria-label={t('Pays for')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm sm:col-span-3">
          <option value="">{t('Pays for: something not in the quote')}</option>
          {data.services.map(s => <option key={s.id} value={s.id}>{s.date ? `${dayMonth(s.date)}: ` : ''}{s.name}</option>)}
        </select>
        <input value={what} onChange={e => setWhat(e.target.value)} placeholder={t('What was paid')} aria-label={t('What was paid')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        <input value={amount} onChange={e => setAmount(e.target.value)} inputMode="decimal" placeholder={t('Amount, {currency}', { currency: f.currency })} aria-label={t('Amount')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        <input type="date" value={on} onChange={e => setOn(e.target.value)} aria-label={t('Day paid')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
      </div>
      <label className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
        <Paperclip className="w-4 h-4" />
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        {receiptNeeded && <span className="text-xs text-amber-800">{t('A receipt photo is needed above {amount}', { amount: cash(data.receiptOver[f.currency], f.currency) })}</span>}
      </label>
      <div className="flex gap-2">
        <button type="button" onClick={() => void save()} disabled={!what.trim() || !(Number(amount) > 0) || receiptNeeded || busy === key}
          className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
          {busy === key ? t('Saving…') : t('Add')}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
      </div>
    </div>
  )
}

function AddPerson({ data, busy, run, bookingId }: { data: CashData; busy: string | null; run: Run; bookingId: string }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<HolderRole>('guide')
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<string>('EGP')
  const [planned, setPlanned] = useState('')
  const known = useMemo(() => data.people.filter(p => p.role === role), [data.people, role])
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-green-700 hover:underline">{`+ ${t('Give cash to someone')}`}</button>
  }
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2">
      <div className="grid gap-2 sm:grid-cols-4">
        <select value={role} onChange={e => setRole(e.target.value as HolderRole)} aria-label={t('Who')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
          {HOLDER_ROLES.map(r => <option key={r} value={r}>{t(ROLE_LABELS[r])}</option>)}
        </select>
        <input list={`people-${role}`} value={name} onChange={e => setName(e.target.value)} placeholder={t('Name')} aria-label={t('Name')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
        <datalist id={`people-${role}`}>{known.map(p => <option key={p.name} value={p.name} />)}</datalist>
        <select value={currency} onChange={e => setCurrency(e.target.value)} aria-label={t('Currency')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm">
          {CASH_CURRENCIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <input value={planned} onChange={e => setPlanned(e.target.value)} inputMode="decimal" placeholder={t('Amount')} aria-label={t('Amount')} className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm" />
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={!name.trim() || busy === 'add'}
          onClick={async () => { if (await run('add', `/api/bookings/${bookingId}/trip-cash`, json('POST', { holder_role: role, holder_name: name, currency, planned: Number(planned) || 0 }), t('Added'))) { setName(''); setPlanned(''); setOpen(false) } }}
          className="rounded-lg bg-green-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">{t('Add')}</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
      </div>
    </div>
  )
}
