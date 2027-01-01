'use client'

// The released languages, side by side. A page with no login opens in the
// language of whoever sent its link, which the guide, driver or supplier may
// not read; one who came by the website's own sign-in link starts in English.

import { useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { RELEASED_LANGUAGES, UI_LANGUAGES, type UiLanguage } from '@/lib/i18n/core'

export default function LinkLanguage({ dark = false }: { dark?: boolean }) {
  const { language, setLanguage } = useI18n()
  // A language still being built is offered only on a link sent in it.
  const [sentIn, setSentIn] = useState<UiLanguage>('en')
  useEffect(() => { if (language !== 'en') setSentIn(language) }, [language])
  const offered = [...new Set<UiLanguage>([...RELEASED_LANGUAGES, sentIn])]
  if (offered.length < 2) return null
  const change = (next: UiLanguage) => {
    // Else ?lang= would bring the first language back on every reload.
    window.history.replaceState(null, '', window.location.pathname)
    void setLanguage(next)
  }
  const [on, off] = dark ? ['font-semibold text-white', 'text-gray-300 underline'] : ['font-semibold text-gray-900', 'text-gray-500 underline']
  return (
    <div className="flex shrink-0 gap-3 text-xs">
      {offered.map(code => (
        <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => change(code)}
          className={language === code ? on : off}>{UI_LANGUAGES[code].name}</button>
      ))}
    </div>
  )
}
