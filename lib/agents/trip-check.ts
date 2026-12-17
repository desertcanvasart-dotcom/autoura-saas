// ============================================
// What an agent reads to work a trip-check task (/api/v1)
// ============================================
// docs/plans/TRIP-CHECKER.md, stage C. For its own tasks only (row security
// decides which those are). The checks are the booking card's own rules, read
// fresh, so the agent never works from this morning's list. How many
// travellers miss something, never who or what: passports and health are not
// the agent's business.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { adminDb } from '@/lib/supabase-server'
import { tenantToday } from '@/lib/tenant-today'
import { attentionFingerprint, attentionKey, tripCheckItem } from '@/lib/dashboard/attention'
import { isCheckable, isProblem, tripChecks, type TripBooking } from '@/lib/trip-check/rules'
import { loadTripFacts, TRIP_BOOKING_COLS } from '@/lib/trip-check/load'
import { checkText } from '@/lib/trip-check/text'
import { toChase } from '@/lib/trip-check/tasks'
import { openTripLinkForItinerary } from '@/lib/trip-page/one-link'
import { quotePageUrl } from '@/lib/quotes/quote-link'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { appRedirectBase } from '@/lib/oauth-config'
import { loadLine } from './intents'
import { lineService, lineSupplier } from '@/lib/bookings/service-label'
import { whatsappRecipient } from '@/lib/communication-utils'

const MAX_LINES = 40

/** GET /api/v1/tasks/<id>/trip-check */
export async function taskTripCheck(tx: PoolClient, ctx: AgentContext, taskId: string): Promise<HandlerResult> {
  if (!isUuid(taskId)) return fail(400, 'bad_id', 'The task id is a UUID.')
  const task = (await tx.query<{ linked_type: string | null; linked_id: string | null }>(
    'select linked_type, linked_id from public.tasks where id = $1 and tenant_id = $2', [taskId, ctx.tenantId])).rows[0]
  if (!task) return fail(404, 'not_found', 'No such task among this agent\'s tasks.')
  if (task.linked_type !== 'booking' || !task.linked_id) return fail(409, 'no_booking', 'Only a task made from a booking has a trip check.')

  const db = adminDb()
  const { data } = await db.from('bookings').select(`${TRIP_BOOKING_COLS}, booking_number, trip_name, client_id`)
    .eq('id', task.linked_id).eq('tenant_id', ctx.tenantId).maybeSingle()
  const booking = data as unknown as (TripBooking & { booking_number: string | null; trip_name: string | null; client_id: string | null }) | null
  if (!booking) return fail(404, 'not_found', 'The task\'s booking is no longer there.')
  const trip = { booking_id: booking.id, number: booking.booking_number, name: booking.trip_name, starts: booking.start_date, ends: booking.end_date, travellers: booking.num_travelers }

  const today = await tenantToday(db, ctx.tenantId)
  if (!isCheckable(booking, today)) return { status: 200, recordIds: [taskId], body: { data: { trip, to_chase: [], for_a_person: [], not_read: [], note: 'This trip is over or cancelled: nothing to chase.' } } }

  const { facts, failed } = await loadTripFacts(db, [booking], today)
  const all = tripChecks(booking, facts.get(booking.id)!, today).filter(isProblem)
  const { data: marks } = await db.from('dashboard_attention_dismissals').select('item_key, fingerprint')
    .eq('tenant_id', ctx.tenantId).in('item_key', all.map(c => attentionKey(tripCheckItem(c, booking))))
  const aside = new Map((marks ?? []).map(m => [m.item_key as string, m.fingerprint as string]))
  const open = all.filter(c => { const i = tripCheckItem(c, booking); return aside.get(attentionKey(i)) !== attentionFingerprint(i) })
  const chase = toChase(open)

  const ids = chase.flatMap(c => c.lines ?? []).slice(0, MAX_LINES)
  const { rows: proposals } = await tx.query<{ id: string; kind: string; target_id: string; status: string; created_at: string; decided_at: string | null; decision_note: string | null }>(
    `select id, kind, target_id, status, created_at, decided_at, decision_note from public.action_intents
      where tenant_id = $1 and agent_id = $2 and (task_id = $3 or target_id = any($4::uuid[])) order by created_at desc limit 100`, [ctx.tenantId, ctx.agentId, taskId, ids])
  const lines = new Map<string, Record<string, unknown>>()
  for (const lineId of ids) {
    const l = await loadLine(tx, ctx.tenantId, lineId)
    if (!l) continue
    lines.set(lineId, {
      line_id: l.id, service: lineService(l), date: l.service_date, time: l.service_time, status: l.status, supplier: lineSupplier(l) || null,
      // Only whether there is an address: the app fills it in.
      has_email: !!l.email, has_whatsapp: !!whatsappRecipient(l.phone_raw, l.operating_country).phone,
      asked_at: l.requested_at ?? null, your_proposals: proposals.filter(p => p.target_id === l.id).map(p => ({ kind: p.kind, status: p.status, on: p.created_at, decided_at: p.decided_at, note: p.decision_note })),
    })
  }

  return {
    status: 200,
    recordIds: [taskId, booking.id],
    body: {
      data: {
        trip, today,
        to_chase: chase.map(c => ({ check: c.type, late: c.state === 'late', what: checkText(c.type, c.detail), ...(c.lines ? { services: c.lines.map(i => lines.get(i)).filter(Boolean) } : {}) })),
        for_a_person: open.filter(c => !chase.includes(c)).map(c => checkText(c.type, c.detail)),
        // Parts that could not be read: say nothing about them.
        not_read: failed,
        traveller: await travellerThread(tx, ctx, booking),
      },
    },
  }
}

/** Where to write to the traveller, and what the agent already drafted there. */
async function travellerThread(tx: PoolClient, ctx: AgentContext, b: TripBooking & { client_id: string | null }) {
  if (!ctx.scopes.includes('messages:draft')) return { can_write: false, why: 'You may not draft messages: leave what the traveller must do to a person, in your note.' }
  const conv = b.client_id
    ? (await tx.query<{ id: string; whatsapp_conversation_id: string | null; last_inbound_at: string | null; last_outbound_at: string | null }>(
      `select id, whatsapp_conversation_id, last_inbound_at, last_outbound_at from public.unified_conversations
        where tenant_id = $1 and client_id = $2 and last_inbound_at is not null order by last_inbound_at desc limit 1`, [ctx.tenantId, b.client_id])).rows[0]
    : undefined
  if (!conv) return { can_write: false, why: 'The client has no conversation in the inbox to reply to: a person writes to them.' }
  const db = adminDb()
  const { data: threads } = await db.from('communication_threads').select('id').eq('tenant_id', ctx.tenantId)
    .or([`unified_conversation_id.eq.${conv.id}`, `email_conversation_id.eq.${conv.id}`, ...(conv.whatsapp_conversation_id ? [`whatsapp_conversation_id.eq.${conv.whatsapp_conversation_id}`] : [])].join(','))
  const { data: drafts } = threads?.length
    ? await db.from('communication_drafts').select('status, created_at, sent_at').eq('tenant_id', ctx.tenantId).eq('agent_id', ctx.agentId)
      .in('thread_id', threads.map(t => t.id as string)).order('created_at', { ascending: false }).limit(5)
    : { data: [] }
  let page: string | null = null
  if (b.itinerary_id) {
    try {
      const token = await openTripLinkForItinerary(db, ctx.tenantId, b.itinerary_id, new Date())
      if (token) page = quotePageUrl(await customerLinkBaseFor(db as never, ctx.tenantId, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, 'https://getautoura.net')), token)
    } catch (e) {
      console.error('agent trip check: no trip page link:', e instanceof Error ? e.message : e)
    }
  }
  return {
    can_write: true, conversation_id: conv.id, channel: conv.whatsapp_conversation_id ? 'whatsapp' : 'email',
    they_last_wrote: conv.last_inbound_at, we_last_wrote: conv.last_outbound_at,
    /** Where they fill in their details and flights; null: ask them to answer in the conversation. */
    trip_page: page, your_drafts: drafts ?? [],
  }
}
