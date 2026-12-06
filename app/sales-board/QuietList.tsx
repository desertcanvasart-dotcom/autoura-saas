'use client'

// Requests with nothing for 21 days, to be closed together. Those still
// waiting for OUR answer are apart: "no reply from the customer" is not why
// they were lost.

import { useState, type ReactNode } from 'react'
import { showToast } from '@/app/contexts/ToastContext'
import { useVocabulary } from '@/hooks/useVocabulary'
import { QUIET_DAYS } from '@/lib/sales/quiet'
import type { SalesCard } from '@/lib/sales/board'

const field = 'px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white disabled:opacity-50'
const button = 'px-3 py-2 rounded-lg text-sm font-medium disabled:opacity-50'

export default function QuietList({ cards, renderCard, onClosed }: { cards: SalesCard[]; renderCard: (c: SalesCard) => ReactNode; onClosed: () => void }) {
  const { items: reasons } = useVocabulary('lost_reason')
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set())
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const groups = [
    { key: 'theirs', title: 'They stopped answering', hint: 'Nobody is waiting for our reply.', cards: cards.filter(c => !c.waitingSince) },
    { key: 'ours', title: 'Still waiting for our answer', hint: 'They wrote last. Reply, or close them with the true reason.', cards: cards.filter(c => c.waitingSince) },
  ].filter(g => g.cards.length > 0)
  // Only what is on screen: a filter never closes something nobody can see.
  const picked = cards.filter(c => chosen.has(c.id))
  const unanswered = picked.filter(c => c.waitingSince).length

  const set = (ids: string[], on: boolean) => setChosen(old => {
    const next = new Set(old)
    for (const id of ids) { if (on) next.add(id); else next.delete(id) }
    return next
  })

  const close = async (body: Record<string, unknown>) => {
    setSaving(true)
    try {
      const res = await fetch('/api/sales-board/close', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: picked.map(c => c.id), ...body }),
      })
      const json = await res.json().catch(() => ({}))
      if (!json.success) showToast('error', json.error || 'Could not close the requests')
      else {
        const { closed, left } = json.data as { closed: number; left: number }
        showToast(closed ? 'success' : 'error', `${closed} closed.${left ? ` ${left} left open: something has happened there since.` : ''}`)
        setChosen(new Set())
        setNote('')
      }
      onClosed()
    } catch {
      showToast('error', 'Could not close the requests')
    } finally {
      setSaving(false)
    }
  }

  if (groups.length === 0) return <p className="py-12 text-center text-sm text-gray-500">Nothing has gone quiet.</p>

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">No message, quote or other step for {QUIET_DAYS} days. Nothing closes by itself. If they write again after you close them as lost, the request reopens.</p>

      {picked.length > 0 && (
        <form className="sm:sticky top-2 z-10 flex flex-wrap items-center gap-2 p-3 bg-white border border-gray-300 rounded-lg shadow"
          onSubmit={e => { e.preventDefault(); close({ action: 'lost', reason, note }) }}>
          <span className="text-sm font-medium text-gray-900 mr-1" role="status">{picked.length} chosen</span>
          <select aria-label="Why were they lost?" required disabled={saving} className={`${field} !w-full sm:!w-56`} value={reason} onChange={e => setReason(e.target.value)}>
            <option value="">Why were they lost?</option>
            {reasons.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
          <input aria-label="Note" maxLength={500} placeholder="Note (optional)" disabled={saving} className={`${field} !w-full sm:!w-56`} value={note} onChange={e => setNote(e.target.value)} />
          <button type="submit" disabled={saving} className={`${button} bg-primary-600 text-white hover:bg-primary-700`}>Close as lost</button>
          <button type="button" disabled={saving} onClick={() => close({ action: 'not_enquiry' })} className={`${button} border border-gray-300 text-gray-700 hover:bg-gray-50`}>Not enquiries</button>
          {reason === 'no_reply' && unanswered > 0 && (
            <p className="w-full text-sm text-amber-800">{unanswered === 1 ? 'One of these is' : `${unanswered} of these are`} waiting for our answer, so “{reasons.find(r => r.key === reason)?.label}” is not the true reason.</p>
          )}
        </form>
      )}

      {groups.map(g => {
        const ids = g.cards.map(c => c.id)
        const all = ids.every(id => chosen.has(id))
        return (
          <section key={g.key} aria-labelledby={`quiet-${g.key}`}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-3">
              <h2 id={`quiet-${g.key}`} className="text-sm font-semibold text-gray-900">{g.title} <span className="font-medium text-gray-500 tabular-nums">{ids.length}</span></h2>
              <p className="text-sm text-gray-500">{g.hint}</p>
              <button type="button" disabled={saving} onClick={() => set(ids, !all)} className="text-sm text-primary-700 hover:underline">{all ? 'Clear' : 'Choose all'}</button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {g.cards.map(c => (
                <li key={c.id} className="flex items-start gap-2">
                  <input type="checkbox" aria-label={`Choose ${c.name}`} disabled={saving} checked={chosen.has(c.id)} onChange={e => set([c.id], e.target.checked)} className="mt-3.5 !w-4 h-4 shrink-0" />
                  <div className="flex-1 min-w-0">{renderCard(c)}</div>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
