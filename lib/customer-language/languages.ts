// ============================================
// The languages a customer can read their quote in
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md (D1): English, and Spanish, French, German,
// Italian and Japanese; stage C (owner 2026-12-10) adds Portuguese (Brazil),
// Dutch and Russian, then Chinese (simplified) and Korean. The quote PDF
// draws them with Noto Sans JP, or Noto Sans SC and KR (lib/pdf/quote-fonts).
// No Arabic: the owner's companies have no Arabic-speaking customers.

export const CUSTOMER_LANGUAGES = ['en', 'es', 'fr', 'de', 'it', 'ja', 'pt', 'nl', 'ru', 'zh', 'ko'] as const
export type CustomerLanguage = (typeof CUSTOMER_LANGUAGES)[number]
export type TranslatedLanguage = Exclude<CustomerLanguage, 'en'>

/** Each language's name in English (the team's screens) and in itself (the customer's switch). */
export const LANGUAGE_INFO: Record<CustomerLanguage, { name: string; own: string; locale: string }> = {
  en: { name: 'English', own: 'English', locale: 'en-GB' },
  es: { name: 'Spanish', own: 'Español', locale: 'es-ES' },
  fr: { name: 'French', own: 'Français', locale: 'fr-FR' },
  de: { name: 'German', own: 'Deutsch', locale: 'de-DE' },
  it: { name: 'Italian', own: 'Italiano', locale: 'it-IT' },
  ja: { name: 'Japanese', own: '日本語', locale: 'ja-JP' },
  pt: { name: 'Portuguese', own: 'Português', locale: 'pt-BR' },
  nl: { name: 'Dutch', own: 'Nederlands', locale: 'nl-NL' },
  ru: { name: 'Russian', own: 'Русский', locale: 'ru-RU' },
  zh: { name: 'Chinese', own: '中文', locale: 'zh-CN' },
  ko: { name: 'Korean', own: '한국어', locale: 'ko-KR' },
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
