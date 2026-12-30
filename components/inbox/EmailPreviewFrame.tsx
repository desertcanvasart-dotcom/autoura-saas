'use client'

import { useI18n } from '@/components/i18n/LanguageProvider'
import { X, Send, Loader2, Paperclip, ArrowLeft } from 'lucide-react'

/**
 * The preview window: who gets the email, the subject, the email in a frame of
 * its own, and the files. EmailPreview fills it with what a person wrote,
 * AppEmailPreview with what the app wrote; kept apart so the second does not
 * load the cleaner only the first needs.
 */
export default function EmailPreviewFrame({
  to, cc, bcc, subject, doc, sandbox, attachments = [], onBack, backLabel, onSend, sending = false, sendLabel, children,
}: {
  to: string
  cc?: string
  bcc?: string
  subject: string
  /** The whole page shown in the frame. */
  doc: string
  sandbox: string
  attachments?: ReadonlyArray<{ filename: string }>
  onBack: () => void
  backLabel: string
  /** Left out where sending is not offered from the preview. */
  onSend?: () => void
  sending?: boolean
  sendLabel?: string
  /** Above the email (which one of several is shown). */
  children?: React.ReactNode
}) {
  const { t } = useI18n()
  const row = (label: string, value?: string) =>
    value?.trim() ? (
      <div className="flex gap-2 text-sm">
        <span className="w-16 flex-shrink-0 text-gray-500">{label}</span>
        <span className="min-w-0 break-words text-gray-900">{value}</span>
      </div>
    ) : null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={t('Preview of the email')}>
      <div className="fixed inset-0 bg-black/40" onClick={onBack} />
      <div className="relative bg-white sm:rounded-2xl shadow-2xl w-full sm:max-w-3xl h-full sm:h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{t('Preview')}</h3>
            <p className="text-xs text-gray-500">{t('This is the email as it will arrive. Nothing has been sent.')}</p>
          </div>
          <button type="button" onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-lg" title={t('Back')}>
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-gray-100 space-y-1">
          {children}
          {row(t('To'), to) ?? <p className="text-sm text-amber-700">{t('No recipient yet')}</p>}
          {row(t('Cc'), cc)}
          {row(t('Bcc'), bcc)}
          {row(t('Subject'), subject) ?? <p className="text-sm text-amber-700">{t('No subject yet')}</p>}
        </div>

        <iframe
          title={t('The email')}
          data-testid="email-preview-frame"
          sandbox={sandbox}
          srcDoc={doc}
          className="flex-1 min-h-0 w-full bg-white"
        />

        {attachments.length > 0 && (
          <div className="px-5 py-2 border-t border-gray-100 flex flex-wrap gap-2">
            {attachments.map((a, i) => (
              <span key={`${a.filename}-${i}`} className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-gray-700 bg-gray-100 rounded">
                <Paperclip className="w-3 h-3 text-gray-500" /> {a.filename}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between px-5 py-3 border-t border-gray-200 bg-gray-50/80 sm:rounded-b-2xl">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 border border-gray-200 bg-white rounded-lg hover:bg-gray-50">
            <ArrowLeft className="w-4 h-4" /> {backLabel}
          </button>
          {onSend && (
            <button
              type="button"
              onClick={onSend}
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {sendLabel ?? t('Send')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
