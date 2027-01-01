'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Check, Clock, Loader2, Trash2, X } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { UI_LANGUAGES, msg } from '@/lib/i18n/core'
import type { HolderView } from '@/lib/trip-cash-link'

const STATUS = {
  waiting: [msg('Waiting for the office'), 'bg-amber-50 text-amber-800', Clock],
  accepted: [msg('Accepted'), 'bg-green-50 text-green-700', Check],
  rejected: [msg('Not accepted'), 'bg-red-50 text-red-700', X],
} as const

export default function CashForm({ token, view, today }: { token: string; view: HolderView; today: string }) {
  const { t, date, language, locale, setLanguage } = useI18n()
  const router = useRouter()
  const money = (n: number, c: string) => `${c} ${n.toLocaleString(locale, { maximumFractionDigits: 2 })}`
  const day = (iso: string | null) => (iso ? date(`${iso.slice(0, 10)}T00:00:00Z`, { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '')
  // The link opens in the language of whoever sent it, which the guide or
  // driver may not read: once it was not English, both are offered.
  const [sentIn, setSentIn] = useState<typeof language>('en')
  useEffect(() => { if (language !== 'en') setSentIn(language) }, [language])
  const change = (next: typeof language) => {
    // Else ?lang= would bring the first language back on every reload.
    window.history.replaceState(null, '', window.location.pathname)
    void setLanguage(next)
  }
  const open = view.cash.filter(c => !c.settled)
  const [floatId, setFloatId] = useState(open[0]?.id ?? '')
  const [what, setWhat] = useState('')
  const [amount, setAmount] = useState('')
  const [on, setOn] = useState(today)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const typed = amount.trim().replace(/,(\d{1,2})$/, '.$1')
  const chosen = view.cash.find(c => c.id === floatId)
  const limit = chosen ? Number(view.receiptOver[chosen.currency]) : NaN
  const photoNeeded = Number.isFinite(limit) && limit > 0 && Number(typed) > limit && !file

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const form = new FormData()
    form.set('float_id', floatId)
    form.set('description', what)
    // A Spanish phone's number pad has a comma and no point.
    form.set('amount', typed)
    form.set('spent_on', on)
    if (file) form.set('receipt', file)
    try {
      const res = await fetch(`/api/cash/${token}/spends`, { method: 'POST', body: form })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || !body.success) throw new Error(body.error || msg('It did not work. Try again.'))
      setWhat(''); setAmount(''); setFile(null)
      setMessage({ ok: true, text: msg('Sent. The office will check it.') })
      router.refresh()
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : msg('No connection. Try again.') })
    } finally {
      setBusy(false)
    }
  }

  const takeBack = async (id: string) => {
    if (!window.confirm(t('Take this payment back?'))) return
    const res = await fetch(`/api/cash/${token}/spends/${id}`, { method: 'DELETE' }).catch(() => null)
    const body = await res?.json().catch(() => ({}))
    if (!res?.ok || !body?.success) setMessage({ ok: false, text: body?.error || msg('It could not be removed.') })
    router.refresh()
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <header>
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-gray-500">{view.company}</p>
            {sentIn !== 'en' && (
              <div className="flex shrink-0 gap-3 text-xs">
                {(['en', sentIn] as const).map(code => (
                  <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => change(code)}
                    className={language === code ? 'font-semibold text-gray-900' : 'text-gray-500 underline'}>{UI_LANGUAGES[code].name}</button>
                ))}
              </div>
            )}
          </div>
          <h1 className="text-lg font-semibold text-gray-900">{t('Trip cash: {name}', { name: view.holder.name })}</h1>
          <p className="text-sm text-gray-600">
            {t(view.holder.role)} · {view.trip.name}{view.trip.number ? ` (${view.trip.number})` : ''}
            {view.trip.from ? ` · ${day(view.trip.from)}${view.trip.to && view.trip.to !== view.trip.from ? ` – ${day(view.trip.to)}` : ''}` : ''}
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-2">
          {view.cash.map(c => (
            <div key={c.id} className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-sm font-semibold text-gray-900">{c.currency}{c.settled && <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-xs font-normal text-green-700">{t('Settled')}</span>}</p>
              <dl className="mt-2 grid grid-cols-2 gap-y-1 text-sm">
                <dt className="text-gray-500">{t('Given to you')}</dt><dd className="text-right tabular-nums">{money(c.given, c.currency)}</dd>
                <dt className="text-gray-500">{t('Spent')}</dt><dd className="text-right tabular-nums">{money(c.spent + c.waiting, c.currency)}</dd>
                <dt className="font-medium text-gray-900">{c.left < 0 ? t('Owed to you') : t('Left with you')}</dt>
                <dd className={`text-right font-semibold tabular-nums ${c.left < 0 ? 'text-red-700' : 'text-gray-900'}`}>{money(Math.abs(c.left), c.currency)}</dd>
              </dl>
              {c.waiting > 0 && <p className="mt-1 text-xs text-amber-800">{t('{amount} of it waits for the office.', { amount: money(c.waiting, c.currency) })}</p>}
            </div>
          ))}
        </section>

        {open.length > 0 ? (
          <form onSubmit={submit} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
            <h2 className="text-base font-semibold text-gray-900">{t('Add what you paid')}</h2>
            <label className="block text-sm text-gray-700">{t('What for')}
              <input value={what} onChange={e => setWhat(e.target.value)} required maxLength={200} placeholder={t('Karnak tickets, 4 adults')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
            </label>
            <div className="flex gap-3">
              <label className="block flex-1 text-sm text-gray-700">{t('Amount')}
                <input value={amount} onChange={e => setAmount(e.target.value)} required inputMode="decimal" placeholder="0"
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
              </label>
              {open.length > 1 ? (
                <label className="block w-28 text-sm text-gray-700">{t('Currency')}
                  <select value={floatId} onChange={e => setFloatId(e.target.value)} className="mt-1 block w-full rounded-lg border border-gray-300 px-2 py-2.5 text-base">
                    {open.map(c => <option key={c.id} value={c.id}>{c.currency}</option>)}
                  </select>
                </label>
              ) : <span className="self-end pb-3 text-sm font-medium text-gray-700">{open[0].currency}</span>}
            </div>
            <label className="block text-sm text-gray-700">{t('Day')}
              <input type="date" value={on} max={today} onChange={e => setOn(e.target.value)} required
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 py-3 text-sm text-gray-700">
              <Camera className="h-5 w-5 text-gray-500" />
              <span className="min-w-0 flex-1 truncate">{file ? file.name : t('Photo of the receipt')}</span>
              {file && <button type="button" aria-label={t('Remove the photo')} onClick={e => { e.preventDefault(); setFile(null) }} className="text-gray-400"><X className="h-4 w-4" /></button>}
              <input type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {photoNeeded && <p className="text-xs text-amber-800">{t('Above {amount} a photo of the receipt is needed.', { amount: money(limit, chosen!.currency) })}</p>}
            {message && <p role="status" className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-700'}`}>{t(message.text)}</p>}
            <button type="submit" disabled={busy || photoNeeded || !floatId}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-700 px-4 py-3 text-base font-medium text-white disabled:opacity-50">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{t('Send to the office')}
            </button>
          </form>
        ) : (
          <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">{t('This cash is settled. Thank you.')}</p>
        )}

        {view.lines.length > 0 && (
          <section className="rounded-xl border border-gray-200 bg-white">
            <h2 className="border-b border-gray-100 px-4 py-3 text-base font-semibold text-gray-900">{t('Payments')}</h2>
            <ul className="divide-y divide-gray-100">
              {[...view.lines].reverse().map(l => {
                const [label, style, Icon] = STATUS[l.status] ?? STATUS.waiting
                return (
                  <li key={l.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className={`break-words ${l.status === 'rejected' ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{l.what}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                        {day(l.day)}
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${style}`}><Icon className="h-3 w-3" />{t(label)}</span>
                        {l.receipt && t('Photo sent')}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums text-gray-900">{money(l.amount, l.currency)}</span>
                    {l.theirs && l.status === 'waiting' && (
                      <button type="button" aria-label={t('Take back {what}', { what: l.what })} onClick={() => void takeBack(l.id)} className="text-gray-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <p className="px-1 text-xs text-gray-500">{t('Keep this link to yourself: anyone with it can add payments to your cash. The office checks every one.')}</p>
      </div>
    </main>
  )
}
