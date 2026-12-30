'use client'

import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ScreenLanguage, useI18n } from '@/components/i18n/LanguageProvider'
import EmailPreviewFrame from './EmailPreviewFrame'
import type { PreviewedEmail } from '@/lib/email/email-preview'

/** Emails the app wrote, one at a time when there are several. */
function AppEmails({ emails, sendLabel, onAnswer }: { emails: PreviewedEmail[]; sendLabel?: string; onAnswer: (send: boolean) => void }) {
  const { t } = useI18n()
  const [at, setAt] = useState(0)
  const email = emails[at]
  return (
    <EmailPreviewFrame
      to={email.to}
      bcc={email.bcc}
      subject={email.subject}
      doc={email.html}
      // No scripts, and its links (accept, reply) do not open from here.
      sandbox=""
      backLabel={t('Back')}
      attachments={(email.attachments ?? []).map(filename => ({ filename }))}
      sendLabel={sendLabel}
      onBack={() => onAnswer(false)}
      onSend={() => onAnswer(true)}
    >
      {emails.length > 1 && (
        <label className="flex items-center gap-2 pb-1 text-sm">
          <span className="text-gray-500">{t('{n} emails. Showing', { n: emails.length })}</span>
          <select value={at} onChange={e => setAt(Number(e.target.value))} className="min-w-0 flex-1">
            {emails.map((m, i) => <option key={i} value={i}>{m.to}: {m.subject}</option>)}
          </select>
        </label>
      )}
    </EmailPreviewFrame>
  )
}

/** Opens the preview over the page; true when the person presses Send. */
export function openAppEmails(emails: PreviewedEmail[], sendLabel?: string): Promise<boolean> {
  return new Promise(resolve => {
    const host = document.body.appendChild(document.createElement('div'))
    const root = createRoot(host)
    const answer = (send: boolean) => {
      document.removeEventListener('keydown', onKey)
      root.unmount()
      host.remove()
      resolve(send)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') answer(false) }
    document.addEventListener('keydown', onKey)
    root.render(<ScreenLanguage><AppEmails emails={emails} sendLabel={sendLabel} onAnswer={answer} /></ScreenLanguage>)
  })
}
