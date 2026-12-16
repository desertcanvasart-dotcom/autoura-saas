// ============================================
// Which language a customer quote PDF prints in, and its translations
// ============================================
// Every place that draws B2CQuotePDF asks here. The quote's language, when
// every sentence the PDF prints is approved in it (D4); else English, so an
// unapproved translation never reaches a customer.

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadPdfStory, type PdfStory } from '@/lib/trip-page/pdf-story'
import { loadStandardItems } from '@/lib/customer-page/load-standard-lines'
import { NO_STANDARD_ITEMS, type StandardItems } from '@/lib/customer-page/standard-lines'
import { isCustomerLanguage, type CustomerLanguage } from './languages'
import { pdfSources, pdfText, type PdfQuoteLike } from './pdf-text'
import { approvedTranslator } from './translations'

export interface PdfLanguage { language: CustomerLanguage; tx: (s: string | null | undefined) => string }

const asIs = (s: string | null | undefined) => (s ?? '').trim()
export const ENGLISH_PDF: PdfLanguage = { language: 'en', tx: asIs }

export async function b2cPdfLanguage(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>, story: PdfStory | null, standard: StandardItems = NO_STANDARD_ITEMS): Promise<PdfLanguage> {
  const language = quote.customer_language
  if (!isCustomerLanguage(language) || language === 'en') return ENGLISH_PDF
  try {
    const { ready, tx } = await approvedTranslator(db, tenantId, language, pdfSources(pdfText(quote as unknown as PdfQuoteLike, story, standard)))
    return ready ? { language, tx } : ENGLISH_PDF
  } catch (e) {
    console.error('Quote PDF: the translations could not be read; English is printed:', e instanceof Error ? e.message : e)
    return ENGLISH_PDF
  }
}

/** The story, the company's own included lines, the language and its translations, for any place that draws B2CQuotePDF. */
export async function b2cPdfProps(db: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<{ story: PdfStory | null; standard: StandardItems } & PdfLanguage> {
  const [story, standard] = await Promise.all([loadPdfStory(db, tenantId, quote), loadStandardItems(db, tenantId, quote)])
  return { story, standard, ...(await b2cPdfLanguage(db, tenantId, quote, story, standard)) }
}
