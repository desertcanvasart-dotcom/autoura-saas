'use client'

// ============================================
// The customer's language on a quote or a trip plan — choose it, translate, read, approve
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage A. The quote goes out in the language
// only when the sender has approved every sentence (D2, D4).

import { useCallback, useEffect, useState } from 'react'
import { Languages, Loader2 } from 'lucide-react'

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
  missing: 'Not translated',
  draft: 'To check',
  failed_check: 'Check failed',
  approved: 'Approved',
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
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Something went wrong')
      setState(json as LanguageState)
      onState?.(json as LanguageState)
      return json as LanguageState
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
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
        {error ?? <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Customer language…</span>}
      </div>
    )
  }

  const name = (code: string) => state.languages.find(l => l.code === code)?.name ?? code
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
      if (done.outdated) setError(`The ${noun}'s text changed since you opened this: ${done.outdated} ${done.outdated === 1 ? 'sentence is' : 'sentences are'} no longer on it. The list now shows its current text.`)
      if (done.refused?.length) setError(`${done.refused.length} not approved: ${done.refused[0].problem}. Keep every number, price and date as in the English.`)
    }
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900"><Languages className="h-4 w-4 text-gray-500" />Customer language</h3>
      <div className="mt-2 flex items-center gap-2">
        <select
          value={state.language}
          disabled={!!busy}
          onChange={e => pick(e.target.value)}
          className="flex-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
          aria-label={`The language the customer reads this ${noun} in`}
        >
          {state.languages.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
        {busy === 'set' && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
      </div>
      {english && state.suggested !== 'en' && (
        <p className="mt-2 text-xs text-gray-600">
          The client&apos;s language is {name(state.suggested)}.{' '}
          <button type="button" className="text-primary-600 hover:underline" disabled={!!busy} onClick={() => pick(state.suggested)}>Use it</button>
        </p>
      )}

      {!english && (
        <>
          <p className={`mt-2 text-xs ${state.ready ? 'text-green-700' : 'text-amber-700'}`}>
            {state.ready
              ? `Ready: the ${noun === 'quote' ? 'PDF' : noun} goes out in ${name(state.language)}.`
              : `Not ready: ${state.items.length - counts.approved} of ${state.items.length} sentences to approve. Until then ${noun === 'itinerary' ? 'the customer reads it in English' : 'it cannot be sent'}.`}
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
                {counts.missing > 0 ? `Translate ${counts.missing} ${counts.missing === 1 ? 'sentence' : 'sentences'}` : 'Translate the failed ones again'}
              </button>
            )}
            {state.items.length > 0 && (
              <button type="button" onClick={() => setOpen(o => !o)} className="inline-flex w-full items-center justify-center rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                {open ? 'Hide the translation' : 'Read and approve'}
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
                    placeholder="Not translated yet"
                    className="mt-1 w-full rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className={i.status === 'approved' && !(i.source in edits) ? 'text-green-700' : i.status === 'failed_check' ? 'text-red-600' : 'text-gray-500'}>
                      {i.source in edits && edits[i.source] !== i.text ? 'Edited' : STATUS_TEXT[i.status]}{i.problem ? `: ${i.problem}` : ''}
                    </span>
                    {(i.status !== 'approved' || (i.source in edits && edits[i.source] !== i.text)) && textOf(i).trim() && (
                      <button type="button" disabled={!!busy} onClick={() => void approve([i])} className="text-primary-600 hover:underline disabled:opacity-50">Approve</button>
                    )}
                  </div>
                </div>
              ))}
              {toApprove.length > 1 && (
                <button type="button" disabled={!!busy} onClick={() => void approve(toApprove)} className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
                  {busy === 'approve' && <Loader2 className="h-4 w-4 animate-spin" />}
                  Approve all {toApprove.length} as shown
                </button>
              )}
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
