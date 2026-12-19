// ============================================
// PAST CLIENTS — reading the facts (server)
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md, stage A. Reads only the clients who could
// be on the list (a booking, a lost or open enquiry card, or a trip date from
// the upload), then lib/past-clients decides.

import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { findBlocked } from '@/lib/whatsapp-blocked'
import { pastClientList, type PastClient, type PastClientFacts } from './past-clients'

const CHUNK = 200
const chunks = <T,>(xs: T[]) => Array.from({ length: Math.ceil(xs.length / CHUNK) }, (_, i) => xs.slice(i * CHUNK, i * CHUNK + CHUNK))

function must<T>(what: string, r: { data: T[] | null; error: unknown }): T[] {
  if (r.error) throw new Error(`Could not read ${what}: ${(r.error as { message?: string }).message ?? 'unknown error'}`)
  return r.data ?? []
}

/** One client's place on the list (or null), read fresh: for a task or a proposal about them. */
export async function loadPastClient(db: SupabaseClient, tenantId: string, clientId: string, today: string): Promise<PastClient | null> {
  return (await loadPastClients(db, tenantId, today, [clientId]))[0] ?? null
}

export async function loadPastClients(db: SupabaseClient, tenantId: string, today: string, only?: string[]): Promise<PastClient[]> {
  if (only) return pastClientList(await factsFor(db, tenantId, only), today)
  const [bk, cs, up] = await Promise.all([
    fetchAllPages<{ client_id: string | null }>((a, b) => db.from('bookings').select('client_id').eq('tenant_id', tenantId).not('client_id', 'is', null).range(a, b)),
    fetchAllPages<{ client_id: string | null }>((a, b) => db.from('sales_cases').select('client_id').eq('tenant_id', tenantId).eq('closed_as', 'lost').not('client_id', 'is', null).range(a, b)),
    fetchAllPages<{ id: string }>((a, b) => db.from('clients').select('id').eq('tenant_id', tenantId).not('last_trip_ended_on', 'is', null).range(a, b)),
  ])
  const ids = [...new Set([
    ...must('bookings', bk).map(r => r.client_id as string),
    ...must('enquiries', cs).map(r => r.client_id as string),
    ...must('clients', up).map(r => r.id),
  ])]
  if (!ids.length) return []
  return pastClientList(await factsFor(db, tenantId, ids), today)
}

async function factsFor(db: SupabaseClient, tenantId: string, ids: string[]): Promise<PastClientFacts[]> {
  const clients: Array<Record<string, unknown>> = []
  const bookings: Array<{ client_id: string; end_date: string | null; status: string | null }> = []
  const cases: Array<{ client_id: string; closed_as: string | null; closed_at: string | null; lost_reason: string | null }> = []
  for (const part of chunks(ids)) {
    const [c, b, k] = await Promise.all([
      db.from('clients').select('id, full_name, first_name, last_name, email, phone, whatsapp, preferred_language, language, status, client_type, is_travel_agent, do_not_contact, past_client_written_at, last_trip_ended_on, last_trip_note').eq('tenant_id', tenantId).in('id', part),
      db.from('bookings').select('client_id, end_date, status').eq('tenant_id', tenantId).in('client_id', part),
      db.from('sales_cases').select('client_id, closed_as, closed_at, lost_reason').eq('tenant_id', tenantId).in('client_id', part),
    ])
    clients.push(...must('clients', c as { data: Array<Record<string, unknown>> | null; error: unknown }))
    bookings.push(...must('bookings', b as { data: typeof bookings | null; error: unknown }))
    cases.push(...must('enquiries', k as { data: typeof cases | null; error: unknown }))
  }
  const blocked = must('blocked numbers', await db.from('whatsapp_blocked_numbers').select('phone_number').eq('tenant_id', tenantId))

  const facts: PastClientFacts[] = clients.map(c => {
    const id = c.id as string
    const s = (k: string) => ((c[k] as string | null) ?? null)
    return {
      id,
      name: s('full_name') || [s('first_name'), s('last_name')].filter(Boolean).join(' ') || 'No name',
      email: s('email'), phone: s('phone') || s('whatsapp'),
      language: s('preferred_language') || s('language'),
      status: s('status'), client_type: s('client_type'),
      is_travel_agent: (c.is_travel_agent as boolean | null) ?? null,
      do_not_contact: c.do_not_contact === true,
      past_client_written_at: s('past_client_written_at'),
      last_trip_ended_on: s('last_trip_ended_on'), last_trip_note: s('last_trip_note'),
      bookings: bookings.filter(b => b.client_id === id),
      cases: cases.filter(k => k.client_id === id),
      blocked: [s('phone'), s('whatsapp')].some(p => !!p && !!findBlocked(blocked as Array<{ phone_number: string }>, p)),
    }
  })
  return facts
}

/** Today in Cairo, as the company's day. */
export const cairoToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
