// ============================================
// The app's screens in other languages
// ============================================
// The English text stays in the screens and IS the key: t('Sign out'). Every
// other language is one list per area in public/locales/<code>/<area>.json,
// fetched only when that language is used, so it adds nothing to the page code.
// A phrase missing from a list shows in English. lib/__tests__/i18n.test.ts
// fails when a translated screen has a phrase with no translation.
//
// This is the STAFF app. What travellers receive is lib/customer-language/,
// company websites are sites/i18n/.
//
// Adding a language: one entry here, one folder of lists. docs/plans/LOCALIZATION.md.

export const UI_LANGUAGES = {
  en: { name: 'English', locale: 'en-GB' },
  es: { name: 'Español', locale: 'es-ES' },
  fr: { name: 'Français', locale: 'fr-FR' },
  ja: { name: '日本語', locale: 'ja-JP' },
} as const

export type UiLanguage = keyof typeof UI_LANGUAGES

/**
 * Languages finished enough to be offered to everyone and to be a company's
 * default. A language being built is seen only by a person who chose it.
 */
export const RELEASED_LANGUAGES: readonly UiLanguage[] = ['en', 'es', 'fr']

/** The sign after a figure: "12,5 %" in Spanish and French, "12.5%" in English and Japanese. */
export const percentSign = (language: string) => (language === 'es' || language === 'fr' ? ' %' : '%')

/** "3h25", "1 h 5 min" and "45 min" read the same in the other languages; Japanese has its own words. */
export const durationIn = (text: string, language: string) =>
  language === 'ja'
    ? text.replace(/(\d+) ?h ?0?(\d+)(?: min)?/, '$1時間$2分').replace(/(\d) ?h\b/, '$1時間').replace(/(\d) ?min\b/, '$1分')
    : text

/** The lists a language is made of. */
export const DICTIONARY_AREAS = ['frame', 'auth', 'sales', 'quotes', 'bookings', 'itineraries', 'grid', 'invoices', 'payments', 'supplier-bills', 'expenses', 'clients', 'suppliers', 'team', 'operate', 'supplier-documents', 'reports', 'resources', 'products', 'rates', 'settings', 'publish', 'home', 'inbox', 'whatsapp', 'notifications', 'small-screens', 'link-pages', 'server'] as const

/** Where the browser remembers the language last used. */
export const REMEMBERED_LANGUAGE = 'autoura.language'

export type PluralEntry = { one: string; other: string; many?: string }
export type Dictionary = Record<string, string | PluralEntry>
export type Vars = Record<string, string | number>

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(UI_LANGUAGES, value)
}

/** The person's own choice, else the company's released default, else English. */
export function resolveUiLanguage(personal: unknown, company: unknown): UiLanguage {
  if (isUiLanguage(personal)) return personal
  if (isUiLanguage(company) && RELEASED_LANGUAGES.includes(company)) return company
  return 'en'
}

function fill(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in vars ? String(vars[name]) : whole))
}

/** How a language's lists read a sentence the server finished; filled by ./lists. */
export const finders = new WeakMap<Dictionary, (english: string) => string | undefined>()

/**
 * `context` separates one English word that needs two translations: the list
 * then holds "context::English".
 */
export function translate(dict: Dictionary, english: string, vars?: Vars, context?: string): string {
  // An empty label (a value the screen has no word for) is shown as it is.
  if (!english) return english
  const entry = (context ? dict[`${context}::${english}`] : undefined) ?? dict[english]
  if (typeof entry === 'string') return fill(entry, vars)
  return (vars ? undefined : finders.get(dict)?.(english)) ?? fill(english, vars)
}

/** "1 day" / "3 days". The list is keyed by the English `other` form. */
export function translatePlural(
  dict: Dictionary,
  language: UiLanguage,
  count: number,
  forms: { one: string; other: string },
  vars?: Vars,
): string {
  const entry = dict[forms.other]
  const own = typeof entry === 'object' ? entry : null
  // Without a translation the English forms apply, by English rules.
  const rule = new Intl.PluralRules(own ? UI_LANGUAGES[language].locale : 'en-GB').select(count)
  const source: PluralEntry = own ?? forms
  const text = rule === 'one' ? source.one : (rule === 'many' && source.many) || source.other
  return fill(text, { count, ...vars })
}

/**
 * Marks a phrase that is kept now and shown later through t(), such as an error
 * held in state, so the missing-translation test can see it.
 */
export const msg = (english: string) => english

/** A phrase with its values, sent beside its English for the screen to say in the reader's words. */
export interface Phrase { text: string; vars?: Vars }

/** How a lib/ function that also runs on the server is told the screen's words. */
export interface Words {
  t: (english: string, vars?: Vars, context?: string) => string
  tn: (count: number, forms: { one: string; other: string }, vars?: Vars) => string
}
/** Words that can also write an amount the reader's way. */
export interface TripWords extends Words {
  money?: (value: number, currency: string) => string
  /** A stored date as the screen writes it. */
  day?: (date: string) => string
}
/** Words with the language they are in, for a message composed for someone outside. */
export interface LetterWords extends Words { language: UiLanguage }
export const ENGLISH: Words = {
  t: (text, vars, context) => translate({}, text, vars, context),
  tn: (count, forms, vars) => translatePlural({}, 'en', count, forms, vars),
}
export const ENGLISH_LETTER: LetterWords = { ...ENGLISH, language: 'en' }

/** A link for someone with no login: their page opens in the sender's language. */
export const linkIn = (url: string, language: UiLanguage) => (language === 'en' ? url : `${url}?lang=${language}`)
