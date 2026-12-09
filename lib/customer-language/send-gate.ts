// A quote set to the customer's language goes out only once its translation
// is approved (docs/plans/CUSTOMER-LANGUAGE.md, D4): the sender is told what
// to do, instead of the customer getting English without a word.

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPdfStory } from '@/lib/trip-page/pdf-story'
import { LANGUAGE_INFO, isCustomerLanguage } from './languages'
import { pdfSources, pdfText, type PdfQuoteLike } from './pdf-text'
import { allApproved, translationItems } from './translations'

/** Why the quote cannot go out in its language yet; null when it can. */
export async function languageGate(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<string | null> {
  const language = quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return null
  const story = await loadPdfStory(db, tenantId, quote)
  const items = await translationItems(db, tenantId, language, pdfSources(pdfText(quote as unknown as PdfQuoteLike, story)))
  if (allApproved(items)) return null
  const left = items.filter(i => i.status !== 'approved').length
  return `This quote is set to ${LANGUAGE_INFO[language].name}, and ${left} ${left === 1 ? 'sentence is' : 'sentences are'} not approved yet. Approve the translation on the quote (Customer language), or set it to English.`
}
