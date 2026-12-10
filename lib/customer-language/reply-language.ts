// ============================================
// The language Copilot drafts a customer's reply in
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage C: "Copilot replies default to the
// customer's language". Copilot only matched the language of the customer's
// last message, so a Spanish customer who wrote one line in English got an
// English draft. Their language is the one the company sends their quotes in
// (the latest quote's customer_language), else the one saved on their client
// card. English, or nothing known, adds nothing: the prompt's own "match the
// customer's language" rule stands.

import type { SupabaseClient } from '@supabase/supabase-js'
import { LANGUAGE_INFO, isCustomerLanguage, languageFromPreferred, type CustomerLanguage } from './languages'

/** The customer's language when it is known and not English; null otherwise. */
export async function customerReplyLanguage(
  db: SupabaseClient, tenantId: string, clientId: string | null | undefined,
): Promise<Exclude<CustomerLanguage, 'en'> | null> {
  if (!clientId) return null
  try {
    const { data: quote } = await db
      .from('b2c_quotes')
      .select('customer_language')
      .eq('tenant_id', tenantId)
      .eq('client_id', clientId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    const fromQuote = (quote as { customer_language?: unknown } | null)?.customer_language
    if (isCustomerLanguage(fromQuote) && fromQuote !== 'en') return fromQuote
    const { data: client } = await db
      .from('clients')
      .select('preferred_language')
      .eq('tenant_id', tenantId)
      .eq('id', clientId)
      .maybeSingle()
    const fromCard = languageFromPreferred((client as { preferred_language?: string | null } | null)?.preferred_language)
    return fromCard === 'en' ? null : fromCard
  } catch {
    // A draft in the message's language beats no draft.
    return null
  }
}

/** The line added to Copilot's request when the customer's language is known. */
export function replyLanguageLine(language: Exclude<CustomerLanguage, 'en'>): string {
  const name = LANGUAGE_INFO[language].name
  return `This customer reads in ${name}: we send them their quotes in ${name}. Write the reply in ${name}, even if their message is in English, unless they ask for another language or clearly write in a language other than English or ${name}.`
}
