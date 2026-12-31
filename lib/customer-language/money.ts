import { currencyDecimals, formatMoney } from '@/lib/currency-totals'
import type { CustomerLanguage } from './languages'
import { LOCALES } from './locales'

/**
 * Prices the way the customer's language writes them: "1.200,00" with the
 * sign after it in German, "1 200,00" in French, and as before in English.
 */
export function moneyIn(language: CustomerLanguage): (amount: unknown, currency: unknown) => string {
  if (language === 'en') return formatMoney
  return (amount, currency) => {
    const code = String(currency ?? '').trim().toUpperCase() || 'EUR'
    const n = typeof amount === 'number' ? amount : parseFloat(String(amount ?? ''))
    const decimals = currencyDecimals(code)
    try {
      return new Intl.NumberFormat(LOCALES[language], {
        style: 'currency', currency: code, minimumFractionDigits: decimals, maximumFractionDigits: decimals,
      }).format(Number.isFinite(n) ? n : 0)
    } catch {
      return formatMoney(amount, currency) // a code Intl does not know
    }
  }
}
