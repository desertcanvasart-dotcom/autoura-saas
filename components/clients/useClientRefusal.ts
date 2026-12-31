'use client'

// The server's refusals in the staff member's language. The wording is fetched
// only when something is refused, so the pages do not each carry a copy.

import { useCallback } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'

export function useClientRefusal() {
  const { t, tn, language } = useI18n()
  return useCallback(async (error: string): Promise<string> => {
    if (language === 'en') return error
    try {
      const { sayRefusal } = await import('./sayRefusal')
      return sayRefusal({ t, tn, language }, error)
    } catch {
      // The wording could not be fetched; the reason itself still matters.
      return error
    }
  }, [t, tn, language])
}
