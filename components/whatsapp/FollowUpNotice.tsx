'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BellOff, Clock, Loader2, Send } from 'lucide-react'
import { showToast } from '@/app/contexts/ToastContext'
import { FOLLOW_UP_LANGUAGE_NAMES, windowClosingSoon, type FollowUpLanguage, type WindowState } from '@/lib/whatsapp-templates'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { durationIn } from '@/lib/i18n/core'
import { SentenceWith } from '@/components/tours/SentenceWith'

/**
 * Above the composer: what WhatsApp allows in this chat now (the same rules
 * the send asks, lib/whatsapp-rules).
 *   - they asked to stop: nothing goes until they write again;
 *   - their 24 hours are over: "Send follow-up" per approved template;
 *   - they wrote to another number of the company: the same, and says so;
 *   - their 24 hours end soon: says how long is left.
 * onBlocked gets the reason a typed message would be refused, or null.
 */
export default function FollowUpNotice({
  conversationId,
  refreshKey,
  onSent,
  onBlocked,
}: {
  conversationId: string
  /** Re-check when this changes (the message count), so a reply clears the notice. */
  refreshKey: number
  onSent: (saved: unknown) => void
  onBlocked: (reason: string | null) => void
}) {
  const { t, language: reading, locale } = useI18n()
  const when = (at: string) => new Date(at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  const [state, setState] = useState<{ window: WindowState; otherNumber?: { wroteAt: string; sendsFrom: string | null } | null; stoppedAt?: string | null; templates: Array<{ language: FollowUpLanguage; body: string }>; customerLanguage?: string | null } | null>(null)
  const [busy, setBusy] = useState<FollowUpLanguage | null>(null)
  const [preview, setPreview] = useState<FollowUpLanguage | null>(null)

  useEffect(() => {
    let live = true
    fetch(`/api/whatsapp/conversations/${conversationId}/follow-up`)
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        if (!live || !j?.success) return
        setState(j.data)
      })
      .catch(() => {})
    return () => { live = false }
  }, [conversationId, refreshKey])

  // The clock moves while the chat is open.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  const open = !state || (!!state.window.closesAt && Date.parse(state.window.closesAt) > now.getTime())
  const reason = state?.stoppedAt
    ? t('They asked to stop WhatsApp messages. You can write to them here once they write to you.')
    : open ? null : state?.otherNumber
      ? t('WhatsApp will not deliver a typed message: they wrote to your other number. Send the follow-up above first.')
      : t('WhatsApp will not deliver a typed message: they have not written in 24 hours. Send the follow-up above first.')
  useEffect(() => { onBlocked(reason) }, [reason]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!state) return null

  if (state.stoppedAt) {
    return (
      <div className="mx-4 my-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-900" role="status">
        <BellOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <p className="min-w-0">
          <SentenceWith
            text={t('{asked} on {date}. Nothing can be sent here until they write again. If they have a trip booked with you, reach them by email or phone.', { date: when(state.stoppedAt) })}
            parts={{ asked: <strong className="font-semibold">{t('They asked to stop WhatsApp messages')}</strong> }} />
        </p>
      </div>
    )
  }

  if (open) {
    const left = windowClosingSoon(state.window, now)
    return left && (
      <p className="mx-4 my-3 flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700" role="status">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{t('You can write freely for {left} more. After that WhatsApp allows only an approved template, until they write again.', { left: durationIn(left, reading) })}</span>
      </p>
    )
  }

  const last = state.window.lastInboundAt
  const other = state.otherNumber
  const languageName = (l: FollowUpLanguage) => {
    const name = FOLLOW_UP_LANGUAGE_NAMES[l] ?? l
    return reading === 'en' ? name : t(name, undefined, 'language').toLocaleLowerCase(locale)
  }
  const since = other
    ? other.sendsFrom
      ? t('The client wrote on {date} to your other WhatsApp number. Your messages go from {number}, and they have not written there in 24 hours.', { date: when(other.wroteAt), number: other.sendsFrom })
      : t('The client wrote on {date} to your other WhatsApp number. Your messages go from a different one, and they have not written there in 24 hours.', { date: when(other.wroteAt) })
    : last
    ? t('The client last wrote on {date}, more than 24 hours ago.', { date: when(last) })
    : t('The client has never written to you on WhatsApp.')

  const send = async (language: FollowUpLanguage) => {
    setBusy(language)
    try {
      const r = await fetch(`/api/whatsapp/conversations/${conversationId}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language }),
      })
      const j = await r.json().catch(() => null)
      if (!r.ok || !j?.success) {
        showToast('error', t(j?.error || 'The follow-up could not be sent'))
        return
      }
      showToast('success', t('Follow-up sent. When the client replies, you can write freely again.'))
      onSent(j.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-4 my-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900" role="status">
      <div className="flex items-start gap-2">
        <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p>
            {since} {t('WhatsApp only allows an approved template now; a typed message would not be delivered.')}
          </p>
          {state.templates.length ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {state.templates.map(tpl => (
                <span key={tpl.language} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => send(tpl.language)}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1 text-xs font-medium text-white hover:bg-[#20bd5a] disabled:opacity-50"
                  >
                    {busy === tpl.language ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    {tpl.language === state.customerLanguage ? t('Send follow-up ({language}, their language)', { language: languageName(tpl.language) }) : t('Send follow-up ({language})', { language: languageName(tpl.language) })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview(p => (p === tpl.language ? null : tpl.language))}
                    className="text-xs underline underline-offset-2"
                    aria-expanded={preview === tpl.language}
                  >
                    {preview === tpl.language ? t('Hide text') : t('See text')}
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1">
              <SentenceWith text={t('No follow-up template is set up yet. {add}, or reach the client by email or phone.')}
                parts={{ add: <Link href="/settings/whatsapp" className="underline underline-offset-2">{t('Add one in Settings → WhatsApp')}</Link> }} />
            </p>
          )}
          {preview && (
            <p className="mt-2 whitespace-pre-line rounded border border-amber-200 bg-white px-2 py-1.5 text-xs text-gray-700">
              {state.templates.find(x => x.language === preview)?.body}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
