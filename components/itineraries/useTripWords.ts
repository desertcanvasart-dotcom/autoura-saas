'use client'

// What the itinerary screens say, in the staff member's language, on top of
// the booking screens' words. In English every date and amount stays as these
// screens have always written it.

import { useMemo } from 'react'
import { useBookingWords } from '@/components/booking/useBookingWords'
import { getCurrencySymbol } from '@/lib/currency'
import { percentSign, type Phrase } from '@/lib/i18n/core'
import { formatAmount, formatNumber } from '@/lib/i18n/format'

export function useTripWords() {
  const words = useBookingWords()
  return useMemo(() => {
    const { t, language, date } = words
    const when = (value: string | number | Date, options: Intl.DateTimeFormatOptions) =>
      language === 'en' ? new Date(value).toLocaleDateString('en-US', options) : date(value, options)

    return {
      ...words,
      /** Why confirming made no booking (lib/bookings/create-booking-on-confirm). */
      bookingNote: (data: { booking_note?: string; error?: string; booking_note_phrase?: Phrase }) => {
        const said = data.booking_note_phrase
        const english = data.booking_note || data.error
        if (language === 'en' || !said) return english ? t(english) : ''
        return t(said.text, Object.fromEntries(Object.entries(said.vars ?? {}).map(([k, v]) => [k, typeof v === 'string' ? t(v) : v])))
      },
      /** "Jan 5". */
      shortDay: (value: string | number | Date) => when(value, { month: 'short', day: 'numeric' }),
      /** "Jan 5, 2027". */
      shortDate: (value: string | number | Date) => when(value, { month: 'short', day: 'numeric', year: 'numeric' }),
      /** "EUR 1250.00". */
      total: (value: number, currency: string) =>
        language === 'en' ? `${currency} ${value.toFixed(2)}` : formatAmount(value, currency, language),
      /** The amount behind its currency's sign. */
      signed: (value: number, currency: string, decimals = 2) =>
        language === 'en' ? `${getCurrencySymbol(currency)}${value.toFixed(decimals)}` : formatAmount(value, currency, language),
      /** "EUR 1250", without cents. */
      whole: (value: number, currency: string) =>
        language === 'en' ? `${currency} ${value.toFixed(0)}` : `${formatNumber(Math.round(value), language, { useGrouping: 'always' })} ${currency}`,
      /** "12.5%". */
      percent: (value: number, decimals = 1) =>
        language === 'en' ? `${value.toFixed(decimals)}%` : `${formatNumber(value, language, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${percentSign(language)}`,
    }
  }, [words])
}
