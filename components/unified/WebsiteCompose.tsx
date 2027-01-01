'use client'

import { useState } from 'react'
import { Bot, Loader2, Send } from 'lucide-react'
import { ENGLISH, type Words } from '@/lib/i18n/core'
import { useI18n } from '@/components/i18n/LanguageProvider'

/** The conversation's newest chat on the company's website (GET /api/conversations/[id]). */
export interface WebsiteChat {
  id: string
  mode: 'ai' | 'team'
  /** The chat is on the visitor's screen now. */
  here: boolean
  last_seen_at: string | null
  email: string | null
  phone: string | null
  wants_person: boolean
}

type Away = { channel: 'email' | 'whatsapp' } | { channel: 'none'; error: string } | null

/** Where an answer goes, before it is written. */
export function whereItGoes(chat: WebsiteChat, t: Words['t'] = ENGLISH.t): string {
  if (chat.here) return t('They are on the website now and see your answer there.')
  if (chat.email) return t('They have left the website. Your answer goes to {email}, and stays in the chat.', { email: chat.email })
  if (chat.phone?.startsWith('+')) return t('They have left the website. Your answer goes to {phone} by WhatsApp when its rules allow, and stays in the chat.', { phone: chat.phone })
  return t('They have left the website. Your answer waits in the chat until they open it again.')
}

export default function WebsiteCompose({ chat, onSent }: { chat: WebsiteChat; onSent?: () => void }) {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<'send' | 'mode' | null>(null)
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null)

  const call = async (what: 'send' | 'mode', path: string, method: string, body: object) => {
    setBusy(what); setNote(null)
    try {
      const res = await fetch(`/api/website-chats/${chat.id}${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.success) return json as { away?: Away }
      setNote({ bad: true, text: t(json.error || 'That did not work. Try again.') })
    } catch {
      setNote({ bad: true, text: t('No connection. Try again.') })
    } finally {
      setBusy(null)
    }
    return null
  }

  const send = async () => {
    const message = text.trim()
    if (!message || busy) return
    const done = await call('send', '/messages', 'POST', { message })
    if (!done) return
    setText('')
    if (done.away) {
      setNote(done.away.channel === 'none'
        ? { bad: true, text: `${t('It waits in the chat until they open it again.')} ${t(done.away.error)}` }
        : { bad: false, text: done.away.channel === 'email' ? t('They had left: sent by email.') : t('They had left: sent by WhatsApp.') })
    }
    onSent?.()
  }
  const answerer = async (mode: 'ai' | 'team') => { if (await call('mode', '', 'PATCH', { mode })) onSent?.() }

  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${chat.here ? 'bg-green-500' : 'bg-gray-300'}`} aria-hidden />
          {whereItGoes(chat, t)}
        </span>
        <span className="ml-auto inline-flex items-center gap-2">
          <Bot className="h-3.5 w-3.5 text-gray-400" aria-hidden />
          {chat.mode === 'ai' ? t('The AI is answering. It stops when you reply.') : t('The AI is quiet in this chat.')}
          <button
            type="button" disabled={busy !== null} onClick={() => void answerer(chat.mode === 'ai' ? 'team' : 'ai')}
            className="rounded border border-gray-200 bg-white px-2 py-1 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {chat.mode === 'ai' ? t('Stop the AI') : t('Hand back to the AI')}
          </button>
        </span>
      </div>
      {chat.wants_person && chat.mode === 'ai' && <p className="mb-2 text-xs font-medium text-amber-700">{t('They asked for a person.')}</p>}
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send() } }}
          rows={3}
          maxLength={4000}
          aria-label={t('Answer in the website chat')}
          placeholder={t('Answer in the website chat…')}
          className="flex-1 resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none"
        />
        <button
          type="button" onClick={() => void send()} disabled={busy !== null || !text.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
        >
          {busy === 'send' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {t('Send')}
        </button>
      </div>
      {note && <p role="status" className={`mt-2 text-xs ${note.bad ? 'text-red-600' : 'text-gray-600'}`}>{note.text}</p>}
    </div>
  )
}
