// ============================================
// Which language the quote's email and WhatsApp text go out in
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md, stage B. The quote's language when every
// piece of the trip's own text the message uses (trip name, notes, price
// lines, version names) is approved in it; else English, the whole message,
// never half and half. The send gate (send-gate.ts) has already refused a
// quote whose own text is not approved, so English here means only a piece
// beyond the quote's pages and PDF (another version's notes) is missing.

import type { SupabaseClient } from '@supabase/supabase-js'
import { formatMoney } from '@/lib/currency-totals'
import { LANGUAGE_INFO, isCustomerLanguage, type CustomerLanguage } from './languages'
import { MESSAGE_WORDS, MESSAGE_WORDS_EN, type MessageWords } from './message-words'
import { moneyIn } from './money'
import { approvedTranslator } from './translations'

export interface MessageLanguage {
  language: CustomerLanguage
  w: MessageWords
  /** The approved translation of the trip's own text; the text itself in English. */
  tx: (s: string | null | undefined) => string
  money: (amount: unknown, currency: unknown) => string
  /** For dates: English messages keep the formats they always had. */
  locale: string | null
}

const asIs = (s: string | null | undefined) => (s ?? '').trim()
export const ENGLISH_MESSAGE: MessageLanguage = { language: 'en', w: MESSAGE_WORDS_EN, tx: asIs, money: formatMoney, locale: null }

export async function quoteMessageLanguage(
  db: SupabaseClient, tenantId: string, quote: Record<string, unknown>,
  /** Every piece of the trip's own text this message shows. */
  uses: ReadonlyArray<string | null | undefined>,
): Promise<MessageLanguage> {
  const language = quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return ENGLISH_MESSAGE
  const sources = [...new Set(uses.map(asIs).filter(s => /\p{L}/u.test(s)))]
  try {
    const { ready, tx } = await approvedTranslator(db, tenantId, language, sources)
    if (!ready) return ENGLISH_MESSAGE
    return { language, w: MESSAGE_WORDS[language], tx, money: moneyIn(language), locale: LANGUAGE_INFO[language].locale }
  } catch (e) {
    console.error('Quote message: the translations could not be read; English is sent:', e instanceof Error ? e.message : e)
    return ENGLISH_MESSAGE
  }
}
