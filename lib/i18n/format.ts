// Dates, numbers and money as the reader's language writes them
// (30/12/2026 and 1.250,50 in Spain). Translated screens use these instead
// of toLocaleDateString('en-GB').

import { currencyDecimals, formatMoney } from '@/lib/currency-totals'
import { UI_LANGUAGES, type UiLanguage } from './core'

type DateInput = string | number | Date | null | undefined

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

/** A bare calendar day ('2026-12-30') is shown as that day in every time zone. */
function zoneFor(value: DateInput): Intl.DateTimeFormatOptions {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { timeZone: 'UTC' } : {}
}

export function formatDate(
  value: DateInput,
  language: UiLanguage,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  const date = toDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat(UI_LANGUAGES[language].locale, { ...zoneFor(value), ...options }).format(date)
}

export function formatNumber(value: number, language: UiLanguage, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(UI_LANGUAGES[language].locale, options).format(value)
}

export function formatAmount(value: number, currency: string, language: UiLanguage): string {
  try {
    // Spanish leaves the point out of 1250 by itself; next to 12.500 it reads as a slip.
    return formatNumber(value, language, { style: 'currency', currency, useGrouping: 'always', minimumFractionDigits: currencyDecimals(currency), maximumFractionDigits: currencyDecimals(currency) })
  } catch {
    // A currency code Intl does not know.
    return `${currency} ${formatNumber(value, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}

/** An amount on a staff screen. English keeps the look it always had. */
export function formatScreenMoney(amount: unknown, currency: unknown, language: UiLanguage): string {
  if (language === 'en') return formatMoney(amount, currency)
  const value = typeof amount === 'number' ? amount : parseFloat(String(amount ?? ''))
  return formatAmount(Number.isFinite(value) ? value : 0, String(currency ?? '').trim().toUpperCase() || 'EUR', language)
}
