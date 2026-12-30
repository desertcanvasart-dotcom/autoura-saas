// ============================================
// The fixed wording of invoices and receipts
// ============================================
// Like ./words.ts for quotes: written once per language and checked by a
// person, never translated by AI. A language with no entry here gets the whole
// document in English, never half of it. Adding one: an entry in
// DOCUMENT_WORDS (docs/plans/LOCALIZATION.md, stage 9 for ja and fr).
// TO CHECK: es (drafted 2026-12-30, the owner reads it).
//
// The traveller is addressed as "usted" in Spanish (owner, 2026-12-30).

import { formatDateOnly } from '@/lib/date-utils'
import { LANGUAGE_INFO, type CustomerLanguage } from './languages'
import { moneyIn } from './money'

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
  // WhatsApp messages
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
  dear: 'Dear {name},', valuedCustomer: 'Valued Customer', invoiceAttached: 'Please find your invoice attached.', invoiceLine: 'Invoice',
  depositType: 'Deposit Invoice ({p}%)', finalType: 'Final Balance Invoice', dueByTerms: 'As per the payment terms on the invoice',
  questions: 'For questions, contact us:', thankYou: 'Thank you!', team: '{company} Team', yourTeam: 'Your travel team',
  receiptTitle: 'PAYMENT RECEIPT', receiptIntro: 'Thank you for your payment! Here are the details:', receiptNumber: 'Receipt Number',
  date: 'Date', receiptConfirms: 'This receipt confirms your payment has been received and processed.',
  anyQuestions: 'For any questions, please contact us:', bestRegards: 'Best regards',
}

const ES: DocumentWords = {
  invoice: 'FACTURA', depositInvoice: 'FACTURA DE DEPÓSITO', finalInvoice: 'FACTURA FINAL', receipt: 'Recibo de pago',
  issued: 'Emitida el {date}', paidOn: 'Pagado el {date}', page: 'Página {n} de {total}', licenseNo: 'N.º de licencia', taxNo: 'NIF',
  depositBadge: 'Depósito de reserva del {p} %', balanceBadge: 'Saldo tras el depósito del {p} %', costBreakdown: 'Desglose del precio del viaje',
  fullTripCost: 'Precio total del viaje', depositShare: 'Depósito ({p} %)', balance: 'Saldo', invoiceNumber: 'N.º de factura:',
  billTo: 'Facturar a:', issueDate: 'Fecha de emisión:', dueDate: 'Vencimiento:', seeTerms: 'Ver condiciones de pago', status: 'Estado:',
  statuses: {
    draft: 'BORRADOR', sent: 'ENVIADA', viewed: 'VISTA', partial: 'PAGO PARCIAL', partially_paid: 'PAGO PARCIAL',
    paid: 'PAGADA', overdue: 'VENCIDA', cancelled: 'ANULADA',
  },
  types: { deposit: 'DEPÓSITO', final: 'FINAL' },
  description: 'Concepto', qty: 'Cant.', unitPrice: 'Precio unitario', amount: 'Importe', subtotal: 'Subtotal:', tax: 'Impuestos ({p} %):',
  discount: 'Descuento:', total: 'Total:', depositAmount: 'Depósito:', balanceDue: 'Saldo pendiente:', amountPaid: 'Pagado:',
  paidInFull: 'PAGADA EN SU TOTALIDAD', paymentTerms: 'Condiciones de pago', paymentInstructions: 'Instrucciones de pago', notes: 'Notas',
  importantNotice: 'Aviso importante',
  depositNotice: 'Este depósito es necesario para confirmar su reserva. El saldo restante se paga según las condiciones de pago.',
  balancePayment: 'Pago del saldo',
  finalNotice: 'Esta factura corresponde al saldo restante tras su depósito y se paga según las condiciones de pago.',
  thanks: '¡Gracias por elegir {company}!', thanksNoName: '¡Gracias por su confianza!',
  receivedFrom: 'Recibido de:', paymentDetails: 'Datos del pago', referenceInvoice: 'Factura', referenceItinerary: 'Itinerario',
  referenceBooking: 'Reserva', paymentMethod: 'Forma de pago', transactionRef: 'Ref. de la operación', amountReceived: 'IMPORTE RECIBIDO',
  thanksForPayment: '¡Gracias por su pago!',
  methods: {
    cash: 'Efectivo', bank_transfer: 'Transferencia bancaria', wire_transfer: 'Transferencia bancaria', credit_card: 'Tarjeta de crédito',
    debit_card: 'Tarjeta de débito', card: 'Tarjeta', check: 'Cheque', cheque: 'Cheque', paypal: 'PayPal', stripe: 'Stripe', wise: 'Wise',
    online: 'Pago en línea', other: 'Otra',
  },
  dear: 'Estimado/a {name}:', valuedCustomer: 'cliente', invoiceAttached: 'Le adjuntamos su factura.', invoiceLine: 'Factura',
  depositType: 'Factura de depósito ({p} %)', finalType: 'Factura del saldo final', dueByTerms: 'Según las condiciones de pago de la factura',
  questions: 'Si tiene alguna pregunta, escríbanos:', thankYou: '¡Gracias!', team: 'El equipo de {company}', yourTeam: 'Su equipo de viajes',
  receiptTitle: 'RECIBO DE PAGO', receiptIntro: '¡Gracias por su pago! Estos son los datos:', receiptNumber: 'N.º de recibo',
  date: 'Fecha', receiptConfirms: 'Este recibo confirma que hemos recibido y registrado su pago.',
  anyQuestions: 'Si tiene alguna pregunta, escríbanos:', bestRegards: 'Un cordial saludo',
}

export const DOCUMENT_WORDS: Partial<Record<CustomerLanguage, DocumentWords>> & { en: DocumentWords } = { en: EN, es: ES }

/** Everything a document needs to write itself in one language. */
export function documentText(language: CustomerLanguage = 'en') {
  const own = DOCUMENT_WORDS[language]
  const used: CustomerLanguage = own ? language : 'en'
  const locale = LANGUAGE_INFO[used].locale
  return {
    language: used,
    w: own ?? EN,
    money: moneyIn(used),
    date: (value: string | null | undefined, options: Intl.DateTimeFormatOptions) => formatDateOnly(value, locale, options),
    fill: (text: string, values: Record<string, string | number>) =>
      text.replace(/\{(\w+)\}/g, (whole, key) => (key in values ? String(values[key]) : whole)),
    /** "bank_transfer" → "Bank Transfer", or the language's word for it. */
    method: (code: string) =>
      own?.methods[code.toLowerCase()] ?? code.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
  }
}

// ── Sentences the app itself saved on an invoice ──
// Line items and default payment terms are written in English when an invoice
// is made (app/api/invoices). These, and only these, are recognised and said
// in the customer's language; anything a person typed stays as typed.

const COUNTRY_ES: Record<string, string> = { Egypt: 'Egipto', Jordan: 'Jordania', Morocco: 'Marruecos', Turkey: 'Turquía', Spain: 'España', Japan: 'Japón' }

const ES_SENTENCES: Array<[RegExp, (m: string[]) => string]> = [
  [/^Booking Deposit \((\d+(?:\.\d+)?)%\) - ([\s\S]*)$/, m => `Depósito de reserva (${m[1]} %) - ${storedEs(m[2])}`],
  [/^Balance Payment - ([\s\S]*)$/, m => `Pago del saldo - ${storedEs(m[1])}`],
  [/^Less: Deposit Paid \((\d+(?:\.\d+)?)%\)$/, m => `Menos: depósito pagado (${m[1]} %)`],
  // The saved sentence also quotes the trip total in English figures
  // ("1,000.00", which reads as one in Spain) and the deposit. The cost
  // breakdown above the table states both, written the Spanish way.
  [/^Final Balance - ([\s\S]*) \(Total: .* minus (\d+(?:\.\d+)?)% deposit\)$/, m => `Saldo final - ${storedEs(m[1])}`],
  [/^Tour Package$/, () => 'Paquete de viaje'],
  [/^Payment for (\S+)$/, m => `Pago de ${m[1]}`],
  [/^([\s\S]*) \(upgrade\)$/, m => `${m[1]} (mejora)`],
  [/^Deposit required to confirm booking\. Non-refundable once services are confirmed\.$/, () => 'Se requiere un depósito para confirmar la reserva. No es reembolsable una vez confirmados los servicios.'],
  [/^Balance payable before the first day of service\.$/, () => 'El saldo se paga antes del primer día de servicio.'],
  [/^Payment due within (\d+) days$/, m => `Pago en un plazo de ${m[1]} días`],
  [/^A (\d+(?:\.\d+)?)% deposit is required at the time of booking to secure the reservation\. The remaining balance is to be paid before the tour starts\.$/,
    m => `Al reservar se requiere un depósito del ${m[1]} % para asegurar la reserva. El saldo restante se paga antes del inicio del viaje.`],
  [/^A (\d+(?:\.\d+)?)% deposit is required at the time of booking to secure the reservation\. The remaining balance is to be paid upon arrival in (.+)\.$/,
    m => `Al reservar se requiere un depósito del ${m[1]} % para asegurar la reserva. El saldo restante se paga a la llegada a ${COUNTRY_ES[m[2]] ?? m[2]}.`],
  [/^(\d+(?:\.\d+)?)% deposit due within (\d+) days?, balance before departure$/,
    m => `Depósito del ${m[1]} % en un plazo de ${m[2]} ${m[2] === '1' ? 'día' : 'días'}; el saldo, antes de la salida`],
]

function storedEs(text: string): string {
  for (const [pattern, say] of ES_SENTENCES) {
    const m = pattern.exec(text)
    if (m) return say(m)
  }
  return text
}

export function storedSentence(text: string, language: CustomerLanguage): string {
  return language === 'es' ? storedEs(text) : text
}
