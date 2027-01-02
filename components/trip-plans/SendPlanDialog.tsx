'use client'

// ============================================
// Send a trip plan: the page, the PDF or both, by WhatsApp or email
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage B (decision 3): the sender picks, as
// for quotes. "Copy link" only makes the page link. The message is written
// by the app; an optional note goes above it. In another language, the plan's text
// is translated and approved here first, unless it is already written in it.

import { useState, lazy, Suspense } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { previewBeforeSend } from '@/lib/email/show-preview'
import { Copy, FileText, Globe, Loader2, Mail, MessageCircle, X } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'

// Loaded when shown: three screens share one copy. React's own lazy, not
// next/dynamic, whose helper would be added to each screen.
const QuoteLanguageCard = lazy(() => import('@/components/quotes/QuoteLanguageCard'))

type Channel = 'whatsapp' | 'email' | 'link'
type Parts = 'page' | 'pdf' | 'both'

const DEFAULT_PARTS: Record<Channel, Parts> = { whatsapp: 'page', email: 'both', link: 'page' }

export default function SendPlanDialog({ planId, contact, onClose, onSent }: {
  planId: string
  contact: { email: string | null; phone: string | null } | null
  onClose: () => void
  onSent: () => void
}) {
  const { t } = useI18n()
  const [channel, setChannel] = useState<Channel>(contact?.phone || !contact?.email ? 'whatsapp' : 'email')
  const [parts, setParts] = useState<Parts>(DEFAULT_PARTS[channel])
  const [to, setTo] = useState(channel === 'email' ? contact?.email ?? '' : contact?.phone ?? '')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The customer's language: theirs until the sender picks another.
  const [picked, setPicked] = useState<string | null>(null)
  const [lang, setLang] = useState<{ language: string; ready: boolean } | null | undefined>(undefined)
  const [asWritten, setAsWritten] = useState(false)
  const language = picked ?? lang?.language ?? 'en'
  const translated = language !== 'en'
  const waiting = lang === undefined || (translated && !asWritten && !lang?.ready)
  const body = { channel, parts, to, note, language, asWritten }

  const pick = (c: Channel) => {
    setChannel(c)
    setParts(DEFAULT_PARTS[c])
    setTo(c === 'email' ? contact?.email ?? '' : c === 'whatsapp' ? contact?.phone ?? '' : '')
    setError(null)
  }

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/trip-plans/${planId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const j = await res.json().catch(() => null)
      if (!res.ok || !j?.success) throw new Error(t(j?.error || 'The plan was not sent'))
      if (channel === 'link' && j.pageUrl) {
        await navigator.clipboard.writeText(j.pageUrl).then(
          () => showToast('success', t('Link copied. Paste it to the customer.')),
          () => showToast('success', t('Link made: {url}', { url: j.pageUrl })),
        )
      } else {
        showToast('success', channel === 'whatsapp' ? t('Plan sent on WhatsApp') : t('Plan sent by email'))
      }
      if (j.warning) showToast('warning', t(j.warning))
      onSent()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const preview = async () => {
    setBusy(true)
    setError(null)
    let go = false
    try {
      go = await previewBeforeSend(`/api/trip-plans/${planId}/send`, body)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
    if (go) await send()
  }

  const tab = (c: Channel, label: string, Icon: typeof Mail) => (
    <button type="button" onClick={() => pick(c)}
      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm rounded-md ${channel === c ? 'bg-white shadow-sm font-medium text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>
      <Icon className="w-4 h-4" /> {label}
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center p-4 pt-16" onClick={e => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[85vh] flex flex-col" role="dialog" aria-modal="true" aria-label={t('Send the plan')}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">{t('Send the plan')}</h2>
          <button onClick={onClose} disabled={busy} aria-label={t('Close')} className="text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex gap-1 p-1 bg-gray-100 rounded-lg">
            {tab('whatsapp', 'WhatsApp', MessageCircle)}
            {tab('email', t('Email'), Mail)}
            {tab('link', t('Copy link'), Copy)}
          </div>

          {channel !== 'link' && (
            <>
              <div>
                <span className="block text-xs font-medium text-gray-600 mb-1">{t('What to send')}</span>
                <div className="grid grid-cols-3 gap-2">
                  {([['page', t('Web page'), Globe], ['pdf', 'PDF', FileText], ['both', t('Both'), null]] as const).map(([k, label, Icon]) => (
                    <label key={k} className={`flex items-center justify-center gap-1.5 px-2 py-2 text-sm border rounded-lg cursor-pointer ${parts === k ? 'border-primary-500 bg-primary-50 text-primary-800' : 'border-gray-200 text-gray-700'}`}>
                      <input type="radio" name="parts" value={k} checked={parts === k} onChange={() => setParts(k)} className="sr-only" />
                      {Icon && <Icon className="w-4 h-4" />}{label}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {parts === 'pdf' ? t('The PDF only: the customer answers you in the conversation.') : t('On the web page the customer can answer: This works for us, or I’d like changes.')}
                </p>
              </div>
              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1">{channel === 'email' ? t('Email address') : t('WhatsApp number')}</span>
                <input value={to} onChange={e => setTo(e.target.value)} type={channel === 'email' ? 'email' : 'tel'}
                  className="w-full h-9 px-3 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1">{t('A note above the message (optional)')}</span>
                <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={2000}
                  className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
              </label>
            </>
          )}
          {channel === 'link' && (
            <p className="text-sm text-gray-600">{t("Makes the plan's web page and copies its link, for you to paste anywhere. Nothing is sent.")}</p>
          )}
          <Suspense fallback={null}><QuoteLanguageCard noun="plan" url={`/api/trip-plans/${planId}/language${picked ? `?language=${picked}` : ''}`}
            onPick={code => { setPicked(code); setLang(undefined) }} onState={setLang} /></Suspense>
          {translated && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={asWritten} onChange={e => setAsWritten(e.target.checked)} />
              {t('The plan is already written in this language')}
            </label>
          )}
          <p className="text-xs text-gray-500">
            {t('The customer sees the plan as it is now, with no price. A new sending closes the link sent before.')}{' '}
            <a href={`/api/trip-plans/${planId}/pdf${translated ? `?language=${language}${asWritten ? '&asWritten=1' : ''}` : ''}`} target="_blank" rel="noreferrer" className="text-primary-700 underline">{t('See the PDF')}</a>
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50 rounded-b-xl">
          <button onClick={onClose} disabled={busy} className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50">{t('Cancel')}</button>
          {channel === 'email' && (
            <button onClick={preview} disabled={busy || waiting || !to.trim()} className="px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white hover:bg-gray-50 disabled:opacity-50">{t('Preview')}</button>
          )}
          <button onClick={send} disabled={busy || waiting || (channel !== 'link' && !to.trim())}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}{channel === 'link' ? t('Make and copy the link') : t('Send')}
          </button>
        </div>
      </div>
    </div>
  )
}
