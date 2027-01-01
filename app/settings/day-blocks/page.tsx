'use client'

// ============================================
// Settings → Day blocks
// ============================================
// The agency's standard days (migration 398), kept once: what each one
// includes and where its night is. The library is edited as a sheet —
// export it, change it in Excel or Google Sheets, import it back — and the
// import shows what it would add and change before anything is written.
//
// Each paid attraction is checked against the agency's own entrance fees
// (through its attraction names): one that lands on no fee would price as
// nothing, so it is shown here, before a trip is built from the block.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Papa from 'papaparse'
import { AlertCircle, CheckCircle2, Download, Loader2, Moon, Trash2, Upload } from 'lucide-react'
import { useConfirmDialog } from '@/components/ConfirmDialog'
import { DAY_TYPES, nightLabel, sheetRowFromBlock, SHEET_COLUMNS, type DayBlock } from '@/lib/day-blocks/blocks'
import { BLOCK_WRITE_DENIED } from '@/lib/day-blocks/access'
import { packageLength } from '@/lib/pricing/land-package'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { msg, type Phrase, type Words } from '@/lib/i18n/core'

interface AttractionCheck { name: string; ok: boolean; fees?: string[]; problem?: string }
interface BlockRow extends DayBlock {
  id: string
  is_active: boolean
  attraction_checks: AttractionCheck[]
}
interface ImportSummary {
  added: string[]
  updated: { code: string; changed: string[] }[]
  unchanged: string[]
  problems: { row: number; code: string | null; errors: string[] }[]
  applied: boolean
}
interface Notice { kind: 'success' | 'error'; text: string }
interface PackageOption { id: string; package_name: string; duration_days: number }

const TYPE_LABEL: Record<string, string> = {
  arrival: msg('Arrival'), tour: msg('Tour'), transfer: msg('Transfer'), cruise: msg('Cruise'), free: msg('Free'), departure: msg('Departure'),
}
const GUIDE_LABEL: Record<string, string> = {
  egyptologist: msg('Egyptologist'), assistant: msg('English-speaking assistant'), spot: msg('Spot guide'), none: msg('No guide'),
}

const MEAL_LABEL = { breakfast: msg('Breakfast'), lunch: msg('Lunch'), dinner: msg('Dinner') }

function mealsLabel(b: DayBlock, t: Words['t']): string {
  const parts = (['breakfast', 'lunch', 'dinner'] as const)
    .filter(m => b.meals?.[m]?.included)
    .map(m => `${t(MEAL_LABEL[m])}${b.meals[m].venue ? ` (${b.meals[m].venue})` : ''}`)
  return parts.length ? parts.join(', ') : t('No meals')
}

export default function DayBlocksPage() {
  const { t, tn } = useI18n()
  const dialog = useConfirmDialog()
  const [blocks, setBlocks] = useState<BlockRow[]>([])
  const [canWrite, setCanWrite] = useState(false)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  // Land packages a block can be a day of (migration 462). Managers and up
  // read them; for anyone else the list stays empty and the picker hidden.
  const [packages, setPackages] = useState<PackageOption[]>([])
  useEffect(() => {
    fetch('/api/rates/land-packages')
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d?.success) setPackages(d.data) })
      .catch(() => {})
  }, [])
  const [pending, setPending] = useState<{ csv: string; fileName: string; summary: ImportSummary } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/day-blocks')
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) { setState('failed'); return }
      setBlocks(json.data.blocks)
      setCanWrite(Boolean(json.data.canWrite))
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [])

  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return blocks.filter(b =>
      (typeFilter === 'all' || b.day_type === typeFilter) &&
      (!q || [b.code, b.name, b.city, b.to_city, ...b.shorthand, ...b.attractions].some(v => String(v ?? '').toLowerCase().includes(q))))
  }, [blocks, query, typeFilter])

  // Why an attraction reaches no fee, in the reader's language.
  const said = (c: { problem?: string; said?: Phrase }) => c.said ? t(c.said.text, c.said.vars) : c.problem
  const unpriced = blocks.filter(b => b.is_active && b.attraction_checks.some(c => !c.ok)).length

  const sendImport = async (csv: string, apply: boolean): Promise<ImportSummary | null> => {
    const res = await fetch('/api/day-blocks/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv, apply }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json?.success) {
      setNotice({ kind: 'error', text: t(json?.error || 'The import did not go through. Try again.') })
      return null
    }
    return json.data as ImportSummary
  }

  const onFile = async (file: File) => {
    if (!/\.csv$/i.test(file.name)) {
      setNotice({ kind: 'error', text: t('Save the sheet as CSV (File → Download → CSV in Google Sheets, or Save As → CSV in Excel), then import that file.') })
      return
    }
    setBusy('import')
    setNotice(null)
    try {
      const csv = await file.text()
      const summary = await sendImport(csv, false)
      if (summary) setPending({ csv, fileName: file.name, summary })
    } finally {
      setBusy(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const applyImport = async () => {
    if (!pending) return
    setBusy('apply')
    try {
      const summary = await sendImport(pending.csv, true)
      if (!summary) return
      setPending(null)
      setNotice({ kind: 'success', text: t('Imported: {added} added, {updated} updated.', { added: summary.added.length, updated: summary.updated.length }) })
      await load()
    } finally {
      setBusy(null)
    }
  }

  const exportSheet = () => {
    const csv = Papa.unparse({ fields: [...SHEET_COLUMNS], data: blocks.map(b => SHEET_COLUMNS.map(c => sheetRowFromBlock(b)[c])) })
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `day-blocks-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const setActive = async (b: BlockRow, isActive: boolean) => {
    setBusy(b.id)
    try {
      const res = await fetch(`/api/day-blocks/${b.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: isActive }) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) { setNotice({ kind: 'error', text: t(json?.error || 'That did not save.') }); return }
      await load()
    } finally {
      setBusy(null)
    }
  }

  /** Link a block to day N of a package — `value` is "<id>|<day>", or "" to clear. */
  const setPackage = async (b: BlockRow, value: string) => {
    const [id, day] = value ? value.split('|') : ['', '']
    setBusy(b.id)
    try {
      const res = await fetch(`/api/day-blocks/${b.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { land_package_id: id, land_package_day: Number(day) } : { land_package_id: null }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) { setNotice({ kind: 'error', text: t(json?.error || 'That did not save.') }); return }
      await load()
    } finally {
      setBusy(null)
    }
  }

  const remove = async (b: BlockRow) => {
    const ok = await dialog.confirm({ message: t('Remove {code} ({name}) from your day blocks?', { code: b.code, name: b.name }), variant: 'danger', confirmText: t('Remove') })
    if (!ok) return
    setBusy(b.id)
    try {
      const res = await fetch(`/api/day-blocks/${b.id}`, { method: 'DELETE' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) { setNotice({ kind: 'error', text: t(json?.error || 'That did not remove.') }); return }
      await load()
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {canWrite ? (
          <>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f) }} />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={busy !== null}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-[#4a5c35] disabled:opacity-50"
            >
              {busy === 'import' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} {t('Import sheet (CSV)')}
            </button>
          </>
        ) : (
          <span className="text-xs text-gray-500">{t(BLOCK_WRITE_DENIED)}</span>
        )}
        <button
          onClick={exportSheet}
          disabled={state !== 'ready'}
          className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-primary-500 border border-primary-500/40 rounded-lg hover:bg-primary-500/5 disabled:opacity-50"
        >
          <Download className="w-4 h-4" /> {blocks.length ? t('Export sheet') : t('Download an empty sheet')}
        </button>
      </div>

      {notice && (
        <div className={`flex items-start gap-2 p-3 rounded-lg text-sm ${notice.kind === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {notice.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5" /> : <AlertCircle className="w-4 h-4 mt-0.5" />}
          {notice.text}
        </div>
      )}

      {pending && (
        <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 space-y-2">
          <p className="text-sm font-semibold text-gray-900">{t('{file}: what the import would do', { file: pending.fileName })}</p>
          <ul className="text-sm text-gray-700 space-y-0.5">
            <li>{t('{count} new block(s)', { count: pending.summary.added.length })}{pending.summary.added.length ? `: ${pending.summary.added.join(', ')}` : ''}</li>
            <li>
              {t('{count} changed', { count: pending.summary.updated.length })}
              {pending.summary.updated.length ? `: ${pending.summary.updated.map(u => `${u.code} (${u.changed.join(', ')})`).join('; ')}` : ''}
            </li>
            <li>{t('{count} unchanged', { count: pending.summary.unchanged.length })}</li>
          </ul>
          {pending.summary.problems.length > 0 && (
            <div>
              <p className="text-sm font-medium text-red-800">{t('These rows cannot be read and will not be imported:')}</p>
              <ul className="text-xs text-red-800 space-y-0.5 mt-1">
                {pending.summary.problems.map(p => (
                  <li key={p.row}>{t('Row {number}', { number: p.row })}{p.code ? ` (${p.code})` : ''}: {p.errors.join(' ')}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs text-gray-600">{t('Blocks the sheet does not mention are kept as they are.')}</p>
          <div className="flex gap-2 pt-1">
            <button
              onClick={applyImport}
              disabled={busy !== null || pending.summary.added.length + pending.summary.updated.length === 0}
              className="px-3 py-1.5 text-sm font-medium text-white bg-primary-500 rounded-lg hover:bg-[#4a5c35] disabled:opacity-50"
            >
              {busy === 'apply' ? t('Importing…') : t('Import these changes')}
            </button>
            <button onClick={() => setPending(null)} className="px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-white">
              {t('Cancel')}
            </button>
          </div>
        </div>
      )}

      {state === 'loading' && <p className="text-sm text-gray-500">{t('Loading…')}</p>}
      {state === 'failed' && <p className="text-sm text-red-700">{t('Your day blocks could not be loaded. Refresh to try again.')}</p>}

      {state === 'ready' && (
        <>
          {unpriced > 0 && (
            <div className="flex items-start gap-2 p-3 rounded-lg text-sm bg-amber-50 text-amber-900 border border-amber-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                <SentenceWith
                  text={t('{count} block(s) name an attraction that is not on your entrance fees, so it would price as nothing. Fix the name in the sheet, or say which fee it means in {link}.', { count: unpriced })}
                  parts={{ link: <Link href="/settings/attraction-names" className="underline">{t('Attraction names')}</Link> }}
                />
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('Search code, name, city, shorthand or attraction')}
              className="flex-1 min-w-[200px] px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="px-3 py-2 text-sm border border-gray-300 rounded-lg" aria-label={t('Day type')}>
              <option value="all">{t('All day types')}</option>
              {DAY_TYPES.map(type => <option key={type} value={type}>{t(TYPE_LABEL[type], undefined, 'day')}</option>)}
            </select>
          </div>

          {blocks.length === 0 ? (
            <p className="text-sm text-gray-500">{t('No day blocks yet. Download the empty sheet, fill it in, and import it.')}</p>
          ) : (
            <div className="space-y-2">
              {shown.map(b => (
                <div key={b.id} className={`bg-white border rounded-lg p-4 ${b.is_active ? 'border-gray-200' : 'border-gray-200 opacity-60'}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs px-1.5 py-0.5 bg-gray-100 rounded">{b.code}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-primary-500/10 text-[#4a5c35]">{t(TYPE_LABEL[b.day_type], undefined, 'day')}</span>
                        {!b.is_active && <span className="text-xs text-gray-500">{t('Switched off')}</span>}
                      </div>
                      <p className="text-sm font-medium text-gray-900 mt-1">{b.name}</p>
                      <p className="text-xs text-gray-600 mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span>{b.city ?? t('Any city')}{b.to_city && b.to_city !== b.city ? ` → ${b.to_city}` : ''}</span>
                        <span className="flex items-center gap-1"><Moon className="w-3 h-3" /> {nightLabel(b, { t, tn })}</span>
                        <span>{t(GUIDE_LABEL[b.guide])}</span>
                        <span>{mealsLabel(b, t)}</span>
                      </p>
                    </div>
                    {canWrite && (
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs text-gray-600">
                          <input type="checkbox" checked={b.is_active} disabled={busy !== null} onChange={e => setActive(b, e.target.checked)} />
                          {t('In use')}
                        </label>
                        <button onClick={() => remove(b)} disabled={busy !== null} className="p-1.5 text-gray-400 hover:text-red-600" aria-label={t('Remove {name}', { name: b.code })}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {(packages.length > 0 || b.land_package_id) && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-gray-600">{t('Part of a land package:')}</span>
                      {canWrite ? (
                        <select
                          aria-label={t('Land package for {code}', { code: b.code })}
                          value={b.land_package_id ? `${b.land_package_id}|${b.land_package_day ?? 1}` : ''}
                          disabled={busy !== null}
                          onChange={e => setPackage(b, e.target.value)}
                          className="rounded border border-gray-300 bg-white px-2 py-1"
                        >
                          <option value="">{t('No package')}</option>
                          {packages.map(p => Array.from({ length: p.duration_days }, (_, i) => (
                            <option key={`${p.id}|${i + 1}`} value={`${p.id}|${i + 1}`}>
                              {t('{name} — day {day} of {length}', { name: p.package_name, day: i + 1, length: packageLength(p, { t, tn }) })}
                            </option>
                          )))}
                        </select>
                      ) : (
                        <span className="text-gray-800">
                          {t('{name} — day {day}', { name: packages.find(p => p.id === b.land_package_id)?.package_name ?? t('a package'), day: b.land_package_day ?? 1 })}
                        </span>
                      )}
                    </div>
                  )}

                  {b.attraction_checks.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {b.attraction_checks.map(c => (
                        <span
                          key={c.name}
                          title={c.ok ? t('Priced as: {fees}', { fees: c.fees?.join(' + ') ?? '' }) : said(c)}
                          className={`text-xs px-2 py-0.5 rounded border ${c.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}
                        >
                          {c.ok ? '✓' : '!'} {c.name}
                        </span>
                      ))}
                    </div>
                  )}
                  {b.attraction_checks.some(c => !c.ok) && (
                    <ul className="mt-1 text-xs text-amber-900 space-y-0.5">
                      {b.attraction_checks.filter(c => !c.ok).map(c => <li key={c.name}>{c.name}: {said(c)}</li>)}
                    </ul>
                  )}

                  <div className="mt-2 text-xs text-gray-600 space-y-0.5">
                    {b.photo_stops.length > 0 && <p>{t('Photo stops: {names}', { names: b.photo_stops.join(', ') })}</p>}
                    {b.transport && <p>{t('Transport: {name}', { name: b.transport })}</p>}
                    {b.assistance.length > 0 && <p>{t('Assistance: {names}', { names: b.assistance.join(', ') })}</p>}
                    {b.shorthand.length > 0 && <p>{t('Shorthand: {names}', { names: b.shorthand.join(' · ') })}</p>}
                    {b.notes && <p>{t('Notes: {text}', { text: b.notes })}</p>}
                  </div>
                </div>
              ))}
              {shown.length === 0 && <p className="text-sm text-gray-500">{t('No block matches.')}</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
