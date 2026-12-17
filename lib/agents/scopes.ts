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

export const AGENT_SCOPES = {
  'leads:read': { phase: 2, label: 'Read leads', detail: 'List and open leads: name, stage, source, dates. No contact details.' },
  'clients:read': { phase: 2, label: 'Read clients', detail: 'Client records including email, phone and WhatsApp.' },
  'quotes:read': { phase: 2, label: 'Read quotes', detail: 'Quotes (B2C and B2B): status, version, selling price, validity.' },
  'bookings:read': { phase: 2, label: 'Read bookings', detail: 'Bookings: dates, travellers, status, amounts paid and due.' },
  'payments:read': { phase: 2, label: 'Read payments', detail: 'Recorded payments: amount, method, date, status.' },
  'rates:cost:read': { phase: 2, label: 'See costs and margins', detail: 'Adds net cost, margin and cost breakdowns to quote and booking responses; with Read tours, a tour line by line at your stored rates, with suppliers. Off in every ready-made set except Finance.' },
  'events:read': { phase: 2, label: 'Read events', detail: 'GET /api/v1/events: catch up on lead, quote, booking, payment and task events.' },
  'rates:read': { phase: 2, label: 'Read tours and sell prices', detail: 'Your tours, their approved public prices, scheduled departures and the extras catalogue, at selling prices.' },
  'finance:read': { phase: 2, label: 'Read finance', detail: 'Per-trip profit and loss and supplier payables. Includes costs and margins by nature.' },
  'tasks:read': { phase: 2, label: 'Read its tasks', detail: 'Its own tasks: assigned to it, or nobody\'s task of a seat it holds. Never other people\'s.' },
  'messages:read': { phase: 3, label: 'Read messages', detail: 'WhatsApp and email conversations and their messages.' },
  // Phase 3 — writes. Every write needs an Idempotency-Key and is logged; none deletes anything.
  'messages:draft': { phase: 3, label: 'Draft replies', detail: 'Put a reply in the Copilot queue, marked as drafted by this agent. A person approves and sends it. After 24 hours of silence on WhatsApp, propose your approved follow-up message instead; it waits in Approvals.' },
  'leads:write': { phase: 3, label: 'Change leads', detail: 'Create a lead, add a note, move a client between lead, active and inactive (never blocked).' },
  'clients:write': { phase: 3, label: 'Edit client details', detail: 'Contact details and preferences. Not notes, passports, birth dates or consent.' },
  'quotes:write': { phase: 3, label: 'Close quotes', detail: 'Mark a quote expired or rejected. Sending and accepting stay with people.' },
  'quotes:propose': { phase: 3, label: 'Propose sending quotes', detail: 'Ask for a quote to be sent to its client or partner, by email or WhatsApp. It waits in Approvals; a person approves and the app sends it.' },
  'suppliers:propose': { phase: 3, label: 'Propose supplier emails', detail: 'Ask hotels and Nile cruises on its tasks for rates, remind them and answer them; request, write to or cancel with a booked service\'s supplier. Each waits in Approvals; a person approves and the app sends it. Reads the suppliers\' answers.' },
  'quotes:create': { phase: 3, label: 'Make draft quotes', detail: 'Price one of your tours with your own rates and margin, and save it as a draft quote for a person to check and send.' },
  'operations:write': { phase: 3, label: 'Run operations', detail: 'Move a booking\'s service lines on (requested, accepted, done…), as an operator would.' },
  'tasks:write': { phase: 3, label: 'Work its tasks', detail: 'Move its own tasks to in progress and done, add a note, tick checklist rows, attach what it produced. Never reassigns, re-dates or deletes.' },
  'payments:write': { phase: 3, label: 'Record payments', detail: 'Record a payment against a booking, in its currency. A manager-level action for people too.' },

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
    label: 'Customer Experience',
    detail: 'Follows leads, quotes and conversations; adds leads and notes; drafts replies for a person to send. No costs.',
    scopes: ['leads:read', 'clients:read', 'quotes:read', 'rates:read', 'events:read', 'messages:read', 'messages:draft', 'leads:write', 'tasks:read', 'tasks:write'],
  },
  tour_operations: {
    label: 'Tour Operations',
    detail: 'Follows bookings, moves their service lines on, and proposes emails to hotels, cruises and other suppliers for a person to approve.',
    scopes: ['bookings:read', 'events:read', 'suppliers:propose', 'operations:write', 'tasks:read', 'tasks:write'],
  },
  finance_read: {
    label: 'Finance (read)',
    detail: 'Bookings, payments, trip profit and loss, payables, and costs and margins.',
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
