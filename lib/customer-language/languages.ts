// ============================================
// The languages a customer can read their quote in
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md (D1): English, and Spanish, French, German,
// Italian and Japanese; stage C (owner 2026-12-10) adds Portuguese (Brazil),
// Dutch and Russian, then Chinese (simplified) and Korean. The quote PDF
// draws them with Noto Sans JP, or Noto Sans SC and KR (lib/pdf/quote-fonts).
// No Arabic: the owner's companies have no Arabic-speaking customers.

import { LOCALES } from './locales'

export const CUSTOMER_LANGUAGES = ['en', 'es', 'fr', 'de', 'it', 'ja', 'pt', 'nl', 'ru', 'zh', 'ko'] as const
export type CustomerLanguage = (typeof CUSTOMER_LANGUAGES)[number]
export type TranslatedLanguage = Exclude<CustomerLanguage, 'en'>

/** Each language's name in English (the team's screens) and in itself (the customer's switch). */
export const LANGUAGE_INFO: Record<CustomerLanguage, { name: string; own: string; locale: string }> = {
  en: { name: 'English', own: 'English', locale: LOCALES.en },
  es: { name: 'Spanish', own: 'Español', locale: LOCALES.es },
  fr: { name: 'French', own: 'Français', locale: LOCALES.fr },
  de: { name: 'German', own: 'Deutsch', locale: LOCALES.de },
  it: { name: 'Italian', own: 'Italiano', locale: LOCALES.it },
  ja: { name: 'Japanese', own: '日本語', locale: LOCALES.ja },
  pt: { name: 'Portuguese', own: 'Português', locale: LOCALES.pt },
  nl: { name: 'Dutch', own: 'Nederlands', locale: LOCALES.nl },
  ru: { name: 'Russian', own: 'Русский', locale: LOCALES.ru },
  zh: { name: 'Chinese', own: '中文', locale: LOCALES.zh },
  ko: { name: 'Korean', own: '한국어', locale: LOCALES.ko },
}

export const isCustomerLanguage = (v: unknown): v is CustomerLanguage =>
  typeof v === 'string' && (CUSTOMER_LANGUAGES as readonly string[]).includes(v)

/** The language a client's saved "preferred language" names ("Spanish", "es", "Español"); English when none fits (D3). */
export function languageFromPreferred(preferred: string | null | undefined): CustomerLanguage {
  const v = String(preferred ?? '').trim().toLowerCase()
  if (!v) return 'en'
  for (const code of CUSTOMER_LANGUAGES) {
    const info = LANGUAGE_INFO[code]
    if (v === code || v === info.name.toLowerCase() || v === info.own.toLowerCase()) return code
  }
  return 'en'
}
