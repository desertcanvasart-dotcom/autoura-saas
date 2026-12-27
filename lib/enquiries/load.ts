// ============================================
// What enquiryStep needs, read from the records
// ============================================
// With the server's own client (the job and the agent's route): every read
// names the company. Throws when something cannot be read, because half a
// conversation looks like a customer nobody answered.

import type { createAdminClient } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { DEFAULT_WORKING_HOURS, parseWorkingHours } from '@/lib/sales/working-hours'
import { resolveTimeZone } from '@/lib/tenant-today'
import { todayInTimeZone } from '@/lib/today'
import { findBlocked } from '@/lib/whatsapp-blocked'
import type { CaseFacts } from '@/lib/sales/stage'
import { enquiryStep, readyToQuote, sentSteps, type Clock, type EnquiryStep, type Talk } from './step'

type Admin = ReturnType<typeof createAdminClient>
type DbError = { message: string }

export interface Conversation {
  id: string
  client_id: string
  whatsapp_conversation_id: string | null
  contact_phone: string | null
  last_inbound_at: string | null
  last_outbound_at: string | null
  assigned_team_member_id?: string | null
}
export interface Enquiry { facts: CaseFacts; talk: Talk; conversations: Conversation[]; step: EnquiryStep | null; savedTour: SavedTour | null }
/** The day tour a website request names, and the one variation to price. */
export interface SavedTour { name: string; variation_id: string }

/** A WhatsApp message that never arrived is not a time we wrote. */
const NOT_DELIVERED = ['failed', 'undelivered']
const CHUNK = 100

const chunks = <T,>(list: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

function must<T>(what: string, r: { data: T | null; error: DbError | null }): T {
  if (r.error || r.data === null) throw new Error(`enquiries: could not read ${what}: ${r.error?.message ?? 'nothing came back'}`)
  return r.data
}

export async function companyClock(admin: Admin, tenantId: string, now: Date): Promise<Clock> {
  const { data: t, error } = await admin.from('tenants').select('working_hours, timezone').eq('id', tenantId).single()
  if (error || !t) throw new Error(`enquiries: could not read the company: ${error?.message ?? 'not found'}`)
  const timeZone = resolveTimeZone(t.timezone)
  return { now, timeZone, today: todayInTimeZone(timeZone, now), hours: parseWorkingHours(t.working_hours) ?? DEFAULT_WORKING_HOURS }
}

/** By website request: only one that is ready to price, for an active day tour with one variation. */
async function savedTours(admin: Admin, tenantId: string, cases: readonly CaseFacts[], clock: Clock): Promise<Map<string, SavedTour>> {
  const out = new Map<string, SavedTour>()
  const ids = cases.filter(c => readyToQuote(c, clock)).map(c => c.enquiry!.id)
  for (const part of chunks(ids)) {
    const asked = must('website requests', await admin.from('publish_enquiries').select('id, tour_template_id').eq('tenant_id', tenantId).in('id', part))
    const tours = [...new Set(asked.flatMap(a => (a.tour_template_id ? [a.tour_template_id] : [])))]
    if (!tours.length) continue
    const [templates, variations] = await Promise.all([
      admin.from('tour_templates').select('id, template_name').eq('tenant_id', tenantId).eq('is_active', true).eq('duration_days', 1).in('id', tours),
      admin.from('tour_variations').select('id, template_id').eq('tenant_id', tenantId).eq('is_active', true).in('template_id', tours),
    ])
    const priced = must('tour variations', variations)
    for (const t of must('tours', templates)) {
      const of = priced.filter(v => v.template_id === t.id)
      if (of.length === 1) for (const a of asked) if (a.tour_template_id === t.id) out.set(a.id, { name: t.template_name ?? '', variation_id: of[0].id })
    }
  }
  return out
}

/** The company's open requests, or one of them. */
export async function loadEnquiries(admin: Admin, tenantId: string, now: Date, caseId?: string): Promise<Enquiry[]> {
  const clock = await companyClock(admin, tenantId, now)
  const cases = must('the sales board', await fetchAllPages<CaseFacts, DbError>((from, to) =>
    admin.rpc('sales_board_cards', { p_tenant_id: tenantId, p_scope: 'open', p_today: clock.today, ...(caseId ? { p_case_id: caseId } : {}) })
      .order('id').range(from, to) as never)).filter(c => !c.booking)
  if (cases.length === 0) return []

  const blocked = must('blocked numbers', await admin.from('whatsapp_blocked_numbers').select('phone_number').eq('tenant_id', tenantId))
  const conversations: Conversation[] = []
  for (const ids of chunks([...new Set(cases.map(c => c.client_id))])) {
    conversations.push(...must('conversations', await fetchAllPages<Conversation, DbError>((from, to) =>
      admin.from('unified_conversations').select('id, client_id, whatsapp_conversation_id, contact_phone, last_inbound_at, last_outbound_at, assigned_team_member_id')
        .eq('tenant_id', tenantId).in('client_id', ids).order('id').range(from, to) as never)))
  }

  // STOP on WhatsApp, or the link in an email: no follow-up until they write
  // again, on any channel (owner, 2026-12-27).
  const stoppedAt = new Map<string, string>()
  for (const ids of chunks([...new Set(cases.map(c => c.client_id))])) {
    for (const c of must('who asked us to stop', await admin.from('clients').select('id, do_not_contact_at').eq('tenant_id', tenantId).eq('do_not_contact', true).in('id', ids))) {
      if (c.do_not_contact_at) stoppedAt.set(c.id, c.do_not_contact_at)
    }
  }

  const of = new Map<string, Conversation[]>()
  for (const v of conversations) of.set(v.client_id, [...(of.get(v.client_id) ?? []), v])
  const lastInbound = (c: CaseFacts) =>
    (of.get(c.client_id) ?? []).map(v => v.last_inbound_at).filter((s): s is string => !!s).sort((a, b) => Date.parse(a) - Date.parse(b)).pop() ?? null

  // Our messages are only counted where we wrote last, and only since then.
  const wrote = new Map<string, string[]>()
  const since = new Date(now.getTime() - 60 * 864e5).toISOString()
  const weWroteLast = conversations.filter(v => v.last_outbound_at)
  const add = (key: string, at: string | null) => { if (at) wrote.set(key, [...(wrote.get(key) ?? []), at]) }
  for (const part of chunks(weWroteLast)) {
    const wa = part.flatMap(v => (v.whatsapp_conversation_id ? [v.whatsapp_conversation_id] : []))
    if (wa.length) {
      const rows = must('WhatsApp messages', await fetchAllPages<{ conversation_id: string; sent_at: string | null; created_at: string | null; status: string | null }, DbError>((from, to) =>
        admin.from('whatsapp_messages').select('conversation_id, sent_at, created_at, status').eq('tenant_id', tenantId).eq('direction', 'outbound')
          .in('conversation_id', wa).gte('created_at', since).order('id').range(from, to) as never))
      for (const m of rows) if (!NOT_DELIVERED.includes(m.status ?? '')) add(m.conversation_id, m.sent_at ?? m.created_at)
    }
    const mail = must('emails', await fetchAllPages<{ unified_conversation_id: string; sent_at: string | null; created_at: string | null }, DbError>((from, to) =>
      admin.from('email_messages').select('unified_conversation_id, sent_at, created_at').eq('tenant_id', tenantId).eq('direction', 'outbound')
        .in('unified_conversation_id', part.map(v => v.id)).gte('created_at', since).order('id').range(from, to) as never))
    for (const m of mail) add(m.unified_conversation_id, m.sent_at ?? m.created_at)
    // What a person answered in the website chat; not what the AI said there.
    const web = must('website chats', await fetchAllPages<{ created_at: string; chat: { unified_conversation_id: string } }, DbError>((from, to) =>
      admin.from('website_chat_messages').select('created_at, chat:website_chats!inner(unified_conversation_id)').eq('tenant_id', tenantId).eq('author', 'team')
        .in('chat.unified_conversation_id', part.map(v => v.id)).gte('created_at', since).order('id').range(from, to) as never))
    for (const m of web) add(m.chat.unified_conversation_id, m.created_at)
  }

  const saved = await savedTours(admin, tenantId, cases, clock)
  return cases.map(c => {
    const savedTour = (c.enquiry && saved.get(c.enquiry.id)) || null
    const mine = of.get(c.client_id) ?? []
    const last = lastInbound(c)
    const from = last ? Date.parse(last) : 0
    const ours = [...mine.flatMap(v => [...(wrote.get(v.id) ?? []), ...(v.whatsapp_conversation_id ? wrote.get(v.whatsapp_conversation_id) ?? [] : [])]), ...sentSteps(c)]
      .filter(t => Date.parse(t) > from)
    const talk: Talk = { lastInbound: last, ours, blocked: mine.some(v => !!findBlocked(blocked, v.contact_phone)),
      // A new request on the website is writing to us too.
      stopped: Math.max(from, Date.parse(c.enquiry?.at ?? '') || 0) <= Date.parse(stoppedAt.get(c.client_id) ?? '') }
    return { facts: c, talk, conversations: mine, step: enquiryStep(c, talk, clock, !!savedTour), savedTour }
  })
}
