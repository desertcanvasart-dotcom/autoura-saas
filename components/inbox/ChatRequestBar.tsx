'use client'

// ============================================
// The trip request a chat is about, beside the chat
// ============================================
// Its stage, quote, booking and who handles it, with the card on the sales
// board one click away. When the app filed the chat under the wrong request,
// "Move" puts it right. A supplier's chat says so;
// nothing for any other chat without a client or a request.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Calculator, ClipboardList, Truck } from 'lucide-react'
import RequestCard from '@/components/inbox/RequestCard'
import SaidYes from '@/components/inbox/SaidYes'
import { showToast } from '@/app/contexts/ToastContext'
import type { ChatRequest } from '@/lib/sales/chat-request'
import { SentenceWith } from '@/components/tours/SentenceWith'
import { useI18n, type I18n } from '@/components/i18n/LanguageProvider'

interface Answer { conversationId: string; current: ChatRequest | null; others: ChatRequest[] }

const named = (r: ChatRequest, { t, date }: Pick<I18n, 't' | 'date'>) => [t(r.title), t(r.stage), t('asked {date}', { date: date(r.openedAt, { day: 'numeric', month: 'short', year: 'numeric' }) })].join(' · ')
const link = 'text-primary-700 hover:underline'
const button = 'inline-flex items-center gap-1 rounded-lg border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap'

export default function ChatRequestBar({ lookup, refreshKey, className = '', oneLine = false, chatOwner, onReadsRequests }: {
  /** Which chat: one of conversation (inbox) | whatsapp | email. */
  lookup: Partial<Record<'conversation' | 'whatsapp' | 'email', string | null>>
  /** Changes when a message arrives, to look again. */
  refreshKey?: string | number
  className?: string
  /** The WhatsApp tab: the trip details open from the same line. */
  oneLine?: boolean
  /** Who the page already shows holding the chat: not said twice. */
  chatOwner?: string | null
  /** Whether this company's chats are read into a request card. */
  onReadsRequests?: (on: boolean) => void
}) {
  const { t, date } = useI18n()
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [supplier, setSupplier] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [reads, setReads] = useState(false)
  const query = new URLSearchParams(Object.entries(lookup).filter((e): e is [string, string] => Boolean(e[1]))).toString()

  const load = useCallback(async (alive: () => boolean = () => true) => {
    if (!query) { setAnswer(null); return }
    const res = await fetch(`/api/conversations/request?${query}`).catch(() => null)
    const body = res?.ok ? await res.json().catch(() => null) : null
    if (!alive() || !body?.success) return
    setAnswer(body.data)
    setSupplier(body.supplier?.name ?? null)
    setReads(Boolean(body.readsRequests))
    // A supplier's chat is not quoted, whoever reads it.
    onReadsRequests?.(Boolean(body.readsRequests || body.supplier))
  }, [query, onReadsRequests])
  useEffect(() => {
    let alive = true
    void load(() => alive)
    return () => { alive = false }
  }, [load, refreshKey])

  const move = async (to: string) => {
    if (!answer || !to) return
    setMoving(true)
    try {
      const res = await fetch('/api/conversations/request', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conversation: answer.conversationId, request: to }),
      })
      const body = await res.json().catch(() => ({}))
      if (!body.success) throw new Error(t(body.error || 'Could not move the chat'))
      showToast('success', t('Chat moved to the other request'))
      await load()
    } catch (e) {
      showToast('error', e instanceof Error ? t(e.message) : t('Could not move the chat'))
    } finally { setMoving(false) }
  }

  if (supplier) {
    return (
      <div className={`flex items-center gap-2 bg-white border-b border-gray-200 px-4 py-2 text-sm text-gray-600 ${className}`} data-testid="chat-supplier-bar">
        <Truck className="w-4 h-4 text-primary-500 flex-shrink-0" aria-hidden />
        <span><SentenceWith text={t('{supplier} is one of your suppliers, so this chat is not a customer enquiry.')} parts={{ supplier: <span className="font-medium text-gray-900">{supplier}</span> }} /></span>
      </div>
    )
  }
  if (!answer || (!answer.current && !answer.others.length)) return null
  const { current: r, others } = answer
  return (
    <div className={`bg-white border-b border-gray-200 text-sm ${className}`}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2" data-testid="chat-request-bar">
      <ClipboardList className="w-4 h-4 text-primary-500 flex-shrink-0" aria-hidden />
      {r ? (
        <>
          <Link href={`/sales-board?request=${r.id}`} className="min-w-0 truncate font-medium text-gray-900 hover:underline" title={t('Open the request on the sales board')}>{t(r.title)}</Link>
          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-xs font-medium text-gray-700 whitespace-nowrap">{t(r.stage)}</span>
          {r.dates && <span className="text-gray-600 whitespace-nowrap">{r.dates}</span>}
          {r.quote && <Link href={`/quotes/b2c/${r.quote.id}`} className={link}>{r.quote.number || t('Quote')}</Link>}
          {!r.quote && !r.bookingId && (reads || !oneLine) && (
            <Link href={`/pricing-grid?request=${r.id}`} className={button} title={t('Opens the Quote Builder with the confirmed trip details filled in')}>
              <Calculator className="w-3.5 h-3.5" aria-hidden /> {t('Quote this request')}
            </Link>
          )}
          {r.toBook.length > 0 && <SaidYes quotes={r.toBook} onBooked={() => { void load() }} />}
          {r.bookingId && <Link href={`/bookings/${r.bookingId}`} className={link}>{t('Booking')}</Link>}
          {(!oneLine || (r.assignedTo && r.assignedTo !== chatOwner)) && <span className="text-gray-500">{r.assignedTo ? t('Handled by {name}', { name: r.assignedTo }) : t('Nobody assigned')}</span>}
          {oneLine && <RequestCard key={r.id} oneLine request={r.id} conversation={answer.conversationId} refreshKey={refreshKey} />}
        </>
      ) : <span className="text-gray-600">{t('Not filed under a request yet')}</span>}
      {others.length > 0 && (
        <select aria-label={t('Move this chat to another request')} value="" disabled={moving} onChange={e => { void move(e.target.value) }}
          className={`ml-auto text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white text-gray-700 ${oneLine ? 'w-24' : 'max-w-[14rem]'} disabled:opacity-50`}>
          <option value="">{moving ? t('Moving…') : oneLine ? t('Move…') : t('Move to another request')}</option>
          {others.map(o => <option key={o.id} value={o.id}>{named(o, { t, date })}</option>)}
        </select>
      )}
    </div>
    {r && !oneLine && <RequestCard key={r.id} request={r.id} conversation={answer.conversationId} refreshKey={refreshKey} />}
    </div>
  )
}
