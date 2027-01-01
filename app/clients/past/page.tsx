'use client'

// ============================================
// PAST CLIENTS — who to write to again for a new trip
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md, stage A (no AI): who is due now and who is
// coming, why, and the upload for clients from before Autoura. Writing to
// them is done by a person: "I wrote to them" keeps them off the list for 12
// months, "Don't contact again" for good.

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Ban, Check, Download, Loader2, Mail, Upload, UserRoundCheck } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { UPLOAD_COLUMNS, type PastClient } from '@/lib/past-clients'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { sayRefusal } from '@/components/clients/sayRefusal'
import { useReadyAnswers } from '@/components/clients/useReadyAnswers'
import { msg } from '@/lib/i18n/core'

interface Preview { add: number; update: number; same: number; problems: Array<{ line: number; problem: string }>; applied: boolean }

export default function PastClientsPage() {
  const i18n = useI18n()
  const { t, tn } = i18n
  const refusal = (error: string) => sayRefusal(i18n, error)
  const [list, setList] = useState<PastClient[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [showLater, setShowLater] = useState(false)
  const [upload, setUpload] = useState<{ csv: string; name: string; preview: Preview } | null>(null)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/clients/past', { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.error || msg('Could not load past clients'))
      setList(json.data.clients)
      setFailed(null)
    } catch (e) { setFailed(e instanceof Error ? e.message : msg('Could not load past clients')) }
  }, [])
  useEffect(() => { void load() }, [load])

  const act = async (c: PastClient, body: Record<string, boolean>, done: string) => {
    setBusy(c.id)
    try {
      const res = await fetch(`/api/clients/past/${c.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) throw new Error(t(json.error || 'Could not save'))
      showToast('success', done)
      await load()
    } catch (e) { showToast('error', e instanceof Error ? t(e.message) : t('Could not save')) }
    finally { setBusy(null) }
  }

  const send = async (csv: string, apply: boolean): Promise<Preview> => {
    const res = await fetch('/api/clients/past/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csv, apply }) })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) throw new Error(json.error ? refusal(json.error) : t('Could not read the file'))
    return json.data
  }

  const onFile = async (f: File) => {
    setUploading(true)
    try {
      const csv = await f.text()
      setUpload({ csv, name: f.name, preview: await send(csv, false) })
    } catch (e) { showToast('error', e instanceof Error ? t(e.message) : t('Could not read the file')) }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = '' }
  }

  const apply = async () => {
    if (!upload) return
    setUploading(true)
    try {
      const p = await send(upload.csv, true)
      showToast('success', t('{added} added, {filled} filled in', { added: p.add, filled: p.update }))
      setUpload(null)
      await load()
    } catch (e) { showToast('error', e instanceof Error ? t(e.message) : t('Could not save')) }
    finally { setUploading(false) }
  }

  const template = () => {
    const sample = ['Anna', 'Demo', 'anna@example.com', '+44 7700 900123', 'United Kingdom', 'en', '2025-03-14', 'Cairo, Nile cruise and Abu Simbel']
    const blob = new Blob([`${UPLOAD_COLUMNS.join(',')}\n${sample.map(v => `"${v}"`).join(',')}\n`], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'past-clients.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const due = (list ?? []).filter(c => c.due)
  const later = (list ?? []).filter(c => !c.due)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4">
          <Link href="/clients" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"><ArrowLeft className="w-3.5 h-3.5" />{t('Clients')}</Link>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2"><UserRoundCheck className="w-5 h-5 text-gray-400" />{t('Past clients')}</h1>
              <p className="mt-1 text-xs text-gray-500 max-w-xl">
                {t('Who to write to again about a new trip: travellers about a year after their trip, and enquiries lost because it was not the right time. Nobody more than once a year.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={template} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"><Download className="w-4 h-4" />{t('Sample file')}</button>
              <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}{t('Bring in past clients')}
              </button>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) void onFile(f) }} />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        {upload && (
          <div className="rounded-lg border border-primary-200 bg-white p-4 space-y-2">
            <p className="text-sm font-medium text-gray-900 break-words">{upload.name}</p>
            <p className="text-sm text-gray-700">
              {[
                tn(upload.preview.add, { one: '{count} new client to add', other: '{count} new clients to add' }),
                tn(upload.preview.update, { one: '{count} already in Autoura, their last trip filled in', other: '{count} already in Autoura, their last trips filled in' }),
                t('{count} unchanged', { count: upload.preview.same }),
              ].join(' · ')}
            </p>
            {upload.preview.problems.length > 0 && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2">
                <p className="font-medium">{tn(upload.preview.problems.length, { one: '{count} row left out:', other: '{count} rows left out:' })}</p>
                <ul className="mt-1 space-y-0.5">{upload.preview.problems.slice(0, 20).map(p => <li key={p.line}>{t('Line {line}: {problem}', { line: p.line, problem: refusal(p.problem) })}</li>)}</ul>
                {upload.preview.problems.length > 20 && <p className="mt-1">{t('…and {count} more.', { count: upload.preview.problems.length - 20 })}</p>}
              </div>
            )}
            <p className="text-xs text-gray-500">{t('Nothing is sent to them. Somebody already in Autoura (same email or phone) is not added twice.')}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setUpload(null)} className="rounded-lg px-3 py-1.5 text-sm text-gray-600">{t('Cancel')}</button>
              <button type="button" disabled={uploading || (upload.preview.add + upload.preview.update === 0)} onClick={() => void apply()} className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}{t('Save them')}
              </button>
            </div>
          </div>
        )}

        {failed && <p className="text-sm text-red-700">{t(failed)}</p>}
        {!list && !failed && <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="w-4 h-4 animate-spin" />{t('Loading…')}</p>}

        {list && (
          <>
            <section className="rounded-lg border border-gray-200 bg-white">
              <h2 className="px-4 py-3 text-sm font-semibold text-gray-900 border-b border-gray-100">{t('Due now ({count})', { count: due.length })}</h2>
              {due.length === 0 ? (
                <p className="px-4 py-6 text-sm text-gray-500">
                  {list.length === 0 ? t('No past clients yet. Bring in the clients you had before Autoura with a file, or they appear here a year after their trip.') : t('Nobody is due now.')}
                </p>
              ) : (
                <ul className="divide-y divide-gray-100">{due.map(c => <Row key={c.id} c={c} busy={busy === c.id} act={act} />)}</ul>
              )}
            </section>

            {later.length > 0 && (
              <section className="rounded-lg border border-gray-200 bg-white">
                <button type="button" onClick={() => setShowLater(v => !v)} className="w-full px-4 py-3 text-left text-sm font-semibold text-gray-900">
                  {t('Coming later ({count})', { count: later.length })} <span className="font-normal text-gray-500">· {showLater ? t('hide') : t('show')}</span>
                </button>
                {showLater && <ul className="divide-y divide-gray-100 border-t border-gray-100">{later.map(c => <Row key={c.id} c={c} busy={busy === c.id} act={act} />)}</ul>}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function Row({ c, busy, act }: { c: PastClient; busy: boolean; act: (c: PastClient, body: Record<string, boolean>, done: string) => Promise<void> }) {
  const { t, date: fmt } = useI18n()
  const { languageName } = useReadyAnswers()
  const why = c.reason === 'trip' ? t('Trip ended {date}', { date: fmt(c.since) }) : t('Enquiry closed as not the right time, {date}', { date: fmt(c.since) })
  return (
    <li className="px-4 py-3 flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <Link href={`/clients/${c.id}`} className="text-sm font-medium text-gray-900 hover:underline break-words">{c.name}</Link>
        <p className="text-xs text-gray-600">{why}{c.note ? ` · ${c.note}` : ''}</p>
        <p className="text-xs text-gray-500 break-all">
          {c.email || c.phone || t('No email or phone')}{c.language ? ` · ${languageName(c.language)}` : ''}
          {c.due ? '' : ` · ${t('due {date}', { date: fmt(c.due_on) }, 'past')}`}
          {c.written_at ? ` · ${t('last written {date}', { date: fmt(c.written_at.slice(0, 10)) })}` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {c.email && <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 text-gray-700 hover:underline"><Mail className="w-3.5 h-3.5" />{t('Email')}</a>}
        {c.due && (
          <button type="button" disabled={busy} onClick={() => void act(c, { written: true }, t('{name}: noted, not due again for a year', { name: c.name }))} className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline disabled:opacity-50">
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}{t('I wrote to them')}
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => { if (window.confirm(t('Never suggest writing to {name} again?', { name: c.name }))) void act(c, { do_not_contact: true }, t('{name} will not be contacted again', { name: c.name })) }} className="inline-flex items-center gap-1 text-gray-500 hover:text-red-700 hover:underline disabled:opacity-50">
          <Ban className="w-3.5 h-3.5" />{t("Don't contact again")}
        </button>
      </div>
    </li>
  )
}
