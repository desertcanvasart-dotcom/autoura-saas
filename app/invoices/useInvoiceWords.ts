'use client'

// What the invoice screens say, in the staff member's language, on top of the
// booking screens' words. In English every date and amount stays as these
// screens have always written it.

import { useMemo } from 'react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { msg } from '@/lib/i18n/core'
import { formatTotals, type CurrencyTotals } from '@/lib/currency-totals'

/** How a client can pay, as a stored code reads (method). The list lives in the database too, so an unknown one shows as it is. */
export const METHOD_WORDS = [msg('Bank transfer'), msg('Credit card'), msg('Cash'), msg('Other')]

/** What the app saves on an invoice by itself (written). */
export const SAVED_SENTENCES = [
  msg('Tour Package'),
  msg('Deposit required to confirm booking. Non-refundable once services are confirmed.'),
  msg('Balance payable before the first day of service.'),
]

export function useInvoiceWords() {
  const words = useBookingWords()
  return useMemo(() => {
    const { t, tn, language, date, money } = words

    /** A stored calendar day, whatever the reader's time zone. */
    const plainDay = (value: string) => {
      const stored = value.slice(0, 10)
      return language === 'en'
        ? new Date(`${stored}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC' })
        : date(stored)
    }

    /** One tile's money, a currency at a time, the largest first. */
    const totals = (sums: CurrencyTotals) => {
      if (language === 'en') return formatTotals(sums)
      const some = Object.entries(sums).filter(([, v]) => v !== 0).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      return some.length ? some.map(([code, v]) => money(v, code)).join(' + ') : money(0, 'EUR')
    }

    /** "bank_transfer", as these screens name it. */
    const method = (code: string | null | undefined) => {
      if (!code) return ''
      if (language === 'en') return code.replace('_', ' ')
      const name = code.replace(/_/g, ' ')
      return t(name.charAt(0).toUpperCase() + name.slice(1))
    }

    /**
     * A sentence the app itself saved on an invoice, in English so that the
     * customer's copy can be written in theirs. Typed text stays as typed.
     */
    const written = (text: string): string => {
      if (language === 'en') return text
      const deposit = /^Booking Deposit \((\d+(?:\.\d+)?)%\) - ([\s\S]*)$/.exec(text)
      if (deposit) return t('Booking Deposit ({percent}%) - {rest}', { percent: deposit[1], rest: written(deposit[2]) })
      const final = /^Final Balance - ([\s\S]*?)(?: \(Total: .* minus \d+(?:\.\d+)?% deposit\))?$/.exec(text)
      if (final) return t('Final Balance - {rest}', { rest: written(final[1]) })
      const tour = /^Tour Package - ([\s\S]*)$/.exec(text)
      if (tour) return t('Tour Package - {rest}', { rest: tour[1] })
      const upgrade = /^([\s\S]*) \(upgrade\)$/.exec(text)
      if (upgrade) return t('{rest} (upgrade)', { rest: upgrade[1] })
      const related = /^Related Deposit Invoice: (\S+)$/.exec(text)
      if (related) return t('Related Deposit Invoice: {number}', { number: related[1] })
      const within = /^Payment due within (\d+) days$/.exec(text)
      if (within) return tn(Number(within[1]), { one: 'Payment due within {count} day', other: 'Payment due within {count} days' })
      return t(text)
    }

    return {
      ...words, plainDay, totals, method, written,
      /** "3 days overdue". */
      late: (days: number) => tn(days, { one: '{count} day overdue', other: '{count} days overdue' }),
    }
  }, [words])
}
