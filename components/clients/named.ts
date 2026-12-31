import type { useI18n } from '@/components/i18n/LanguageProvider'

export type Names = Record<string, string>
type T = ReturnType<typeof useI18n>['t']

/** A stored code in the reader's language; an unknown one is shown as it is. */
export const named = (t: T, names: Names, context?: string) => (code: string | null | undefined) =>
  code ? (names[code] ? t(names[code], undefined, context) : code.replace(/_/g, ' ')) : ''

/** A word that is one of our ready answers, translated; anything typed stays as typed. */
export const ready = (t: T, list: readonly string[], context?: string) => (word: string) =>
  (list.includes(word) ? t(word, undefined, context) : word)
