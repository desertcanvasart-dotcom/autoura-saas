'use client'

// English and the language a link was sent in, side by side. A page with no
// login opens in the language of whoever sent its link, which the guide, driver
// or supplier may not read. Nothing shows while the page was only ever English.

import { useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { UI_LANGUAGES, type UiLanguage } from '@/lib/i18n/core'

export default function LinkLanguage({ dark = false }: { dark?: boolean }) {
  const { language, setLanguage } = useI18n()
  const [sentIn, setSentIn] = useState<UiLanguage>('en')
  useEffect(() => { if (language !== 'en') setSentIn(language) }, [language])
  if (sentIn === 'en') return null
  const change = (next: UiLanguage) => {
    // Else ?lang= would bring the first language back on every reload.
    window.history.replaceState(null, '', window.location.pathname)
    void setLanguage(next)
  }
  const [on, off] = dark ? ['font-semibold text-white', 'text-gray-300 underline'] : ['font-semibold text-gray-900', 'text-gray-500 underline']
  return (
    <div className="flex shrink-0 gap-3 text-xs">
      {(['en', sentIn] as const).map(code => (
        <button key={code} type="button" lang={code} aria-pressed={language === code} onClick={() => change(code)}
          className={language === code ? on : off}>{UI_LANGUAGES[code].name}</button>
      ))}
    </div>
  )
}
