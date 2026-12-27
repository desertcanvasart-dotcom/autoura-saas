// ============================================
// The messages behind the follow-up report
// ============================================
// Every read names the company. Throws when one fails: missing messages look
// like customers nobody wrote to.

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { sentSteps } from '@/lib/enquiries/step'
import type { CaseFacts } from './stage'
import type { Talked } from './follow-ups'

type Admin = ReturnType<typeof createAdminClient>
type Page<T> = Promise<{ data: T[]; error: { message: string } | null }>
interface Message { conversation: string; direction: string; sent_at: string | null; created_at: string | null; status?: string | null }

const NOT_DELIVERED = ['failed', 'undelivered']
const chunks = <T,>(list: readonly T[]): T[][] => Array.from({ length: Math.ceil(list.length / 100) }, (_, i) => list.slice(i * 100, (i + 1) * 100))

async function all<T>(what: string, page: (from: number, to: number) => unknown): Promise<T[]> {
  const { data, error } = await (fetchAllPages<T, { message: string }>(page as never) as Page<T>)
  if (error) throw new Error(`follow-up report: could not read ${what}: ${error.message}`)
  return data
}

export async function readTalks(admin: Admin, tenantId: string, cases: readonly CaseFacts[]): Promise<Talked[]> {
  if (!cases.length) return []
  const since = cases.reduce((a, c) => (c.opened_at < a ? c.opened_at : a), cases[0].opened_at)
  const clients = [...new Set(cases.map(c => c.client_id))]
  const clientOf = new Map<string, string>()
  const events = new Map<string, Array<{ at: number; us: boolean }>>()
  const agent = new Map<string, number[]>()
  const push = <V,>(m: Map<string, V[]>, key: string | undefined, v: V) => { if (key) m.set(key, [...(m.get(key) ?? []), v]) }

  for (const ids of chunks(clients)) {
    const talks = await all<{ id: string; client_id: string; whatsapp_conversation_id: string | null }>('conversations', (a, b) =>
      admin.from('unified_conversations').select('id, client_id, whatsapp_conversation_id').eq('tenant_id', tenantId).in('client_id', ids).order('id').range(a, b))
    for (const t of talks) { clientOf.set(t.id, t.client_id); if (t.whatsapp_conversation_id) clientOf.set(t.whatsapp_conversation_id, t.client_id) }
  }
  const mail = [...new Set([...clientOf.keys()])]
  for (const ids of chunks(mail)) {
    const [wa, emails, web, proposed] = await Promise.all([
      all<Message>('WhatsApp messages', (a, b) => admin.from('whatsapp_messages').select('conversation:conversation_id, direction, sent_at, created_at, status')
        .eq('tenant_id', tenantId).in('conversation_id', ids).gte('created_at', since).order('id').range(a, b)),
      all<Message>('emails', (a, b) => admin.from('email_messages').select('conversation:unified_conversation_id, direction, sent_at, created_at')
        .eq('tenant_id', tenantId).in('unified_conversation_id', ids).gte('sent_at', since).order('id').range(a, b)),
      // The website chat, without what the AI said there.
      all<{ direction: string; created_at: string; chat: { unified_conversation_id: string } }>('website chats', (a, b) => admin.from('website_chat_messages')
        .select('direction, created_at, chat:website_chats!inner(unified_conversation_id)').eq('tenant_id', tenantId).neq('author', 'ai')
        .in('chat.unified_conversation_id', ids).gte('created_at', since).order('id').range(a, b)),
      all<{ target_id: string; executed_at: string | null }>('approved follow-ups', (a, b) => admin.from('action_intents').select('target_id, executed_at')
        .eq('tenant_id', tenantId).eq('kind', 'whatsapp.follow_up').eq('status', 'executed').in('target_id', ids).order('id').range(a, b)),
    ])
    for (const m of web) push(events, clientOf.get(m.chat.unified_conversation_id), { at: Date.parse(m.created_at), us: m.direction === 'outbound' })
    for (const m of [...wa, ...emails]) {
      const us = m.direction === 'outbound'
      const at = Date.parse(m.sent_at ?? m.created_at ?? '')
      if (Number.isFinite(at) && !(us && NOT_DELIVERED.includes(m.status ?? ''))) push(events, clientOf.get(m.conversation), { at, us })
    }
    for (const p of proposed) if (p.executed_at) push(agent, clientOf.get(p.target_id), Date.parse(p.executed_at))
  }

  const drafts = await all<{ sent_at: string | null; communication_threads: { client_id: string | null } | null }>('agents\' drafts', (a, b) =>
    admin.from('communication_drafts').select('sent_at, communication_threads ( client_id )').eq('tenant_id', tenantId).not('agent_id', 'is', null).not('sent_at', 'is', null)
      .gte('sent_at', since).order('id').range(a, b))
  for (const d of drafts) push(agent, d.communication_threads?.client_id ?? undefined, Date.parse(d.sent_at!))

  const booked = new Map<string, number>()
  for (const ids of chunks(cases.flatMap(c => (c.booking ? [c.booking.id] : [])))) {
    const rows = await all<{ id: string; created_at: string }>('bookings', (a, b) =>
      admin.from('bookings').select('id, created_at').eq('tenant_id', tenantId).in('id', ids).order('id').range(a, b))
    for (const r of rows) booked.set(r.id, Date.parse(r.created_at))
  }

  // A returning customer has several requests: each has its own stretch of the talk.
  const starts = new Map<string, number[]>()
  for (const c of cases) push(starts, c.client_id, Date.parse(c.opened_at))
  return cases.map(c => {
    const from = Date.parse(c.opened_at)
    const until = Math.min(...(starts.get(c.client_id) ?? []).filter(s => s > from), Infinity)
    return {
      events: [...(events.get(c.client_id) ?? []), ...sentSteps(c).map(s => ({ at: Date.parse(s), us: true }))].filter(e => e.at >= from && e.at < until),
      bookedAt: (c.booking && booked.get(c.booking.id)) ?? null,
      closedAt: c.closed_at ? Date.parse(c.closed_at) : null,
      byAgent: agent.get(c.client_id) ?? [],
    }
  })
}
