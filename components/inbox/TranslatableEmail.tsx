'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Languages, Loader2 } from 'lucide-react'
import LinkedText from './LinkedText'
import { READ_LANGUAGES, readLanguage, type ReadLanguage } from '@/lib/email/translate-email'
import { useI18n } from '@/components/i18n/LanguageProvider'

const LANG_KEY = 'autoura.email.readLanguage'

/** The reader's language, shared by every email on the page (this browser only). */
function useReadLanguage(screen: string): [ReadLanguage, (l: ReadLanguage) => void] {
  // Until they choose another: the language they use the app in.
  const [picked, setLang] = useState<ReadLanguage | null>(null)
  const lang = picked ?? readLanguage(screen).code
  useEffect(() => {
    try { const s = localStorage.getItem(LANG_KEY); if (s) setLang(readLanguage(s).code) } catch { /* storage blocked */ }
    const onChange = (e: Event) => setLang(readLanguage((e as CustomEvent<string>).detail).code)
    window.addEventListener('autoura:email-read-language', onChange)
    return () => window.removeEventListener('autoura:email-read-language', onChange)
  }, [])
  const choose = (l: ReadLanguage) => {
    setLang(l)
    try { localStorage.setItem(LANG_KEY, l) } catch { /* storage blocked */ }
    window.dispatchEvent(new CustomEvent('autoura:email-read-language', { detail: l }))
  }
  return [lang, choose]
}

/**
 * An incoming email with a "Translate" control: the email's new part in the
 * reader's language, with "Show original" to switch back. `children` is the
 * email as it is normally shown; `text` is its plain text. Nothing is stored:
 * a translation lasts while the email is open.
 */
export default function TranslatableEmail({ text, children }: {
  text: string
  children: ReactNode
}) {
  const { t, language, locale } = useI18n()
  const [lang, setLang] = useReadLanguage(language)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ lang: ReadLanguage; translation: string; source: string | null; trimmed: boolean } | null>(null)
  const [showOriginal, setShowOriginal] = useState(false)

  const translate = async (target: ReadLanguage = lang) => {
    if (busy || !text.trim()) return
    setBusy(true); setError(null)
    try {
      const res = await fetch('/api/email/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, target }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) { setError(t(data.error || 'Could not translate this email.')); return }
      setResult({ lang: target, translation: data.translation, source: data.source_language ?? null, trimmed: Boolean(data.trimmed) })
      setShowOriginal(false)
    } catch {
      setError(t('Could not reach the server — try again.'))
    } finally {
      setBusy(false)
    }
  }

  // The reader picked another language with a translation showing: translate again.
  useEffect(() => {
    if (result && result.lang !== lang && !busy) void translate(lang)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  if (!text.trim()) return <>{children}</>
  // A language's name inside a sentence: not capitalised outside English.
  const inSentence = (name: string) => language === 'en' ? name : t(name, undefined, 'language').toLocaleLowerCase(locale)
  const target = readLanguage(lang).name
  const translated = result !== null && !showOriginal
  const sameLanguage = result?.source && result.source.toLowerCase() === readLanguage(result.lang).name.toLowerCase()

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs print-hide">
        {busy ? (
          <span className="inline-flex items-center gap-1 text-blue-600"><Loader2 className="h-3 w-3 animate-spin" />{t('Translating…')}</span>
        ) : result ? (
          <button type="button" onClick={() => setShowOriginal(v => !v)} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700">
            <Languages className="h-3 w-3" />
            {showOriginal ? t('Show {language}', { language: inSentence(readLanguage(result.lang).name) }) : result.source ? t('Show original ({language})', { language: inSentence(result.source) }) : t('Show original')}
          </button>
        ) : (
          <button type="button" onClick={() => translate()} className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700">
            <Languages className="h-3 w-3" />{t('Translate to {language}', { language: inSentence(target) })}
          </button>
        )}
        <select
          value={lang}
          onChange={e => setLang(e.target.value as ReadLanguage)}
          disabled={busy}
          aria-label={t('Read emails in')}
          className="rounded border border-gray-200 bg-white px-1 py-0.5 text-gray-600 focus:outline-none"
        >
          {READ_LANGUAGES.map(l => <option key={l.code} value={l.code}>{t(l.name, undefined, 'language')}</option>)}
        </select>
        {error && <span className="text-red-600">{error}</span>}
      </div>

      {translated ? (
        <div className="rounded-md border border-blue-100 bg-blue-50/40 p-3">
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-blue-700">
            {sameLanguage ? t('Already in {language}', { language: inSentence(readLanguage(result.lang).name) })
              : result.source ? t('Translated from {language} — AI translation, check names and figures against the original', { language: inSentence(result.source) })
              : t('Translated — AI translation, check names and figures against the original')}
          </p>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-900"><LinkedText text={result.translation} /></p>
          {result.trimmed && <p className="mt-2 text-xs italic text-gray-500">{t('Earlier messages quoted below the email were not translated.')}</p>}
        </div>
      ) : children}
    </div>
  )
}
