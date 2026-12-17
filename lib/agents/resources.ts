// ============================================
// What /api/v1 returns, field by field
// ============================================
// Row-level security decides WHICH rows an agent sees (its own company's).
// This file decides which COLUMNS: every response is built from these
// allowlists, never `select *`. Cost and margin columns are only added when
// the token has rates:cost:read. Passport numbers, dates of birth, internal
// notes and bank details are never returned.
//
// Column names here are literals and the only thing interpolated into SQL;
// lib/__tests__/agent-seats.test.ts checks each against the generated types.

import type { AgentScope } from './scopes'

export interface V1Resource {
  /** Path segment under /api/v1. */
  name: string
  table: string
  scope: AgentScope
  columns: readonly string[]
  costColumns?: readonly string[]
  /** Extra columns only with this scope (contact details on a lead). */
  extra?: { scope: AgentScope; columns: readonly string[] }
  /** A fixed WHERE fragment (no parameters). */
  where?: string
  /** Computed output fields: name → SQL expression. */
  computed?: Record<string, string>
  /** Filters an agent may pass as ?name=value (exact match on a column). */
  filters?: readonly string[]
}

// A lead is a client whose stage is 'lead' — lib/client-stage.ts
// normalizeClientStage: anything not active / inactive / blocked.
const STAGE = `CASE lower(coalesce(status, '')) WHEN 'active' THEN 'customer' WHEN 'inactive' THEN 'inactive' WHEN 'blocked' THEN 'blocked' WHEN 'blacklisted' THEN 'blocked' ELSE 'lead' END`
const IS_LEAD = `lower(coalesce(status, '')) NOT IN ('active', 'inactive', 'blocked', 'blacklisted')`

const PERSON = [
  'id', 'client_code', 'full_name', 'first_name', 'last_name', 'client_type', 'lead_source', 'client_source',
  'source', 'nationality', 'preferred_language', 'vip_status', 'tags', 'created_at', 'updated_at', 'last_contacted_at',
] as const
const CONTACT = [
  'email', 'phone', 'whatsapp', 'alternative_phone', 'preferred_contact_method', 'best_time_to_contact',
  'timezone', 'city', 'country', 'company_name', 'is_travel_agent',
] as const

export const V1_RESOURCES = {
  leads: {
    name: 'leads', table: 'clients', scope: 'leads:read',
    columns: PERSON,
    extra: { scope: 'clients:read', columns: CONTACT },
    where: IS_LEAD,
    computed: { stage: STAGE },
    filters: ['lead_source'],
  },
  clients: {
    name: 'clients', table: 'clients', scope: 'clients:read',
    columns: [...PERSON, ...CONTACT, 'total_bookings_count', 'currency_preference', 'marketing_consent'],
    computed: { stage: STAGE },
    filters: ['lead_source'],
  },
  'quotes-b2c': {
    name: 'quotes', table: 'b2c_quotes', scope: 'quotes:read',
    columns: [
      'id', 'quote_number', 'client_id', 'itinerary_id', 'num_travelers', 'tier', 'currency', 'selling_price',
      'price_per_person', 'child_prices', 'sale', 'status', 'valid_until', 'sent_via', 'sent_at', 'viewed_at', 'version', 'season_name',
      'agent_id', 'agent_name',
      'created_at', 'updated_at',
    ],
    costColumns: ['total_cost', 'margin_percent', 'season_percent', 'season_premium', 'cost_breakdown'],
    computed: { quote_type: `'b2c'` },
    filters: ['status', 'client_id', 'itinerary_id'],
  },
  'quotes-b2b': {
    name: 'quotes', table: 'b2b_quotes', scope: 'quotes:read',
    columns: [
      'id', 'quote_number', 'partner_id', 'itinerary_id', 'trip_name', 'tier', 'currency', 'status', 'valid_from',
      'valid_until', 'season', 'version', 'travel_date', 'num_adults', 'num_children', 'selling_price',
      'price_per_person', 'source', 'agent_id', 'agent_name', 'created_at', 'updated_at',
    ],
    costColumns: [
      'total_cost', 'margin_percent', 'margin_amount', 'pricing_table', 'tour_leader_cost', 'ppd_accommodation',
      'ppd_cruise', 'single_supplement', 'fixed_transport', 'fixed_guide', 'fixed_other', 'pp_entrance_fees',
      'pp_meals', 'pp_tips', 'pp_domestic_flights',
    ],
    computed: { quote_type: `'b2b'` },
    filters: ['status', 'partner_id', 'itinerary_id'],
  },
  bookings: {
    name: 'bookings', table: 'bookings', scope: 'bookings:read',
    columns: [
      'id', 'booking_number', 'quote_id', 'quote_type', 'client_id', 'partner_id', 'itinerary_id', 'trip_name',
      'booking_date', 'start_date', 'end_date', 'total_days', 'num_travelers', 'total_amount', 'currency',
      'deposit_amount', 'deposit_percent', 'total_paid', 'balance_due', 'status', 'confirmation_date',
      'payment_deadline', 'full_payment_date', 'cancellation_date', 'created_at', 'updated_at',
    ],
    costColumns: ['base_total_cost'],
    filters: ['status', 'client_id', 'quote_id', 'itinerary_id'],
  },
  'payments-itinerary': {
    name: 'payments', table: 'payments', scope: 'payments:read',
    columns: [
      'id', 'itinerary_id', 'client_id', 'amount', 'currency', 'payment_method', 'payment_type', 'payment_date',
      'due_date', 'status', 'created_at', 'updated_at',
    ],
    computed: { payment_kind: `'itinerary'` },
    filters: ['status', 'client_id', 'itinerary_id'],
  },
  'payments-booking': {
    name: 'payments', table: 'booking_payments', scope: 'payments:read',
    columns: [
      'id', 'booking_id', 'payment_number', 'amount', 'currency', 'payment_method', 'payment_type', 'payment_date',
      'due_date', 'cleared_date', 'refund_date', 'status', 'created_at', 'updated_at',
    ],
    computed: { payment_kind: `'booking'` },
    filters: ['status', 'booking_id'],
  },
  'payments-invoice': {
    name: 'payments', table: 'invoice_payments', scope: 'payments:read',
    columns: ['id', 'invoice_id', 'amount', 'currency', 'payment_method', 'payment_date', 'created_at'],
    computed: { payment_kind: `'invoice'` },
    filters: ['invoice_id'],
  },
  // ---------- messages:read ----------
  conversations: {
    name: 'conversations', table: 'unified_conversations', scope: 'messages:read',
    columns: [
      'id', 'client_id', 'contact_name', 'contact_email', 'contact_phone', 'whatsapp_conversation_id', 'total_messages',
      'unread_messages', 'last_message_at', 'last_message_preview', 'last_message_channel', 'status',
      'last_inbound_at', 'last_outbound_at', 'awaiting_reply_since', 'created_at', 'updated_at',
    ],
    filters: ['status', 'client_id'],
  },
  // ---------- bookings:read: a booking's service lines ----------
  'booking-services': {
    name: 'bookings/<id>/services', table: 'booking_supplier_status', scope: 'bookings:read',
    columns: [
      'id', 'booking_id', 'supplier_type', 'supplier_name', 'service_description', 'service_date', 'service_time',
      'pickup_location', 'dropoff_location', 'pax', 'status', 'confirmation_number', 'resource_kind', 'reply_deadline',
      'requested_at', 'assigned_at', 'confirmed_at', 'created_at', 'updated_at',
    ],
    costColumns: ['quoted_cost', 'confirmed_cost', 'cost_currency'],
    filters: ['booking_id', 'status'],
  },
  // ---------- rates:read — what the company sells, at sell prices ----------
  'rates-tours': {
    name: 'rates/tours', table: 'tour_templates', scope: 'rates:read',
    columns: [
      'id', 'template_code', 'template_name', 'short_description', 'tour_type', 'tour_theme', 'duration_days',
      'duration_nights', 'duration_hours', 'cities_covered', 'highlights', 'inclusions', 'exclusions', 'meals_included',
      'departure_days', 'guide_languages', 'meeting_point', 'pickup_required', 'physical_level', 'is_active',
      'created_at', 'updated_at',
    ],
    // The approved public price(s) from the company's website, if any.
    computed: {
      public_rate: `(select coalesce(p.public_rates, case when p.public_rate is null then null else jsonb_build_array(p.public_rate) end) from public.publish_pages p where p.tour_template_id = tour_templates.id and p.kind = 'tour' and p.tenant_id = tour_templates.tenant_id and p.public_rate_approved_at is not null order by p.updated_at desc limit 1)`,
      // What POST /api/v1/quotes prices: one of these ids (migration 484 era).
      variations: `(select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'variation_name', v.variation_name, 'tier', v.tier, 'group_type', v.group_type, 'min_pax', v.min_pax, 'max_pax', v.max_pax) order by v.min_pax nulls first, v.variation_name), '[]'::jsonb) from public.tour_variations v where v.template_id = tour_templates.id and v.tenant_id = tour_templates.tenant_id and v.is_active is not false)`,
      public_rate_approved_at: `(select p.public_rate_approved_at from public.publish_pages p where p.tour_template_id = tour_templates.id and p.kind = 'tour' and p.tenant_id = tour_templates.tenant_id and p.public_rate_approved_at is not null order by p.updated_at desc limit 1)`,
    },
    filters: ['tour_type', 'is_active'],
  },
  'rates-departures': {
    name: 'rates/departures', table: 'tour_departures', scope: 'rates:read',
    columns: [
      'id', 'template_id', 'variation_id', 'tour_name', 'tour_code', 'duration_days', 'start_date', 'end_date',
      'min_pax', 'max_pax', 'booked_pax', 'status', 'is_guaranteed', 'cutoff_days', 'price_per_person', 'currency',
      'public_notes', 'created_at', 'updated_at',
    ],
    filters: ['template_id', 'status'],
  },
  'rates-extras': {
    name: 'rates/extras', table: 'extras_catalogue', scope: 'rates:read',
    columns: ['id', 'name', 'description', 'category', 'unit', 'selling_price', 'is_active', 'created_at', 'updated_at'],
    costColumns: ['supplier_cost'],
    filters: ['category', 'is_active'],
  },
  // An agent's own tasks (migration 490): row security returns only tasks
  // assigned to it, or nobody's tasks of a seat it holds.
  tasks: {
    name: 'tasks', table: 'tasks', scope: 'tasks:read',
    columns: [
      'id', 'title', 'description', 'status', 'priority', 'due_date', 'linked_type', 'linked_id',
      'service_type', 'department_id', 'seat_id', 'assigned_agent_id', 'checklist', 'deliverables',
      'completed_at', 'completed_by_agent_id', 'created_at', 'updated_at',
    ],
    where: 'coalesce(archived, false) = false',
    filters: ['status', 'linked_type', 'linked_id', 'seat_id'],
  },
} as const satisfies Record<string, V1Resource>

export type V1ResourceKey = keyof typeof V1_RESOURCES

/** The SELECT list for one resource under the token's scopes. */
export function selectList(r: V1Resource, scopes: readonly string[]): string {
  const cols: string[] = [...r.columns]
  if (r.extra && scopes.includes(r.extra.scope)) cols.push(...r.extra.columns)
  if (r.costColumns && scopes.includes('rates:cost:read')) cols.push(...r.costColumns)
  const parts = cols.map(c => quoteIdent(c))
  for (const [name, expr] of Object.entries(r.computed ?? {})) parts.push(`${expr} AS ${quoteIdent(name)}`)
  return parts.join(', ')
}

function quoteIdent(c: string): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(c)) throw new Error(`bad column ${c}`)
  return `"${c}"`
}

export const MAX_PAGE = 100
export const DEFAULT_PAGE = 25

/** Keyset cursor over (created_at, id), newest first. */
export function encodeCursor(row: { created_at?: unknown; id?: unknown }): string | null {
  if (!row.created_at || !row.id) return null
  const at = row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  return Buffer.from(`${at}|${row.id}`, 'utf8').toString('base64url')
}

export function decodeCursor(c: string | null): { at: string; id: string } | null {
  if (!c) return null
  try {
    const [at, id] = Buffer.from(c, 'base64url').toString('utf8').split('|')
    if (!at || !id || Number.isNaN(Date.parse(at)) || !/^[0-9a-f-]{36}$/i.test(id)) return null
    return { at, id }
  } catch {
    return null
  }
}
