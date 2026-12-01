// ============================================
// What an agent token may do (docs/integrations/PLAN.md, Part B)
// ============================================
// Each permission is written resource:action. Phase 2 is read-only: only the
// scopes with `phase: 2` can be put on a token today. The write scopes are
// listed so the vocabulary is settled, but a token asking for one is refused
// until Phase 3 builds them.
//
// Never available to an agent, at any phase: team and roles, billing,
// Settings, integrations or webhooks, deletes, bulk operations, other agents'
// tokens, sending to customers (D6).

export const AGENT_SCOPES = {
  'leads:read': { phase: 2, label: 'Read leads', detail: 'List and open leads: name, stage, source, dates. No contact details.' },
  'clients:read': { phase: 2, label: 'Read clients', detail: 'Client records including email, phone and WhatsApp.' },
  'quotes:read': { phase: 2, label: 'Read quotes', detail: 'Quotes (B2C and B2B): status, version, selling price, validity.' },
  'bookings:read': { phase: 2, label: 'Read bookings', detail: 'Bookings: dates, travellers, status, amounts paid and due.' },
  'payments:read': { phase: 2, label: 'Read payments', detail: 'Recorded payments: amount, method, date, status.' },
  'rates:cost:read': { phase: 2, label: 'See costs and margins', detail: 'Adds net cost, margin and cost breakdowns to quote and booking responses. Off in every ready-made set except Finance.' },
  'events:read': { phase: 2, label: 'Read events', detail: 'GET /api/v1/events: catch up on lead, quote, booking and payment events.' },
  'rates:read': { phase: 2, label: 'Read tours and sell prices', detail: 'Your tours, their approved public prices, scheduled departures and the extras catalogue, at selling prices.' },
  'finance:read': { phase: 2, label: 'Read finance', detail: 'Per-trip profit and loss and supplier payables. Includes costs and margins by nature.' },
  // Phase 3 — not grantable yet
  'leads:write': { phase: 3, label: 'Change leads', detail: 'Create a lead, add a note, change stage.' },
  'clients:write': { phase: 3, label: 'Change clients', detail: 'Edit client records.' },
  'quotes:write': { phase: 3, label: 'Change quotes', detail: 'Create a draft quote; mark sent, expired or rejected.' },
  'operations:write': { phase: 3, label: 'Run operations', detail: 'Move a service line on; assign a resource.' },
  'payments:write': { phase: 3, label: 'Record payments', detail: 'Record a payment.' },
  'messages:read': { phase: 3, label: 'Read messages', detail: 'WhatsApp and email conversations.' },
  'messages:draft': { phase: 3, label: 'Draft replies', detail: 'Put a reply in the Copilot queue for a person to send.' },

} as const satisfies Record<string, { phase: 2 | 3; label: string; detail: string }>

export type AgentScope = keyof typeof AGENT_SCOPES

export const GRANTABLE_SCOPES = (Object.keys(AGENT_SCOPES) as AgentScope[]).filter(s => AGENT_SCOPES[s].phase === 2)

export function isAgentScope(s: unknown): s is AgentScope {
  return typeof s === 'string' && Object.prototype.hasOwnProperty.call(AGENT_SCOPES, s)
}

/** Ready-made sets offered in the create form (trimmed to what Phase 2 grants). */
export const AGENT_PRESETS = {
  customer_experience: {
    label: 'Customer Experience',
    detail: 'Follows leads and quotes. No contact details beyond clients, no costs.',
    scopes: ['leads:read', 'clients:read', 'quotes:read', 'rates:read', 'events:read'],
  },
  tour_operations: {
    label: 'Tour Operations',
    detail: 'Follows bookings as they are made, confirmed and cancelled.',
    scopes: ['bookings:read', 'events:read'],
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
    if (AGENT_SCOPES[s].phase !== 2) return { ok: false, error: `${s} isn't available yet.` }
    wanted.add(s)
  }
  return { ok: true, scopes: GRANTABLE_SCOPES.filter(s => wanted.has(s)) }
}
