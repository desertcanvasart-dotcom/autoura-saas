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
