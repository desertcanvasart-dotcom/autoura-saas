'use client'

import { useMemo } from 'react'
import EmailPreviewFrame from './EmailPreviewFrame'
import { sanitizeEmailHtml } from '@/lib/sanitize-html'
import { resolveInlinePictures, type InlinePicture } from '@/lib/email/render-body'
import { useI18n } from '@/components/i18n/LanguageProvider'

/**
 * The email as it will arrive, before it is sent: who gets it, the subject,
 * the whole message (the quoted or forwarded email included) and the files.
 *
 * The message is drawn in its own frame, away from the app's styles, so what
 * is seen here is what a mail app shows — not the editor's version of it.
 * Scripts never run in it.
 */
export default function EmailPreview({
  html, pictures = [], ...window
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
  const { t } = useI18n()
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

  // Same origin so its pictures load with the session; no scripts.
  return <EmailPreviewFrame {...window} doc={doc} sandbox="allow-same-origin" backLabel={t('Back to editing')} />
}
