'use client'

// ============================================
// Trip check, on the booking
// ============================================
// What will go wrong before the trip does (lib/trip-check/rules): problems
// first, the rest folded away. "Not needed" is kept with who said so, and
// comes back by itself when the situation changes.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, ChevronDown, ClipboardCheck } from 'lucide-react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { msg } from '@/lib/i18n/core'
import { CHECK_FINE, checkText } from '@/lib/trip-check/text'
import type { TripCheck } from '@/lib/trip-check/rules'

type CardCheck = TripCheck & { key: string; fingerprint: string; aside: { by: string | null; on: string } | null }

/** A needs check is dealt with, not unneeded. */
const asideWord = (c: CardCheck) => (c.type === 'traveller_needs' ? msg('Done') : msg('Not needed'))

export default function TripCheckCard({ bookingId, onOpenTab }: {
  bookingId: string
  /** Open one of the booking's own tabs, on a supplier line when there is one. */
  onOpenTab: (tab: string, line: string | null) => void
}) {
  const words = useBookingWords()
  const { t, tn, day } = words
  const [checks, setChecks] = useState<CardCheck[]>([])
  const [failed, setFailed] = useState<string[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'hidden'>('loading')
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/bookings/${bookingId}/trip-check`)
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) return setState(res.status === 403 ? 'hidden' : 'failed')
      setChecks(json.data.checks)
      setFailed(json.data.failed)
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [bookingId])
  useEffect(() => { load() }, [load])

  const mark = async (c: CardCheck, aside: boolean) => {
    setBusy(c.key)
    setNotice(null)
    const ok = await fetch('/api/dashboard/attention/dismiss', {
      method: aside ? 'POST' : 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: c.key, fingerprint: c.fingerprint }),
    }).then(r => r.ok, () => false)
    if (ok) await load()
    else setNotice(t('That was not saved. Please try again.'))
    setBusy(null)
  }

  if (state === 'hidden' || (state === 'ready' && checks.length === 0 && failed.length === 0)) return null

  const problems = checks.filter(c => (c.state === 'late' || c.state === 'due') && !c.aside)
    .sort((a, z) => Number(z.state === 'late') - Number(a.state === 'late'))
  const late = problems.filter(c => c.state === 'late').length
  const aside = checks.filter(c => c.aside)
  const later = checks.filter(c => c.state === 'later')
  const fine = checks.filter(c => c.state === 'ok')
  const rest = [
    later.length && t('{n} for later', { n: later.length }),
    fine.length && t('{n} fine', { n: fine.length }),
    aside.length && t('{n} put aside', { n: aside.length }),
  ].filter(Boolean).join(', ')

  const open = (c: CardCheck) => {
    const url = new URL(c.href, window.location.origin)
    // Further down this same tab.
    if (url.hash) return document.getElementById(url.hash.slice(1))?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    onOpenTab(url.searchParams.get('tab') ?? 'overview', url.searchParams.get('line'))
  }
  const fixLink = 'shrink-0 text-sm font-medium text-primary-700 hover:underline'

  return (
    <section aria-label={t('Trip check')} className="bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900"><ClipboardCheck className="h-5 w-5 text-gray-400" /> {t('Trip check')}</h3>
        {late > 0 && <span className="rounded bg-red-50 border border-red-200 px-2 py-0.5 text-xs font-medium text-red-700">{tn(late, { one: '{count} late', other: '{count} late' })}</span>}
      </div>

      {state === 'loading' && <div className="mt-4 h-10 animate-pulse rounded bg-gray-100" />}
      {state === 'failed' && <p className="mt-3 text-sm text-gray-600">{t('The checks could not run just now.')} <button type="button" onClick={load} className="font-medium text-primary-700 hover:underline">{t('Try again')}</button></p>}
      {notice && <p role="alert" className="mt-3 text-sm text-red-700">{notice}</p>}
      {failed.length > 0 && <p className="mt-3 text-sm text-amber-800">{t('Not checked, because it could not be read: {names}.', { names: failed.map(f => t(f)).join(', ') })}</p>}

      {state === 'ready' && problems.length === 0 && failed.length === 0 && (
        <p className="mt-3 flex items-center gap-2 text-sm text-gray-700"><CheckCircle2 className="h-4 w-4 text-green-600" /> {t('Nothing to do right now.')}</p>
      )}
      {problems.length > 0 && (
        <ul className="mt-3 divide-y divide-gray-100">
          {problems.map(c => (
            <li key={c.key} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <span className={`w-9 shrink-0 text-xs font-medium ${c.state === 'late' ? 'text-red-700' : 'text-amber-700'}`}>{c.state === 'late' ? t('Late') : t('Due')}</span>
              <span className="min-w-[12rem] flex-1 text-sm text-gray-900">{checkText(c.type, c.detail, words, day)}</span>
              <div className="flex w-full items-center gap-4 pl-[3.25rem] sm:w-auto sm:pl-0">
                {c.href.startsWith(`/bookings/${bookingId}`)
                  ? <button type="button" onClick={() => open(c)} className={fixLink}>{t('Open')}</button>
                  : <Link href={c.href} className={fixLink}>{t('Open')}</Link>}
                <button type="button" disabled={busy !== null} onClick={() => mark(c, true)} className="w-20 shrink-0 whitespace-nowrap text-left text-sm text-gray-500 hover:text-gray-900 disabled:opacity-50">{t(asideWord(c))}</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rest && (
        <details className="group mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-sm text-gray-500 hover:text-gray-900">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /> {rest}
          </summary>
          <ul className="mt-2 space-y-1.5 text-sm text-gray-600">
            {aside.map(c => (
              <li key={c.key} className="flex flex-wrap items-center gap-x-3">
                <span>{checkText(c.type, c.detail, words, day)}</span>
                <span className="text-gray-500">{t(asideWord(c))}{c.aside!.by ? `, ${t('says {name}', { name: c.aside!.by })}` : ''}, {day(c.aside!.on)}</span>
                <button type="button" disabled={busy !== null} onClick={() => mark(c, false)} className="font-medium text-primary-700 hover:underline disabled:opacity-50">{t('Undo')}</button>
              </li>
            ))}
            {later.map(c => <li key={c.key}>{checkText(c.type, c.detail, words, day)}{c.from && <span className="text-gray-500"> · {t('from {day}', { day: day(c.from) })}</span>}</li>)}
            {fine.map(c => <li key={c.key} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> {t(CHECK_FINE[c.type])}</li>)}
          </ul>
        </details>
      )}
    </section>
  )
}
