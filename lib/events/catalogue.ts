// ============================================
// Outbound events — the catalogue
// ============================================
// docs/integrations/PLAN.md, Part A. The one place that says what each event
// IS: where it comes from (a database trigger, or a route calling
// recordEvent), which table its entity lives in, which version its payload
// is, which fields that payload may carry, and how it is built.
//
// The map is exhaustive by type (`satisfies Record<EventType, …>`) and the
// worker reaches a builder only through it — the lesson of the Sawa mirror,
// whose handler was looked up by the wrong name and never ran. Tests hold the
// catalogue to migration 478 (every trigger type has a trigger, every code
// type has a call site) and keep personal data out of every payload.
//
// Payloads carry ids and status only: no names, phones, emails, message text,
// prices or costs. A receiver that wants more reads it through the API under
// its own permissions.

import { z } from 'zod'

export const EVENT_TYPES = [
  'lead.created',
  'lead.converted',
  'quote.sent',
  'quote.accepted',
  'quote.rejected',
  'quote.expired',
  'booking.created',
  'booking.confirmed',
  'booking.cancelled',
  'payment.recorded',
  'invoice.paid',
  'itinerary.viewed',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

export function isEventType(v: unknown): v is EventType {
  return typeof v === 'string' && (EVENT_TYPES as readonly string[]).includes(v)
}

/** A row of outbound_event_log, as the worker reads it. */
export interface QueuedEvent {
  id: number
  company_id: string
  event_type: string
  entity_table: string
  entity_id: string
  from_status: string | null
  to_status: string | null
  source: 'trigger' | 'code'
  occurred_at: string
}

/** Reads one row of the entity's table (service role), only the columns named. */
export type RowReader = (table: string, id: string, columns: readonly string[]) => Promise<Record<string, unknown> | null>

interface EventDefinition {
  source: 'trigger' | 'code'
  /** Tables an event of this type can come from. */
  tables: readonly string[]
  schemaVersion: number
  group: 'Leads' | 'Quotes' | 'Bookings' | 'Payments' | 'Trips'
  label: string
  description: string
  /** Every field the payload's `data` may carry — nothing else passes. */
  data: z.ZodObject<z.ZodRawShape>
  build: (event: QueuedEvent, read: RowReader) => Promise<Record<string, unknown>>
}

const id = z.string().uuid()
const optId = id.nullable()
const status = z.string().max(40).nullable()

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

// ---------- shapes ----------

const leadData = z.object({
  client_id: id,
  from: status,
  to: status,
  /** Where the lead came from: website, whatsapp, email, concierge, manual… */
  lead_source: z.string().max(60).nullable(),
}).strict()

const quoteData = z.object({
  quote_id: id,
  quote_type: z.enum(['b2c', 'b2b']),
  client_id: optId,
  partner_id: optId,
  itinerary_id: optId,
  from: status,
  to: status,
}).strict()

const bookingData = z.object({
  booking_id: id,
  quote_id: optId,
  client_id: optId,
  partner_id: optId,
  itinerary_id: optId,
  from: status,
  to: status,
}).strict()

const paymentData = z.object({
  payment_id: id,
  /** Which ledger: a booking's, a trip's (itinerary), or an invoice's. */
  payment_kind: z.enum(['booking', 'itinerary', 'invoice']),
  booking_id: optId,
  itinerary_id: optId,
  invoice_id: optId,
  client_id: optId,
  /** deposit, installment, balance, full_payment, refund, penalty… */
  payment_type: z.string().max(40).nullable(),
  status,
}).strict()

const invoiceData = z.object({
  invoice_id: id,
  client_id: optId,
  itinerary_id: optId,
  from: status,
  to: status,
}).strict()

const itineraryViewData = z.object({
  share_id: id,
  itinerary_id: optId,
}).strict()

// ---------- builders ----------

async function buildLead(e: QueuedEvent, read: RowReader) {
  const row = await read('clients', e.entity_id, ['client_source'])
  return { client_id: e.entity_id, from: e.from_status, to: e.to_status, lead_source: str(row?.client_source) }
}

async function buildQuote(e: QueuedEvent, read: RowReader) {
  const b2b = e.entity_table === 'b2b_quotes'
  const row = await read(e.entity_table, e.entity_id, b2b ? ['partner_id', 'itinerary_id'] : ['client_id', 'itinerary_id'])
  return {
    quote_id: e.entity_id,
    quote_type: b2b ? 'b2b' : 'b2c',
    client_id: b2b ? null : str(row?.client_id),
    partner_id: b2b ? str(row?.partner_id) : null,
    itinerary_id: str(row?.itinerary_id),
    from: e.from_status,
    to: e.to_status,
  }
}

async function buildBooking(e: QueuedEvent, read: RowReader) {
  const row = await read('bookings', e.entity_id, ['quote_id', 'client_id', 'partner_id', 'itinerary_id'])
  return {
    booking_id: e.entity_id,
    quote_id: str(row?.quote_id),
    client_id: str(row?.client_id),
    partner_id: str(row?.partner_id),
    itinerary_id: str(row?.itinerary_id),
    from: e.from_status,
    to: e.to_status,
  }
}

const PAYMENT_LEDGERS = {
  booking_payments: { kind: 'booking', columns: ['booking_id', 'payment_type', 'status'] },
  payments: { kind: 'itinerary', columns: ['itinerary_id', 'client_id', 'payment_type', 'status'] },
  invoice_payments: { kind: 'invoice', columns: ['invoice_id'] },
} as const

async function buildPayment(e: QueuedEvent, read: RowReader) {
  const ledger = PAYMENT_LEDGERS[e.entity_table as keyof typeof PAYMENT_LEDGERS]
  if (!ledger) throw new Error(`payment.recorded from an unknown table: ${e.entity_table}`)
  const row = await read(e.entity_table, e.entity_id, ledger.columns)
  return {
    payment_id: e.entity_id,
    payment_kind: ledger.kind,
    booking_id: str(row?.booking_id),
    itinerary_id: str(row?.itinerary_id),
    invoice_id: str(row?.invoice_id),
    client_id: str(row?.client_id),
    payment_type: str(row?.payment_type),
    status: str(row?.status) ?? e.to_status,
  }
}

async function buildInvoice(e: QueuedEvent, read: RowReader) {
  const row = await read('invoices', e.entity_id, ['client_id', 'itinerary_id'])
  return { invoice_id: e.entity_id, client_id: str(row?.client_id), itinerary_id: str(row?.itinerary_id), from: e.from_status, to: e.to_status }
}

async function buildItineraryView(e: QueuedEvent, read: RowReader) {
  const row = await read('itinerary_shares', e.entity_id, ['itinerary_id'])
  return { share_id: e.entity_id, itinerary_id: str(row?.itinerary_id) }
}

// ---------- the catalogue ----------

const QUOTE_TABLES = ['b2c_quotes', 'b2b_quotes'] as const

export const EVENT_CATALOGUE = {
  'lead.created': {
    source: 'trigger', tables: ['clients'], schemaVersion: 1, group: 'Leads', label: 'New lead',
    description: 'Someone asked: a client was filed as a lead (website form, WhatsApp, email, concierge or by hand).',
    data: leadData, build: buildLead,
  },
  'lead.converted': {
    source: 'trigger', tables: ['clients'], schemaVersion: 1, group: 'Leads', label: 'Lead became a customer',
    description: 'A lead booked for the first time and is now a customer.',
    data: leadData, build: buildLead,
  },
  'quote.sent': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: 'Quote sent',
    description: 'A quote was sent to the customer or agent.', data: quoteData, build: buildQuote,
  },
  'quote.accepted': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: 'Quote accepted',
    description: 'A quote was accepted.', data: quoteData, build: buildQuote,
  },
  'quote.rejected': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: 'Quote rejected',
    description: 'A quote was rejected.', data: quoteData, build: buildQuote,
  },
  'quote.expired': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: 'Quote expired',
    description: 'A quote passed its validity date.', data: quoteData, build: buildQuote,
  },
  'booking.created': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: 'Booking created',
    description: 'A booking was made (from a quote or by hand).', data: bookingData, build: buildBooking,
  },
  'booking.confirmed': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: 'Booking confirmed',
    description: 'A booking is confirmed: the deposit was reached, or it was made confirmed.', data: bookingData, build: buildBooking,
  },
  'booking.cancelled': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: 'Booking cancelled',
    description: 'A booking was cancelled.', data: bookingData, build: buildBooking,
  },
  'payment.recorded': {
    source: 'trigger', tables: ['payments', 'booking_payments', 'invoice_payments'], schemaVersion: 1, group: 'Payments',
    label: 'Payment recorded',
    description: 'A payment was recorded in Autoura (typed in by your team — not a card payment reported by a provider).',
    data: paymentData, build: buildPayment,
  },
  'invoice.paid': {
    source: 'trigger', tables: ['invoices'], schemaVersion: 1, group: 'Payments', label: 'Invoice paid',
    description: 'An invoice is paid in full.', data: invoiceData, build: buildInvoice,
  },
  'itinerary.viewed': {
    source: 'code', tables: ['itinerary_shares'], schemaVersion: 1, group: 'Trips', label: 'Shared trip opened',
    description: 'The customer opened a shared trip link (at most once an hour per link).',
    data: itineraryViewData, build: buildItineraryView,
  },
} as const satisfies Record<EventType, EventDefinition>

/** Every table migration 478 puts a trigger on. */
export const TRIGGER_TABLES: readonly string[] = [...new Set(
  (Object.values(EVENT_CATALOGUE) as EventDefinition[]).filter(d => d.source === 'trigger').flatMap(d => d.tables),
)]

export function eventDefinition(type: EventType): EventDefinition {
  return EVENT_CATALOGUE[type]
}

/** What the Settings screen lists, in order. */
export function catalogueForDisplay() {
  return EVENT_TYPES.map(type => {
    const d = EVENT_CATALOGUE[type] as EventDefinition
    return { type, group: d.group, label: d.label, description: d.description, schemaVersion: d.schemaVersion }
  })
}
