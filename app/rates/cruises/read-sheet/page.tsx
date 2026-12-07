'use client'

// ============================================
// Read a rate sheet (docs/plans/RATE-SHEET-READER.md, stage A: cruises)
// ============================================
// A supplier's PDF, picture or message → a table to check beside the original
// → a comparison with the saved rates → saved rate by rate. Nothing reaches
// the rates without the person's Save.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, RotateCcw, Ship } from 'lucide-react'
import RatePageHeader, { RATE_HEADER_BUTTON, RateHeaderLink } from '@/components/rates/RatePageHeader'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { useVocabulary } from '@/components/vocabulary'
import { SheetCheck } from '@/components/rates/sheet-reader/SheetCheck'
import { SheetCompare } from '@/components/rates/sheet-reader/SheetCompare'
import { SheetOriginalView } from '@/components/rates/sheet-reader/SheetOriginalView'
import { SheetSource, type SheetOriginal } from '@/components/rates/sheet-reader/SheetSource'
import { fileForReading, messageAsPictures } from '@/components/rates/sheet-reader/prepare-file'
import { Notice, PRIMARY } from '@/components/rates/sheet-reader/ui'
import { useRateCurrency } from '@/hooks/useRateCurrencySymbol'
import { resolveVocabularyKey } from '@/lib/vocabulary'
import { cabinNameVariants, type CruiseSheet, type OfferAnswers } from '@/lib/rates/sheet-reader/cruise-sheet'
import { acceptedPeriods, cabinKey, isAccepted, needsChoice, planRates, saveBody, startingLink, tooManyPeriods, type SavedCruise, type ShipLink } from '@/lib/rates/sheet-reader/cruise-plan'
import { periodKey } from '@/lib/rates/sheet-reader/merge-periods'

interface Supplier { id: string; name: string }
interface Result { key: string; label: string; error: string }

async function answer<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init).catch(() => { throw new Error('No connection. Please try again.') })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.success) throw new Error(body?.error || 'Something went wrong. Please try again.')
  return body.data as T
}
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export default function ReadCruiseSheetPage() {
  const { items: cabinTypes, labelFor: cabinLabel } = useVocabulary('cruise_cabin')
  const { code: companyCurrency } = useRateCurrency()
  const dialog = useConfirmDialog()
  const [today] = useState(localToday)

  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null)
  const [allRates, setAllRates] = useState<SavedCruise[]>([])
  const [supplierId, setSupplierId] = useState('')
  const [original, setOriginal] = useState<SheetOriginal | null>(null)
  const [sheet, setSheet] = useState<CruiseSheet | null>(null)
  const [answers, setAnswers] = useState<OfferAnswers>({ currency: '', passport: '' })
  const [links, setLinks] = useState<Record<string, ShipLink>>({})
  const [cabins, setCabins] = useState<Record<string, string>>({})
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState<'' | 'reading' | 'saving'>('')
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[] | null>(null)
  const [kept, setKept] = useState<'' | 'kept' | 'failed'>('')
  const keptFiles = useRef(0)
  const top = useRef<HTMLDivElement>(null)
  // The app scrolls inside its frame, not the window.
  const toTop = () => requestAnimationFrame(() => { for (let el: HTMLElement | null = top.current; el; el = el.parentElement) el.scrollTop = 0 })

  const rates = useMemo(() => allRates.filter(r => r.supplier_id === supplierId), [allRates, supplierId])
  const otherShips = useMemo(() => Object.fromEntries(allRates.filter(r => r.is_active !== false && r.supplier_id !== supplierId)
    .map(r => [r.ship_name.trim().toLowerCase(), suppliers?.find(s => s.id === r.supplier_id)?.name ?? 'another supplier'])), [allRates, supplierId, suppliers])

  const loadRates = useCallback(async () => {
    const data = await answer<SavedCruise[]>('/api/rates/cruises')
    setAllRates(data)
    return data
  }, [])
  useEffect(() => {
    let alive = true
    answer<Supplier[]>('/api/suppliers?type=cruise').then(d => { if (alive) setSuppliers(d) }, e => { if (alive) { setSuppliers([]); setError(e.message) } })
    return () => { alive = false }
  }, [])

  const plan = useMemo(() => (sheet ? planRates({ sheet, links, cabins, rates, answers, companyCurrency }) : []), [sheet, links, cabins, rates, answers, companyCurrency])
  const ready = plan.map(r => ({ r, periods: tooManyPeriods(r, choices, today) ? [] : acceptedPeriods(r, choices, today) })).filter(x => x.periods.length)
  const waiting = plan.filter(r => !r.blocked).flatMap(r => r.periods).filter(p => needsChoice(p, choices)).length
  const notReady = plan.flatMap(r => (r.blocked ? r.periods : r.periods.filter(p => p.offer.problems.length))).length

  const unsaved = !!sheet && ready.length > 0
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const read = async (from: SheetOriginal) => {
    setBusy('reading'); setError('')
    try {
      const form = new FormData()
      if ('file' in from) form.append('file', await fileForReading(from.file))
      else form.append('text', from.message)
      const [got, data] = await Promise.all([answer<CruiseSheet>('/api/ai/parse-rate-sheet', { method: 'POST', body: form }), loadRates()])
      const own = data.filter(r => r.supplier_id === supplierId)
      setLinks(Object.fromEntries([...new Set(got.lines.map(l => l.ship))].map(s => [s, startingLink(got, s, own)])))
      setCabins(Object.fromEntries(got.lines.map(l => [cabinKey(l.ship, l.cabin), cabinNameVariants(l.cabin).map(v => resolveVocabularyKey(cabinTypes, v)).find(Boolean) ?? ''])))
      setAnswers({ currency: got.currency, passport: '' })
      setChoices({}); setResults(null); setKept(''); keptFiles.current = 0
      setOriginal(from); setSheet(got)
      toTop()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'This sheet could not be read.')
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

  const save = async () => {
    setBusy('saving'); setResults(null); setError('')
    const done: Result[] = []
    const nextChoices = { ...choices }, nextLinks = { ...links }
    for (const { r, periods } of ready) {
      const label = `${r.link.name}, ${cabinLabel(r.cabin)}, ${r.sailing.nights.join(' or ')} nights, ${r.sailing.embark} to ${r.sailing.disembark}`
      try {
        const saved = await answer<{ id: string; created: boolean; ship_name?: string }>('/api/rates/cruises/from-sheet', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(saveBody(r, periods, answers.currency, supplierId)),
        })
        done.push({ key: r.key, label, error: '' })
        if (saved.created) {
          // The rate has its own id now: what was left unticked stays so.
          for (const p of r.periods) if (!isAccepted(p, choices, today)) nextChoices[`${saved.id}|${periodKey(p.offer)}`] = false
          for (const [k, l] of Object.entries(nextLinks)) if (l.isNew && l.name === r.link.name) nextLinks[k] = { ...l, name: saved.ship_name || l.name, isNew: false }
        }
      } catch (e) {
        done.push({ key: r.key, label, error: e instanceof Error ? e.message : 'Not saved.' })
      }
    }
    setResults(done)
    try {
      await loadRates()
      setChoices(nextChoices); setLinks(nextLinks)
    } catch { setError('Your rates could not be loaded again. Reload this page before saving more.') }
    if (done.some(d => !d.error) && kept !== 'kept') await keepOriginal()
    setBusy('')
    toTop()
  }

  const startAgain = async () => {
    if (unsaved && !(await dialog.confirm({ title: 'Start again?', message: 'The prices you have not saved will be lost.', confirmText: 'Start again', variant: 'warning' }))) return
    setSheet(null); setOriginal(null); setResults(null); setError('')
  }

  const savedCount = results?.filter(r => !r.error).length ?? 0
  const failed = results?.filter(r => r.error) ?? []
  const supplier = suppliers?.find(s => s.id === supplierId)

  return (
    <div ref={top} className="min-h-screen bg-gray-50">
      <RatePageHeader icon={Ship} title="Read a rate sheet" subtitle={sheet && supplier ? supplier.name : 'Nile cruises'}
        extra={<>
          {sheet && <button type="button" onClick={startAgain} disabled={!!busy} className={RATE_HEADER_BUTTON}><RotateCcw className="h-4 w-4" />Start again</button>}
          <RateHeaderLink href="/rates/cruises" icon={ArrowLeft}>Cruises</RateHeaderLink>
        </>} />

      {!sheet || !original ? (
        <div className="px-4 py-6 lg:px-6">
          <SheetSource suppliers={suppliers} supplierId={supplierId} onSupplier={setSupplierId} reading={busy === 'reading'} error={error} onRead={read} />
        </div>
      ) : (
        <>
          <div className="space-y-4 px-4 py-4 lg:px-6">
            {error && <Notice tone="red">{error}</Notice>}
            {savedCount > 0 && (
              <Notice tone="green">
                {count(savedCount, 'rate', 'rates')} saved. <Link href="/rates/cruises" className="font-medium underline">See your cruises</Link>
                {kept === 'kept' && <> · The original is in the <Link href={`/suppliers?supplier=${supplierId}&tab=documents`} className="font-medium underline">supplier’s Documents</Link>.</>}
              </Notice>
            )}
            {kept === 'failed' && <Notice tone="amber">The prices are saved, but the original could not be kept in the supplier’s Documents. <button type="button" onClick={keepOriginal} className="font-medium underline">Try again</button></Notice>}
            {failed.length > 0 && <Notice tone="red"><p className="font-medium">{count(failed.length, 'rate was', 'rates were')} not saved</p><ul className="mt-1 list-disc pl-5">{failed.map(f => <li key={f.key}>{f.label}: {f.error}</li>)}</ul></Notice>}
            <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div className="xl:sticky xl:top-4 xl:h-[calc(100vh-7rem)]"><SheetOriginalView original={original} /></div>
              <fieldset disabled={busy === 'saving'} className="min-w-0 space-y-4">
                <SheetCheck sheet={sheet} onSheet={setSheet} answers={answers} onAnswers={setAnswers} links={links}
                  onLink={(s, l) => setLinks(prev => ({ ...prev, [s]: l }))} onShip={(s, name) => setLinks(prev => ({ ...prev, [s]: startingLink(sheet, s, rates, name) }))}
                  cabins={cabins} onCabin={(k, c) => setCabins(prev => ({ ...prev, [k]: c }))} rates={rates} otherShips={otherShips} />
                <SheetCompare plan={plan} choices={choices} onChoices={setChoices} today={today} locked={busy === 'saving'} />
              </fieldset>
            </div>
          </div>
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 bg-white px-4 py-3 lg:px-6">
            <p className="text-sm text-gray-600" role="status">
              {ready.length ? <b className="font-semibold text-gray-900">{count(ready.reduce((n, x) => n + x.periods.length, 0), 'price', 'prices')} in {count(ready.length, 'rate', 'rates')} to save</b> : 'Nothing to save yet'}
              {waiting > 0 && ` · ${waiting} waiting for your choice`}{notReady > 0 && ` · ${notReady} not ready`}
            </p>
            <button type="button" onClick={save} disabled={!!busy || !ready.length} className={PRIMARY}>{busy === 'saving' ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : 'Save to your rates'}</button>
          </div>
        </>
      )}
    </div>
  )
}
