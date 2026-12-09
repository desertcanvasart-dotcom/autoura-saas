'use client'

// ============================================
// The quote page's chat: write to the office, read the replies
// ============================================
// The same trip thread as the itinerary page (lib/trips/trip-thread), through
// /api/q/[token]/messages. Polls gently while the page is open. The server's
// toClientTripMessages is the data boundary: this only ever sees direction,
// content, sender name and time.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ClientTripMessage } from '@/lib/itinerary-share'
import t from '@/components/customer-page/trip-story.module.css'
import s from '@/components/customer-page/customer-page.module.css'
import { chatWords, PAGE_WORDS_EN, type ChatWords } from '@/lib/customer-language/page-words'

const ENGLISH = chatWords(PAGE_WORDS_EN)

export default function QuoteChat({ token, companyName, initialMessages, disabled = false, w = ENGLISH, locale = 'en-GB' }: {
  token: string
  companyName: string
  initialMessages: ClientTripMessage[]
  /** Staff preview: shown, but sending is left to the customer. */
  disabled?: boolean
  /** The page's language (lib/customer-language/page-words) and its dates. */
  w?: ChatWords
  locale?: string
}) {
  const [messages, setMessages] = useState<ClientTripMessage[]>(initialMessages)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/q/${token}/messages`)
      const data = await res.json()
      if (res.ok && data.success) setMessages(data.messages)
    } catch { /* polling: a failed cycle waits for the next */ }
  }, [token])

  useEffect(() => {
    const id = setInterval(refresh, 20000)
    return () => clearInterval(id)
  }, [refresh])

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages.length])

  const send = async () => {
    if (sending || disabled || !draft.trim()) return
    setSending(true)
    setError(null)
    try {
      const res = await fetch(`/api/q/${token}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: draft.trim() }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not send')
      if (data.message) setMessages(prev => [...prev, data.message])
      setDraft('')
    } catch (e) {
      setError(e instanceof Error ? e.message : w.couldNotSend)
    } finally {
      setSending(false)
    }
  }

  const when = (iso: string) => {
    try { return new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch { return '' }
  }

  return (
    <div className={t.chat} id="messages">
      <div className={t.chatHead}>
        <h3 className={t.chatTitle}>{w.writeToUs}</h3>
        <p className={t.chatHint}>{w.chatHint.replace('{company}', companyName || w.ourOffice)}</p>
      </div>
      <div className={t.chatList} ref={list}>
        {messages.length === 0
          ? <p className={t.chatEmpty}>{w.noMessages}</p>
          : messages.map((m, i) => (
            <div key={`${m.createdAt}-${i}`} className={`${t.bubble} ${m.direction === 'inbound' ? t.bubbleMine : t.bubbleTheirs}`}>
              {m.content}
              <span className={t.bubbleMeta}>{m.direction === 'inbound' ? w.youLabel : (m.senderName || companyName)} · {when(m.createdAt)}</span>
            </div>
          ))}
      </div>
      <form className={t.chatForm} onSubmit={e => { e.preventDefault(); void send() }}>
        <textarea
          className={t.chatInput}
          rows={2}
          value={draft}
          maxLength={2000}
          onChange={e => setDraft(e.target.value)}
          placeholder={disabled ? 'Your customer writes here.' : w.writeMessage}
          disabled={disabled}
          aria-label={w.yourMessage}
        />
        <button type="submit" className={s.button} disabled={disabled || sending || !draft.trim()}>
          {sending ? w.sending : w.send}
        </button>
        {error && <p className={t.chatError}>{error}</p>}
      </form>
    </div>
  )
}
