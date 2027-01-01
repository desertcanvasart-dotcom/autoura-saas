'use client'

import { Paperclip, Download } from 'lucide-react'
import { canViewInBrowser } from '@/lib/email/stored-attachment'
import { localSize } from '@/lib/i18n/size'
import { useI18n } from '@/components/i18n/LanguageProvider'

interface Attached { filename?: string; mimeType?: string; size?: number }

const sizeOf = (n?: number) =>
  !n ? '' : n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`

/**
 * The files of an email in Conversations. They were names only; each now
 * opens (PDFs and pictures, in a new tab) and downloads. The file comes from
 * the mailbox that holds the email (app/api/email/attachments).
 */
export default function EmailAttachments({ messageId, attachments }: { messageId: string; attachments?: Attached[] | null }) {
  const { t, language, locale } = useI18n()
  if (!attachments?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" data-testid="email-attachments">
      {attachments.map((att, i) => {
        const name = att.filename || t('Attachment {number}', { number: i + 1 })
        const url = `/api/email/attachments?messageId=${encodeURIComponent(messageId)}&index=${i}`
        const viewable = canViewInBrowser(att.mimeType)
        return (
          <span key={i} className="inline-flex items-center max-w-full text-xs bg-white border border-gray-200 rounded text-gray-700">
            <a
              href={viewable ? `${url}&view=1` : url}
              {...(viewable ? { target: '_blank', rel: 'noopener noreferrer' } : { download: name })}
              className="inline-flex items-center gap-1 min-w-0 px-1.5 py-1 hover:bg-gray-50 rounded-l"
              title={viewable ? t('Open {name}', { name }) : t('Download {name}', { name })}
            >
              <Paperclip className="w-3 h-3 flex-shrink-0 text-gray-400" />
              <span className="truncate max-w-[180px]">{name}</span>
              {att.size ? <span className="flex-shrink-0 text-gray-400">{localSize(sizeOf(att.size), language, locale)}</span> : null}
            </a>
            <a
              href={url}
              download={name}
              className="px-1.5 py-1 border-l border-gray-200 hover:bg-gray-50 rounded-r"
              title={t('Download {name}', { name })}
              aria-label={t('Download {name}', { name })}
            >
              <Download className="w-3 h-3 text-gray-500" />
            </a>
          </span>
        )
      })}
    </div>
  )
}
