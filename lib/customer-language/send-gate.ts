// A quote set to the customer's language goes out only once its translation
// is approved (docs/plans/CUSTOMER-LANGUAGE.md, D4): the sender is told what
// to do, instead of the customer getting English without a word.

import type { SupabaseClient } from '@supabase/supabase-js'
import { LANGUAGE_INFO, isCustomerLanguage } from './languages'
import { quoteSources } from './quote-sources'
import { allApproved, translationItems } from './translations'

/** Why the quote cannot go out in its language yet; null when it can. */
export async function languageGate(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<string | null> {
  const language = quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return null
  const items = await translationItems(db, tenantId, language, await quoteSources(db, tenantId, quote))
  if (allApproved(items)) return null
  const left = items.filter(i => i.status !== 'approved').length
  return `This quote is set to ${LANGUAGE_INFO[language].name}, and ${left} ${left === 1 ? 'sentence is' : 'sentences are'} not approved yet. Approve the translation on the quote (Customer language), or set it to English.`
}
