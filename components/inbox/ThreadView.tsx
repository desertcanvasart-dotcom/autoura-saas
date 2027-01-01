'use client'

import type { Person } from '@/lib/email/customer-sender'
import { useMemo, useState } from 'react'
import TranslatableEmail from './TranslatableEmail'
import { emailHtmlToText } from '@/lib/email/polish-email'
import { ChevronDown, ChevronsUpDown, Reply, ReplyAll, Forward, Printer, MailX } from 'lucide-react'
import { unsubscribeMethod, type UnsubscribeMethod } from '@/lib/email/unsubscribe'
import AttachmentList from '@/components/AttachmentList'
import ClientLinkButton from '@/components/ClientLinkButton'
import type { Email } from './types'
import type { ComposeMode } from './ComposeModal'
import { resolveInlinePictures, attachmentUrl } from '@/lib/email/render-body'
import { canFoldQuotes, foldedCount } from '@/lib/email/thread-fold'
import { useI18n } from '@/components/i18n/LanguageProvider'

function nameOf(header: string): string {
  const m = header.match(/^\s*"?([^"<]*?)"?\s*</)
  return (m?.[1] || header.replace(/<.*>/, '')).trim() || header
}

function addressOf(header: string): string {
  return (header.match(/<([^>]+)>/)?.[1] || header).trim()
}

/**
 * A whole Gmail conversation, oldest first — what opening an email shows.
 *
 * Earlier messages are folded to one line (sender, snippet, date) and open
 * on a click; the newest one, and any unread one, start open. Each message
 * carries its own Reply / Reply all / Forward, so answering an earlier
 * message in the thread answers that one.
 */
export default function ThreadView({
  messages,
  userId,
  isOwn,
  renderBody,
  customerOf,
  onCompose,
  onPrint,
  onUnsubscribe,
}: {
  messages: Email[]
  userId: string
  isOwn: (email: Email) => boolean
  /** Sanitises and formats a message body for display. */
  renderBody: (html: string) => string
  /** The customer a message is from or about; null when it names none. */
  customerOf: (email: Email) => Person | null
  onCompose: (mode: ComposeMode, message: Email) => void
  /** Print one message. */
  onPrint?: (message: Email) => void
  /** Unsubscribe from the newsletter this message came from. */
  onUnsubscribe?: (message: Email, method: UnsubscribeMethod) => void
}) {
  const { t, tn, language, locale } = useI18n()
  const customers = useMemo(() => new Map(messages.map(m => [m.id, customerOf(m)])), [messages, customerOf])
  const lastId = messages[messages.length - 1]?.id
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(messages.filter(m => m.id === lastId || m.isUnread).map(m => m.id))
  )
  // Earlier messages beyond the last two fold into "N earlier messages"
  // (an unread one always shows).
  const [showAll, setShowAll] = useState(false)
  const folded = showAll ? 0 : foldedCount(messages.length)
  // Quoted history inside each email is hidden until asked for.
  const [quotesShown, setQuotesShown] = useState<Set<string>>(() => new Set())
  const toggleQuotes = (id: string) =>
    setQuotesShown(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggle = (id: string) =>
    setOpen(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="space-y-3" data-testid="thread-view">
      {messages.length > 1 && (
        <p className="text-xs text-gray-500">{t('{count} messages in this conversation', { count: messages.length })}</p>
      )}
      {folded > 0 && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="w-full flex items-center gap-2 px-4 py-2 text-xs text-gray-600 border border-dashed border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <ChevronsUpDown className="w-3.5 h-3.5" />
          {tn(folded, { one: '{count} earlier message', other: '{count} earlier messages' })}
        </button>
      )}
      {messages.map((m, i) => {
        if (i < folded && !m.isUnread) return null
        const expanded = open.has(m.id)
        // Never a forwarded email, or one that is nothing but its quote.
        const quoted = canFoldQuotes(m.body, m.subject)
        const quotesFolded = quoted && !quotesShown.has(m.id)
        const mine = isOwn(m)
        // Pictures inside the text are attachments named by id: shown in place.
        const bodyOf = (msg: Email) => resolveInlinePictures(
          renderBody(msg.body),
          (msg.attachments ?? []).filter(a => a.contentId).map(a => ({ contentId: a.contentId, url: attachmentUrl(userId, msg.id, a.id, a.filename) })),
        )
        return (
          <article key={m.id} className="border border-gray-200 rounded-lg bg-white thread-message">
            <button
              type="button"
              onClick={() => toggle(m.id)}
              className="w-full flex items-start gap-3 px-4 py-3 text-left"
              aria-expanded={expanded}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm text-gray-900 ${m.isUnread ? 'font-semibold' : 'font-medium'}`}>
                    {!mine ? nameOf(m.from) : m.sentBy && m.sentBy.userId !== userId ? m.sentBy.name : t('Me')}
                  </span>
                  {!mine && <span className="text-xs text-gray-500 truncate">{addressOf(m.from)}</span>}
                </div>
                {expanded ? (
                  <p className="text-xs text-gray-500 truncate">
                    {t('To: {names}', { names: m.to })}
                    {m.cc ? ` · ${t('Cc')}: ${m.cc}` : ''}
                  </p>
                ) : (
                  <p className="text-xs text-gray-500 truncate">{m.snippet}</p>
                )}
              </div>
              <span className="text-xs text-gray-500 flex-shrink-0">{new Date(m.date).toLocaleString(language === 'en' ? undefined : locale)}</span>
              <ChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`} />
            </button>

            {expanded && (
              <div className="px-4 pb-4">
                {!mine && (() => {
                  // Newsletters that support it say how to unsubscribe.
                  const unsub = onUnsubscribe ? unsubscribeMethod(m.listUnsubscribe, m.listUnsubscribePost) : null
                  return unsub ? (
                    <button
                      type="button"
                      onClick={() => onUnsubscribe!(m, unsub)}
                      className="mb-2 inline-flex items-center gap-1 text-xs text-gray-600 underline hover:text-gray-900 print-hide"
                    >
                      <MailX className="w-3.5 h-3.5" /> {t('Unsubscribe')}
                    </button>
                  ) : null
                })()}
                {!mine && (
                  <div className="mb-3">
                    <ClientLinkButton
                      userId={userId}
                      messageId={m.id}
                      threadId={m.threadId}
                      fromEmail={customers.get(m.id)?.email}
                      fromName={customers.get(m.id)?.name ?? undefined}
                      subject={m.subject}
                      snippet={m.snippet}
                      sentAt={m.date}
                    />
                  </div>
                )}
                <div className={quotesFolded ? 'email-quotes-folded' : undefined}>
                {mine ? (
                  <div className="email-body-content" dangerouslySetInnerHTML={{ __html: bodyOf(m) }} />
                ) : (
                  // An email someone sent us: readable in the reader's language.
                  <TranslatableEmail text={emailHtmlToText(m.body || m.snippet || '')}>
                    <div className="email-body-content" dangerouslySetInnerHTML={{ __html: bodyOf(m) }} />
                  </TranslatableEmail>
                )}
                </div>
                {quoted && (
                  <button
                    type="button"
                    onClick={() => toggleQuotes(m.id)}
                    className="mt-2 px-2 py-0.5 text-xs text-gray-500 bg-gray-100 rounded hover:bg-gray-200 print-hide"
                    title={quotesFolded ? t('Show the earlier emails quoted in this one') : t('Hide the quoted emails')}
                  >
                    {quotesFolded ? t('··· Show quoted text') : t('Hide quoted text')}
                  </button>
                )}
                {m.attachments && m.attachments.length > 0 && (
                  <AttachmentList attachments={m.attachments} messageId={m.id} userId={userId} />
                )}
                <div className="flex items-center gap-2 mt-4 print-hide">
                  <button type="button" onClick={() => onCompose('reply', m)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50">
                    <Reply className="w-3.5 h-3.5" /> {t('Reply')}
                  </button>
                  <button type="button" onClick={() => onCompose('replyAll', m)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50">
                    <ReplyAll className="w-3.5 h-3.5" /> {t('Reply all')}
                  </button>
                  <button type="button" onClick={() => onCompose('forward', m)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50">
                    <Forward className="w-3.5 h-3.5" /> {t('Forward')}
                  </button>
                  {onPrint && (
                    <button type="button" onClick={() => onPrint(m)} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50" title={t('Print this message')}>
                      <Printer className="w-3.5 h-3.5" /> {t('Print')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </article>
        )
      })}
    </div>
  )
}
