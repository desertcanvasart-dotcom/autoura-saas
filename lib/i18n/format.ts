// Dates, numbers and money as the reader's language writes them
// (30/12/2026 and 1.250,50 in Spain). Translated screens use these instead
// of toLocaleDateString('en-GB').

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
    return formatNumber(value, language, { style: 'currency', currency })
  } catch {
    // A currency code Intl does not know.
    return `${currency} ${formatNumber(value, language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }
}
