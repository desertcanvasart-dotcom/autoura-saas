'use client'

// The steps of reading a rate sheet, the same for cruises and hotels: choose
// the supplier and the file, read it, save the accepted rates one by one, keep
// the original. The pages add what a ship or a hotel needs.

import { useCallback, useEffect, useRef, useState } from 'react'
import { msg } from '@/lib/i18n/core'
import type { OfferAnswers, Place } from '@/lib/rates/sheet-reader/cruise-sheet'
import { acceptedPeriods, isAccepted, tooManyPeriods, type PlannedCore } from '@/lib/rates/sheet-reader/plan-core'
import { periodKey, type AcceptedPeriod } from '@/lib/rates/sheet-reader/merge-periods'
import { fileForReading, messageAsPictures } from './prepare-file'
import type { SheetOriginal, SupplierReply } from './SheetSource'

export interface Supplier { id: string; name: string }
export interface Result { key: string; label: string; error: string }
export interface SavedRate { id: string; created: boolean; ship_name?: string }

async function answer<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch(() => { throw new Error(msg('No connection. Please try again.')) })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(body?.error || msg('Something went wrong. Please try again.'))
  return body.data as T
}
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** The rates with something to save, each with its ticked dates. */
export const readyToSave = <P extends PlannedCore>(plan: P[], choices: Record<string, boolean>, today: string) =>
  plan.map(r => ({ r, periods: tooManyPeriods(r, choices, today) ? [] : acceptedPeriods(r, choices, today) })).filter(x => x.periods.length)

export function useSheetReader<Sheet extends { currency: string }, Rate>(place: Place) {
  const ratesUrl = `/api/rates/${place}s`
  const [today] = useState(localToday)
  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null)
  const [allRates, setAllRates] = useState<Rate[]>([])
  const [supplierId, setSupplierId] = useState('')
  const [original, setOriginal] = useState<SheetOriginal | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [answers, setAnswers] = useState<OfferAnswers>({ currency: '', passport: '' })
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<'' | 'reading' | 'saving'>('')
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[] | null>(null)
  const [kept, setKept] = useState<'' | 'kept' | 'failed'>('')
  const keptFiles = useRef(0)
  const top = useRef<HTMLDivElement>(null)
  // The app scrolls inside its frame, not the window.
  const toTop = () => requestAnimationFrame(() => { for (let el: HTMLElement | null = top.current; el; el = el.parentElement) el.scrollTop = 0 })

  const loadRates = useCallback(async () => {
    const data = await answer<Rate[]>(ratesUrl)
    setAllRates(data)
    return data
  }, [ratesUrl])
  useEffect(() => {
    let alive = true
    answer<Supplier[]>(`/api/suppliers?type=${place}`).then(d => { if (alive) setSuppliers(d) }, e => { if (alive) { setSuppliers([]); setError(e.message) } })
    return () => { alive = false }
  }, [place])

  // From a rate request's answer ("Read into rates"): the supplier, the words
  // and the files are already known. Read from the address, not useSearchParams,
  // so the page needs no Suspense boundary.
  const [reply, setReply] = useState<SupplierReply | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const request = q.get('request'), message = q.get('message')
    if (!request || !message) return
    let alive = true
    answer<SupplierReply>(`/api/rate-requests/${encodeURIComponent(request)}/reply?message=${encodeURIComponent(message)}`).then(r => {
      if (!alive) return
      setReply(r)
      if (r.supplier_id) setSupplierId(was => was || r.supplier_id!)
    }, e => { if (alive) setError(e.message) })
    return () => { alive = false }
  }, [])

  /** `start`: set up the page's own links for a sheet just read. */
  const read = async (from: SheetOriginal, start: (sheet: Sheet, rates: Rate[]) => void) => {
    setBusy('reading'); setError('')
    try {
      const form = new FormData()
      form.append('kind', place)
      if ('file' in from) form.append('file', await fileForReading(from.file))
      else form.append('text', from.message)
      const [got, rates] = await Promise.all([answer<Sheet>('/api/ai/parse-rate-sheet', { method: 'POST', body: form }), loadRates()])
      start(got, rates)
      setAnswers({ currency: got.currency, passport: '' })
      setChoices({}); setResults(null); setKept(''); keptFiles.current = 0
      setOriginal(from); setSheet(got)
      toTop()
    } catch (e) {
      setError(e instanceof Error ? e.message : msg('This sheet could not be read.'))
    } finally { setBusy('') }
  }

  const keepOriginal = async () => {
    if (!original) return
    try {
      const files = 'file' in original ? [original.file] : await messageAsPictures(original.message, `rates-message-${today}`)
      // A retry sends only what has not arrived yet.
      for (const file of files.slice(keptFiles.current)) {
        const form = new FormData()
        form.append('file', file)
        form.append('document_type', 'rate_sheet')
        if (!('file' in original)) form.append('title', `Rates by message, ${today}`)
        await answer(`/api/suppliers/${supplierId}/contracts`, { method: 'POST', body: form })
        keptFiles.current++
      }
      setKept('kept')
    } catch { setKept('failed') }
  }

  /** One call per rate: each saves whole or says why not. `created`: a new
   *  rate has its own id now; returns the key its periods will have.
   *  `reloaded`: the rates on screen are the saved ones again. */
  const save = async <P extends PlannedCore>(plan: P[], how: {
    label: (r: P) => string
    body: (r: P, periods: AcceptedPeriod[]) => object
    created: (r: P, saved: SavedRate) => string
    reloaded: () => void
  }) => {
    setBusy('saving'); setResults(null); setError('')
    const done: Result[] = []
    const nextChoices = { ...choices }
    for (const { r, periods } of readyToSave(plan, choices, today)) {
      try {
        const saved = await answer<SavedRate>(`${ratesUrl}/from-sheet`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(how.body(r, periods)) })
        done.push({ key: r.key, label: how.label(r), error: '' })
        if (saved.created) {
          const key = how.created(r, saved)
          // What was left unticked stays so.
          for (const p of r.periods) if (!isAccepted(p, choices, today)) nextChoices[`${key}|${periodKey(p.offer)}`] = false
        }
      } catch (e) {
        done.push({ key: r.key, label: how.label(r), error: e instanceof Error ? e.message : msg('Not saved.') })
      }
    }
    setResults(done)
    try {
      await loadRates()
      setChoices(nextChoices); how.reloaded()
    } catch { setError(msg('Your rates could not be loaded again. Reload this page before saving more.')) }
    if (done.some(d => !d.error) && kept !== 'kept') await keepOriginal()
    // The request then says its prices are in the rates. Only a note: no error if it fails.
    if (reply && done.some(d => !d.error)) {
      await fetch(`/api/rate-requests/${reply.request_id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rates_saved: true }) }).catch(() => {})
    }
    setBusy('')
    toTop()
  }

  const clear = () => { setSheet(null); setOriginal(null); setResults(null); setError('') }

  return { place, today, suppliers, allRates, supplierId, setSupplierId, original, sheet, setSheet, answers, setAnswers, choices, setChoices, busy, error, results, kept, top, reply, read, keepOriginal, save, clear }
}

