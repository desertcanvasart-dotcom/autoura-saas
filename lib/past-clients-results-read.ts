// ============================================
// What the past-client results are counted from
// ============================================
// Every read names the company. Throws when one fails: a missing answer would
// look like a client who never wrote back.

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import type { WrittenTo } from './past-clients-results'

type Admin = ReturnType<typeof createAdminClient>
type Page<T> = Promise<{ data: T[]; error: { message: string } | null }>

const chunks = <T,>(list: readonly T[]): T[][] => Array.from({ length: Math.ceil(list.length / 100) }, (_, i) => list.slice(i * 100, (i + 1) * 100))

async function all<T>(what: string, page: (from: number, to: number) => unknown): Promise<T[]> {
  const { data, error } = await (fetchAllPages<T, { message: string }>(page as never) as Page<T>)
  if (error) throw new Error(`past-client results: could not read ${what}: ${error.message}`)
  return data
}

export async function readWrittenTo(admin: Admin, tenantId: string, from: Date): Promise<WrittenTo[]> {
  const clients = await all<{ id: string; past_client_written_at: string; do_not_contact_at: string | null }>('clients', (a, b) =>
    admin.from('clients').select('id, past_client_written_at, do_not_contact_at').eq('tenant_id', tenantId)
      .gte('past_client_written_at', from.toISOString()).order('id').range(a, b))
  if (!clients.length) return []

  const since = from.toISOString()
  const times = new Map<string, { agent: number[]; wrote: number[]; requests: number[]; bookings: number[] }>()
  const of = (id: string | undefined) => {
    if (!id) return null
    if (!times.has(id)) times.set(id, { agent: [], wrote: [], requests: [], bookings: [] })
    return times.get(id)!
  }
  const at = (s: string | null | undefined) => Date.parse(s ?? '')

  for (const ids of chunks(clients.map(c => c.id))) {
    const [talks, intents, cases, bookings] = await Promise.all([
      all<{ id: string; client_id: string; whatsapp_conversation_id: string | null }>('conversations', (a, b) =>
        admin.from('unified_conversations').select('id, client_id, whatsapp_conversation_id').eq('tenant_id', tenantId).in('client_id', ids).order('id').range(a, b)),
      all<{ target_id: string; executed_at: string | null }>('approved emails', (a, b) =>
        admin.from('action_intents').select('target_id, executed_at').eq('tenant_id', tenantId).eq('kind', 'client.past_trip').eq('status', 'executed')
          .in('target_id', ids).gte('executed_at', since).order('id').range(a, b)),
      all<{ client_id: string; opened_at: string }>('requests', (a, b) =>
        admin.from('sales_cases').select('client_id, opened_at').eq('tenant_id', tenantId).in('client_id', ids).gte('opened_at', since).order('id').range(a, b)),
      all<{ client_id: string; created_at: string }>('bookings', (a, b) =>
        admin.from('bookings').select('client_id, created_at').eq('tenant_id', tenantId).in('client_id', ids).neq('status', 'cancelled')
          .gte('created_at', since).order('id').range(a, b)),
    ])
    for (const i of intents) if (i.executed_at) of(i.target_id)!.agent.push(at(i.executed_at))
    for (const c of cases) of(c.client_id)!.requests.push(at(c.opened_at))
    for (const b of bookings) of(b.client_id)!.bookings.push(at(b.created_at))

    const clientOf = new Map<string, string>()
    for (const t of talks) { clientOf.set(t.id, t.client_id); if (t.whatsapp_conversation_id) clientOf.set(t.whatsapp_conversation_id, t.client_id) }
    for (const conv of chunks([...clientOf.keys()])) {
      const [wa, mail] = await Promise.all([
        all<{ conversation: string; created_at: string | null }>('WhatsApp messages', (a, b) =>
          admin.from('whatsapp_messages').select('conversation:conversation_id, created_at').eq('tenant_id', tenantId).eq('direction', 'inbound')
            .in('conversation_id', conv).gte('created_at', since).order('id').range(a, b)),
        all<{ conversation: string; sent_at: string | null }>('emails', (a, b) =>
          admin.from('email_messages').select('conversation:unified_conversation_id, sent_at').eq('tenant_id', tenantId).eq('direction', 'inbound')
            .in('unified_conversation_id', conv).gte('sent_at', since).order('id').range(a, b)),
      ])
      for (const m of wa) of(clientOf.get(m.conversation))?.wrote.push(at(m.created_at))
      for (const m of mail) of(clientOf.get(m.conversation))?.wrote.push(at(m.sent_at))
    }
  }

  const ok = (xs: number[]) => xs.filter(Number.isFinite)
  return clients.map(c => {
    const t = of(c.id)!
    return {
      clientId: c.id, writtenAt: at(c.past_client_written_at), agentSent: ok(t.agent), theyWrote: ok(t.wrote),
      requests: ok(t.requests), bookings: ok(t.bookings), stoppedAt: c.do_not_contact_at ? at(c.do_not_contact_at) : null,
    }
  })
}
