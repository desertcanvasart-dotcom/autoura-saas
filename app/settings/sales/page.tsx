'use client'

// ============================================
// Settings → Sales and discounts
// ============================================
// docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md, stages 1 and 4. The sale goes on
// customer quotes for the chosen tours (lib/promotions/sale); a coupon only
// when its code is given. Partners' prices never change. Reads and writes
// /api/tour-promotions.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, Loader2, Plus, Ticket } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { breakEvenPercent, markupLeft, type Promotion, type PromotionState } from '@/lib/promotions/sale'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

type Sale = Promotion & { state: PromotionState; tours: string[]; uses: number }
interface Tour { id: string; code: string | null; name: string; dayTour: boolean; draft: boolean }
interface Data { today: string; currency: string; markup: number; sales: Sale[]; tours: Tour[] }

interface Form {
  id: string | null
  name: string
  kind: 'percent' | 'fixed'
  value: string
  currency: string
  starts_on: string
  ends_on: string
  travel_from: string
  travel_to: string
  tours: string[]
  /** A coupon: only with its code. */
  coupon: boolean
  code: string
  all_tours: boolean
  max_uses: string
}

const STATE: Record<PromotionState, { label: string; tone: string }> = {
  live: { label: msg('On now'), tone: 'bg-green-100 text-green-800' },
  scheduled: { label: msg('Starts later'), tone: 'bg-blue-100 text-blue-800' },
  draft: { label: msg('Draft'), tone: 'bg-gray-100 text-gray-700' },
  ended: { label: msg('Ended'), tone: 'bg-gray-100 text-gray-500' },
  stopped: { label: msg('Stopped'), tone: 'bg-gray-100 text-gray-500' },
}
const ORDER: PromotionState[] = ['live', 'scheduled', 'draft', 'ended', 'stopped']

const input = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent'
const label = 'block text-xs font-medium text-gray-600 mb-1'
const primary = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50'
const plain = 'px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50'

export default function SalesPage() {
  const { t, tn, date, money, locale } = useI18n()
  const dialog = useConfirmDialog()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const read = await fetch('/api/tour-promotions').then(r => r.json()).catch(() => null)
    if (read?.success) { setData(read); setError(null) } else setError(read?.error || msg('The sales could not be loaded.'))
  }, [])
  useEffect(() => { void load() }, [load])

  const post = async (payload: Record<string, unknown>, done: string) => {
    setBusy(true)
    try {
      const res = await fetch('/api/tour-promotions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const out = await res.json()
      if (!out.success) throw new Error(out.error)
      showToast('success', done)
      await load()
      return true
    } catch (e) {
      showToast('error', t((e as Error).message || 'Something went wrong'))
      return false
    } finally {
      setBusy(false)
    }
  }

  const start = async (s: Sale) => {
    const now = s.starts_on <= data!.today
    const which = s.all_tours ? t('any tour') : tn(s.tours.length, { one: 'this tour', other: 'these {count} tours' })
    const from = now ? t('From now') : t('From {date}', { date: date(s.starts_on) })
    if (await dialog.confirm({
      title: t('Start “{name}”?', { name: s.name }),
      message: [
        s.code
          ? t('{from} until {to}, customers who give code {code} get the discount on {tours}.', { from, to: date(s.ends_on), code: s.code, tours: which })
          : t('{from} until {to}, new customer quotes for {tours} get the sale price.', { from, to: date(s.ends_on), tours: which }),
        now ? t('Once it is on, you can stop it but not change it.') : t('You can change it until its first day.'),
      ].join(' '),
      confirmText: s.code ? t('Start the coupon') : t('Start the sale'),
    })) await post({ action: 'start', id: s.id }, now ? t('It is on.') : t('It is set to start.'))
  }
  const stop = async (s: Sale) => {
    if (await dialog.confirm({
      title: t('Stop “{name}”?', { name: s.name }),
      message: [
        s.code ? t('Code {code} stops working.', { code: s.code }) : '',
        t('New quotes go back to the regular price. Quotes that already have the sale keep it until {date}, as the customer was told.', { date: date(s.ends_on) }),
      ].filter(Boolean).join(' '),
      confirmText: t('Stop the sale'),
    })) await post({ action: 'stop', id: s.id }, t('The sale is stopped.'))
  }
  const remove = async (s: Sale) => {
    if (await dialog.confirm({ title: t('Delete “{name}”?', { name: s.name }), message: t('It has not been on, so no quote is affected.'), confirmText: t('Delete') })) {
      await post({ action: 'delete', id: s.id }, t('Deleted.'))
    }
  }
  const edit = (s: Sale | null, coupon = false) => setForm(s
    ? {
        ...s, value: String(s.value), currency: s.currency ?? data!.currency, travel_from: s.travel_from ?? '', travel_to: s.travel_to ?? '',
        coupon: !!s.code, code: s.code ?? '', max_uses: s.max_uses === null ? '' : String(s.max_uses),
      }
    : {
        id: null, name: '', kind: 'percent', value: '', currency: data!.currency, starts_on: data!.today, ends_on: '', travel_from: '', travel_to: '', tours: [],
        coupon, code: '', all_tours: false, max_uses: '',
      })

  if (error) {
    return <div className="m-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{t(error)}</div>
  }
  if (!data) {
    return <div className="flex items-center gap-2 text-gray-500 py-12 justify-center"><Loader2 className="w-5 h-5 animate-spin" /> {t('Loading…')}</div>
  }

  const sales = [...data.sales].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
  const nameOf = new Map(data.tours.map(tour => [tour.id, tour.name]))
  const travelText = (s: Pick<Sale, 'travel_from' | 'travel_to'>) =>
    s.travel_from && s.travel_to ? t('trips leaving {from} to {to}', { from: date(s.travel_from), to: date(s.travel_to) })
      : s.travel_from ? t('trips leaving from {date}', { date: date(s.travel_from) })
        : s.travel_to ? t('trips leaving up to {date}', { date: date(s.travel_to) }) : t('any travel date')

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-4">
      <p className="text-xs text-gray-500">
        {t('A sale goes on customer quotes for the tours you choose. A coupon does the same, but only for a customer who gives its code (on your website’s form, or to you; enter it on the quote’s Sale card). Neither changes a partner’s price, applies to a departure in one of your peak seasons, or goes below what a trip costs you. The customer gets the better of two sales or a sale and a coupon, never both.')}
      </p>

      {form
        ? <SaleForm key={form.id ?? 'new'} data={data} form={form} setForm={setForm} busy={busy}
            onSave={async () => { if (await post({ action: 'save', ...form }, t('Saved.'))) setForm(null) }} />
        : <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => edit(null)}><Plus className="w-4 h-4" /> {t('New sale')}</button>
            <button type="button" className={plain + ' inline-flex items-center gap-1.5'} onClick={() => edit(null, true)}><Ticket className="w-4 h-4" /> {t('New coupon')}</button>
          </div>}

      {sales.length === 0 && !form && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          {t('No sales or coupons yet. Make one, choose its tours, and start it when you are ready.')}
        </div>
      )}

      {sales.filter(s => s.id !== form?.id).map(s => (
        <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-medium text-gray-900 flex flex-wrap items-center gap-2">
              {s.name}
              {s.code && <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono text-xs text-amber-900">{s.code}</span>}
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATE[s.state].tone}`}>{t(STATE[s.state].label, undefined, 'sale')}</span>
            </p>
            <p className="text-sm text-gray-700 mt-1">
              {s.kind === 'percent' ? t('{percent}% off', { percent: s.value.toLocaleString(locale) }) : t('{amount} off per person', { amount: money(s.value, s.currency) })} · {t('{from} to {to}', { from: date(s.starts_on), to: date(s.ends_on) })} · {travelText(s)}
            </p>
            {s.code && (
              <p className="text-xs text-gray-600 mt-1">
                {s.max_uses !== null
                  ? tn(s.uses, { one: 'Used by {count} confirmed booking of {max}', other: 'Used by {count} confirmed bookings of {max}' }, { max: s.max_uses })
                  : tn(s.uses, { one: 'Used by {count} confirmed booking', other: 'Used by {count} confirmed bookings' })} · {t('once per customer')}
              </p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              {s.all_tours ? t('All tours') : s.tours.length === 0 ? t('No tours chosen yet')
                : s.tours.slice(0, 3).map(id => nameOf.get(id) ?? t('Tour')).join(', ') + (s.tours.length > 3 ? ` ${t('and {count} more', { count: s.tours.length - 3 })}` : '')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(s.state === 'draft' || s.state === 'scheduled') && <>
              <button type="button" className={plain} disabled={busy || !!form} onClick={() => remove(s)}>{t('Delete')}</button>
              <button type="button" className={plain} disabled={busy || !!form} onClick={() => edit(s)}>{t('Edit')}</button>
            </>}
            {s.state === 'draft' && <button type="button" className={primary} disabled={busy || !!form} onClick={() => start(s)}>{t('Start', undefined, 'sale')}</button>}
            {s.state === 'live' && <button type="button" className={plain} disabled={busy} onClick={() => stop(s)}>{t('Stop')}</button>}
          </div>
        </div>
      ))}
    </div>
  )
}

function SaleForm({ data, form, setForm, busy, onSave }: {
  data: Data; form: Form; setForm: (f: Form | null) => void; busy: boolean; onSave: () => void
}) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | 'day' | 'package'>('all')
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch })
  const chosen = useMemo(() => new Set(form.tours), [form.tours])
  const q = search.trim().toLowerCase()
  const shown = data.tours.filter(tour =>
    (type === 'all' || tour.dayTour === (type === 'day')) && (!q || `${tour.name} ${tour.code ?? ''}`.toLowerCase().includes(q)))
  const allShown = shown.length > 0 && shown.every(tour => chosen.has(tour.id))
  const toggleShown = () => {
    const ids = new Set(shown.map(tour => tour.id))
    set({ tours: allShown ? form.tours.filter(id => !ids.has(id)) : [...new Set([...form.tours, ...ids])] })
  }

  const percent = form.kind === 'percent' ? Number(form.value) : 0
  const left = percent > 0 && percent < 100 ? markupLeft(data.markup, percent) : null

  return (
    <form className="bg-white border border-gray-200 rounded-xl p-4 space-y-4" onSubmit={e => { e.preventDefault(); onSave() }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="sale-name">{t('Name (customers see it)')}</label>
          <input id="sale-name" className={input} value={form.name} maxLength={80} placeholder={form.coupon ? t('Newsletter offer') : t('Winter sale')} onChange={e => set({ name: e.target.value })} />
        </div>
        {form.coupon && <>
          <div>
            <label className={label} htmlFor="sale-code">{t('Code (customers type it)')}</label>
            <input id="sale-code" className={`${input} font-mono uppercase`} value={form.code} maxLength={30} placeholder="WINTER10"
              onChange={e => set({ code: e.target.value.toUpperCase().replace(/\s+/g, '') })} />
          </div>
          <div>
            <label className={label} htmlFor="sale-max">{t('How many bookings can use it (optional)')}</label>
            <input id="sale-max" className={input} type="number" min="1" step="1" value={form.max_uses} placeholder={t('No limit')} onChange={e => set({ max_uses: e.target.value })} />
          </div>
          <p className="sm:col-span-2 text-xs text-gray-600 -mt-2">
            {t('Each customer can use a code once. A use counts when a booking is confirmed, and is given back if the booking is cancelled.')}
          </p>
        </>}
        <div>
          <label className={label} htmlFor="sale-kind">{t('Take off')}</label>
          <select id="sale-kind" className={input} value={form.kind} onChange={e => set({ kind: e.target.value as Form['kind'] })}>
            <option value="percent">{t('A percentage')}</option>
            <option value="fixed">{t('An amount per person')}</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="sale-value">{form.kind === 'percent' ? t('Percentage') : t('Amount per person, in {currency}', { currency: form.currency })}</label>
          <input id="sale-value" className={input} type="number" min="0" step="any" value={form.value} onChange={e => set({ value: e.target.value })} />
        </div>
      </div>
      {left !== null && (
        <p className={`text-xs ${left < 0 ? 'text-red-700' : 'text-gray-600'}`}>
          {left < 0
            ? t('At your usual {markup}% markup this is below cost, so it would not be applied. The most you can take off is about {most}%.', { markup: data.markup, most: breakEvenPercent(data.markup) })
            : t('At your usual {markup}% markup, {left}% is left after the sale.', { markup: data.markup, left })}
        </p>
      )}
      {form.kind === 'fixed' && (
        <p className="text-xs text-gray-600">{t('This comes off each adult’s price. A child who pays half gets half of it.')}</p>
      )}

      <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {([['starts_on', msg('First day of the sale')], ['ends_on', msg('Last day of the sale')], ['travel_from', msg('Trips leaving from (optional)')], ['travel_to', msg('Trips leaving up to (optional)')]] as const).map(([key, text]) => (
          <div key={key}>
            <label className={label} htmlFor={`sale-${key}`}>{t(text)}</label>
            <input id={`sale-${key}`} className={input} type="date" value={form[key]} onChange={e => set({ [key]: e.target.value })} />
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-600">{t('The sale price ends with the sale: a customer has to accept their quote by the last day.')}</p>

      {form.coupon && (
        <label className="flex items-center gap-2 text-sm text-gray-800">
          <input type="checkbox" checked={form.all_tours} onChange={e => set({ all_tours: e.target.checked })} />
          {t('For all tours (also a trip that is not one of your tours)')}
        </label>
      )}

      {!form.all_tours && <fieldset>
        <legend className={label}>{form.coupon ? t('Tours the code is for ({count} chosen)', { count: form.tours.length }) : t('Tours in the sale ({count} chosen)', { count: form.tours.length })}</legend>
        <div className="flex flex-wrap gap-2 mb-2">
          <input aria-label={t('Search tours')} className={`${input} sm:w-64`} value={search} placeholder={t('Search tours…')} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
          <select aria-label={t('Type of tour')} className={`${input} sm:w-44`} value={type} onChange={e => setType(e.target.value as typeof type)}>
            <option value="all">{t('All tours')}</option>
            <option value="day">{t('Day tours')}</option>
            <option value="package">{t('Packages')}</option>
          </select>
          <button type="button" className={plain} disabled={shown.length === 0} onClick={toggleShown}>
            {allShown ? t('Clear these') : t('Choose these {count}', { count: shown.length })}
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
          {shown.map(tour => (
            <label key={tour.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
              <input type="checkbox" className="shrink-0" checked={chosen.has(tour.id)}
                onChange={() => set({ tours: chosen.has(tour.id) ? form.tours.filter(x => x !== tour.id) : [...form.tours, tour.id] })} />
              <span className="min-w-0 flex-1 text-gray-900">{tour.name}</span>
              <span className="shrink-0 text-xs text-gray-500">{tour.draft ? `${t('Draft')} · ` : ''}{tour.dayTour ? t('Day tour') : t('Package')}</span>
            </label>
          ))}
          {shown.length === 0 && <p className="p-3 text-sm text-gray-500">{t('No tours match.')}</p>}
        </div>
      </fieldset>}

      <div className="flex justify-end gap-2">
        <button type="button" className={plain} disabled={busy} onClick={() => setForm(null)}>{t('Cancel')}</button>
        <button type="submit" className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} {t('Save')}</button>
      </div>
    </form>
  )
}
