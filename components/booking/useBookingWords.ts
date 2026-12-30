'use client'

// What the booking screens say, in the staff member's language: dates,
// amounts, who travels and what a service line is. What goes out to a hotel,
// a guide or a client is written elsewhere, in their language.

import { useMemo } from 'react'
import { useQuoteWords } from '@/components/quotes/useQuoteWords'
import { currencySymbol } from '@/lib/currency-totals'
import { formatAmount, formatNumber } from '@/lib/i18n/format'
import { lineService, supplierKindLabel } from '@/lib/bookings/service-label'
import { bookingPartyText, type TripParty } from '@/lib/quotes/quote-travellers'

export function useBookingWords() {
  const words = useQuoteWords()
  return useMemo(() => {
    const { t, language, date, day, people } = words

    /** "14 Mar". */
    const dayMonth = (value: string | null | undefined) => day(value, { day: 'numeric', month: 'short' })

    /** "14 Mar, 09:30". */
    const moment = (value: string) => date(value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

    /** Whole pounds or dollars: "EGP 1,250". */
    const cash = (n: number | string, currency: string) => {
      const whole = Math.round(Number(n))
      return language === 'en' ? `${currency} ${whole.toLocaleString('en-GB')}` : `${formatNumber(whole, language, { useGrouping: 'always' })} ${currency}`
    }

    /** An extra's price; a dash when there is none. */
    const sum = (amount: number | null | undefined, currency: string) => {
      if (amount == null) return '—'
      return language === 'en' ? `${currencySymbol(currency)}${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : formatAmount(amount, currency, language)
    }

    /** What a supplier's line is. The company's own words stay as written. */
    const service = (line: Parameters<typeof lineService>[0]) => t(lineService(line))
    const supplierKind = (type: string) => t(supplierKindLabel(type))

    /** A booking's travellers; null when its trip has no children. */
    const bookingParty = (travellers: unknown, trip: TripParty | null | undefined): string | null => {
      if (!trip || bookingPartyText(travellers, trip) === null) return null
      const count = Math.floor(Number(trip.num_children))
      const ages = Array.isArray(trip.child_ages) ? trip.child_ages : []
      return people(Math.floor(Number(trip.num_adults)), count, Array.from({ length: count }, (_, i) => {
        const age: unknown = ages[i]
        return typeof age === 'number' && age >= 0 ? Math.floor(age) : null
      }))
    }

    return { ...words, dayMonth, moment, cash, sum, service, supplierKind, bookingParty }
  }, [words])
}
