// ============================================
// The fixed wording of invoices and receipts
// ============================================
// Written once per language and checked by a person, never translated by AI.
// English is here; other languages are in public/locales/<code>/documents.json
// (./packs). A language without that file gets the whole document in English,
// never half of it. TO CHECK: es (drafted 2026-12-30, the owner reads it).
//
// The traveller is addressed as "usted" in Spanish (owner, 2026-12-30).

import { currencySymbol } from '@/lib/currency-totals'
import { formatDateOnly } from '@/lib/date-utils'
import type { CustomerLanguage } from './languages'
import { LOCALES } from './locales'
import { moneyIn } from './money'
import { fill, packFor, plural, type LanguagePack } from './packs'

export interface DocumentWords {
  // headings
  invoice: string
  depositInvoice: string
  finalInvoice: string
  receipt: string
  issued: string            // "Issued {date}"
  paidOn: string            // "Paid {date}"
  page: string              // "Page {n} of {total}"
  licenseNo: string
  taxNo: string
  // invoice
  depositBadge: string      // "{p}% Booking Deposit"
  balanceBadge: string      // "Balance After {p}% Deposit"
  costBreakdown: string
  fullTripCost: string
  depositShare: string      // "Deposit ({p}%)"
  balance: string
  invoiceNumber: string
  billTo: string
  issueDate: string
  dueDate: string
  seeTerms: string
  status: string
  statuses: Record<string, string>
  types: { deposit: string; final: string }
  description: string
  qty: string
  unitPrice: string
  amount: string
  subtotal: string
  tax: string               // "Tax ({p}%):"
  discount: string
  total: string
  depositAmount: string
  balanceDue: string
  amountPaid: string
  paidInFull: string
  paymentTerms: string
  paymentInstructions: string
  notes: string
  importantNotice: string
  depositNotice: string
  balancePayment: string
  finalNotice: string
  thanks: string            // "Thank you for choosing {company}!"
  thanksNoName: string
  // receipt
  receivedFrom: string
  paymentDetails: string
  referenceInvoice: string
  referenceItinerary: string
  referenceBooking: string
  paymentMethod: string
  transactionRef: string
  amountReceived: string
  thanksForPayment: string
  /** Saved method codes; one that is not here is written as saved. */
  methods: Record<string, string>
}

const EN: DocumentWords = {
  invoice: 'INVOICE', depositInvoice: 'DEPOSIT INVOICE', finalInvoice: 'FINAL INVOICE', receipt: 'Payment Receipt',
  issued: 'Issued {date}', paidOn: 'Paid {date}', page: 'Page {n} of {total}', licenseNo: 'License No.', taxNo: 'Tax No.',
  depositBadge: '{p}% Booking Deposit', balanceBadge: 'Balance After {p}% Deposit', costBreakdown: 'Trip Cost Breakdown',
  fullTripCost: 'Full Trip Cost', depositShare: 'Deposit ({p}%)', balance: 'Balance', invoiceNumber: 'Invoice Number:',
  billTo: 'Bill To:', issueDate: 'Issue Date:', dueDate: 'Due Date:', seeTerms: 'See payment terms', status: 'Status:',
  statuses: {}, types: { deposit: 'DEPOSIT', final: 'FINAL' },
  description: 'Description', qty: 'Qty', unitPrice: 'Unit Price', amount: 'Amount', subtotal: 'Subtotal:', tax: 'Tax ({p}%):',
  discount: 'Discount:', total: 'Total:', depositAmount: 'Deposit Amount:', balanceDue: 'Balance Due:', amountPaid: 'Amount Paid:',
  paidInFull: 'PAID IN FULL', paymentTerms: 'Payment Terms', paymentInstructions: 'Payment Instructions', notes: 'Notes',
  importantNotice: 'Important Notice',
  depositNotice: 'This deposit is required to confirm your booking. The remaining balance is due as set out in the payment terms.',
  balancePayment: 'Balance Payment',
  finalNotice: 'This invoice is the remaining balance after your deposit, payable as set out in the payment terms.',
  thanks: 'Thank you for choosing {company}!', thanksNoName: 'Thank you for your business!',
  receivedFrom: 'Received From:', paymentDetails: 'Payment Details', referenceInvoice: 'Invoice', referenceItinerary: 'Itinerary',
  referenceBooking: 'Booking', paymentMethod: 'Payment Method', transactionRef: 'Transaction Ref', amountReceived: 'AMOUNT RECEIVED',
  thanksForPayment: 'Thank you for your payment!', methods: {},
}

export const DOCUMENT_WORDS_EN = EN

/** Everything a document needs to write itself in one language. */
export function documentText(language: CustomerLanguage = 'en') {
  const own = packFor(language)?.document as unknown as DocumentWords | undefined
  const used: CustomerLanguage = own ? language : 'en'
  const locale = LOCALES[used]
  return {
    language: used,
    w: own ?? EN,
    money: moneyIn(used),
    date: (value: string | null | undefined, options: Intl.DateTimeFormatOptions) => formatDateOnly(value, locale, options),
    fill,
    /** "bank_transfer" → "Bank Transfer", or the language's word for it. */
    method: (code: string) =>
      own?.methods[code.toLowerCase()] ?? code.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
  }
}

// ── Sentences the app itself saved on an invoice ──
// Line items and default payment terms are written in English when an invoice
// is made (app/api/invoices). These, and only these, are recognised and said
// in the customer's language; anything a person typed stays as typed.

type Said = (m: string[], pack: LanguagePack, again: (text: string) => string) => string
const phrase = (pack: LanguagePack, key: string) => (pack.sentences as Record<string, string>)[key]
const terms = (pack: LanguagePack, m: string[]) => fill(m[2] ? pack.terms.depositOnArrival : pack.terms.depositBeforeStart,
  { p: m[1], country: m[2] ? pack.terms.countries[m[2]] ?? m[2] : '' })

const SENTENCES: Array<[RegExp, Said]> = [
  [/^Booking Deposit \((\d+(?:\.\d+)?)%\) - ([\s\S]*)$/, (m, k, again) => fill(phrase(k, 'bookingDeposit'), { p: m[1], rest: again(m[2]) })],
  [/^Balance Payment - ([\s\S]*)$/, (m, k, again) => fill(phrase(k, 'balancePayment'), { rest: again(m[1]) })],
  [/^Less: Deposit Paid \((\d+(?:\.\d+)?)%\)$/, (m, k) => fill(phrase(k, 'depositPaid'), { p: m[1] })],
  // The saved sentence also quotes the trip total in English figures
  // ("1,000.00", which reads as one in Spain) and the deposit. The cost
  // breakdown above the table states both, written the reader's way.
  [/^Final Balance - ([\s\S]*) \(Total: .* minus (\d+(?:\.\d+)?)% deposit\)$/, (m, k, again) => fill(phrase(k, 'finalBalance'), { rest: again(m[1]) })],
  // What the invoice form fills in when a trip is picked.
  [/^Final Balance - ([\s\S]*)$/, (m, k, again) => fill(phrase(k, 'finalBalance'), { rest: again(m[1]) })],
  [/^Tour Package - ([\s\S]*)$/, (m, k) => `${phrase(k, 'tourPackage')} - ${m[1]}`],
  [/^Related Deposit Invoice: (\S+)$/, (m, k) => fill(phrase(k, 'relatedDeposit'), { number: m[1] })],
  [/^Tour Package$/, (m, k) => phrase(k, 'tourPackage')],
  [/^Payment for (\S+)$/, (m, k) => fill(phrase(k, 'paymentFor'), { code: m[1] })],
  [/^([\s\S]*) \(upgrade\)$/, (m, k) => fill(phrase(k, 'upgrade'), { rest: m[1] })],
  [/^Deposit required to confirm booking\. Non-refundable once services are confirmed\.$/, (m, k) => phrase(k, 'depositRequired')],
  [/^Balance payable before the first day of service\.$/, (m, k) => phrase(k, 'balanceBeforeService')],
  [/^Payment due within (\d+) days$/, (m, k) => fill(phrase(k, 'dueWithin'), { n: m[1] })],
  [/^A (\d+(?:\.\d+)?)% deposit is required at the time of booking to secure the reservation\. The remaining balance is to be paid before the tour starts\.$/,
    (m, k) => terms(k, m)],
  [/^A (\d+(?:\.\d+)?)% deposit is required at the time of booking to secure the reservation\. The remaining balance is to be paid upon arrival in (.+)\.$/,
    (m, k) => terms(k, m)],
  [/^(\d+(?:\.\d+)?)% deposit due within (\d+) days?, balance before departure$/,
    (m, k) => fill(plural((k.sentences as unknown as { ruleDeposit: { one: string; other: string } }).ruleDeposit, Number(m[2])), { p: m[1], n: m[2] })],
]

export function storedSentence(text: string, language: CustomerLanguage): string {
  const pack = packFor(language)
  if (!pack) return text
  for (const [pattern, say] of SENTENCES) {
    const m = pattern.exec(text)
    if (m) return say(m, pack, inner => storedSentence(inner, language))
  }
  return text
}

// ── The reminder the Unpaid list opens in the office's own mail program ──

export interface ReminderFacts {
  number: string
  name: string
  currency: string
  total: number
  paid: number
  balance: number
  /** YYYY-MM-DD */
  dueDate: string | null
  daysOverdue: number
  company: string
}

/** Its subject and plain text, in the client's language. */
export function paymentReminderMail(facts: ReminderFacts, language: CustomerLanguage): { subject: string; body: string } {
  const pack = packFor(language)
  if (!pack) {
    const money = (n: number) => `${currencySymbol(facts.currency)}${n.toFixed(2)}`
    const due = facts.dueDate ? new Date(`${facts.dueDate}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC' }) : 'none'
    return {
      subject: `Payment Reminder: ${facts.number}`,
      body: `Dear ${facts.name},\n\n` +
        `This is a friendly reminder that invoice ${facts.number} ` +
        `for ${money(facts.balance)} is ${facts.daysOverdue > 0 ? `${facts.daysOverdue} days overdue` : 'due soon'}.\n\n` +
        `Original amount: ${money(facts.total)}\n` +
        `Amount paid: ${money(facts.paid)}\n` +
        `Balance due: ${money(facts.balance)}\n` +
        `Due date: ${due}\n\n` +
        `Please arrange payment at your earliest convenience.\n\n` +
        `Best regards,\n${facts.company}`,
    }
  }
  const money = moneyIn(language)
  const late = (pack.sentences as unknown as { reminderLate: { one: string; other: string } }).reminderLate
  return {
    subject: fill(phrase(pack, 'reminderSubject'), { number: facts.number }),
    body: fill(phrase(pack, 'reminderBody'), {
      name: facts.name,
      number: facts.number,
      state: facts.daysOverdue > 0 ? fill(plural(late, facts.daysOverdue), { n: facts.daysOverdue }) : phrase(pack, 'reminderSoon'),
      total: money(facts.total, facts.currency),
      paid: money(facts.paid, facts.currency),
      balance: money(facts.balance, facts.currency),
      due: facts.dueDate ? formatDateOnly(facts.dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' }) : phrase(pack, 'reminderNoDate'),
      company: facts.company,
    }),
  }
}
