'use client'

// ============================================
// The customer's language on a quote or a trip plan — choose it, translate, read, approve
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage A. The quote goes out in the language
// only when the sender has approved every sentence (D2, D4).

import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { msg } from '@/lib/i18n/core'

const NOUN = { quote: msg('quote'), plan: msg('plan'), itinerary: msg('itinerary') }

type Status = 'missing' | 'draft' | 'failed_check' | 'approved'
interface Item { source: string; text: string | null; status: Status; problem: string | null }
interface LanguageState {
  language: string
  suggested: string
  languages: Array<{ code: string; name: string }>
  items: Item[]
  ready: boolean
  refused?: Array<{ source: string; problem: string }>
  /** Sentences sent for approval that the quote no longer shows. */
  outdated?: number
}

const STATUS_TEXT: Record<Status, string> = {
  missing: msg('Not translated'),
  draft: msg('To check'),
  failed_check: msg('Check failed'),
  approved: msg('Approved'),
}

/** `refreshKey`: changes when the quote's text changed elsewhere on the page
 *  (its story), so the sentences are read again. */
export default function QuoteLanguageCard({ url, noun = 'quote', refreshKey, onPick, onState }: {
  url: string
  noun?: 'quote' | 'plan' | 'itinerary'
  refreshKey?: number
  /** The page keeps the choice (a plan's, made each time it is sent); without it the choice is saved on the quote. */
  onPick?: (language: string) => void
  /** Told whenever the state is read; null when it could not be. */
  onState?: (state: { language: string; ready: boolean } | null) => void
}) {
  const { t, tn } = useI18n()
  const [state, setState] = useState<LanguageState | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [edits, setEdits] = useState<Record<string, string>>({})

  const call = useCallback(async (method: string, body?: unknown, what = method) => {
    setBusy(what); setError(null)
    try {
      const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) throw new Error(json?.error || msg('Something went wrong'))
      setState(json as LanguageState)
      onState?.(json as LanguageState)
      return json as LanguageState
    } catch (e) {
      setError(e instanceof Error ? e.message : msg('Something went wrong'))
      if (method === 'GET') onState?.(null)
      return null
    } finally {
      setBusy(null)
    }
  }, [url, onState])

  useEffect(() => { void call('GET', undefined, 'load') }, [call, refreshKey])

  if (!state) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4 text-sm text-gray-500">
        {error ? t(error) : <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{t('Customer language…')}</span>}
      </div>
    )
  }

  const name = (code: string) => t(state.languages.find(l => l.code === code)?.name ?? code)
  const english = state.language === 'en'
  const pick = (code: string) => (onPick ? onPick(code) : void call('PUT', { language: code }, 'set'))
  const counts = state.items.reduce<Record<Status, number>>((c, i) => ({ ...c, [i.status]: c[i.status] + 1 }), { missing: 0, draft: 0, failed_check: 0, approved: 0 })
  const toApprove = state.items.filter(i => i.status !== 'approved' && (edits[i.source] ?? i.text ?? '').trim())
  const textOf = (i: Item) => edits[i.source] ?? i.text ?? ''

  const approve = async (items: Item[]) => {
    const done = await call('PATCH', { items: items.map(i => ({ source: i.source, text: textOf(i) })) }, 'approve')
    if (done) {
      const refused = new Set((done.refused ?? []).map(r => r.source))
      setEdits(e => Object.fromEntries(Object.entries(e).filter(([k]) => refused.has(k))))
      if (done.outdated) setError(tn(done.outdated, { one: 'The text changed since you opened this: {count} sentence is no longer in it. The list now shows the current text.', other: 'The text changed since you opened this: {count} sentences are no longer in it. The list now shows the current text.' }))
      if (done.refused?.length) setError(t('{count} not approved: {problem}. Keep every number, price and date as in the English.', { count: done.refused.length, problem: t(done.refused[0].problem) }))
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="text-sm font-semibold text-gray-900">{t('Customer language')}</h3>
      <div className="mt-2 flex items-center gap-2">
        <select
          value={state.language}
          disabled={!!busy}
          onChange={e => pick(e.target.value)}
          className="flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          aria-label={t('The language the customer reads this {noun} in', { noun: t(NOUN[noun]) })}
        >
          {state.languages.map(l => <option key={l.code} value={l.code}>{t(l.name)}</option>)}
        </select>
        {busy === 'set' && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
      </div>
      {english && state.suggested !== 'en' && (
        <p className="mt-2 text-xs text-gray-600">
          {t('The client’s language: {language}.', { language: name(state.suggested) })}{' '}
          <button type="button" className="text-primary-600 hover:underline" disabled={!!busy} onClick={() => pick(state.suggested)}>{t('Use it')}</button>
        </p>
      )}

      {!english && (
        <>
          <p className={`mt-2 text-xs ${state.ready ? 'text-green-700' : 'text-amber-700'}`}>
            {state.ready
              ? t('Ready: the {noun} goes out in {language}.', { noun: noun === 'quote' ? 'PDF' : t(NOUN[noun]), language: name(state.language) })
              : t(noun === 'itinerary' ? 'Not ready: {left} of {total} sentences to approve. Until then the customer reads it in English.' : 'Not ready: {left} of {total} sentences to approve. Until then it cannot be sent.', { left: state.items.length - counts.approved, total: state.items.length })}
          </p>
          <div className="mt-2 flex flex-col gap-2">
            {(counts.missing > 0 || counts.failed_check > 0) && (
              <button
                type="button"
                disabled={!!busy}
                onClick={() => void call('POST', { retry: counts.missing === 0 }, 'translate')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {busy === 'translate' && <Loader2 className="h-4 w-4 animate-spin" />}
                {counts.missing > 0 ? tn(counts.missing, { one: 'Translate {count} sentence', other: 'Translate {count} sentences' }) : t('Translate the failed ones again')}
              </button>
            )}
            {state.items.length > 0 && (
              <button type="button" onClick={() => setOpen(o => !o)} className="inline-flex w-full items-center justify-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                {open ? t('Hide the translation') : t('Read and approve')}
              </button>
            )}
          </div>

          {open && (
            <div className="mt-3 space-y-3">
              {state.items.map(i => (
                <div key={i.source} className="rounded-md border border-gray-200 p-2">
                  <p className="text-xs text-gray-500">{i.source}</p>
                  <textarea
                    value={textOf(i)}
                    onChange={e => setEdits(x => ({ ...x, [i.source]: e.target.value }))}
                    rows={Math.min(8, Math.max(1, Math.ceil(textOf(i).length / 45)))}
                    placeholder={t('Not translated yet')}
                    className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className={i.status === 'approved' && !(i.source in edits) ? 'text-green-700' : i.status === 'failed_check' ? 'text-red-600' : 'text-gray-500'}>
                      {i.source in edits && edits[i.source] !== i.text ? t('Edited') : t(STATUS_TEXT[i.status])}{i.problem ? `: ${t(i.problem)}` : ''}
                    </span>
                    {(i.status !== 'approved' || (i.source in edits && edits[i.source] !== i.text)) && textOf(i).trim() && (
                      <button type="button" disabled={!!busy} onClick={() => void approve([i])} className="text-primary-600 hover:underline disabled:opacity-50">{t('Approve')}</button>
                    )}
                  </div>
                </div>
              ))}
              {toApprove.length > 1 && (
                <button type="button" disabled={!!busy} onClick={() => void approve(toApprove)} className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                  {busy === 'approve' && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t('Approve all {count} as shown', { count: toApprove.length })}
                </button>
              )}
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{t(error)}</p>}
    </div>
  )
}
