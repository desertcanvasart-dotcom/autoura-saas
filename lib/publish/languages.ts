// ============================================
// Publish — which languages a website may be in
// ============================================
// The rule publish_sites_languages enforces (migrations 440, 477): English
// first, then any number of two-letter languages, none twice, never a
// right-to-left one. Owner decision "Allow 3+ languages" (Travel2Egypt,
// 2026-11-29): English, Spanish and Japanese on one site.
//
// A site's language is where its pages live and what the data feed answers
// in — facts and the public price per guide language work for any of them.
// Autoura's own writing (AI text, translated tour wording) and the hosted
// website's interface words exist for fewer languages: WRITTEN_LANGUAGES. A
// site in another language gets its facts and prices; its text is the
// agency's to provide (or its own website's, through the feed).
//
// Pure: its one import marks phrases for translation.

import { msg } from '@/lib/i18n/core'

/** Right-to-left languages: never a site language (same list as the CHECK). */
export const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur', 'yi', 'ps', 'sd', 'ug', 'dv', 'ku'] as const

/** A sensible ceiling: every language is a page per tour to review. */
export const MAX_SITE_LANGUAGES = 8

/** The languages the admin offers for a website (any other valid code is accepted too). */
export const SITE_LANGUAGE_CHOICES = ['en', 'fr', 'es', 'de', 'it', 'pt', 'nl', 'ru', 'pl', 'zh', 'ja', 'ko'] as const

/** The languages Autoura writes text in and the hosted website has words for. */
export const WRITTEN_LANGUAGES = ['en', 'fr', 'es'] as const

/** What is wrong with a list of site languages, or null when it may be saved. */
export function siteLanguagesProblem(languages: unknown): string | null {
  if (!Array.isArray(languages) || languages.some(l => typeof l !== 'string')) return msg('List the website\'s languages as two-letter codes.')
  if (languages[0] !== 'en') return msg('English comes first: every website is in English.')
  const bad = languages.find(l => !/^[a-z]{2}$/.test(l))
  if (bad !== undefined) return `"${bad}" is not a two-letter language code.`
  if (new Set(languages).size !== languages.length) return msg('Each language once.')
  const rtl = languages.find(l => (RTL_LANGUAGES as readonly string[]).includes(l))
  if (rtl) return `${languageLabel(rtl)} is written right to left, which the website does not support.`
  if (languages.length > MAX_SITE_LANGUAGES) return `At most ${MAX_SITE_LANGUAGES} languages.`
  return null
}

/** "Spanish" for "es" — in English, for the admin. */
export function languageLabel(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

/** The language's name in the reader's own words: "español" for a Spanish reader. */
export function languageNameIn(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code.toUpperCase()
  } catch {
    return code.toUpperCase()
  }
}

/** For a name standing alone: Spanish and French write languages in small letters. */
export const capitalised = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/** Does Autoura write text (and the hosted site have words) in this language? */
export const isWrittenLanguage = (code: string) => (WRITTEN_LANGUAGES as readonly string[]).includes(code)
