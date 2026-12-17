// ============================================
// Sales board: what it reads
// ============================================
// Through the person's own client (row-level security).

import type { RequireAuthResult } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { toWhatsAppE164 } from '@/lib/whatsapp-tenant'
import type { CaseFacts } from './stage'
import { quietCutoff, type RecentSteps } from './quiet'

type Db = Extract<RequireAuthResult, { error: null }>['supabase']
type Scope = 'open' | 'completed' | 'closed'
type Page<T> = { data: T[]; error: { message: string } | null }

/** Every case of one kind, newest first. */
export function readCases(db: Db, tenantId: string, scope: Scope, today: string, from?: Date): Promise<Page<CaseFacts>> {
  return fetchAllPages<CaseFacts, { message: string }>((a, b) =>
    db.rpc('sales_board_cards', { p_tenant_id: tenantId, p_scope: scope, p_today: today, ...(from ? { p_from: from.toISOString() } : {}) })
      .order('opened_at', { ascending: false })
      .order('id')
      .range(a, b) as never) as Promise<Page<CaseFacts>>
}

const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }
const FILLED_DAYS = 60

/** Every case, for a report over ?range=7d|30d|90d|1y (30 days otherwise), and the day the report can start. */
export async function casesSince(db: Db, tenantId: string, clock: { now: Date; today: string }, range: string | null):
Promise<{ error: null; cases: CaseFacts[]; from: Date; since: string | null } | { error: string }> {
  const wanted = new Date(clock.now.getTime() - (RANGE_DAYS[range ?? ''] ?? 30) * 864e5)
  const [first, ...lists] = await Promise.all([
    db.from('sales_cases').select('created_at').eq('tenant_id', tenantId).order('created_at').limit(1).maybeSingle(),
    readCases(db, tenantId, 'open', clock.today),
    readCases(db, tenantId, 'completed', clock.today),
    readCases(db, tenantId, 'closed', clock.today),
  ])
  const error = first.error ?? lists.find(l => l.error)?.error
  if (error) return { error: error.message }
  // The board began with 60 days of requests. Of older ones it only has those
  // with a live quote or booking, which would make the past look too good.
  const complete = first.data ? new Date(new Date(first.data.created_at).getTime() - FILLED_DAYS * 864e5) : wanted
  const from = complete > wanted ? complete : wanted
  return { error: null, cases: lists.flatMap(l => l.data), from, since: complete > wanted ? from.toISOString() : null }
}

/** What keeps a request alive besides its own facts (lib/sales/quiet.ts). Throws when it cannot be read: a guess would offer live requests for closing. */
export async function recentSteps(db: Db, tenantId: string, now: Date): Promise<RecentSteps> {
  const since = quietCutoff(now).toISOString()
  type Row = { client_id: string | null }
  const [wrote, planned, handled] = await Promise.all([
    fetchAllPages<Row, { message: string }>((a, b) => db.from('unified_conversations').select('client_id')
      .eq('tenant_id', tenantId).not('client_id', 'is', null).gte('last_outbound_at', since).order('id').range(a, b)),
    fetchAllPages<Row, { message: string }>((a, b) => db.from('itineraries').select('client_id')
      .eq('tenant_id', tenantId).not('client_id', 'is', null).gte('updated_at', since).order('id').range(a, b)),
    fetchAllPages<{ case_id: string }, { message: string }>((a, b) => db.from('sales_case_history').select('case_id')
      .eq('tenant_id', tenantId).gte('created_at', since).order('id').range(a, b)),
  ])
  const error = wrote.error ?? planned.error ?? handled.error
  if (error) throw new Error(error.message)
  return {
    clients: new Set([...wrote.data, ...planned.data].flatMap(r => (r.client_id ? [r.client_id] : []))),
    cases: new Set(handled.data.map(r => r.case_id)),
  }
}

/** Is it on the company's own list of lost reasons? */
export async function isLostReason(db: Db, tenantId: string, key: string): Promise<boolean> {
  const { data } = await db.from('tenant_vocabularies').select('id')
    .eq('tenant_id', tenantId).eq('kind', 'lost_reason').eq('key', key).eq('is_active', true).maybeSingle()
  return Boolean(data)
}

/** An active person of the company's team? */
export async function isActiveMember(db: Db, tenantId: string, id: string): Promise<boolean> {
  const { data } = await db.from('team_members').select('id')
    .eq('id', id).eq('tenant_id', tenantId).eq('is_active', true).maybeSingle()
  return Boolean(data)
}

export interface Contact {
  /** Their email and numbers, for the board's search. */
  contact: string[]
  /** The WhatsApp number Block would block; null without one in international form. */
  blockable: string | null
}

/** How each client can be reached, by client id. Throws when it cannot be read. */
export async function contactsOf(db: Db, tenantId: string, clientIds: readonly string[]): Promise<Map<string, Contact>> {
  const ids = [...new Set(clientIds)]
  const parts = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, (i + 1) * 100))
  const read = await Promise.all(parts.map(part =>
    db.from('clients').select('id, email, phone, whatsapp').eq('tenant_id', tenantId).in('id', part)))
  const out = new Map<string, Contact>()
  for (const { data, error } of read) {
    if (error) throw new Error(error.message)
    for (const c of data ?? []) {
      out.set(c.id, {
        contact: [...new Set([c.email, c.phone, c.whatsapp].filter((v): v is string => Boolean(v)))],
        blockable: toWhatsAppE164(c.whatsapp) ?? toWhatsAppE164(c.phone),
      })
    }
  }
  return out
}
