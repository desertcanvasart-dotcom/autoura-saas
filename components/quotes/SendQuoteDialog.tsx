'use client'

// ============================================
// The Send dialog: the web page, the PDF, or both
// ============================================
// The person sending chooses, by the conversation and how the customer is
// reacting (owner, 2026-12-03). The same choice for email and WhatsApp.
// It starts on the last choice made for this quote on this channel, else the
// channel's default (lib/quotes/send-parts). docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md §5.

import { useEffect, useState } from 'react'
import HotelNamesToggle from '@/components/quotes/HotelNamesToggle'
import { Globe, FileText, Layers, X, Mail, MessageCircle, ExternalLink, Languages, RotateCcw } from 'lucide-react'
import type { SendChannel, SendParts } from '@/lib/quotes/send-parts'
import type { SendPurpose } from '@/lib/quotes/send-quote'
import { sameSubject } from '@/lib/quotes/reply-subject'
import { LINK_MARK, WORDING_LIMITS, type SendWording } from '@/lib/quotes/send-wording'

/** The standard wording for this send (POST …/message-preview). */
export interface WordingPreview {
  languageName: string
  language: string
  blocked: string | null
  subject?: string
  /** The thread's subject, when it goes as a reply there. */
  replySubject?: string
  opening?: string
  text?: string
}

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
  open, channel, recipientName, recipient, initialParts, pagePreviewUrl, busy, onSend, onClose, onPreviewPage, otherPrices = [], loadWording, itineraryId, onPreviewEmail, canConfirm = false,
}: {
  open: boolean
  channel: SendChannel
  recipientName: string
  recipient: string
  initialParts: SendParts
  /** The page as the customer will see it (opens in a new tab). */
  pagePreviewUrl?: string | null
  busy: boolean
  /** The sender's wording goes with the send only when they changed it. */
  onSend: (parts: SendParts, withVersions: string[], wording: SendWording, purpose: SendPurpose) => void
  /** Fetches the standard wording to edit; without it the message is not shown. */
  loadWording?: (parts: SendParts, withVersions: string[], purpose: SendPurpose) => Promise<WordingPreview>
  onClose: () => void
  /** Makes (or reuses) the link when there is none yet to preview. */
  onPreviewPage?: () => void
  /** The trip's other versions, which can go in the same message (lib/quotes/quote-variants). */
  otherPrices?: Array<{ id: string; number: string; label: string; price: string; outOfDate: boolean }>
  /** The trip the quote prices: its "Show hotel names on this trip" (docs/plans/HOTEL-CATEGORIES.md). */
  itineraryId?: string | null
  /** Shows the whole email as it would go; true when Send was pressed there. */
  onPreviewEmail?: (parts: SendParts, withVersions: string[], wording: SendWording, purpose: SendPurpose) => Promise<boolean>
  /** Offer "They said yes: ask them to accept and pay the deposit" (migration 548): a quote already sent. */
  canConfirm?: boolean
}) {
  // Why it goes (owner's rule 2026-12-19): the quote, or "they said yes" — the
  // same page link, asking them to accept there, where the deposit link shows.
  const [purpose, setPurpose] = useState<SendPurpose>('quote')
  useEffect(() => { if (open) setPurpose('quote') }, [open])
  const confirming = canConfirm && purpose === 'confirm'
  const [wanted, setWanted] = useState<string[]>([])
  const [chosenParts, setParts] = useState<SendParts>(initialParts)
  useEffect(() => { if (open) setParts(initialParts) }, [open, initialParts])
  const parts: SendParts = confirming ? 'page' : chosenParts

  // Each price has its own page link, so the PDF alone cannot carry several.
  const withVersions = parts === 'pdf' || confirming ? [] : otherPrices.filter(o => !o.outOfDate && wanted.includes(o.id))
  const versionKey = withVersions.map(o => o.id).join(',')

  // The message, in the customer's language, for the sender to change.
  const [standard, setStandard] = useState<WordingPreview | null>(null)
  const [draft, setDraft] = useState<SendWording>({})
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const changed = (k: keyof SendWording) => draft[k] !== undefined && draft[k] !== standard?.[k]
  const anyChanged = changed('subject') || changed('opening') || changed('text')
  useEffect(() => {
    if (!open || !loadWording) return
    let live = true
    setLoading(true)
    setLoadError(null)
    loadWording(parts, versionKey ? versionKey.split(',') : [], confirming ? 'confirm' : 'quote')
      .then(p => { if (live) { setStandard(p); setDraft({}) } })
      .catch(e => { if (live) setLoadError(e instanceof Error ? e.message : 'The message could not be prepared') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [open, loadWording, parts, versionKey, confirming])
  if (!open) return null

  const value = (k: keyof SendWording) => draft[k] ?? standard?.[k] ?? ''
  const set = (k: keyof SendWording) => (v: string) => setDraft(d => ({ ...d, [k]: v }))
  const tooLong = (['subject', 'opening', 'text'] as const).some(k => value(k).length > WORDING_LIMITS[k])
  const linkGone = channel === 'whatsapp' && parts !== 'pdf' && changed('text') && !value('text').includes(LINK_MARK)
  const wording: SendWording = Object.fromEntries((['subject', 'opening', 'text'] as const).filter(changed).map(k => [k, value(k)]))
  const blank = (['subject', 'opening', 'text'] as const).some(k => changed(k) && !value(k).trim())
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

        {canConfirm && (
          <fieldset className="px-5 pt-4">
            <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Why you are sending</legend>
            <div className="space-y-2">
              {([
                ['quote', 'Send the quote', 'The price and the trip, to read and accept.'],
                ['confirm', 'They said yes: ask them to accept and pay the deposit', 'Thanks them and asks them to accept on the page they already have. Once they accept, their deposit link shows there.'],
              ] as const).map(([value, label, hint]) => (
                <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 ${purpose === value ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50'}`}>
                  <input type="radio" name="send-purpose" value={value} checked={purpose === value} onChange={() => setPurpose(value)} className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium text-gray-900">{label}</span>
                    <span className="block text-xs text-gray-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!confirming && <fieldset className="px-5 pt-4">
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
        </fieldset>}

        {otherPrices.length > 0 && !confirming && (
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

        {itineraryId && (
          <div className="mx-5 mt-4">
            <HotelNamesToggle itineraryId={itineraryId} />
          </div>
        )}

        {loadWording && (
          <fieldset className="mx-5 mt-4">
            <legend className="mb-2 flex w-full items-center justify-between text-xs font-medium uppercase tracking-wide text-gray-500">
              <span>The message</span>
              {standard && (
                <span className="inline-flex items-center gap-1 normal-case tracking-normal text-gray-500">
                  <Languages className="h-3.5 w-3.5" />In {standard.languageName}
                </span>
              )}
            </legend>
            {loading && !standard && <p className="text-xs text-gray-500">Preparing the message…</p>}
            {loadError && <p className="text-xs text-red-600">{loadError}. It will go with the standard wording.</p>}
            {standard?.blocked && <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{standard.blocked}</p>}
            {standard && channel === 'email' && (
              <div className="space-y-2">
                <label className="block">
                  <span className="text-xs text-gray-600">Subject</span>
                  <input value={value('subject')} onChange={e => set('subject')(e.target.value)} disabled={busy}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm" />
                  {standard.replySubject && (
                    <span className="mt-0.5 block text-xs text-gray-500">
                      {sameSubject(value('subject'), standard.replySubject)
                        ? 'Goes from your mailbox, as a reply in their email conversation. With another subject it starts a new one.'
                        : 'Another subject: this starts a new email conversation.'}
                    </span>
                  )}
                </label>
                <label className="block">
                  <span className="text-xs text-gray-600">Opening</span>
                  <textarea value={value('opening')} onChange={e => set('opening')(e.target.value)} disabled={busy} rows={5}
                    className="mt-0.5 w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm" />
                </label>
                <p className="text-xs text-gray-500">The price summary, the button and the closing follow as the quote says.</p>
              </div>
            )}
            {standard && channel === 'whatsapp' && (
              <div>
                <textarea value={value('text')} onChange={e => set('text')(e.target.value)} disabled={busy} rows={12}
                  className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-sm" aria-label="WhatsApp message" />
                <p className="text-xs text-gray-500">
                  {parts !== 'pdf' && <><code className="rounded bg-gray-100 px-1">{LINK_MARK}</code> becomes the quote page link. </>}
                  {value('text').length} / {WORDING_LIMITS.text}
                </p>
                {linkGone && <p className="text-xs text-amber-700">The link is not in your text: it will be added at the end.</p>}
              </div>
            )}
            {anyChanged && (
              <button type="button" onClick={() => setDraft({})} disabled={busy}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline">
                <RotateCcw className="h-3 w-3" />Back to the standard wording
              </button>
            )}
            {tooLong && <p className="text-xs text-red-600">Too long: shorten it before sending.</p>}
            {blank && <p className="text-xs text-red-600">Empty: write something, or go back to the standard wording.</p>}
          </fieldset>
        )}

        <div className="mx-5 mt-4 rounded-md bg-gray-50 px-3 py-2.5">
          <p className="text-xs font-medium text-gray-600">What {recipientName.split(' ')[0] || 'they'} will get</p>
          <ul className="mt-1 list-disc pl-4 text-xs text-gray-600">
            {[...(confirming
              ? ['A short thank-you asking them to accept on their page: the same link they already have.', 'Once they accept, the deposit and its payment link show on the page.']
              : whatTheyGet(channel, parts)), ...withVersions.map(o => `The price “${o.label}”, which they can switch to on the page.`)].map(l => <li key={l}>{l}</li>)}
          </ul>
          {parts !== 'pdf' && (pagePreviewUrl
            ? <a href={pagePreviewUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />Preview the page</a>
            : onPreviewPage && <button type="button" onClick={onPreviewPage} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline"><ExternalLink className="h-3 w-3" />Preview the page</button>)}
        </div>

        <div className="flex justify-end gap-2 px-5 py-4">
          <button onClick={onClose} disabled={busy} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">Cancel</button>
          {channel === 'email' && onPreviewEmail && (
            <button onClick={async () => { if (await onPreviewEmail(parts, withVersions.map(o => o.id), wording, purpose)) onSend(parts, withVersions.map(o => o.id), wording, purpose) }}
              disabled={busy || tooLong || blank || !!standard?.blocked} className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">Preview email</button>
          )}
          <button onClick={() => onSend(parts, withVersions.map(o => o.id), wording, confirming ? 'confirm' : 'quote')} disabled={busy || tooLong || blank || !!standard?.blocked} className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50">
            {busy ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}
