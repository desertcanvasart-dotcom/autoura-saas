'use client'

import { msg } from '@/lib/i18n/core'
import { useRef, useState } from 'react'
import { X, Send, Loader2, Paperclip } from 'lucide-react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { escapeHtml } from '@/lib/html-escape'
import { showEmails } from '@/lib/email/show-preview'

interface Props {
  onClose: () => void
  userId: string
  onSent?: () => void
  defaultTo?: string
  defaultSubject?: string
}

export default function ComposeEmailModal({ onClose, userId, onSent, defaultTo, defaultSubject }: Props) {
  const { t } = useI18n()
  const [to, setTo] = useState(defaultTo || '')
  const [subject, setSubject] = useState(defaultSubject || '')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const html = escapeHtml(body).replace(/\n/g, '<br>')
  const [error, setError] = useState('')
  const [notConnected, setNotConnected] = useState(false)
  // One key per email, repeated on retry: the send route claims it before it
  // calls Gmail, so a double click cannot send the same email twice.
  const sendKey = useRef<string | null>(null)

  const handleSend = async () => {
    if (!to || !subject.trim() || !body) { setError(msg('Recipient, subject and message are required')); return }
    setSending(true); setError(''); setNotConnected(false)
    try {
      if (!sendKey.current) sendKey.current = crypto.randomUUID()
      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // The route reads `userId` (it was sent as user_id, so every send here
        // failed with "Missing required fields"). The message goes as HTML with
        // its line breaks kept, and as plain text for the record.
        body: JSON.stringify({
          userId,
          to,
          subject: subject.trim(),
          body: html,
          body_text: body,
          request_key: sendKey.current,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401 && /not connected/i.test(String(data.error))) { setNotConnected(true); return }
      if (!res.ok || data.success === false) throw new Error(data.error || msg('Send failed'))
      sendKey.current = null
      onSent?.()
      onClose()
    } catch (err: any) {
      setError(err.message)
    } finally { setSending(false) }
  }

  const preview = async () => {
    const page = `<body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;margin:16px">${html}</body>`
    if (await showEmails([{ to, subject: subject.trim(), html: page }])) await handleSend()
  }

  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 bg-gray-50">
          <h3 className="font-semibold text-gray-800">{t('New Email')}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-3">
          {error && <div className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{t(error)}</div>}
          {notConnected && (
            <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {t("Your Gmail is not connected, so this can't be sent from here.")} <a href="/settings/email" className="font-medium underline">{t('Connect it in Settings → Email')}</a>{t(', or')}{' '}
              <a href={mailto} className="font-medium underline">{t('open it in your email app')}</a> {t('with this message filled in.')}
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">{t('To')}</label>
            <input type="email" value={to} onChange={e => setTo(e.target.value)} placeholder="recipient@example.com"
              className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:border-primary-500 outline-none" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">{t('Subject')}</label>
            <input value={subject} onChange={e => setSubject(e.target.value)} placeholder={t('Email subject')}
              className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:border-primary-500 outline-none" />
          </div>
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1 block">{t('Message')}</label>
            <textarea value={body} onChange={e => setBody(e.target.value)} rows={10} placeholder={t('Write your email...')}
              className="w-full text-sm px-3 py-2 border border-gray-200 rounded-lg focus:border-primary-500 outline-none resize-y" />
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-gray-200 bg-gray-50">
          <button className="text-sm text-gray-400 flex items-center gap-1"><Paperclip className="w-4 h-4" /> {t('Attach')}</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-gray-500">{t('Cancel')}</button>
            <button onClick={preview} disabled={sending || !body}
              className="px-3 py-2 text-sm text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50 disabled:opacity-50">{t('Preview')}</button>
            <button onClick={handleSend} disabled={sending || !to || !subject.trim() || !body}
              className="btn-primary px-5 py-2 text-sm rounded-lg flex items-center gap-2 disabled:opacity-50">
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t('Send')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
