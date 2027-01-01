import { CURRENCY_NAMES, type CurrencyCode } from '@/lib/currency'

export { PREFERRED_FIRST } from '@/lib/currency'

// A currency's full name for people to read: "UAE dirham", "Kenyan
// shilling". The old Preferences picker built names from a list that lacked
// eight of the supported currencies and showed "AED ()". Intl.DisplayNames
// knows every ISO code in the reader's language; the static list in
// lib/currency.ts covers runtimes without it.

const names = new Map<string, Intl.DisplayNames | null>()
function displayNames(locale?: string): Intl.DisplayNames | null {
  const key = locale ?? ''
  let known = names.get(key)
  if (known === undefined) {
    try {
      known = new Intl.DisplayNames(locale, { type: 'currency' })
    } catch {
      known = null
    }
    names.set(key, known)
  }
  return known
}

/** `locale`: a language to say it in; the browser's own when left out. */
export function currencyName(code: string, locale?: string): string {
  const fromIntl = displayNames(locale)?.of(code)
  if (fromIntl && fromIntl !== code) return fromIntl.charAt(0).toUpperCase() + fromIntl.slice(1)
  return CURRENCY_NAMES[code as CurrencyCode] ?? code
}
