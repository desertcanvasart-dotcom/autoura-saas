// ============================================
// What a viewer's pages may read
// ============================================
// A viewer sees the dashboard, calendar, reports and plans, and never a
// supplier cost, a margin or a passport number. Since migration 569 the
// database does not return those tables to a viewer's login at all, so the
// routes behind a viewer's pages read them with the server's key instead.
//
// That key skips every row rule. A route that uses pageReader() must itself:
//   1. filter by the company:   .eq('tenant_id', auth.tenant_id)
//   2. send a viewer only the columns listed here, never '*'.
// lib/__tests__/viewers-api.test.ts checks both.
//
// Emails, chats and notes (migration 571) are not read this way: a viewer is
// refused (messagesDenied), and the dashboard and badges send only counts.

import { createAdminClient, type RequireAuthResult } from '@/lib/supabase-server'

type SignedIn = Extract<RequireAuthResult, { error: null }>

export const isViewer = (role: string | null | undefined): boolean => role === 'viewer'

/** The caller's own connection, or for a viewer the server's (see the rules above). */
export function pageReader(auth: SignedIn): SignedIn['supabase'] {
  return isViewer(auth.role) ? createAdminClient() as unknown as SignedIn['supabase'] : auth.supabase
}

/** Only the named fields of a row: anything added to the table later stays out. */
export function only<T extends object, K extends string>(row: T, fields: readonly K[]): Partial<Record<K, unknown>> {
  const out: Partial<Record<K, unknown>> = {}
  for (const f of fields) if (f in row) out[f] = (row as Record<string, unknown>)[f]
  return out
}

/** A trip as the calendar and trip pickers show it. total_cost is what the client pays. */
export const VIEWER_TRIP_FIELDS = [
  'id', 'itinerary_code', 'trip_name', 'client_id', 'client_name', 'status', 'payment_status',
  'start_date', 'end_date', 'total_days', 'num_adults', 'num_children', 'num_infants', 'num_travelers',
  'destinations', 'currency', 'total_cost', 'effective_total', 'assigned_guide_id', 'assigned_vehicle_id',
  'assigned_to', 'cancelled_at', 'created_at', 'updated_at',
] as const

/** Who or what is on a trip, without what it costs. */
export const VIEWER_RESOURCE_FIELDS = [
  'id', 'itinerary_id', 'itinerary_day_id', 'resource_type', 'resource_id', 'resource_name',
  'start_date', 'end_date', 'quantity', 'status', 'created_at', 'updated_at',
] as const

/** A guide's name and how to reach them; no rates, commission or bank details. */
export const VIEWER_GUIDE_FIELDS = [
  'id', 'name', 'company_name', 'phone', 'email', 'whatsapp', 'contact_phone', 'city', 'cities',
  'languages', 'specialties', 'works_all_cities', 'status', 'is_active', 'active_bookings', 'upcoming_bookings',
] as const

/** The company as every page needs it: name, look, currency, dates. No margins. */
export const VIEWER_COMPANY_FIELDS = [
  'id', 'company_name', 'contact_email', 'company_phone', 'company_website', 'tagline', 'logo_url',
  'primary_color', 'secondary_color', 'default_currency', 'default_quote_currency', 'currencies_in_use',
  'operating_country', 'timezone', 'locale', 'date_format', 'sales_board_enabled', 'created_at', 'updated_at',
] as const

/** A booking without the team's notes on it, on its trip or its customer. */
export function withoutNotes<T extends object>(row: T): T {
  const rest = { ...row } as Record<string, unknown>
  for (const f of ['internal_notes', 'notes']) delete rest[f]
  for (const f of ['itineraries', 'clients']) if (rest[f] && typeof rest[f] === 'object' && !Array.isArray(rest[f])) rest[f] = withoutNotes(rest[f] as object)
  return rest as T
}

/** A traveller without their passport. */
export function withoutPassport<T extends object>(person: T): Omit<T, 'passport_number' | 'passport_expiry' | 'passport_issuing_country'> {
  const rest = { ...person } as Record<string, unknown>
  for (const f of ['passport_number', 'passport_expiry', 'passport_issuing_country']) delete rest[f]
  return rest as Omit<T, 'passport_number' | 'passport_expiry' | 'passport_issuing_country'>
}
