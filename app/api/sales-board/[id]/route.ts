import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { isActiveMember, isLostReason } from '@/lib/sales/read'
import { toCard } from '@/lib/sales/board'
import { caseUpdate, parseCaseAction } from '@/lib/sales/actions'
import { stretchesOf } from '@/lib/sales/chat-request'
import type { CaseFacts } from '@/lib/sales/stage'

type Params = { params: Promise<{ id: string }> }

const MESSAGES_SHOWN = 6

// GET /api/sales-board/:id: the card's panel. The enquiry, the latest
// messages, the quotes and what was done to the case.
export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const { id } = await params
  if (!isUuid(id)) return fail(msg('Not found'), 404)
  const db = auth.supabase

  const { data: rows, error } = await db.rpc('sales_board_cards', {
    p_tenant_id: auth.tenant_id, p_scope: 'any', p_today: card.today, p_case_id: id,
  })
  if (error) {
    console.error('Sales case failed:', error.message)
    return fail(msg('Could not load this request'), 500)
  }
  const facts = rows?.[0] as unknown as CaseFacts | undefined
  if (!facts) return fail(msg('Not found'), 404)

  const [{ data: talks }, { data: history }] = await Promise.all([
    db.from('unified_conversations').select('id, conversation_requests(conversation_id, case_id, from_at)').eq('tenant_id', auth.tenant_id).eq('client_id', facts.client_id),
    db.from('sales_case_history').select('id, event, detail, actor, created_at').eq('case_id', id).order('created_at', { ascending: false }).limit(30),
  ])
  // Only what was said about this request, not about the client's other trips.
  const parts = await Promise.all(stretchesOf((talks ?? []).flatMap(t => t.conversation_requests), id).map(s => {
    let said = db.from('unified_messages').select('id, channel, direction, subject, content, message_at, status').eq('unified_conversation_id', s.conversationId)
    if (s.from) said = said.gte('message_at', s.from)
    if (s.to) said = said.lt('message_at', s.to)
    return said.order('message_at', { ascending: false }).limit(MESSAGES_SHOWN)
  }))
  const messages = parts.flatMap(p => p.data ?? [])
    .sort((a, b) => new Date(b.message_at ?? 0).getTime() - new Date(a.message_at ?? 0).getTime()).slice(0, MESSAGES_SHOWN)
  const actors = [...new Set((history ?? []).flatMap(h => (h.actor ? [h.actor] : [])))]
  const { data: people } = actors.length
    ? await db.from('user_profiles').select('id, full_name, email').in('id', actors)
    : { data: [] }
  const nameOf = new Map((people ?? []).map(p => [p.id, p.full_name || p.email]))

  return NextResponse.json({
    success: true,
    data: {
      card: toCard(facts, card),
      enquiry: facts.enquiry,
      brief: facts.brief,
      quotes: facts.quotes,
      booking: facts.booking,
      itinerary: facts.itinerary,
      plan: facts.plan ?? null,
      messages: messages.map(m => ({ ...m, content: m.content?.slice(0, 600) ?? null })),
      history: (history ?? []).map(h => ({ id: h.id, event: h.event, detail: h.detail, at: h.created_at, by: h.actor ? nameOf.get(h.actor) ?? msg('A colleague') : null })),
    },
  })
}

// PATCH /api/sales-board/:id: quoted by message, lost, not an enquiry, reopen,
// or the person responsible. Nothing here moves a card by hand.
export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const { id } = await params
  if (!isUuid(id)) return fail(msg('Not found'), 404)
  const action = parseCaseAction(await request.json().catch(() => null))
  if ('error' in action) return fail(action.error)

  if (action.action === 'assign' && action.assignedTo && !(await isActiveMember(auth.supabase, auth.tenant_id, action.assignedTo))) {
    return fail(msg('Choose an active person from your team.'))
  }
  if (action.action === 'lost' && !(await isLostReason(auth.supabase, auth.tenant_id, action.reason))) return fail(msg('Choose a reason from your list.'))

  let update = adminDb().from('sales_cases').update(caseUpdate(action, auth.user.id, card.now)).eq('id', id).eq('tenant_id', auth.tenant_id)
  // Someone else may have closed it, or it was booked, since the page loaded.
  if (action.action === 'lost' || action.action === 'not_enquiry' || action.action === 'quoted') update = update.is('closed_as', null).is('booking_id', null)
  if (action.action === 'reopen') update = update.not('closed_as', 'is', null)
  const { data, error } = await update.select('id')
  if (error) {
    console.error('Sales case update failed:', error.message)
    return fail(msg('Could not save the change'), 500)
  }
  if (!data?.length) {
    return action.action === 'assign'
      ? fail(msg('Not found'), 404)
      : fail(msg('This request has changed since you opened it. If it has a booking, change the booking instead.'), 409)
  }
  return NextResponse.json({ success: true })
}
