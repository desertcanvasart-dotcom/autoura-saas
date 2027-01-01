'use client'

// The bell and the Notifications page say stored alerts in the reader's
// language. The patterns (lib/bell-words.ts) are fetched only for a reader of
// another language, so the page frame carries nothing for English.

import { useEffect, useState } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'

type Patterns = typeof import('@/lib/bell-words')

type Text = string | null | undefined

/** An alert's title and message in the reader's language; as written until the patterns are here. */
export function useBellWords(): { title: (text: Text) => string; message: (text: Text, type: string) => string } {
  const { t, tn, language, locale } = useI18n()
  const [patterns, setPatterns] = useState<Patterns | null>(null)
  const other = language !== 'en'
  useEffect(() => {
    if (!other) return
    let live = true
    import('@/lib/bell-words')
      .then(m => { if (live) setPatterns(m) })
      .catch(error => console.error('Alert wording not loaded:', error))
    return () => { live = false }
  }, [other])
  const known = other ? patterns : null
  return {
    title: text => known ? known.bellText(text, { t, tn, locale }) : text ?? '',
    message: (text, type) => known ? known.bellMessage(text, type, { t, tn, locale }) : text ?? '',
  }
}
