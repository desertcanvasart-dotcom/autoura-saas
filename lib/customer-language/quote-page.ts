// ============================================
// Which language the quote web page shows, and its translations
// ============================================
// The quote's language, when every sentence the page shows is approved in it
// (D4); English otherwise, or when the customer chose English on the page (D5,
// "?lang=en"). A booked trip's page too (stage B): an edit after booking adds
// sentences, and the page is English until they are approved.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { QuotePageData } from '@/lib/quotes/quote-page-data'
import { isCustomerLanguage, LANGUAGE_INFO, type CustomerLanguage } from './languages'
import { pageSources, quotePageText, type PageText } from './page-text'
import { PAGE_WORDS, type PageWords } from './page-words'
import { TRIP_WORDS, type TripWords } from './trip-words'
import { approvedTranslator } from './translations'
import { moneyIn } from './money'

export interface PageLanguage {
  language: CustomerLanguage
  locale: string
  w: PageWords
  /** The booked trip's own wording (payments, travellers, team, documents). */
  tw: TripWords
  tx: (s: string | null | undefined) => string
  money: (amount: unknown, currency: unknown) => string
  text: PageText
  /** The other language the page can be read in, for the switch; null when there is none. */
  other: { language: CustomerLanguage; href: string; label: string } | null
}

const asIs = (s: string | null | undefined) => (s ?? '').trim()

function inLanguage(language: CustomerLanguage, text: PageText, tx: PageLanguage['tx'], other: PageLanguage['other']): PageLanguage {
  return { language, locale: LANGUAGE_INFO[language].locale, w: PAGE_WORDS[language], tw: TRIP_WORDS[language], tx, money: moneyIn(language), text, other }
}

export async function quotePageLanguage(
  db: SupabaseClient, data: QuotePageData, opts: { booked: boolean; noPrice: boolean; english: boolean },
): Promise<PageLanguage> {
  const text = quotePageText(data, opts)
  const chosen = data.customerLanguage
  if (!isCustomerLanguage(chosen) || chosen === 'en') return inLanguage('en', text, asIs, null)
  let ready = false
  let tx = asIs
  try {
    ;({ ready, tx } = await approvedTranslator(db, data.link.tenant_id, chosen, pageSources(text)))
  } catch (e) {
    console.error('Quote page: the translations could not be read; English is shown:', e instanceof Error ? e.message : e)
  }
  if (!ready) return inLanguage('en', text, asIs, null)
  const own = LANGUAGE_INFO[chosen].own
  return opts.english
    ? inLanguage('en', text, asIs, { language: chosen, href: '?', label: PAGE_WORDS[chosen].readIn.replace('{language}', own) })
    : inLanguage(chosen, text, tx, { language: 'en', href: '?lang=en', label: 'Read in English' })
}
