'use client'

import { useEffect, useState } from 'react'
import { Wand2, Undo2, Loader2, AlertTriangle, Check } from 'lucide-react'
import { POLISH_STYLES, DEFAULT_POLISH_STYLE, polishStyle, splitOwnText, emailHtmlToText, type PolishStyle } from '@/lib/email/polish-email'
import { plainTextToHtml } from '@/components/unified/RichReplyEditor'
import { useI18n } from '@/components/i18n/LanguageProvider'

// The WhatsApp Polish's style is remembered separately: an email often wants another.
const STYLE_KEY = 'autoura.email.polishStyle'

/**
 * "Polish" for an email reply — what the person typed (or a copilot draft
 * they edited), rewritten as a finished email in the style picked, in the
 * language of the customer's last email. Only the typed part changes: the
 * signature and the quoted original below it stay as they are. Never sends;
 * Undo puts the typed text back. Rules: lib/email/polish-email.ts.
 */
export default function EmailPolishBar({
  html,
  setHtml,
  conversationId = null,
  gmailThreadId = null,
  subject = null,
  signatureTexts = [],
  disabled = false,
}: {
  html: string
  setHtml: (html: string) => void
  /** The Conversations tab knows the conversation… */
  conversationId?: string | null
  /** …the Email tab knows the Gmail thread. Neither = a new email. */
  gmailThreadId?: string | null
  subject?: string | null
  /** Signatures that may be in the body, so they are left alone. */
  signatureTexts?: string[]
  disabled?: boolean
}) {
  const { t, language, locale } = useI18n()
  const [style, setStyle] = useState<PolishStyle>(DEFAULT_POLISH_STYLE)
  const [busy, setBusy] = useState(false)
  const [before, setBefore] = useState<string | null>(null) // the whole body before polishing
  const [after, setAfter] = useState<string | null>(null)   // the whole body as polished
  const [info, setInfo] = useState<{ language: string | null; unsourced: string[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    try { const s = localStorage.getItem(STYLE_KEY); if (s) setStyle(polishStyle(s).key) } catch { /* storage blocked */ }
  }, [])
  // Another conversation: start fresh.
  useEffect(() => { setBefore(null); setAfter(null); setInfo(null); setError(null) }, [conversationId, gmailThreadId])

  const pickStyle = (s: PolishStyle) => {
    setStyle(s)
    try { localStorage.setItem(STYLE_KEY, s) } catch { /* storage blocked */ }
  }

  const ownText = emailHtmlToText(splitOwnText(html, signatureTexts).own)
  // The editor re-formats what it is given, so "unchanged since polishing" is
  // judged on the text, not the HTML.
  const unchangedSincePolish = after !== null && emailHtmlToText(html) === emailHtmlToText(after)

  const polish = async () => {
    if (busy) return
    // Polishing again in another style starts from the original words.
    const source = before !== null && unchangedSincePolish ? before : html
    const { own, rest } = splitOwnText(source, signatureTexts)
    const notes = emailHtmlToText(own)
    if (!notes) { setError(t('Type what you want to say first, in your own words.')); return }
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/email/polish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes, style, conversation_id: conversationId ?? undefined, gmail_thread_id: gmailThreadId ?? undefined, subject: subject ?? undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { setError(t(data.error || 'Could not polish the email.')); return }
      const polished = `${plainTextToHtml(data.message)}${rest}`
      setBefore(source)
      setAfter(polished)
      setHtml(polished)
      setInfo({ language: data.language ?? null, unsourced: Array.isArray(data.unsourced_numbers) ? data.unsourced_numbers : [] })
    } catch {
      setError(t('Could not reach the server — try again.'))
    } finally {
      setBusy(false)
    }
  }

  const undo = () => {
    if (before === null) return
    setHtml(before)
    setBefore(null); setAfter(null); setInfo(null)
  }

  // Edited after polishing: the result note no longer describes the text.
  // A language's name inside a sentence: not capitalised outside English.
  const inSentence = (name: string) => language === 'en' ? name : t(name, undefined, 'language').toLocaleLowerCase(locale)
  const showResult = info !== null && unchangedSincePolish

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <div className="flex items-center rounded-full border border-gray-200 bg-white">
        <button
          type="button"
          onClick={polish}
          disabled={disabled || busy || !ownText}
          className="flex items-center gap-1.5 rounded-l-full px-3 py-1.5 font-medium text-primary-700 hover:bg-gray-50 disabled:opacity-50"
          title={t("Rewrite what you typed as a finished email, in the customer's language — your signature and the quoted email stay as they are")}
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
          {busy ? t('Polishing…') : t('Polish', undefined, 'text')}
        </button>
        <select
          value={style}
          onChange={e => pickStyle(e.target.value as PolishStyle)}
          disabled={busy}
          aria-label={t('Polish style')}
          className="rounded-r-full border-l border-gray-200 bg-transparent py-1.5 pl-2 pr-6 text-gray-700 focus:outline-none"
        >
          {POLISH_STYLES.map(s => <option key={s.key} value={s.key} title={t(s.hint)}>{t(s.label)}</option>)}
        </select>
      </div>

      {before !== null && (
        <button type="button" onClick={undo} disabled={busy} className="flex items-center gap-1 rounded-full px-2 py-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-800">
          <Undo2 className="h-3.5 w-3.5" /> {t('Undo')}
        </button>
      )}
      {showResult && info.unsourced.length === 0 && (
        <span className="flex items-center gap-1 text-green-700">
          <Check className="h-3.5 w-3.5" /> {info.language ? t('Ready in {language} — read it, then send', { language: inSentence(info.language) }) : t('Ready — read it, then send')}
        </span>
      )}
      {showResult && info.unsourced.length > 0 && (
        <span className="flex items-center gap-1 text-amber-700">
          <AlertTriangle className="h-3.5 w-3.5" />
          {t('Check {figures} — not in your notes or the emails', { figures: info.unsourced.join(', ') })}
        </span>
      )}
      {error && <span className="text-red-600">{error}</span>}
    </div>
  )
}
