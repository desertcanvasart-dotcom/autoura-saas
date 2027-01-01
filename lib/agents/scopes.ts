// ============================================
// What an agent token may do (docs/integrations/PLAN.md, Part B)
// ============================================
// Each permission is written resource:action. `phase` says when it was built:
// 2 = the read-only API, 3 = conversations and writes (2026-12-01). Every
// write needs an Idempotency-Key, has a per-token hourly budget, is stamped
// with the agent, and is shown in its activity log.
//
// Never available to an agent, at any phase: team and roles, billing,
// Settings, integrations or webhooks, deletes, bulk operations, other agents'
// tokens, sending to customers (D6). An agent may PROPOSE a send; a person
// approves it in Approvals (docs/integrations/APPROVAL-QUEUE.md).

import { msg } from '@/lib/i18n/core'

export const AGENT_SCOPES = {
  'leads:read': { phase: 2, label: msg('Read leads'), detail: msg('List and open leads: name, stage, source, dates. No contact details.') },
  'clients:read': { phase: 2, label: msg('Read clients'), detail: msg('Client records including email, phone and WhatsApp.') },
  'quotes:read': { phase: 2, label: msg('Read quotes'), detail: msg('Quotes (B2C and B2B): status, version, selling price, validity.') },
  'bookings:read': { phase: 2, label: msg('Read bookings'), detail: msg('Bookings: dates, travellers, status, amounts paid and due.') },
  'payments:read': { phase: 2, label: msg('Read payments'), detail: msg('Recorded payments: amount, method, date, status.') },
  'rates:cost:read': { phase: 2, label: msg('See costs and margins'), detail: msg('Adds net cost, margin and cost breakdowns to quote and booking responses; with Read tours, a tour line by line at your stored rates, with suppliers. Off in every ready-made set except Finance.') },
  'events:read': { phase: 2, label: msg('Read events'), detail: msg('GET /api/v1/events: catch up on lead, quote, booking, payment and task events.') },
  'rates:read': { phase: 2, label: msg('Read tours and sell prices'), detail: msg('Your tours, their approved public prices, scheduled departures and the extras catalogue, at selling prices.') },
  'finance:read': { phase: 2, label: msg('Read finance'), detail: msg('Per-trip profit and loss and supplier payables. Includes costs and margins by nature.') },
  'tasks:read': { phase: 2, label: msg('Read its tasks'), detail: msg('Its own tasks: assigned to it, or nobody\'s task of a seat it holds. Never other people\'s.') },
  'messages:read': { phase: 3, label: msg('Read messages'), detail: msg('WhatsApp and email conversations and their messages.') },
  // Phase 3 — writes. Every write needs an Idempotency-Key and is logged; none deletes anything.
  'messages:draft': { phase: 3, label: msg('Draft replies'), detail: msg('Put a reply in the Copilot queue, marked as drafted by this agent. A person approves and sends it. After 24 hours of silence on WhatsApp, propose your approved follow-up message instead; it waits in Approvals.') },
  'leads:write': { phase: 3, label: msg('Change leads'), detail: msg('Create a lead, add a note, move a client between lead, active and inactive (never blocked).') },
  'clients:write': { phase: 3, label: msg('Edit client details'), detail: msg('Contact details and preferences. Not notes, passports, birth dates or consent.') },
  'quotes:write': { phase: 3, label: msg('Close quotes'), detail: msg('Mark a quote expired or rejected. Sending and accepting stay with people.') },
  'quotes:propose': { phase: 3, label: msg('Propose sending quotes'), detail: msg('Ask for a quote to be sent to its client or partner, by email or WhatsApp. It waits in Approvals; a person approves and the app sends it.') },
  'suppliers:propose': { phase: 3, label: msg('Propose supplier emails'), detail: msg('Ask hotels and Nile cruises on its tasks for rates, remind them and answer them; request, write to or cancel with a booked service\'s supplier. Each waits in Approvals; a person approves and the app sends it. Reads the suppliers\' answers.') },
  'quotes:create': { phase: 3, label: msg('Make draft quotes'), detail: msg('Price one of your tours with your own rates and margin, and save it as a draft quote for a person to check and send.') },
  'operations:write': { phase: 3, label: msg('Run operations'), detail: msg('Move a booking\'s service lines on (requested, accepted, done…), as an operator would.') },
  'tasks:write': { phase: 3, label: msg('Work its tasks'), detail: msg('Move its own tasks to in progress and done, add a note, tick checklist rows, attach what it produced. Never reassigns, re-dates or deletes.') },
  'payments:write': { phase: 3, label: msg('Record payments'), detail: msg('Record a payment against a booking, in its currency. A manager-level action for people too.') },

} as const satisfies Record<string, { phase: 2 | 3; label: string; detail: string }>

export type AgentScope = keyof typeof AGENT_SCOPES

/** Every permission can be granted now (Phase 3, 2026-12-01). */
export const GRANTABLE_SCOPES = Object.keys(AGENT_SCOPES) as AgentScope[]

/** The permissions that change data. */
export const WRITE_SCOPES = GRANTABLE_SCOPES.filter(s => AGENT_SCOPES[s].phase === 3 && s !== 'messages:read')

export function isAgentScope(s: unknown): s is AgentScope {
  return typeof s === 'string' && Object.prototype.hasOwnProperty.call(AGENT_SCOPES, s)
}

/** Ready-made sets offered in the create form (trimmed to what Phase 2 grants). */
export const AGENT_PRESETS = {
  customer_experience: {
    label: msg('Customer Experience'),
    detail: msg('Follows leads, quotes and conversations; adds leads and notes; drafts replies for a person to send. No costs.'),
    scopes: ['leads:read', 'clients:read', 'quotes:read', 'rates:read', 'events:read', 'messages:read', 'messages:draft', 'leads:write', 'tasks:read', 'tasks:write'],
  },
  tour_operations: {
    label: msg('Tour Operations'),
    detail: msg('Follows bookings, moves their service lines on, and proposes emails to hotels, cruises and other suppliers for a person to approve.'),
    scopes: ['bookings:read', 'events:read', 'suppliers:propose', 'operations:write', 'tasks:read', 'tasks:write'],
  },
  finance_read: {
    label: msg('Finance (read)'),
    detail: msg('Bookings, payments, trip profit and loss, payables, and costs and margins.'),
    scopes: ['bookings:read', 'payments:read', 'quotes:read', 'finance:read', 'rates:cost:read', 'events:read'],
  },
} as const satisfies Record<string, { label: string; detail: string; scopes: readonly AgentScope[] }>

export type AgentPreset = keyof typeof AGENT_PRESETS

/**
 * Clean a requested scope list: known, grantable today, no duplicates,
 * in catalogue order. Returns the problem instead when there is one.
 */
export function normaliseScopes(input: unknown): { ok: true; scopes: AgentScope[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, error: 'Choose at least one permission.' }
  const wanted = new Set<string>()
  for (const s of input) {
    if (!isAgentScope(s)) return { ok: false, error: `Unknown permission: ${String(s).slice(0, 40)}` }
    wanted.add(s)
  }
  return { ok: true, scopes: GRANTABLE_SCOPES.filter(s => wanted.has(s)) }
}
