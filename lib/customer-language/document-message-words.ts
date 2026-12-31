// ============================================
// The WhatsApp messages that send an invoice or a receipt
// ============================================
// Apart from ./document-words because only server routes send them, and what a
// screen imports is downloaded by every visitor.

import { documentText, type DocumentWords } from './document-words'
import { packFor } from './packs'
import type { CustomerLanguage } from './languages'

export interface DocumentMessageWords {
  dear: string              // "Dear {name},"
  valuedCustomer: string
  invoiceAttached: string
  invoiceLine: string
  depositType: string       // "Deposit Invoice ({p}%)"
  finalType: string
  dueByTerms: string
  questions: string
  thankYou: string
  team: string              // "{company} Team"
  yourTeam: string
  receiptTitle: string
  receiptIntro: string
  receiptNumber: string
  date: string
  receiptConfirms: string
  anyQuestions: string
  bestRegards: string
}

export const MESSAGE_WORDS_EN: DocumentMessageWords = {
  dear: 'Dear {name},', valuedCustomer: 'Valued Customer', invoiceAttached: 'Please find your invoice attached.', invoiceLine: 'Invoice',
  depositType: 'Deposit Invoice ({p}%)', finalType: 'Final Balance Invoice', dueByTerms: 'As per the payment terms on the invoice',
  questions: 'For questions, contact us:', thankYou: 'Thank you!', team: '{company} Team', yourTeam: 'Your travel team',
  receiptTitle: 'PAYMENT RECEIPT', receiptIntro: 'Thank you for your payment! Here are the details:', receiptNumber: 'Receipt Number',
  date: 'Date', receiptConfirms: 'This receipt confirms your payment has been received and processed.',
  anyQuestions: 'For any questions, please contact us:', bestRegards: 'Best regards',
}

/** documentText, with the message sentences too. */
export function documentMessage(language: CustomerLanguage = 'en') {
  const text = documentText(language)
  const own = packFor(text.language)?.document as unknown as DocumentMessageWords | undefined
  const w: DocumentWords & DocumentMessageWords = { ...text.w, ...(own ?? MESSAGE_WORDS_EN) }
  return { ...text, w }
}
