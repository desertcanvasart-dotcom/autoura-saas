'use client'

// What the reports and the profit pages say, in the staff member's language:
// amounts, days, shares and waits. English keeps the look it always had.

import { useMemo } from 'react'
import { useI18n } from '@/components/i18n/LanguageProvider'
import { getCurrencySymbol } from '@/lib/currency'
import { formatMoney } from '@/lib/currency-totals'
import { durationIn, percentSign } from '@/lib/i18n/core'
import { formatAmount, formatNumber } from '@/lib/i18n/format'
import { waitOf } from '@/lib/reports/reply-times'

export function useReportWords() {
  const i18n = useI18n()
  return useMemo(() => {
    const { t, tn, language, locale, date } = i18n
    const english = language === 'en'

    /** Whole units, for headline figures. */
    const whole = (n: number, currency: string) => {
      if (english) return formatMoney(Math.round(n), currency).replace(/\.0+$/, '')
      try {
        return formatNumber(Math.round(n), language, { style: 'currency', currency, useGrouping: 'always', maximumFractionDigits: 0 })
      } catch {
        return `${formatNumber(Math.round(n), language)} ${currency}`
      }
    }

    /** "1,250.5" with its currency sign: an amount as it is, with cents only when it has some. */
    const amount = (n: number, currency: string | null | undefined) => {
      const code = currency || 'EUR'
      if (english) return `${getCurrencySymbol(code)}${n.toLocaleString()}`
      return Number.isInteger(n) ? whole(n, code) : formatAmount(n, code, language)
    }

    const count = (n: number) => (english ? n.toLocaleString() : formatNumber(n, language, { useGrouping: 'always' }))

    /** "12.5K" with its currency sign, beside a chart. */
    const short = (n: number, currency: string) =>
      new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }).format(n)

    /** "EGP 1,250": cash in somebody's pocket. */
    const cash = (n: number, currency: string) =>
      english ? `${currency} ${Math.round(n).toLocaleString('en-GB')}` : `${formatNumber(Math.round(n), language, { useGrouping: 'always' })} ${currency}`

    /** "12.5%", or "12,5 %" in Spanish. */
    const pct = (n: number, digits = 0) =>
      english ? `${n.toFixed(digits)}%` : `${formatNumber(n, language, { minimumFractionDigits: digits, maximumFractionDigits: digits })}${percentSign(language)}`
    const share = (n: number, of: number) => (of ? pct(Math.round((n / of) * 100)) : '—')

    const shortDay = (iso: string) => date(iso, { day: 'numeric', month: 'short' })
    const longDay = (iso: string) => date(iso, { day: 'numeric', month: 'long', year: 'numeric' })

    /** "40 min", "3.5 h", "2 days". */
    const wait = (minutes: number | null) => {
      if (minutes == null) return '—'
      const { n, unit } = waitOf(minutes)
      const figure = english ? String(n) : formatNumber(n, language)
      return unit === 'days' ? tn(n, { one: '{count} days', other: '{count} days' }, { count: figure }) : durationIn(`${figure} ${unit}`, language)
    }

    /** An amount the report had to leave out, and why. */
    const hole = (h: { reference: string; fromCurrency: string; toCurrency: string; date: string | null; message: string }) => {
      if (english) return h.message
      const vars = { reference: h.reference, from: h.fromCurrency, to: h.toCurrency }
      return h.date
        ? t('{reference} is left out: no {from}/{to} rate is available for {date}.', { ...vars, date: date(h.date.slice(0, 10)) })
        : t('{reference} is left out: no {from}/{to} rate is available.', vars)
    }

    return { ...i18n, amount, whole, count, short, cash, pct, share, shortDay, longDay, wait, hole }
  }, [i18n])
}
