'use client'

// ============================================
// The Send dialog: the web page, the PDF, or both
// ============================================
// The person sending chooses, by the conversation and how the customer is
// reacting (owner, 2026-12-03). The same choice for email and WhatsApp.
// It starts on the last choice made for this quote on this channel, else the
// channel's default (lib/quotes/send-parts). docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md §5.

import { useEffect, useState } from 'react'
import { Globe, FileText, Layers, X, Mail, MessageCircle, ExternalLink } from 'lucide-react'
import type { SendChannel, SendParts } from '@/lib/quotes/send-parts'

const OPTIONS: Array<{ value: SendParts; label: string; hint: string; Icon: typeof Globe }> = [
  { value: 'page', label: 'Web page', hint: 'The branded page in your website’s look. They can download the PDF from it.', Icon: Globe },
  { value: 'pdf', label: 'PDF', hint: 'The file only, as before. We won’t know if they open it.', Icon: FileText },
  { value: 'both', label: 'Both', hint: 'The page link, with the PDF attached.', Icon: Layers },
]

function whatTheyGet(channel: SendChannel, parts: SendParts): string[] {
  if (channel === 'email') {
    if (parts === 'page') return ['An email with a “View your quote” button to the page.', 'No attachment.']
    if (parts === 'pdf') return ['An email with the quote summary.', 'The PDF attached.']
    return ['An email with a “View your quote” button to the page.', 'The PDF attached as well.']
  }
  if (parts === 'page') return ['A message with the trip summary and the page link.', 'WhatsApp shows a preview card with your photo and trip name.']
  if (parts === 'pdf') return ['A message with the trip summary.', 'The PDF as an attachment.']
  return ['The PDF as an attachment, with the trip summary.', 'The page link in the message text (no preview card when a file is attached).']
}

export default function SendQuoteDialog({
  open, channel, recipientName, recipient, initialParts, pagePreviewUrl, busy, onSend, onClose, onPreviewPage, otherPrices = [],
}: {
  open: boolean
  channel: SendChannel
  recipientName: string
  recipient: string
  initialParts: SendParts
  /** The page as the customer will see it (opens in a new tab). */
  pagePreviewUrl?: string | null
  busy: boolean
  onSend: (parts: SendParts, withVersions: string[]) => void
  onClose: () => void
  /** Makes (or reuses) the link when there is none yet to preview. */
  onPreviewPage?: () => void
  /** The trip's other versions, which can go in the same message (lib/quotes/quote-variants). */
  otherPrices?: Array<{ id: string; number: string; label: string; price: string; outOfDate: boolean }>
}) {
  const [wanted, setWanted] = useState<string[]>([])
  const [parts, setParts] = useState<SendParts>(initialParts)
  useEffect(() => { if (open) setParts(initialParts) }, [open, initialParts])
  if (!open) return null

  // Each price has its own page link, so the PDF alone cannot carry several.
  const withVersions = parts === 'pdf' ? [] : otherPrices.filter(o => !o.outOfDate && wanted.includes(o.id))
  const ChannelIcon = channel === 'email' ? Mail : MessageCircle
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="send-quote-title"
      onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 id="send-quote-title" className="flex items-center gap-2 text-base font-semibold text-gray-900">
              <ChannelIcon className="h-4 w-4 text-gray-500" />
              Send by {channel === 'email' ? 'email' : 'WhatsApp'}
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">To {recipientName} · {recipient}</p>
          </div>
          <button onClick={onClose} disabled={busy} className="rounded p-1 text-gray-400 hover:bg-gray-100" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>

        <fieldset className="px-5 pt-4">
          <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">What to send</legend>
          <div className="space-y-2">
            {OPTIONS.map(({ value, label, hint, Icon }) => (
              <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 ${parts === value ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                <input type="radio" name="send-parts" value={value} checked={parts === value} onChange={() => setParts(value)} className="mt-1" />
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
                <span>
                  <span className="block text-sm font-medium text-gray-900">{label}</span>
                  <span className="block text-xs text-gray-500">{hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {otherPrices.length > 0 && (
          <fieldset className="mx-5 mt-4">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Also give these prices</legend>
            <div className="space-y-1.5">
              {otherPrices.map(o => {
                const can = !o.outOfDate && parts !== 'pdf'
                return (
                  <label key={o.id} className={`flex items-start gap-3 rounded-md border border-gray-200 px-3 py-2 ${can ? 'cursor-pointer hover:bg-gray-50' : 'opacity-60'}`}>
                    <input type="checkbox" checked={can && wanted.includes(o.id)} disabled={!can} className="mt-1"
                      onChange={e => setWanted(e.target.checked ? [...wanted, o.id] : wanted.filter(id => id !== o.id))} />
                    <span>
                      <span className="block text-sm font-medium text-gray-900">{o.label}: {o.price}</span>
                      <span className="block text-xs text-gray-500">{o.number}{o.outOfDate && ' is out of date. Make it again first.'}</span>
                    </span>
                  </label>
                )
              })}
            </div>
            <p className="mt-1.5 text-xs text-gray-500">{parts === 'pdf' ? 'Choose Web page or Both: the versions are on the web page.' : 'They switch between the versions on one page, and accept one.'}</p>
          </fieldset>
        )}

        <div className="mx-5 mt-4 rounded-md bg-gray-50 px-3 py-2.5">
          <p className="text-xs font-medium text-gray-600">What {recipientName.split(' ')[0] || 'they'} will get</p>
          <ul className="mt-1 list-disc pl-4 text-xs text-gray-600">
            {[...whatTheyGet(channel, parts), ...withVersions.map(o => `The price “${o.label}”, which they can switch to on the page.`)].map(l => <li key={l}>{l}</li>)}
          </ul>
          {parts !== 'pdf' && (pagePreviewUrl
            ? <a href={pagePreviewUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />Preview the page</a>
            : onPreviewPage && <button type="button" onClick={onPreviewPage} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />Preview the page</button>)}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4">
          <button onClick={onClose} disabled={busy} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
          <button onClick={() => onSend(parts, withVersions.map(o => o.id))} disabled={busy} className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}
