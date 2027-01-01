'use client'

// What the rate-sheet reader says in more than one of its parts.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { datesLabel } from '@/lib/rates/sheet-reader/cruise-sheet'

export function useSheetWords() {
  const { t, tn, locale } = useI18n()
  return useMemo(() => {
    const point = (1.5).toLocaleString(locale).charAt(1)
    /** "3 or 4 nights" */
    const nightsText = (n: number[]) =>
      n.length === 1 ? tn(n[0], { one: '{count} night', other: '{count} nights' }) : t('{list} nights', { list: n.join(` ${t('or')} `) })
    return {
      t, tn, locale,
      words: { t, tn },
      nightsText,
      /** Worked-out amounts, with the reader's decimal sign: "80.5" → "80,5". */
      amounts: (v: string | number) => String(v).replace(/(\d)\.(?=\d)/g, `$1${point}`),
      /** "3 or 4 nights, Aswan to Luxor" */
      sailingText: (s: { nights: number[]; embark: string; disembark: string }) =>
        t('{nights}, {from} to {to}', { nights: nightsText(s.nights), from: s.embark, to: s.disembark }),
      /** A saved period may be named by its dates in English; on screen they are the reader's. */
      datesText: (r: { from: string; to: string }) => datesLabel(r, locale),
    }
  }, [t, tn, locale])
}
