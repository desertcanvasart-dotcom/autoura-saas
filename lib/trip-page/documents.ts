// ============================================
// Documents on the trip page (docs/plans/TRIP-PAGE.md §3, "Your trip")
// ============================================
// Behind the door check, the traveller can download the trip's invoices and
// a receipt for each payment received: the SAME PDFs, on the company's
// letterhead, that staff download or send on WhatsApp
// (lib/invoice-pdf-generator, lib/receipt-pdf-generator). Made on request,
// never stored.
//
// What counts, and why:
//   * invoices: the trip's (invoices.itinerary_id), never a draft or a
//     cancelled one (the customer was never sent those);
//   * receipts: the booking's own payments that arrived (received or
//     cleared; never a refund, a penalty, a pending or failed one), and the
//     payments recorded against the listed invoices. The booking's payments
//     are what the page's "Paid" line adds up.
// Every row is read by this company, this trip and this booking; a document
// id from another trip is simply not found.

import type { SupabaseClient } from '@supabase/supabase-js'
import { formatDateOnly } from '@/lib/date-utils'
import { TRIP_WORDS_EN, type TripWords } from '@/lib/customer-language/trip-words'

export const SHOWN_INVOICE_STATUSES = ['sent', 'viewed', 'partially_paid', 'paid', 'overdue'] as const
export const RECEIVED_BOOKING_PAYMENT = ['received', 'cleared'] as const
const NOT_A_RECEIPT_TYPES = ['refund', 'penalty']

export type TripDocKind = 'invoice' | 'booking-receipt' | 'invoice-receipt'

export interface TripDocument {
  kind: TripDocKind
  id: string
  title: string
  detail: string
}

export interface TripScope {
  tenantId: string
  itineraryId: string | null
  bookingId: string
  bookingNumber: string
}

type Row = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : null)
const num = (v: unknown) => { const n = typeof v === 'number' ? v : Number(v); return Number.isFinite(n) ? n : 0 }
const when = (d: unknown, locale = 'en-GB') => (str(d) ? formatDateOnly(str(d)!, locale, { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const money = (amount: unknown, currency: unknown, locale = 'en-GB') => {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: str(currency) || 'EUR' }).format(num(amount)) }
  catch { return `${num(amount).toFixed(2)} ${str(currency) ?? ''}`.trim() }
}

async function tripInvoices(admin: SupabaseClient, scope: TripScope, cols: string): Promise<Row[]> {
  if (!scope.itineraryId) return []
  const { data } = await admin
    .from('invoices')
    .select(cols)
    .eq('tenant_id', scope.tenantId)
    .eq('itinerary_id', scope.itineraryId)
    .in('status', [...SHOWN_INVOICE_STATUSES])
    .order('issue_date', { ascending: true })
  return ((data ?? []) as unknown) as Row[]
}

async function bookingPayments(admin: SupabaseClient, scope: TripScope): Promise<Row[]> {
  const { data } = await admin
    .from('booking_payments')
    .select('id, amount, currency, payment_type, payment_method, status, payment_date, transaction_reference, receipt_number')
    .eq('tenant_id', scope.tenantId)
    .eq('booking_id', scope.bookingId)
    .in('status', [...RECEIVED_BOOKING_PAYMENT])
    .order('payment_date', { ascending: true })
  return (((data ?? []) as unknown) as Row[]).filter(p => !NOT_A_RECEIPT_TYPES.includes(String(p.payment_type)))
}

async function invoicePayments(admin: SupabaseClient, scope: TripScope, invoiceIds: string[]): Promise<Row[]> {
  if (invoiceIds.length === 0) return []
  const { data } = await admin
    .from('invoice_payments')
    .select('id, invoice_id, amount, currency, payment_method, payment_date, transaction_reference')
    .eq('tenant_id', scope.tenantId)
    .in('invoice_id', invoiceIds)
    .order('payment_date', { ascending: true })
  return ((data ?? []) as unknown) as Row[]
}

export const bookingReceiptNumber = (p: Row) =>
  str(p.receipt_number) || str(p.transaction_reference) || `RCP-${String(p.id).slice(0, 8).toUpperCase()}`
export const invoiceReceiptNumber = (p: Row) =>
  str(p.transaction_reference) || `RCP-${String(p.id).slice(0, 8).toUpperCase()}`

/** The list the page shows: invoices first, then receipts by date. */
export async function listTripDocuments(
  admin: SupabaseClient, scope: TripScope,
  /** The page's language (lib/customer-language/trip-words); English by default. */
  lang: { w: TripWords; locale: string } = { w: TRIP_WORDS_EN, locale: 'en-GB' },
): Promise<TripDocument[]> {
  const { w, locale } = lang
  const invoices = await tripInvoices(admin, scope, 'id, invoice_number, invoice_type, issue_date, total_amount, currency, status')
  const [bp, ip] = await Promise.all([
    bookingPayments(admin, scope),
    invoicePayments(admin, scope, invoices.map(i => String(i.id))),
  ])
  const invNumber = new Map(invoices.map(i => [String(i.id), str(i.invoice_number) ?? '']))
  return [
    ...invoices.map(i => ({
      kind: 'invoice' as const,
      id: String(i.id),
      title: `${i.invoice_type === 'deposit' ? w.depositInvoice : i.invoice_type === 'final' ? w.finalInvoice : w.invoice} ${str(i.invoice_number) ?? ''}`.trim(),
      detail: [when(i.issue_date, locale), money(i.total_amount, i.currency, locale), i.status === 'paid' ? w.paid : null].filter(Boolean).join(' · '),
    })),
    ...bp.map(p => ({
      kind: 'booking-receipt' as const,
      id: String(p.id),
      title: `${w.receipt} ${bookingReceiptNumber(p)}`,
      detail: [when(p.payment_date, locale), money(p.amount, p.currency, locale)].filter(Boolean).join(' · '),
    })),
    ...ip.map(p => ({
      kind: 'invoice-receipt' as const,
      id: String(p.id),
      title: `${w.receipt} ${invoiceReceiptNumber(p)}`,
      detail: [when(p.payment_date, locale), money(p.amount, p.currency, locale), invNumber.get(String(p.invoice_id)) ? w.forInvoice.replace('{n}', invNumber.get(String(p.invoice_id))!) : null].filter(Boolean).join(' · '),
    })),
  ]
}

/** One document's data, only when it belongs to this trip; null otherwise. */
export async function loadTripDocument(admin: SupabaseClient, scope: TripScope, kind: TripDocKind, id: string):
  Promise<{ kind: 'invoice'; invoice: Row } | { kind: 'receipt'; receipt: ReceiptFields; invoiceLike: Row } | null> {
  if (kind === 'invoice') {
    const inv = (await tripInvoices(admin, scope, '*')).find(i => i.id === id)
    return inv ? { kind: 'invoice', invoice: inv } : null
  }
  if (kind === 'booking-receipt') {
    const p = (await bookingPayments(admin, scope)).find(r => r.id === id)
    if (!p) return null
    const client = await clientName(admin, scope)
    return {
      kind: 'receipt',
      receipt: {
        receiptNumber: bookingReceiptNumber(p),
        invoiceNumber: scope.bookingNumber,
        referenceLabel: 'Booking',
        clientName: client,
        clientEmail: '',
        paymentDate: str(p.payment_date) ?? new Date().toISOString().slice(0, 10),
        paymentMethod: str(p.payment_method) ?? 'other',
        amount: num(p.amount),
        currency: str(p.currency) ?? 'EUR',
        transactionRef: str(p.transaction_reference),
        notes: null,
      },
      invoiceLike: { invoice_number: scope.bookingNumber, client_name: client, total_amount: num(p.amount), currency: str(p.currency) ?? 'EUR' },
    }
  }
  const invoices = await tripInvoices(admin, scope, 'id, invoice_number, client_name, total_amount, currency')
  const p = (await invoicePayments(admin, scope, invoices.map(i => String(i.id)))).find(r => r.id === id)
  if (!p) return null
  const inv = invoices.find(i => i.id === p.invoice_id)!
  return {
    kind: 'receipt',
    receipt: {
      receiptNumber: invoiceReceiptNumber(p),
      invoiceNumber: str(inv.invoice_number) ?? '',
      referenceLabel: 'Invoice',
      clientName: str(inv.client_name) ?? '',
      clientEmail: '',
      paymentDate: str(p.payment_date) ?? new Date().toISOString().slice(0, 10),
      paymentMethod: str(p.payment_method) ?? 'other',
      amount: num(p.amount),
      currency: str(p.currency) ?? 'EUR',
      transactionRef: str(p.transaction_reference),
      notes: null,
    },
    invoiceLike: inv,
  }
}

export interface ReceiptFields {
  receiptNumber: string
  invoiceNumber: string
  referenceLabel: string
  clientName: string
  clientEmail: string
  paymentDate: string
  paymentMethod: string
  amount: number
  currency: string
  transactionRef: string | null
  notes: string | null
}

/** The lead's name for a booking receipt: the trip's client name, nothing more. */
async function clientName(admin: SupabaseClient, scope: TripScope): Promise<string> {
  if (!scope.itineraryId) return ''
  const { data } = await admin.from('itineraries').select('client_name').eq('id', scope.itineraryId).eq('tenant_id', scope.tenantId).maybeSingle()
  return str((data as Row | null)?.client_name) ?? ''
}
