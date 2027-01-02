// ============================================
// A language's wording for documents, loaded only when needed
// ============================================
// The wording is data, in public/locales/<code>/documents.json, never in the
// code: every phrase written into a module is downloaded by every visitor and
// counts against the bundle budget. English stays in the code.
//
// Server routes get it from ./document-language-server; a screen fetches it
// with ./document-language's loadDocumentLanguage. Without it, a document is
// written wholly in English.

import type { CustomerLanguage } from './languages'

type Plural = { one: string; other: string }

export interface LanguagePack {
  document: Record<string, unknown>
  sentences: Record<string, string> & { ruleDeposit?: never } | Record<string, unknown>
  contract: Record<string, unknown> & {
    persons: Plural; days: Plural; perPerson: Plural; forParty: string
    party: { adults: Plural; children: Plural; underOne: string }
  }
  terms: {
    countries: Record<string, string>
    laws: Record<string, string>
    depositOnArrival: string
    depositBeforeStart: string
    inclusions: string[]
    exclusions: string[]
    cancellation45Days: string
    cancellation44to30Days: string
    cancellation29to15Days: string
    cancellation14to0Days: string
    flightCancellation: string
    noShowPolicy: string
    forceMajeure: string
    specialNotes: string
    domesticTickets: string
    accommodationOnly: string
    provider: string
    documentsTo: string
    standard: { title: string; text: string[] }[]
    disputeWithLaw: string
    lawNote: string
    lawNoteNone: string
    toBeConfirmed: string
  }
}

/** The languages with a documents.json. */
export const PACK_LANGUAGES: CustomerLanguage[] = ['es', 'fr', 'ja']

// On globalThis: a server bundles each route apart, and all must see one copy.
const holder = globalThis as unknown as { __autouraLanguagePacks?: Partial<Record<CustomerLanguage, LanguagePack>> }
const store = (holder.__autouraLanguagePacks ??= {})

export const registerPack = (language: CustomerLanguage, pack: LanguagePack) => { store[language] = pack }
export const packFor = (language: CustomerLanguage): LanguagePack | null => store[language] ?? null

/** In the browser: fetch a language's wording once. */
export async function fetchPack(language: CustomerLanguage): Promise<void> {
  if (!PACK_LANGUAGES.includes(language) || store[language] || typeof window === 'undefined') return
  try {
    const response = await fetch(`/locales/${language}/documents.json`)
    if (response.ok) store[language] = await response.json() as LanguagePack
  } catch {
    // The document is then written in English.
  }
}

export const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? String(values[key]) : whole))
export const plural = (forms: Plural, n: number) => (n === 1 ? forms.one : forms.other)
