'use client'

// What the resources, restaurants and airport staff screens say, in the staff
// member's language. English keeps the look it always had.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { getCurrencySymbol } from '@/lib/currency'
import { msg, percentSign } from '@/lib/i18n/core'
import { formatNumber } from '@/lib/i18n/format'

/** The kinds the restaurant form offers. Another word is one the company typed. */
const RESTAURANT_KINDS: Record<string, string> = {
  local: msg('Local Restaurant'),
  fine_dining: msg('Fine Dining'),
  casual: msg('Casual Dining'),
  buffet: msg('Buffet'),
  cafe: msg('Café'),
  fast_food: msg('Fast Food'),
}

export function useResourceWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, language } = i18n
    const english = language === 'en'

    /** The kind on a badge. English shows the stored word, as before. */
    const restaurantKind = (kind: string | null | undefined, none: string) =>
      !kind ? t(none) : english ? kind : t(RESTAURANT_KINDS[kind] ?? kind)

    /** A meal rate. These columns are the per-person rates this page labels EUR. */
    const eur = (amount: number | string | null | undefined) =>
      english
        ? `${getCurrencySymbol('EUR')}${amount}`
        : formatNumber(Number(amount ?? 0), language, { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: Number.isInteger(Number(amount ?? 0)) ? 0 : 2 })

    const percent = (n: number) => (english ? `${n}%` : `${formatNumber(n, language)}${percentSign(language)}`)

    return { ...i18n, english, restaurantKind, eur, percent }
  }, [i18n])
}
