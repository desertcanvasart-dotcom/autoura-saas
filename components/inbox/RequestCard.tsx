'use client'

// ============================================
// The trip details of a request, as read from the chat (migration 560)
// ============================================
// Suggested values wait here for a person: Confirm, correct, or Not right.
// Nothing is used until then, and what is confirmed only a person changes.
// Shows nothing where the company does not have its chats read.

import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, Pencil, RefreshCw } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { showToast } from '@/app/contexts/ToastContext'
import { CARD_FIELDS, valueText, type CardEntries, type CardField, type CardValue } from '@/lib/request-card/fields'

interface Card { details: CardEntries; suggested: CardEntries; readAt: string | null; failed: boolean }

/** A chat is read a minute after its last message: look again while open. */
const LOOK_AGAIN_MS = 30_000
const small = 'px-2 py-1 rounded-md text-xs font-medium disabled:opacity-50'

export default function RequestCard({ request, conversation, refreshKey, startOpen = false, oneLine = false }: {
  request: string
  /** The chat "Read again" reads; without one there is no such button. */
  conversation: string | null
  refreshKey?: string | number
  startOpen?: boolean
  /** Inside another wrapping line: the button sits in it, the details open below it. */
  oneLine?: boolean
}) {
  const { t, tn, date } = useI18n()
  const [card, setCard] = useState<Card | null>(null)
  const [open, setOpen] = useState(startOpen)
  const [editing, setEditing] = useState<CardField | null>(null)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [asked, setAsked] = useState(false)

  const load = useCallback(async (alive: () => boolean = () => true) => {
    const res = await fetch(`/api/conversations/request-card?request=${request}`).catch(() => null)
    const body = res?.ok ? await res.json().catch(() => null) : null
    if (alive() && body?.success) setCard(body.data)
  }, [request])
  const on = card !== null
  useEffect(() => {
    let alive = true
    void load(() => alive)
    return () => { alive = false }
  }, [load, refreshKey])
  useEffect(() => {
    if (!on) return
    let alive = true
    const timer = setInterval(() => { if (!document.hidden) void load(() => alive) }, LOOK_AGAIN_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [load, on])

  const post = async (change: Record<string, unknown>, done?: string) => {
    setSaving(true)
    try {
      const res = await fetch('/api/conversations/request-card', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request, ...change }),
      })
      const body = await res.json().catch(() => ({}))
      if (!body.success) throw new Error(t(body.error || 'Could not save the trip details'))
      if (done) showToast('success', done)
      setEditing(null)
      await load()
      return true
    } catch (e) {
      showToast('error', e instanceof Error ? t(e.message) : t('Could not save the trip details'))
      return false
    } finally { setSaving(false) }
  }

  if (!card) return null
  const shown = (key: CardField, v: CardValue) => ((key === 'start_date' || key === 'end_date') && date(String(v))) || valueText(v)
  const waiting = CARD_FIELDS.filter(f => card.suggested[f.key])
  const known = CARD_FIELDS.filter(f => card.details[f.key])
  const edit = (key: CardField, value: string) => { setEditing(key); setDraft(value) }
  const summary = known.map(f => (f.kind === 'number' ? `${valueText(card.details[f.key]!.value)} ${t(f.label, undefined, 'card').toLowerCase()}` : shown(f.key, card.details[f.key]!.value))).join(' · ')

  return (
    <div className={oneLine ? 'contents' : 'px-4 pb-2 text-sm'} data-testid="request-card">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`flex items-center text-left ${oneLine ? 'gap-1' : 'w-full gap-2'}`}>
        <ChevronDown className={`w-4 h-4 flex-shrink-0 text-gray-500 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />
        <span className="font-medium text-gray-900 whitespace-nowrap">{oneLine ? t('Details') : t('Trip details')}</span>
        {waiting.length > 0 && <span className="px-2 py-0.5 rounded-full bg-amber-100 text-xs font-medium text-amber-900 whitespace-nowrap">{tn(waiting.length, { one: '{count} to check', other: '{count} to check' })}</span>}
        {!open && !oneLine && <span className="min-w-0 truncate text-gray-600">{summary || (waiting.length ? '' : t('None yet'))}</span>}
      </button>
      {open && (
        <div className={`max-h-[45vh] overflow-y-auto ${oneLine ? 'order-last basis-full py-1' : 'mt-2'}`}>
          {oneLine && summary && <p className="mb-2 text-gray-600">{summary}</p>}
          {card.failed && <p className="mb-2 text-red-700">{t('The last messages could not be read. Read the chat again, or type the details.')}</p>}
          <dl className="divide-y divide-gray-100 border-y border-gray-100">
            {CARD_FIELDS.map(f => {
              const sure = card.details[f.key]
              const maybe = card.suggested[f.key]
              return (
                <div key={f.key} className="grid grid-cols-[8rem_1fr] gap-x-2 py-1.5">
                  <dt className="text-gray-500">{t(f.label, undefined, 'card')}</dt>
                  <dd className="min-w-0 text-gray-900">
                    {editing === f.key ? (
                      <form className="flex flex-wrap gap-1.5" onSubmit={e => { e.preventDefault(); void post({ set: { [f.key]: draft } }) }}>
                        <input autoFocus aria-label={t(f.label, undefined, 'card')} value={draft} onChange={e => setDraft(e.target.value)} placeholder={f.hint && t(f.hint)}
                          type={f.kind === 'date' ? 'date' : f.kind === 'number' ? 'number' : 'text'} {...(f.kind === 'number' ? { min: 0, max: 999 } : {})}
                          className="min-w-0 flex-1 px-2 py-1 border border-gray-300 rounded-md text-sm" />
                        <button type="submit" disabled={saving} className={`${small} bg-primary-600 text-white hover:bg-primary-700`}>{t('Save')}</button>
                        <button type="button" onClick={() => setEditing(null)} className={`${small} border border-gray-300 text-gray-700`}>{t('Cancel')}</button>
                      </form>
                    ) : (
                      <>
                        {(sure || !maybe) && (
                          <button type="button" onClick={() => edit(f.key, sure ? valueText(sure.value) : '')} aria-label={t(sure ? 'Change {what}' : 'Add {what}', { what: t(f.label, undefined, 'card').toLowerCase() })}
                            className="group inline-flex items-center gap-1.5 text-left hover:underline">
                            {sure ? shown(f.key, sure.value) : <span className="text-gray-400">{t('Add')}</span>}
                            {sure && <Pencil className="w-3 h-3 text-gray-400" aria-hidden />}
                          </button>
                        )}
                        {maybe && (
                          <div className="rounded-md bg-amber-50 px-2 py-1.5">
                            <p><span className="text-xs text-amber-900">{sure ? t('Now says') : t('Suggested')}:</span> <span className="font-medium">{shown(f.key, maybe.value)}</span></p>
                            {maybe.quote && <p className="text-xs text-gray-600 break-words">“{maybe.quote}”</p>}
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              <button type="button" disabled={saving} onClick={() => post({ set: { [f.key]: maybe.value } })} className={`${small} bg-primary-600 text-white hover:bg-primary-700`}>{t('Confirm')}</button>
                              <button type="button" disabled={saving} onClick={() => edit(f.key, valueText(maybe.value))} className={`${small} border border-gray-300 bg-white text-gray-700`}>{t('Correct')}</button>
                              <button type="button" disabled={saving} onClick={() => post({ drop: [f.key] })} className={`${small} border border-gray-300 bg-white text-gray-700`}>{t('Not right')}</button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
            {waiting.length > 1 && (
              <button type="button" disabled={saving} className={`${small} bg-primary-600 text-white hover:bg-primary-700`}
                onClick={() => post({ set: Object.fromEntries(waiting.map(f => [f.key, card.suggested[f.key]!.value])) }, t('Trip details confirmed'))}>{t('Confirm all {count}', { count: waiting.length })}</button>
            )}
            {conversation && (
              <button type="button" disabled={saving || asked} className={`${small} inline-flex items-center gap-1 border border-gray-300 text-gray-700 hover:bg-gray-50`}
                onClick={async () => {
                  if (!(await post({ read: conversation }))) return
                  setAsked(true)
                  setTimeout(() => { setAsked(false); void load() }, 15_000)
                }}><RefreshCw className="w-3 h-3" aria-hidden /> {asked ? t('Reading…') : card.readAt || card.failed ? t('Read again') : t('Read this chat')}</button>
            )}
            {card.readAt && <span>{t('Read {when}', { when: date(card.readAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}</span>}
          </div>
        </div>
      )}
    </div>
  )
}
