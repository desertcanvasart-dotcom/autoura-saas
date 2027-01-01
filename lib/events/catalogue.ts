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
import { msg } from '@/lib/i18n/core'

export const EVENT_TYPES = [
  'lead.created',
  'lead.converted',
  'quote.created',
  'quote.sent',
  'quote.viewed',
  'quote.accepted',
  'quote.rejected',
  'quote.expired',
  'booking.created',
  'booking.confirmed',
  'booking.cancelled',
  'payment.recorded',
  'invoice.paid',
  'itinerary.viewed',
  'message.received',
  'message.sent',
  'service_line.transitioned',
  'supplier.replied',
  'supplier.deadline_missed',
  'expense.created',
  'document.generated',
  // 488 — the approval queue
  'intent.proposed',
  'intent.decided',
  // 490 — seats and tasks
  'task.assigned',
  'task.completed',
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

/** Columns a builder may look a row up by (485: a WhatsApp conversation's unified conversation). */
export type RowKey = 'id' | 'whatsapp_conversation_id'

/** Reads one row of the entity's table (service role), only the columns named. By id unless `key` says otherwise. */
export type RowReader = (table: string, id: string, columns: readonly string[], key?: RowKey) => Promise<Record<string, unknown> | null>

interface EventDefinition {
  source: 'trigger' | 'code'
  /** Tables an event of this type can come from. */
  tables: readonly string[]
  schemaVersion: number
  group: 'Leads' | 'Quotes' | 'Bookings' | 'Payments' | 'Trips' | 'Messages' | 'Operations' | 'Finance' | 'Approvals' | 'Tasks'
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

const messageData = z.object({
  /** The message's own id (an id, never its text). */
  message_id: id,
  channel: z.enum(['whatsapp', 'email']),
  direction: z.enum(['inbound', 'outbound']),
  /** The inbox conversation: GET /api/v1/conversations/<id>. */
  conversation_id: optId,
  client_id: optId,
}).strict()

const serviceLineData = z.object({
  service_line_id: id,
  booking_id: optId,
  supplier_id: optId,
  from: status,
  to: status,
  /** Who moved it: your team, the supplier (its link, WhatsApp or email), or a job. */
  actor: z.enum(['operator', 'supplier', 'system']).nullable(),
  channel: z.enum(['app', 'link', 'whatsapp', 'email', 'system']).nullable(),
}).strict()

const expenseData = z.object({
  expense_id: id,
  itinerary_id: optId,
  supplier_id: optId,
  service_line_id: optId,
  category: z.string().max(60).nullable(),
  status,
}).strict()

const documentData = z.object({
  document_id: id,
  /** service_order, hotel_voucher, transport_voucher, guide_assignment… */
  document_type: z.string().max(60).nullable(),
  itinerary_id: optId,
  supplier_id: optId,
  status,
}).strict()

const intentData = z.object({
  intent_id: id,
  /** quote.send, supplier.* or rate.* (lib/agents/intents.ts) */
  kind: z.string().max(40).nullable(),
  /** The quote or service line it is about. */
  target_id: optId,
  agent_id: optId,
  /** The task it is for, when the agent said (490). */
  task_id: optId,
  from: status,
  to: status,
}).strict()

const taskData = z.object({
  task_id: id,
  /** Who has it now: agent, person or seat (task.assigned); null on task.completed. */
  assignee_type: z.enum(['agent', 'person', 'seat']).nullable(),
  assigned_agent_id: optId,
  /** A team member's id (team_members), when a person has it. */
  assigned_to: optId,
  seat_id: optId,
  department_id: optId,
  linked_type: z.string().max(40).nullable(),
  linked_id: optId,
  completed_by_agent_id: optId,
  from: status,
  to: status,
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

async function buildMessage(e: QueuedEvent, read: RowReader) {
  const direction = e.event_type === 'message.received' ? 'inbound' : 'outbound'
  if (e.entity_table === 'whatsapp_messages') {
    const msg = await read('whatsapp_messages', e.entity_id, ['conversation_id'])
    const wa = str(msg?.conversation_id)
    const unified = wa ? await read('unified_conversations', wa, ['id', 'client_id'], 'whatsapp_conversation_id') : null
    // The WhatsApp thread knows the client when the inbox conversation doesn't (yet) — migration 486.
    const waConv = wa && !str(unified?.client_id) ? await read('whatsapp_conversations', wa, ['client_id']) : null
    return {
      message_id: e.entity_id, channel: 'whatsapp', direction,
      conversation_id: str(unified?.id), client_id: str(unified?.client_id) ?? str(waConv?.client_id),
    }
  }
  if (e.entity_table === 'email_messages') {
    const msg = await read('email_messages', e.entity_id, ['unified_conversation_id'])
    const conv = str(msg?.unified_conversation_id)
    const unified = conv ? await read('unified_conversations', conv, ['client_id']) : null
    return { message_id: e.entity_id, channel: 'email', direction, conversation_id: conv, client_id: str(unified?.client_id) }
  }
  throw new Error(`${e.event_type} from an unknown table: ${e.entity_table}`)
}

const ACTORS = ['operator', 'supplier', 'system']
const CHANNELS = ['app', 'link', 'whatsapp', 'email', 'system']

async function buildServiceLine(e: QueuedEvent, read: RowReader) {
  const ev = await read('service_booking_events', e.entity_id, ['service_booking_id', 'booking_id', 'actor_kind', 'channel'])
  const line = str(ev?.service_booking_id)
  const row = line ? await read('booking_supplier_status', line, ['supplier_id']) : null
  if (!line) throw new Error(`service line history ${e.entity_id} is gone`)
  const actor = str(ev?.actor_kind), channel = str(ev?.channel)
  return {
    service_line_id: line,
    booking_id: str(ev?.booking_id),
    supplier_id: str(row?.supplier_id),
    from: e.from_status,
    to: e.to_status,
    actor: actor && ACTORS.includes(actor) ? actor : null,
    channel: channel && CHANNELS.includes(channel) ? channel : null,
  }
}

async function buildExpense(e: QueuedEvent, read: RowReader) {
  const row = await read('expenses', e.entity_id, ['itinerary_id', 'supplier_id', 'booking_supplier_status_id', 'category', 'status'])
  return {
    expense_id: e.entity_id,
    itinerary_id: str(row?.itinerary_id),
    supplier_id: str(row?.supplier_id),
    service_line_id: str(row?.booking_supplier_status_id),
    category: str(row?.category),
    status: str(row?.status) ?? e.to_status,
  }
}

async function buildDocument(e: QueuedEvent, read: RowReader) {
  const row = await read('supplier_documents', e.entity_id, ['document_type', 'itinerary_id', 'supplier_id', 'status'])
  return {
    document_id: e.entity_id,
    document_type: str(row?.document_type),
    itinerary_id: str(row?.itinerary_id),
    supplier_id: str(row?.supplier_id),
    status: str(row?.status) ?? e.to_status,
  }
}

async function buildIntent(e: QueuedEvent, read: RowReader) {
  const row = await read('action_intents', e.entity_id, ['kind', 'target_id', 'agent_id', 'task_id'])
  return {
    intent_id: e.entity_id,
    kind: str(row?.kind),
    target_id: str(row?.target_id),
    agent_id: str(row?.agent_id),
    task_id: str(row?.task_id),
    from: e.from_status,
    to: e.to_status,
  }
}

const UUIDISH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function buildTask(e: QueuedEvent, read: RowReader) {
  const row = await read('tasks', e.entity_id, [
    'assigned_agent_id', 'assigned_to', 'seat_id', 'department_id', 'linked_type', 'linked_id', 'completed_by_agent_id',
  ])
  const linked = str(row?.linked_id)
  const assignee = e.event_type === 'task.assigned' && (e.to_status === 'agent' || e.to_status === 'person' || e.to_status === 'seat')
    ? e.to_status : null
  return {
    task_id: e.entity_id,
    assignee_type: assignee,
    assigned_agent_id: str(row?.assigned_agent_id),
    assigned_to: str(row?.assigned_to),
    seat_id: str(row?.seat_id),
    department_id: str(row?.department_id),
    linked_type: str(row?.linked_type),
    // linked_id is free text on old tasks; only an id passes.
    linked_id: linked && UUIDISH.test(linked) ? linked : null,
    completed_by_agent_id: str(row?.completed_by_agent_id),
    from: e.from_status,
    to: e.to_status,
  }
}

// ---------- the catalogue ----------

const QUOTE_TABLES = ['b2c_quotes', 'b2b_quotes'] as const

export const EVENT_CATALOGUE = {
  'lead.created': {
    source: 'trigger', tables: ['clients'], schemaVersion: 1, group: 'Leads', label: msg('New lead'),
    description: msg('Someone asked: a client was filed as a lead (website form, WhatsApp, email, concierge or by hand).'),
    data: leadData, build: buildLead,
  },
  'lead.converted': {
    source: 'trigger', tables: ['clients'], schemaVersion: 1, group: 'Leads', label: msg('Lead became a customer'),
    description: msg('A lead booked for the first time and is now a customer.'),
    data: leadData, build: buildLead,
  },
  'quote.created': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote created'),
    description: msg('A quote was made, in either quote book (by your team, the calculator or an AI agent).'), data: quoteData, build: buildQuote,
  },
  'quote.sent': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote sent'),
    description: msg('A quote was sent to the customer or agent.'), data: quoteData, build: buildQuote,
  },
  'quote.viewed': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote viewed'),
    description: msg('A quote was marked as viewed by the customer.'), data: quoteData, build: buildQuote,
  },
  'quote.accepted': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote accepted'),
    description: msg('A quote was accepted.'), data: quoteData, build: buildQuote,
  },
  'quote.rejected': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote rejected'),
    description: msg('A quote was rejected.'), data: quoteData, build: buildQuote,
  },
  'quote.expired': {
    source: 'trigger', tables: QUOTE_TABLES, schemaVersion: 1, group: 'Quotes', label: msg('Quote expired'),
    description: msg('A quote passed its validity date.'), data: quoteData, build: buildQuote,
  },
  'booking.created': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: msg('Booking created'),
    description: msg('A booking was made (from a quote or by hand).'), data: bookingData, build: buildBooking,
  },
  'booking.confirmed': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: msg('Booking confirmed'),
    description: msg('A booking is confirmed: the deposit was reached, or it was made confirmed.'), data: bookingData, build: buildBooking,
  },
  'booking.cancelled': {
    source: 'trigger', tables: ['bookings'], schemaVersion: 1, group: 'Bookings', label: msg('Booking cancelled'),
    description: msg('A booking was cancelled.'), data: bookingData, build: buildBooking,
  },
  'payment.recorded': {
    source: 'trigger', tables: ['payments', 'booking_payments', 'invoice_payments'], schemaVersion: 1, group: 'Payments',
    label: msg('Payment recorded'),
    description: msg('A payment was recorded in Autoura (typed in by your team — not a card payment reported by a provider).'),
    data: paymentData, build: buildPayment,
  },
  'invoice.paid': {
    source: 'trigger', tables: ['invoices'], schemaVersion: 1, group: 'Payments', label: msg('Invoice paid'),
    description: msg('An invoice is paid in full.'), data: invoiceData, build: buildInvoice,
  },
  'itinerary.viewed': {
    source: 'code', tables: ['itinerary_shares'], schemaVersion: 1, group: 'Trips', label: msg('Shared trip opened'),
    description: msg('The customer opened a shared trip link (at most once an hour per link).'),
    data: itineraryViewData, build: buildItineraryView,
  },
  'message.received': {
    source: 'trigger', tables: ['whatsapp_messages', 'email_messages'], schemaVersion: 1, group: 'Messages', label: msg('Message received'),
    description: msg('A WhatsApp or email message came in. Ids only: read the text through the API. Old mail filed by a mailbox sync is not an event.'),
    data: messageData, build: buildMessage,
  },
  'message.sent': {
    source: 'trigger', tables: ['whatsapp_messages', 'email_messages'], schemaVersion: 1, group: 'Messages', label: msg('Message sent'),
    description: msg('A WhatsApp or email message went out.'), data: messageData, build: buildMessage,
  },
  'service_line.transitioned': {
    source: 'trigger', tables: ['service_booking_events'], schemaVersion: 1, group: 'Operations', label: msg('Service line changed'),
    description: msg('A booking\'s service line changed status (requested, accepted, assigned, done, declined, expired, cancelled). A new line is null → pending.'),
    data: serviceLineData, build: buildServiceLine,
  },
  'supplier.replied': {
    source: 'trigger', tables: ['service_booking_events'], schemaVersion: 1, group: 'Operations', label: msg('Supplier replied'),
    description: msg('A supplier answered a request itself, through its link or its Autoura sign-in.'), data: serviceLineData, build: buildServiceLine,
  },
  'supplier.deadline_missed': {
    source: 'trigger', tables: ['service_booking_events'], schemaVersion: 1, group: 'Operations', label: msg('Supplier missed its deadline'),
    description: msg('A requested service line passed its reply deadline with no answer and went back to your team.'),
    data: serviceLineData, build: buildServiceLine,
  },
  'expense.created': {
    source: 'trigger', tables: ['expenses'], schemaVersion: 1, group: 'Finance', label: msg('Expense recorded'),
    description: msg('A supplier expense was recorded (no amounts in the event).'), data: expenseData, build: buildExpense,
  },
  'document.generated': {
    source: 'trigger', tables: ['supplier_documents'], schemaVersion: 1, group: 'Operations', label: msg('Supplier document made'),
    description: msg('A voucher, service order or guide assignment was made for a supplier.'), data: documentData, build: buildDocument,
  },
  'intent.proposed': {
    source: 'trigger', tables: ['action_intents'], schemaVersion: 1, group: 'Approvals', label: msg('Agent proposed an action'),
    description: msg('An AI agent proposed sending a quote or asking a supplier; it waits in Approvals.'), data: intentData, build: buildIntent,
  },
  'intent.decided': {
    source: 'trigger', tables: ['action_intents'], schemaVersion: 1, group: 'Approvals', label: msg('Proposal decided'),
    description: msg('A proposal was approved, sent, failed, rejected, expired or withdrawn (`to` says which).'), data: intentData, build: buildIntent,
  },
  'task.assigned': {
    source: 'trigger', tables: ['tasks'], schemaVersion: 1, group: 'Tasks', label: msg('Task assigned'),
    description: msg('A task was given to a person, an AI agent or a seat (`to` says which), new or moved. How an agent hears it has work.'), data: taskData, build: buildTask,
  },
  'task.completed': {
    source: 'trigger', tables: ['tasks'], schemaVersion: 1, group: 'Tasks', label: msg('Task completed'),
    description: msg('A task was marked done, by a person or an AI agent (`completed_by_agent_id`).'), data: taskData, build: buildTask,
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
