import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isUuid } from '@/lib/agents/queries'
import { escapeLike } from '@/lib/grid-client-link'
import { salesContext, fail, type SalesContext } from '@/lib/sales/server'
import { toCard } from '@/lib/sales/board'
import { chatRequest } from '@/lib/sales/chat-request'
import type { CaseFacts } from '@/lib/sales/stage'
import { supplierSender } from '@/lib/whatsapp/supplier-sender'

// ============================================
// /api/conversations/request: the trip request a chat is about (migration 556)
// ============================================
// GET   ?conversation=<inbox conversation> | ?whatsapp=<WhatsApp conversation> | ?email=<address>
//       The request it is about now, and the client's other ones. A chat with
//       a supplier has neither: { data: null, supplier }. readsRequests: the
//       company has its chats read into a request card (migration 560).
// POST  { conversation, request }: it is about that one instead.

export const dynamic = 'force-dynamic'

const REQUESTS_SHOWN = 10

async function findConversation(ctx: SalesContext, q: URLSearchParams) {
  const talks = ctx.auth.supabase.from('unified_conversations').select('id, client_id, contact_phone').eq('tenant_id', ctx.auth.tenant_id)
  const id = q.get('conversation')
  const whatsapp = q.get('whatsapp')
  const email = q.get('email')?.trim()
  if (isUuid(id)) return talks.eq('id', id).maybeSingle()
  if (isUuid(whatsapp)) return talks.eq('whatsapp_conversation_id', whatsapp).limit(1).maybeSingle()
  if (email) return talks.ilike('contact_email', escapeLike(email)).limit(1).maybeSingle()
  return { data: null, error: null }
}

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const db = auth.supabase

  const [talk, feature] = await Promise.all([
    findConversation(ctx, request.nextUrl.searchParams),
    db.from('tenant_features').select('reads_requests').eq('tenant_id', auth.tenant_id).maybeSingle(),
  ])
  const readsRequests = Boolean(feature.data?.reads_requests)
  if (talk.error) {
    console.error('Chat request failed:', talk.error.message)
    return fail(msg('Could not load the request'), 500)
  }
  if (!talk.data?.client_id) {
    const phone = talk.data?.contact_phone
    const supplier = phone
      ? await supplierSender(adminDb() as never, auth.tenant_id, phone).catch(e => { console.error('Chat supplier:', e); return null })
      : null
    return NextResponse.json({ success: true, data: null, supplier, readsRequests })
  }
  const conversationId = talk.data.id

  const [now, cases] = await Promise.all([
    db.from('conversation_requests').select('case_id').eq('conversation_id', conversationId).order('from_at', { ascending: false }).limit(1).maybeSingle(),
    db.from('sales_cases').select('id').eq('tenant_id', auth.tenant_id).eq('client_id', talk.data.client_id).order('opened_at', { ascending: false }).limit(REQUESTS_SHOWN),
  ])
  if (now.error || cases.error) {
    console.error('Chat request failed:', (now.error ?? cases.error)?.message)
    return fail(msg('Could not load the request'), 500)
  }
  const current = now.data?.case_id ?? null
  const ids = [...new Set([...(current ? [current] : []), ...(cases.data ?? []).map(c => c.id)])]
  const read = await Promise.all(ids.map(id =>
    db.rpc('sales_board_cards', { p_tenant_id: auth.tenant_id, p_scope: 'any', p_today: card.today, p_case_id: id })))
  const failed = read.find(r => r.error)?.error
  if (failed) {
    console.error('Chat request failed:', failed.message)
    return fail(msg('Could not load the request'), 500)
  }
  const facts = read.flatMap(r => (r.data ?? []) as unknown as CaseFacts[])
  const people = [...new Set(facts.flatMap(f => (f.assigned_to ? [f.assigned_to] : [])))]
  const { data: team } = people.length ? await db.from('team_members').select('id, name').eq('tenant_id', auth.tenant_id).in('id', people) : { data: [] }
  const requests = facts.map(f => chatRequest(
    toCard(f, card), f.quotes,
    team?.find(t => t.id === f.assigned_to)?.name ?? null))

  return NextResponse.json({
    success: true, readsRequests,
    data: { conversationId, current: requests.find(r => r.id === current) ?? null, others: requests.filter(r => r.id !== current) },
  })
}

export async function POST(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth } = ctx
  const body = await request.json().catch(() => null) as { conversation?: unknown; request?: unknown } | null
  if (!isUuid(body?.conversation) || !isUuid(body?.request)) return fail(msg('Choose the request.'))
  const { error } = await adminDb().rpc('move_conversation_request', {
    p_tenant_id: auth.tenant_id, p_conversation_id: body.conversation, p_case_id: body.request, p_by: auth.user.id,
  })
  if (error) {
    if (error.message.includes('request_not_found')) return fail(msg('This chat or request has changed. Open the chat again.'), 409)
    console.error('Moving a chat failed:', error.message)
    return fail(msg('Could not move the chat'), 500)
  }
  return NextResponse.json({ success: true })
}
