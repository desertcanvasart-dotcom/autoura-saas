'use client'

// What can be done to one card or several without opening them: the card's
// menu and the bar for the chosen cards show the same buttons.

import { useState, type ReactNode } from 'react'
import { Ban, UserPlus, XCircle, CircleSlash } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { showToast } from '@/app/contexts/ToastContext'
import { useVocabulary } from '@/hooks/useVocabulary'
import { NOT_ENQUIRY } from '@/lib/sales/stage'
import type { SalesCard } from '@/lib/sales/board'

export interface Member { id: string; name: string; is_active: boolean | null }
/** What was done, and what Undo has to take back (null: nothing to undo). */
export interface Done { text: string; undo: { ids: string[]; unblock: string[] } | null }
type Mode = 'assign' | 'not_enquiry' | 'lost' | 'block'

const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white disabled:opacity-50'
const button = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50'
const primary = 'inline-flex items-center justify-center px-3 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50'

/** Sends it to the server; null when it failed (the reason is on screen). `t` is the screen's. */
export async function changeRequests(body: Record<string, unknown>, t: (english: string) => string): Promise<{ changed: string[]; left: number; blocked: string[] } | null> {
  try {
    const res = await fetch('/api/sales-board/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json().catch(() => ({}))
    if (json.success) return json.data
    showToast('error', t(json.error || 'Could not save the change'))
  } catch {
    showToast('error', t('Could not save the change'))
  }
  return null
}

export default function RequestActions({ cards, members, canBlock, quiet = false, menu = false, onDone }: {
  cards: SalesCard[]
  members: Member[]
  canBlock: boolean
  /** From Gone quiet: what came back to life since is left open. */
  quiet?: boolean
  /** In a card's menu: buttons under each other. */
  menu?: boolean
  onDone: (done: Done | null) => void | Promise<void>
}) {
  const { t, tn } = useI18n()
  const { items: reasons } = useVocabulary('lost_reason')
  const [mode, setMode] = useState<Mode | null>(null)
  const [saving, setSaving] = useState(false)
  const [person, setPerson] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  const closable = cards.filter(c => !c.bookingId)
  const booked = cards.length - closable.length
  const numbered = closable.filter(c => c.blockable)
  const unanswered = closable.filter(c => c.waitingSince).length
  const who = (list: SalesCard[]) => (list.length === 1 ? list[0].name : tn(list.length, { one: '{count} request', other: '{count} requests' }))

  const run = async (list: SalesCard[], body: Record<string, unknown>, said: (who: string) => string, canUndo = true) => {
    setSaving(true)
    const r = await changeRequests({ ids: list.map(c => c.id), ...(quiet && { quiet: true }), ...body }, t)
    // Nothing changed: somebody was first, or it came back to life.
    if (r && !r.changed.length) showToast('error', t('Nothing was changed: something has happened there since. The board is up to date now.'))
    const changed = new Set(r?.changed)
    await onDone(r?.changed.length ? {
      text: [said(who(list.filter(c => changed.has(c.id)))), r.left > 0 && tn(r.left, { one: '{count} left as it was: something has happened there since.', other: '{count} left as they were: something has happened there since.' })].filter(Boolean).join(' '),
      undo: canUndo ? { ids: r.changed, unblock: r.blocked } : null,
    } : null)
    setSaving(false)
  }

  const pick = (key: Mode, label: string, Icon: typeof Ban, off = false) => (
    <button key={key} type="button" aria-expanded={mode === key} disabled={saving || off} onClick={() => setMode(m => (m === key ? null : key))}
      className={`${button} ${menu ? 'w-full' : ''} ${mode === key ? 'bg-primary-50 border-primary-600 text-primary-700' : ''}`}>
      <Icon className="w-4 h-4" aria-hidden /> {label}
    </button>
  )
  const form: Record<Mode, () => ReactNode> = {
    assign: () => (
      <form className="flex gap-2" onSubmit={e => {
        e.preventDefault()
        const name = members.find(m => m.id === person)?.name
        run(cards, { assigned_to: person || null }, w => (name ? t('{who}: {name} is responsible.', { who: w, name }) : t('{who}: nobody is responsible now.', { who: w })), false)
      }}>
        <select aria-label={t('Person responsible')} autoFocus disabled={saving} className={field} value={person} onChange={e => setPerson(e.target.value)}>
          <option value="">{t('Nobody')}</option>
          {members.filter(m => m.is_active !== false).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <button type="submit" disabled={saving} className={primary}>{t('Save')}</button>
      </form>
    ),
    not_enquiry: () => (
      <div role="group" aria-label={t('What was it?')}>
        <p className="text-sm text-gray-600 mb-2">{t('What was it? It leaves the board and the figures.')}</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(NOT_ENQUIRY).map(([kind, label]) => (
            <button key={kind} type="button" disabled={saving} className={button}
              onClick={() => run(closable, { action: 'not_enquiry', kind }, w => t('{who}: closed as not an enquiry ({kind}).', { who: w, kind: t(label).toLowerCase() }))}>{t(label)}</button>
          ))}
        </div>
      </div>
    ),
    lost: () => (
      <form className="space-y-2" onSubmit={e => { e.preventDefault(); run(closable, { action: 'lost', reason, note }, w => t('{who}: closed as lost.', { who: w })) }}>
        <div className={`flex flex-wrap gap-2 ${menu ? '' : 'sm:flex-nowrap'}`}>
        <select aria-label={t('Why was it lost?')} autoFocus required disabled={saving} className={field} value={reason} onChange={e => setReason(e.target.value)}>
          <option value="">{t('Why was it lost?')}</option>
          {reasons.map(r => <option key={r.key} value={r.key}>{t(r.label)}</option>)}
        </select>
        <input aria-label={t('Note')} maxLength={500} placeholder={t('Note (optional)')} disabled={saving} className={field} value={note} onChange={e => setNote(e.target.value)} />
        <button type="submit" disabled={saving} className={`${primary} shrink-0`}>{t('Close as lost')}</button>
        </div>
        {reason === 'no_reply' && unanswered > 0 && (
          <p className="text-sm text-amber-800">{t(cards.length === 1 ? 'They are waiting for our answer, so “{reason}” is not the true reason.' : unanswered === 1 ? 'One of these is waiting for our answer, so “{reason}” is not the true reason.' : '{count} of these are waiting for our answer, so “{reason}” is not the true reason.', { count: unanswered, reason: t(reasons.find(r => r.key === reason)?.label ?? reason) })}</p>
        )}
      </form>
    ),
    block: () => (
      <div className="space-y-2">
        <p className="text-sm text-gray-600">
          {numbered.length === 1
            ? t('Block {number} on WhatsApp? New messages from it no longer reach Autoura, and the card closes as spam. Unblock in Settings › WhatsApp.', { number: numbered[0].blockable ?? '' })
            : t('Block {count} WhatsApp numbers? New messages from them no longer reach Autoura, and the cards close as spam. Unblock in Settings › WhatsApp.', { count: numbered.length })}
          {numbered.length < closable.length && ` ${t('{count} without a WhatsApp number will stay.', { count: closable.length - numbered.length })}`}
        </p>
        <button type="button" disabled={saving} className={primary} onClick={() => run(numbered, { action: 'block' }, w => t('{who}: blocked on WhatsApp and closed as spam.', { who: w }))}>
          {tn(numbered.length, { one: 'Block number', other: 'Block {count} numbers' })}
        </button>
      </div>
    ),
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {pick('assign', t('Assign'), UserPlus)}
        {pick('not_enquiry', t('Not an enquiry'), CircleSlash, !closable.length)}
        {pick('lost', t('Lost'), XCircle, !closable.length)}
        {canBlock && numbered.length > 0 && pick('block', t('Block'), Ban)}
      </div>
      {booked > 0 && <p className="text-xs text-gray-500">{cards.length === 1 ? t('It has a booking: to close it, cancel the booking.') : t('{count} with a booking can be assigned here, not closed. To close one, cancel its booking.', { count: booked })}</p>}
      {mode && form[mode]()}
    </div>
  )
}
