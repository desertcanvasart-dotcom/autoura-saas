'use client'

import { useMemo } from 'react'
import { X, Send, Loader2, Paperclip, ArrowLeft } from 'lucide-react'
import { sanitizeEmailHtml } from '@/lib/sanitize-html'
import { resolveInlinePictures, type InlinePicture } from '@/lib/email/render-body'

/**
 * The email as it will arrive, before it is sent: who gets it, the subject,
 * the whole message (the quoted or forwarded email included) and the files.
 *
 * The message is drawn in its own frame, away from the app's styles, so what
 * is seen here is what a mail app shows — not the editor's version of it.
 * Scripts never run in it.
 */
export default function EmailPreview({
  to, cc, bcc, subject, html, attachments = [], pictures = [],
  onBack, onSend, sending = false, sendLabel = 'Send',
}: {
  to: string
  cc?: string
  bcc?: string
  subject: string
  html: string
  attachments?: ReadonlyArray<{ filename: string }>
  /** Pictures shown inside the text, so they are seen here too. */
  pictures?: readonly InlinePicture[]
  onBack: () => void
  /** Left out where sending is not offered from the preview. */
  onSend?: () => void
  sending?: boolean
  sendLabel?: string
}) {
  const doc = useMemo(() => {
    const body = resolveInlinePictures(sanitizeEmailHtml(html), pictures)
    return (
      '<!doctype html><html><head><meta charset="utf-8"><base target="_blank">' +
      '<style>body{font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#222;margin:16px;overflow-wrap:anywhere}' +
      'img{max-width:100%;height:auto}table{max-width:100%}' +
      'blockquote{margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex}p{margin:0 0 .6em}</style>' +
      `</head><body>${body}</body></html>`
    )
  }, [html, pictures])

  const row = (label: string, value?: string) =>
    value?.trim() ? (
      <div className="flex gap-2 text-sm">
        <span className="w-16 flex-shrink-0 text-gray-500">{label}</span>
        <span className="min-w-0 break-words text-gray-900">{value}</span>
      </div>
    ) : null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Preview of the email">
      <div className="fixed inset-0 bg-black/40" onClick={onBack} />
      <div className="relative bg-white sm:rounded-2xl shadow-2xl w-full sm:max-w-3xl h-full sm:h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Preview</h3>
            <p className="text-xs text-gray-500">This is the email as it will arrive. Nothing has been sent.</p>
          </div>
          <button type="button" onClick={onBack} className="p-1.5 hover:bg-gray-100 rounded-lg" title="Back to editing">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-gray-100 space-y-1">
          {row('To', to) ?? <p className="text-sm text-amber-700">No recipient yet</p>}
          {row('Cc', cc)}
          {row('Bcc', bcc)}
          {row('Subject', subject) ?? <p className="text-sm text-amber-700">No subject yet</p>}
        </div>

        <iframe
          title="The email"
          data-testid="email-preview-frame"
          // Same origin so its pictures load with the session; no scripts.
          sandbox="allow-same-origin"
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
            <ArrowLeft className="w-4 h-4" /> Back to editing
          </button>
          {onSend && (
            <button
              type="button"
              onClick={onSend}
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {sendLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
