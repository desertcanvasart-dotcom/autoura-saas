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
import { formatMoney } from '@/lib/currency-totals'
import { formatDateOnly } from '@/lib/date-utils'
import { breakEvenPercent, markupLeft, type Promotion, type PromotionState } from '@/lib/promotions/sale'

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
  live: { label: 'On now', tone: 'bg-green-100 text-green-800' },
  scheduled: { label: 'Starts later', tone: 'bg-blue-100 text-blue-800' },
  draft: { label: 'Draft', tone: 'bg-gray-100 text-gray-700' },
  ended: { label: 'Ended', tone: 'bg-gray-100 text-gray-500' },
  stopped: { label: 'Stopped', tone: 'bg-gray-100 text-gray-500' },
}
const ORDER: PromotionState[] = ['live', 'scheduled', 'draft', 'ended', 'stopped']

const input = 'w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent'
const label = 'block text-xs font-medium text-gray-600 mb-1'
const primary = 'inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50'
const plain = 'px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50'

const day = (d: string) => formatDateOnly(d, 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const travelText = (s: Pick<Sale, 'travel_from' | 'travel_to'>) =>
  s.travel_from && s.travel_to ? `trips leaving ${day(s.travel_from)} to ${day(s.travel_to)}`
    : s.travel_from ? `trips leaving from ${day(s.travel_from)}`
      : s.travel_to ? `trips leaving up to ${day(s.travel_to)}` : 'any travel date'

export default function SalesPage() {
  const dialog = useConfirmDialog()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const read = await fetch('/api/tour-promotions').then(r => r.json()).catch(() => null)
    if (read?.success) { setData(read); setError(null) } else setError(read?.error || 'The sales could not be loaded.')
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
      showToast('error', (e as Error).message || 'Something went wrong')
      return false
    } finally {
      setBusy(false)
    }
  }

  const start = async (s: Sale) => {
    const now = s.starts_on <= data!.today
    const which = s.all_tours ? 'any tour' : s.tours.length === 1 ? 'this tour' : `these ${s.tours.length} tours`
    if (await dialog.confirm({
      title: `Start “${s.name}”?`,
      message: `${now ? 'From now' : `From ${day(s.starts_on)}`} until ${day(s.ends_on)}, ${s.code
        ? `customers who give code ${s.code} get the discount on ${which}.`
        : `new customer quotes for ${which} get the sale price.`} ${now ? 'Once it is on, you can stop it but not change it.' : 'You can change it until its first day.'}`,
      confirmText: s.code ? 'Start the coupon' : 'Start the sale',
    })) await post({ action: 'start', id: s.id }, now ? 'It is on.' : 'It is set to start.')
  }
  const stop = async (s: Sale) => {
    if (await dialog.confirm({
      title: `Stop “${s.name}”?`,
      message: `${s.code ? `Code ${s.code} stops working. ` : ''}New quotes go back to the regular price. Quotes that already have the sale keep it until ${day(s.ends_on)}, as the customer was told.`,
      confirmText: 'Stop the sale',
    })) await post({ action: 'stop', id: s.id }, 'The sale is stopped.')
  }
  const remove = async (s: Sale) => {
    if (await dialog.confirm({ title: `Delete “${s.name}”?`, message: 'It has not been on, so no quote is affected.', confirmText: 'Delete' })) {
      await post({ action: 'delete', id: s.id }, 'Deleted.')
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
    return <div className="m-6 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{error}</div>
  }
  if (!data) {
    return <div className="flex items-center gap-2 text-gray-500 py-12 justify-center"><Loader2 className="w-5 h-5 animate-spin" /> Loading…</div>
  }

  const sales = [...data.sales].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
  const nameOf = new Map(data.tours.map(t => [t.id, t.name]))

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-4">
      <p className="text-xs text-gray-500">
        A sale goes on customer quotes for the tours you choose. A coupon does the same, but only for a customer who gives
        its code (on your website&rsquo;s form, or to you; enter it on the quote&rsquo;s Sale card). Neither changes a partner&rsquo;s
        price, applies to a departure in one of your peak seasons, or goes below what a trip costs you. The customer gets the
        better of two sales or a sale and a coupon, never both.
      </p>

      {form
        ? <SaleForm key={form.id ?? 'new'} data={data} form={form} setForm={setForm} busy={busy}
            onSave={async () => { if (await post({ action: 'save', ...form }, 'Saved.')) setForm(null) }} />
        : <div className="flex flex-wrap gap-2">
            <button type="button" className={primary} onClick={() => edit(null)}><Plus className="w-4 h-4" /> New sale</button>
            <button type="button" className={plain + ' inline-flex items-center gap-1.5'} onClick={() => edit(null, true)}><Ticket className="w-4 h-4" /> New coupon</button>
          </div>}

      {sales.length === 0 && !form && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          No sales or coupons yet. Make one, choose its tours, and start it when you are ready.
        </div>
      )}

      {sales.filter(s => s.id !== form?.id).map(s => (
        <div key={s.id} className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-medium text-gray-900 flex flex-wrap items-center gap-2">
              {s.name}
              {s.code && <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono text-xs text-amber-900">{s.code}</span>}
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATE[s.state].tone}`}>{STATE[s.state].label}</span>
            </p>
            <p className="text-sm text-gray-700 mt-1">
              {s.kind === 'percent' ? `${s.value}% off` : `${formatMoney(s.value, s.currency)} off per person`} · {day(s.starts_on)} to {day(s.ends_on)} · {travelText(s)}
            </p>
            {s.code && (
              <p className="text-xs text-gray-600 mt-1">
                Used by {s.uses} confirmed booking{s.uses === 1 ? '' : 's'}{s.max_uses !== null ? ` of ${s.max_uses}` : ''} · once per customer
              </p>
            )}
            <p className="text-xs text-gray-500 mt-1">
              {s.all_tours ? 'All tours' : s.tours.length === 0 ? 'No tours chosen yet'
                : `${s.tours.slice(0, 3).map(t => nameOf.get(t) ?? 'Tour').join(', ')}${s.tours.length > 3 ? ` and ${s.tours.length - 3} more` : ''}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(s.state === 'draft' || s.state === 'scheduled') && <>
              <button type="button" className={plain} disabled={busy || !!form} onClick={() => remove(s)}>Delete</button>
              <button type="button" className={plain} disabled={busy || !!form} onClick={() => edit(s)}>Edit</button>
            </>}
            {s.state === 'draft' && <button type="button" className={primary} disabled={busy || !!form} onClick={() => start(s)}>Start</button>}
            {s.state === 'live' && <button type="button" className={plain} disabled={busy} onClick={() => stop(s)}>Stop</button>}
          </div>
        </div>
      ))}
    </div>
  )
}

function SaleForm({ data, form, setForm, busy, onSave }: {
  data: Data; form: Form; setForm: (f: Form | null) => void; busy: boolean; onSave: () => void
}) {
  const [search, setSearch] = useState('')
  const [type, setType] = useState<'all' | 'day' | 'package'>('all')
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch })
  const chosen = useMemo(() => new Set(form.tours), [form.tours])
  const q = search.trim().toLowerCase()
  const shown = data.tours.filter(t =>
    (type === 'all' || t.dayTour === (type === 'day')) && (!q || `${t.name} ${t.code ?? ''}`.toLowerCase().includes(q)))
  const allShown = shown.length > 0 && shown.every(t => chosen.has(t.id))
  const toggleShown = () => {
    const ids = new Set(shown.map(t => t.id))
    set({ tours: allShown ? form.tours.filter(t => !ids.has(t)) : [...new Set([...form.tours, ...ids])] })
  }

  const percent = form.kind === 'percent' ? Number(form.value) : 0
  const left = percent > 0 && percent < 100 ? markupLeft(data.markup, percent) : null

  return (
    <form className="bg-white border border-gray-200 rounded-xl p-4 space-y-4" onSubmit={e => { e.preventDefault(); onSave() }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="sale-name">Name (customers see it)</label>
          <input id="sale-name" className={input} value={form.name} maxLength={80} placeholder={form.coupon ? 'Newsletter offer' : 'Winter sale'} onChange={e => set({ name: e.target.value })} />
        </div>
        {form.coupon && <>
          <div>
            <label className={label} htmlFor="sale-code">Code (customers type it)</label>
            <input id="sale-code" className={`${input} font-mono uppercase`} value={form.code} maxLength={30} placeholder="WINTER10"
              onChange={e => set({ code: e.target.value.toUpperCase().replace(/\s+/g, '') })} />
          </div>
          <div>
            <label className={label} htmlFor="sale-max">How many bookings can use it (optional)</label>
            <input id="sale-max" className={input} type="number" min="1" step="1" value={form.max_uses} placeholder="No limit" onChange={e => set({ max_uses: e.target.value })} />
          </div>
          <p className="sm:col-span-2 text-xs text-gray-600 -mt-2">
            Each customer can use a code once. A use counts when a booking is confirmed, and is given back if the booking is cancelled.
          </p>
        </>}
        <div>
          <label className={label} htmlFor="sale-kind">Take off</label>
          <select id="sale-kind" className={input} value={form.kind} onChange={e => set({ kind: e.target.value as Form['kind'] })}>
            <option value="percent">A percentage</option>
            <option value="fixed">An amount per person</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="sale-value">{form.kind === 'percent' ? 'Percentage' : `Amount per person, in ${form.currency}`}</label>
          <input id="sale-value" className={input} type="number" min="0" step="any" value={form.value} onChange={e => set({ value: e.target.value })} />
        </div>
      </div>
      {left !== null && (
        <p className={`text-xs ${left < 0 ? 'text-red-700' : 'text-gray-600'}`}>
          {left < 0
            ? `At your usual ${data.markup}% markup this is below cost, so it would not be applied. The most you can take off is about ${breakEvenPercent(data.markup)}%.`
            : `At your usual ${data.markup}% markup, ${left}% is left after the sale.`}
        </p>
      )}
      {form.kind === 'fixed' && (
        <p className="text-xs text-gray-600">This comes off each adult&rsquo;s price. A child who pays half gets half of it.</p>
      )}

      <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {([['starts_on', 'First day of the sale'], ['ends_on', 'Last day of the sale'], ['travel_from', 'Trips leaving from (optional)'], ['travel_to', 'Trips leaving up to (optional)']] as const).map(([key, text]) => (
          <div key={key}>
            <label className={label} htmlFor={`sale-${key}`}>{text}</label>
            <input id={`sale-${key}`} className={input} type="date" value={form[key]} onChange={e => set({ [key]: e.target.value })} />
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-600">The sale price ends with the sale: a customer has to accept their quote by the last day.</p>

      {form.coupon && (
        <label className="flex items-center gap-2 text-sm text-gray-800">
          <input type="checkbox" checked={form.all_tours} onChange={e => set({ all_tours: e.target.checked })} />
          For all tours (also a trip that is not one of your tours)
        </label>
      )}

      {!form.all_tours && <fieldset>
        <legend className={label}>Tours {form.coupon ? 'the code is for' : 'in the sale'} ({form.tours.length} chosen)</legend>
        <div className="flex flex-wrap gap-2 mb-2">
          <input aria-label="Search tours" className={`${input} sm:w-64`} value={search} placeholder="Search tours…" onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
          <select aria-label="Type of tour" className={`${input} sm:w-44`} value={type} onChange={e => setType(e.target.value as typeof type)}>
            <option value="all">All tours</option>
            <option value="day">Day tours</option>
            <option value="package">Packages</option>
          </select>
          <button type="button" className={plain} disabled={shown.length === 0} onClick={toggleShown}>
            {allShown ? 'Clear these' : `Choose these ${shown.length}`}
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-lg divide-y divide-gray-100">
          {shown.map(t => (
            <label key={t.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
              <input type="checkbox" className="shrink-0" checked={chosen.has(t.id)}
                onChange={() => set({ tours: chosen.has(t.id) ? form.tours.filter(x => x !== t.id) : [...form.tours, t.id] })} />
              <span className="min-w-0 flex-1 text-gray-900">{t.name}</span>
              <span className="shrink-0 text-xs text-gray-500">{t.draft ? 'Draft · ' : ''}{t.dayTour ? 'Day tour' : 'Package'}</span>
            </label>
          ))}
          {shown.length === 0 && <p className="p-3 text-sm text-gray-500">No tours match.</p>}
        </div>
      </fieldset>}

      <div className="flex justify-end gap-2">
        <button type="button" className={plain} disabled={busy} onClick={() => setForm(null)}>Cancel</button>
        <button type="submit" className={primary} disabled={busy}>{busy && <Loader2 className="w-4 h-4 animate-spin" />} Save</button>
      </div>
    </form>
  )
}
