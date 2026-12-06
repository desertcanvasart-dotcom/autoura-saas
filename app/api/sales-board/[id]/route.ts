import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { toCard } from '@/lib/sales/board'
import { caseUpdate, parseCaseAction } from '@/lib/sales/actions'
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
  if (!isUuid(id)) return fail('Not found', 404)
  const db = auth.supabase

  const { data: rows, error } = await db.rpc('sales_board_cards', {
    p_tenant_id: auth.tenant_id, p_scope: 'any', p_today: card.today, p_case_id: id,
  })
  if (error) {
    console.error('Sales case failed:', error.message)
    return fail('Could not load this request', 500)
  }
  const facts = rows?.[0] as unknown as CaseFacts | undefined
  if (!facts) return fail('Not found', 404)

  const [{ data: conversations }, { data: history }] = await Promise.all([
    db.from('unified_conversations').select('id').eq('tenant_id', auth.tenant_id).eq('client_id', facts.client_id),
    db.from('sales_case_history').select('id, event, detail, actor, created_at').eq('case_id', id).order('created_at', { ascending: false }).limit(30),
  ])
  const threads = (conversations ?? []).map(c => c.id)
  const { data: messages } = threads.length
    ? await db.from('unified_messages').select('id, channel, direction, subject, content, message_at, status')
      .in('unified_conversation_id', threads).order('message_at', { ascending: false }).limit(MESSAGES_SHOWN)
    : { data: [] }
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
      messages: (messages ?? []).map(m => ({ ...m, content: m.content?.slice(0, 600) ?? null })),
      history: (history ?? []).map(h => ({ id: h.id, event: h.event, detail: h.detail, at: h.created_at, by: h.actor ? nameOf.get(h.actor) ?? 'A colleague' : null })),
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
  if (!isUuid(id)) return fail('Not found', 404)
  const action = parseCaseAction(await request.json().catch(() => null))
  if ('error' in action) return fail(action.error)

  if (action.action === 'assign' && action.assignedTo) {
    const { data: member } = await auth.supabase.from('team_members').select('id')
      .eq('id', action.assignedTo).eq('tenant_id', auth.tenant_id).eq('is_active', true).maybeSingle()
    if (!member) return fail('Choose an active person from your team.')
  }
  if (action.action === 'lost') {
    const { data: reason } = await auth.supabase.from('tenant_vocabularies').select('id')
      .eq('tenant_id', auth.tenant_id).eq('kind', 'lost_reason').eq('key', action.reason).eq('is_active', true).maybeSingle()
    if (!reason) return fail('Choose a reason from your list.')
  }

  let update = adminDb().from('sales_cases').update(caseUpdate(action, auth.user.id, card.now)).eq('id', id).eq('tenant_id', auth.tenant_id)
  // Someone else may have closed it, or it was booked, since the page loaded.
  if (action.action === 'lost' || action.action === 'not_enquiry' || action.action === 'quoted') update = update.is('closed_as', null).is('booking_id', null)
  if (action.action === 'reopen') update = update.not('closed_as', 'is', null)
  const { data, error } = await update.select('id')
  if (error) {
    console.error('Sales case update failed:', error.message)
    return fail('Could not save the change', 500)
  }
  if (!data?.length) {
    return action.action === 'assign'
      ? fail('Not found', 404)
      : fail('This request has changed since you opened it. If it has a booking, change the booking instead.', 409)
  }
  return NextResponse.json({ success: true })
}
