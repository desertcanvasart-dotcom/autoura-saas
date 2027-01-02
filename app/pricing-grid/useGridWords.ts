'use client'

// What the Quote Builder says, in the staff member's language, on top of the
// itinerary screens' words. In English every amount stays as it has always
// been written here.

import { useMemo } from 'react'
import { useTripWords } from '@/components/itineraries/useTripWords'
import { getCurrencySymbol } from '@/lib/currency'
import type { TripWords } from '@/lib/i18n/core'
import { formatAmount, formatNumber } from '@/lib/i18n/format'
import { cleanChildAges, type ChildAge } from '@/lib/pricing/child-price'

export function useGridWords() {
  const words = useTripWords()
  return useMemo(() => {
    const { t, tn, language, people, longDay } = words
    const english = language === 'en'
    return {
      ...words,
      /** For the lib/ functions that write a note about the trip. */
      noteWords: (english ? { t, tn } : { t, tn, language, day: longDay, money: (n, currency) => formatAmount(n, currency, language) }) as TripWords & { language?: string },
      /** The currency's sign and "1,250.00". */
      gridPrice: (n: number, currency: string) => english
        ? `${getCurrencySymbol(currency)}${n.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : formatAmount(n, currency, language),
      /** The same without cents. */
      shortPrice: (n: number, currency: string) => english
        ? `${getCurrencySymbol(currency)}${n.toFixed(0)}`
        : `${formatNumber(Math.round(n), language, { useGrouping: 'always' })} ${getCurrencySymbol(currency)}`,
      /** "3 pax", or "2 adults, 1 child (7)". */
      partyOf: (config: { pax: number; childAges?: ChildAge[] }) => {
        const ages = cleanChildAges(config.childAges, config.pax)
        return ages.length === 0 ? t('{count} pax', { count: config.pax }) : people(config.pax - ages.length, ages.length, ages)
      },
      /** "Child (7)"; with more than one, "Child 2 (7)". */
      childOf: (ages: ChildAge[], index: number) => {
        const age = ages[index]
        const word = ages.length > 1 ? t('Child {n}', { n: index + 1 }) : t('Child')
        return age === null ? word : `${word} (${age < 1 ? t('under 1') : age})`
      },
    }
  }, [words])
}
