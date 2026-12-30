'use client'

// ============================================
// The trip page's written story, on the quote's staff page
// ============================================
// docs/plans/TRIP-PAGE.md §4 (stage B). "Write the story" drafts an opening
// and a few sentences per day from the trip's facts (the publish content
// engine: no prices, dates or numbers; the post-check runs on every draft).
// The person who sends the quote reads it, edits it and approves it. Until
// then, and for any day the trip has changed since, the customer's page
// shows the facts only.
//
// Reads and writes /api/quotes/b2c/[id]/trip-writing.

import { useCallback, useEffect, useState } from 'react'
import { PenLine, Loader2, CheckCircle2, AlertTriangle, X, RotateCcw, Sparkles } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import type { CheckResult } from '@/lib/publish/engine/fact-check'

interface WritingView {
  days: Array<{ day: number; title: string | null; city: string | null }>
  draft: { overview: string; days: Array<{ day: number; text: string }> } | null
  check: CheckResult | null
  notes: string[]
  draftedAt: string | null
  approvedAt: string | null
  showing: { opening: boolean; days: number[] }
  stale: string[]
}

const RULE_WORDS: Record<string, string> = {
  digit: 'a number', roman_numeral: 'a Roman numeral', number_word: 'a number in words',
  currency: 'a price or currency', date: 'a date or schedule', policy: 'a price, policy or promise word',
}

/** `onChanged`: the story the customer reads went up, changed or came down. */
export default function TripWritingCard({ quoteId, onChanged }: { quoteId: string; onChanged?: () => void }) {
  const [w, setW] = useState<WritingView | null>(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [opening, setOpening] = useState('')
  const [dayText, setDayText] = useState<Record<number, string>>({})

  const take = useCallback((v: WritingView) => {
    setW(v)
    setOpening(v.draft?.overview ?? '')
    setDayText(Object.fromEntries((v.draft?.days ?? []).map(d => [d.day, d.text])))
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/trip-writing`)
      const data = await res.json()
      if (data.success) take(data.writing)
      else if (res.status === 404) setMissing(true)
    } catch { /* the card is extra; the quote works without it */ }
  }, [quoteId, take])

  useEffect(() => { void load() }, [load])

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(action)
    try {
      const res = await fetch(`/api/quotes/b2c/${quoteId}/trip-writing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Something went wrong')
      take(data.writing)
      if (action === 'approve' || action === 'remove') onChanged?.()
      return data.writing as WritingView
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'Something went wrong')
      return null
    } finally {
      setBusy(null)
    }
  }

  const draft = async () => {
    const v = await act('draft')
    if (v) { setEditing(true); showToast('success', 'Draft written. Read it, edit it, then approve.') }
  }
  const saveEdits = () => act('save', { overview: opening, days: Object.entries(dayText).map(([day, text]) => ({ day: Number(day), text })) })
  const approve = async () => {
    // What is on screen is what gets approved: save the edits first.
    const saved = await saveEdits()
    if (!saved) return
    if (saved.check && !saved.check.ok) { showToast('error', 'Fix the marked words first.'); return }
    const v = await act('approve')
    if (v) { setEditing(false); showToast('success', 'The story is on the customer’s page.') }
  }

  if (missing || !w) return null
  const approved = !!w.approvedAt
  const violations = w.check?.violations ?? []
  const showingDays = w.showing.days.length

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-2">
        <PenLine className="w-4 h-4 text-gray-500" />
        <h3 className="text-sm font-semibold text-gray-900">Trip page story</h3>
      </div>
      <p className="text-xs text-gray-600 mb-3">
        {approved
          ? `On the page: ${w.showing.opening ? 'the opening' : 'no opening'}${showingDays ? ` and ${showingDays} of ${w.days.length} days` : ''}.`
          : w.draft ? 'A draft is waiting for your approval. The page shows the facts until then.' : 'The page shows the trip’s facts. Add a written story from them.'}
      </p>
      {w.stale.length > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1.5 mb-3 flex gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          The trip changed since approval: {w.stale.join(', ')} now show the facts. Redraft to bring the story back.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={draft} disabled={!!busy || w.days.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50">
          {busy === 'draft' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {busy === 'draft' ? 'Writing…' : w.draft ? 'Redraft' : 'Write the story'}
        </button>
        {w.draft && (
          <button type="button" onClick={() => setEditing(true)} disabled={!!busy}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
            Read and approve
          </button>
        )}
        {approved && (
          <button type="button" onClick={() => act('remove')} disabled={!!busy}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg text-gray-500 hover:text-red-600">
            <RotateCcw className="w-3.5 h-3.5" /> Take it down
          </button>
        )}
      </div>

      {editing && w.draft && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-label="Trip page story">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl my-8">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200">
              <div>
                <h2 className="text-base font-bold text-gray-900">Trip page story</h2>
                <p className="text-xs text-gray-500">Written from the trip’s facts only. Prices, dates, hotels and what’s included show on the page by themselves: never write them here.</p>
              </div>
              <button type="button" onClick={() => setEditing(false)} className="p-1 text-gray-400 hover:text-gray-700" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-5 py-4 space-y-4 max-h-[65vh] overflow-y-auto">
              {(violations.length > 0 || w.notes.length > 0) && (
                <div className="text-xs rounded-lg border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2 space-y-1">
                  {violations.map((v, i) => <p key={`v${i}`}>“{v.match}” is {RULE_WORDS[v.rule] ?? 'not allowed'}: remove it.</p>)}
                  {w.notes.map((n, i) => <p key={`n${i}`}>{n}</p>)}
                </div>
              )}
              <label className="block">
                <span className="text-xs font-semibold text-gray-700">Opening</span>
                <textarea value={opening} onChange={e => setOpening(e.target.value)} rows={5} maxLength={4000}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
              </label>
              {w.days.map(d => (
                <label key={d.day} className="block">
                  <span className="text-xs font-semibold text-gray-700">Day {d.day}{d.title ? ` · ${d.title}` : d.city ? ` · ${d.city}` : ''}</span>
                  <textarea value={dayText[d.day] ?? ''} onChange={e => setDayText(p => ({ ...p, [d.day]: e.target.value }))} rows={3} maxLength={3000}
                    placeholder="Empty: the page shows this day’s facts."
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                </label>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-gray-200">
              <button type="button" onClick={saveEdits} disabled={!!busy}
                className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50">
                {busy === 'save' ? 'Saving…' : 'Save draft'}
              </button>
              <button type="button" onClick={approve} disabled={!!busy}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
                {busy === 'approve' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Approve for the page
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
