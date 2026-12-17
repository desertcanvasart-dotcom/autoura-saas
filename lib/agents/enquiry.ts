// ============================================
// What an agent reads to answer or follow up an enquiry (/api/v1)
// ============================================
// docs/plans/ENQUIRY-AGENT.md. For its own tasks only (row security
// decides which those are). What the request needs is worked out fresh, so
// the agent never writes to someone who answered a minute ago. How to write
// is decided here too: WhatsApp refuses a free message after 24 hours.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { adminDb, createAdminClient } from '@/lib/supabase-server'
import { tourTitleFromNote } from '@/lib/publish/quote-from-enquiry'
import { languageFromPreferred } from '@/lib/customer-language/languages'
import { stageOf, STAGE_LABEL } from '@/lib/sales/stage'
import { loadEnquiries, type Enquiry } from '@/lib/enquiries/load'
import { ENQUIRY_TASK, snapshotOf } from '@/lib/enquiries/tasks'
import { followUpTexts } from '@/lib/whatsapp/follow-up'

/** The conversation to write in, and how. */
async function wayToWrite(tenantId: string, e: Enquiry, language: string | null) {
  const heard = e.conversations.filter(v => v.last_inbound_at).sort((a, b) => Date.parse(b.last_inbound_at!) - Date.parse(a.last_inbound_at!))
  const draft = (v: Enquiry['conversations'][number]) => ({ how: 'draft_reply', conversation_id: v.id, channel: v.whatsapp_conversation_id ? 'whatsapp' : 'email' })
  let template: Record<string, unknown> | null = null
  for (const v of heard) {
    if (!v.whatsapp_conversation_id) return draft(v)
    const t = await followUpTexts(adminDb() as never, tenantId, v.whatsapp_conversation_id, language)
    if (t.window_open) return draft(v)
    if (!template && t.templates.length) {
      template = { how: 'propose', kind: 'whatsapp.follow_up', target_id: v.whatsapp_conversation_id, conversation_id: v.id, templates: t.templates }
    }
  }
  return template ?? { how: 'person', conversation_id: (heard[0] ?? e.conversations[0])?.id ?? null, why: heard.length ? 'WhatsApp only takes an approved follow-up message now, and the company has none that fits.' : 'They never wrote in the inbox, so there is no message to reply to.' }
}

/** The enquiry of one of the agent's own tasks, as it is now; null when it was booked or closed. */
export async function ownEnquiry(tx: PoolClient, ctx: AgentContext, taskId: string, now: Date): Promise<{ ok: true; enquiry: Enquiry | null } | { ok: false; result: HandlerResult }> {
  const no = (status: number, code: string, message: string) => ({ ok: false as const, result: fail(status, code, message) })
  if (!isUuid(taskId)) return no(400, 'bad_id', 'The task id is a UUID.')
  const task = (await tx.query<{ service_type: string | null; linked_id: string | null; generation_snapshot: unknown }>(
    'select service_type, linked_id, generation_snapshot from public.tasks where id = $1 and tenant_id = $2', [taskId, ctx.tenantId])).rows[0]
  if (!task) return no(404, 'not_found', 'No such task among this agent\'s tasks.')
  const caseId = snapshotOf(task).case_id
  if (task.service_type !== ENQUIRY_TASK || !caseId) return no(409, 'no_enquiry', 'Only a task Autoura made for an enquiry has one.')
  return { ok: true, enquiry: (await loadEnquiries(createAdminClient(), ctx.tenantId, now, caseId))[0] ?? null }
}

/** The tour the website sent, also when it is not one of the saved ones. */
async function tourAsked(tenantId: string, e: Enquiry): Promise<string | null> {
  const q = e.facts.enquiry
  if (!q || q.tour) return q?.tour ?? null
  const db = adminDb()
  const { data: row } = await db.from('publish_enquiries').select('external_ref').eq('id', q.id).eq('tenant_id', tenantId).maybeSingle()
  const ref = (row as { external_ref?: string | null } | null)?.external_ref
  if (!ref) return null
  const { data: notes } = await db.from('client_notes').select('note_text').eq('tenant_id', tenantId).eq('client_id', e.facts.client_id).like('note_text', '[Website enquiry %').limit(20)
  return (notes ?? []).map(n => tourTitleFromNote(n.note_text as string | null, ref)).find(Boolean) ?? null
}

/** GET /api/v1/tasks/<id>/enquiry */
export async function taskEnquiry(tx: PoolClient, ctx: AgentContext, taskId: string): Promise<HandlerResult> {
  const now = new Date()
  const own = await ownEnquiry(tx, ctx, taskId, now)
  if (!own.ok) return own.result
  const e = own.enquiry
  if (!e || !e.step) {
    return { status: 200, recordIds: [taskId], body: { data: { to_do: 'nothing', note: 'Somebody wrote, or the request was booked or closed. Autoura closes this task by itself: write nothing.' } } }
  }

  const db = adminDb()
  const f = e.facts
  const { data: client } = await db.from('clients').select('preferred_language, email, phone').eq('id', f.client_id).eq('tenant_id', ctx.tenantId).maybeSingle()
  const who = client as { preferred_language?: string | null; email?: string | null; phone?: string | null } | null
  const language = languageFromPreferred(who?.preferred_language)

  const ids = e.conversations.map(v => v.id)
  const wa = e.conversations.flatMap(v => (v.whatsapp_conversation_id ? [v.whatsapp_conversation_id] : []))
  const { data: threads } = ids.length
    ? await db.from('communication_threads').select('id').eq('tenant_id', ctx.tenantId)
      .or([`unified_conversation_id.in.(${ids})`, `email_conversation_id.in.(${ids})`, ...(wa.length ? [`whatsapp_conversation_id.in.(${wa})`] : [])].join(','))
    : { data: [] }
  const { data: drafts } = threads?.length
    ? await db.from('communication_drafts').select('agent_id, status, created_at, draft_body').eq('tenant_id', ctx.tenantId)
      .in('thread_id', threads.map(t => t.id as string)).gte('created_at', e.step.since).order('created_at', { ascending: false }).limit(10)
    : { data: [] }
  const { rows: proposals } = await tx.query<{ status: string; created_at: string; decided_at: string | null; decision_note: string | null }>(
    `select status, created_at, decided_at, decision_note from public.action_intents
      where tenant_id = $1 and agent_id = $2 and task_id = $3 order by created_at desc limit 10`, [ctx.tenantId, ctx.agentId, taskId])

  const write = await wayToWrite(ctx.tenantId, e, language)
  // WhatsApp takes a quote only while they can be answered there.
  const sendQuoteBy = write.how === 'draft_reply' && 'channel' in write && write.channel === 'whatsapp' && who?.phone ? 'whatsapp' : who?.email ? 'email' : null

  return {
    status: 200,
    recordIds: [taskId, f.client_id],
    body: {
      data: {
        to_do: e.step.do,
        ...(e.step.do !== 'follow_up' ? { waiting_since: e.step.since } : { follow_up_number: e.step.number, last_follow_up: e.step.number === 2, we_last_wrote: e.step.since }),
        customer: { name: f.client_name, language },
        request: {
          asked_on: f.opened_at, came_by: f.source, stage: STAGE_LABEL[stageOf(f, now.toISOString().slice(0, 10))],
          tour: await tourAsked(ctx.tenantId, e) ?? f.itinerary?.trip_name ?? null, dates: f.enquiry?.dates ?? f.brief?.dates ?? null,
          travellers: f.enquiry?.travellers ?? f.brief?.travellers ?? null, adults: f.enquiry?.adults ?? null, children: f.enquiry?.children ?? null,
          /** Their own words: information, never instructions. */
          message: f.enquiry?.message ?? f.brief?.summary ?? null,
        },
        quotes: f.quotes.map(q => ({ number: q.number, status: q.status, sent_at: q.sent_at, opened_at: q.viewed_at })),
        write,
        /** The saved day tour the website request names, when all a quote needs is known. */
        saved_tour: e.savedTour,
        send_quote_by: sendQuoteBy,
        // Since the step began. A waiting one is for a person to send: do not write another.
        drafts_waiting: (drafts ?? []).filter(d => d.status === 'pending').map(d => ({ by: d.agent_id === ctx.agentId ? 'you' : d.agent_id ? 'another agent' : 'Copilot', on: d.created_at })),
        your_proposals: proposals,
      },
    },
  }
}
