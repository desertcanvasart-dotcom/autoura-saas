'use client'

// What the quote screens say, in the staff member's language: who travels,
// dates, amounts and the "send it anyway?" questions. The lib/ functions these
// lean on also write to customers, so they stay in English there.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { formatDateOnly } from '@/lib/date-utils'
import { quoteMoney } from '@/lib/quotes/list-view'
import type { Say } from '@/lib/quotes/post-asking'
import { quoteChildren, type FamilyQuote } from '@/lib/quotes/quote-travellers'
import type { ChildAge } from '@/lib/pricing/child-price'

const NAMES_SHOWN = 6

export function useQuoteWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language, date } = i18n
    const day = (value: string | null | undefined, options?: Intl.DateTimeFormatOptions) =>
      language === 'en' ? formatDateOnly(value, 'en-GB', options) : date(value, options)
    const longDay = (value: string) => day(value, { day: 'numeric', month: 'long', year: 'numeric' })
    const ageWords = (age: number) => (age < 1 ? t('under 1') : String(age))

    /** "2 adults, 1 child (7)". Ages only when all are known. */
    const people = (adults: number, children = 0, ages: ChildAge[] = []): string => {
      const grown = tn(adults, { one: '{count} adult', other: '{count} adults' })
      if (children <= 0) return grown
      const known = ages.filter((a): a is number => a !== null)
      const list = known.length > 0 && known.length === children ? ` (${known.map(ageWords).join(', ')})` : ''
      return `${grown}, ${tn(children, { one: '{count} child', other: '{count} children' })}${list}`
    }

    /** The quote's travellers; null when it has no children. */
    const party = (quote: FamilyQuote): string | null => {
      const children = quoteChildren(quote)
      return children.length ? people(Number(quote.num_travelers) - children.length, children.length, children.map(c => c.age)) : null
    }

    /** "Each child (7)", from lib/quotes/quote-travellers. */
    const priceLabel = (label: string): string => {
      const [, word, age] = /^(.+?)(?: \((.+)\))?$/.exec(label) ?? [null, label, undefined]
      return age ? `${t(word)} (${t(age)})` : t(word)
    }

    /** A refusal the person may answer with "anyway": its services or prices, named. */
    const say: Say = (error, data) => {
      if (language === 'en' || !data) return t(error)
      const names = (list: ReadonlyArray<{ name?: unknown; day?: number | null }>) => [
        ...list.slice(0, NAMES_SHOWN).map(g => (g.day ? t('{name} (day {n})', { name: String(g.name ?? ''), n: g.day }) : String(g.name ?? ''))),
        ...(list.length > NAMES_SHOWN ? [t('and {count} more', { count: list.length - NAMES_SHOWN })] : []),
      ].join('; ')
      if (data.gaps?.length) {
        const list = data.gaps as Array<{ name?: unknown; day?: number | null }>
        return `${tn(list.length, { one: '{count} service has no price', other: '{count} services have no price' })}: ${names(list)}.`
      }
      if (data.expired?.length) {
        return `${tn(data.expired.length, { one: '{count} price is used outside its dates', other: '{count} prices are used outside their dates' })}: ${names(data.expired)}.`
      }
      return t(error)
    }

    return {
      ...i18n, day, longDay, people, party, priceLabel, say,
      /** An amount with its currency; null when there is none. */
      amount: (value: unknown, currency: string) => quoteMoney(value, currency, language),
    }
  }, [i18n])
}
