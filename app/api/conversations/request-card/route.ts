import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { cleanValue, isCardField, CARD_FIELDS, type CardValue } from '@/lib/request-card/fields'
import { passportBasis } from '@/lib/passport-basis'

// ============================================
// /api/conversations/request-card: a request's trip details (migration 560)
// ============================================
// GET   ?request=<sales case>: what is confirmed and what the AI suggests.
//       null where the company does not have chats read.
// POST  { request, set?, drop?, read? }
//       set   {field: value}: confirmed or corrected by a person ('' empties it)
//       drop  [field]: suggestions turned down
//       read  <conversation>: read that chat again, now

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth } = ctx
  const id = request.nextUrl.searchParams.get('request')
  if (!isUuid(id)) return fail(msg('Choose the request.'))
  const [feature, card] = await Promise.all([
    auth.supabase.from('tenant_features').select('reads_requests').eq('tenant_id', auth.tenant_id).maybeSingle(),
    auth.supabase.from('request_cards').select('details, suggested, read_at, read_failed_at').eq('case_id', id).eq('tenant_id', auth.tenant_id).maybeSingle(),
  ])
  if (feature.error ?? card.error) {
    console.error('Request card failed:', (feature.error ?? card.error)?.message)
    return fail(msg('Could not load the trip details'), 500)
  }
  if (!feature.data?.reads_requests) return NextResponse.json({ success: true, data: null })
  return NextResponse.json({ success: true, data: {
    details: card.data?.details ?? {}, suggested: card.data?.suggested ?? {},
    readAt: card.data?.read_at ?? null, failed: Boolean(card.data?.read_failed_at),
  } })
}

export async function POST(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth } = ctx
  const body = await request.json().catch(() => null) as { request?: unknown; set?: unknown; drop?: unknown; read?: unknown } | null
  if (!isUuid(body?.request)) return fail(msg('Choose the request.'))
  const db = adminDb()

  if (body.read !== undefined) {
    if (!isUuid(body.read)) return fail(msg('Choose the chat.'))
    const [feature, about] = await Promise.all([
      db.from('tenant_features').select('reads_requests').eq('tenant_id', auth.tenant_id).maybeSingle(),
      db.from('conversation_requests').select('case_id').eq('conversation_id', body.read).eq('tenant_id', auth.tenant_id)
        .order('from_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (feature.error ?? about.error) return fail(msg('Could not read the chat'), 500)
    if (!feature.data?.reads_requests || about.data?.case_id !== body.request) return fail(msg('This chat has changed. Open it again.'), 409)
    const now = new Date().toISOString()
    const { error } = await db.from('chat_readings').upsert({ conversation_id: body.read, tenant_id: auth.tenant_id, due_at: now, waiting_since: now, tries: 0 }, { onConflict: 'conversation_id' })
    if (error) {
      console.error('Reading a chat again failed:', error.message)
      return fail(msg('Could not read the chat'), 500)
    }
    return NextResponse.json({ success: true })
  }

  const set: Record<string, CardValue | null> = {}
  for (const [k, raw] of Object.entries((body.set && typeof body.set === 'object' ? body.set : {}) as Record<string, unknown>)) {
    if (!isCardField(k)) return fail(msg('That is not a detail of the card.'))
    const empty = raw === null || raw === '' || (Array.isArray(raw) && raw.length === 0)
    const value = empty ? null : cleanValue(k, raw)
    if (!empty && value === null) return fail(`${CARD_FIELDS.find(f => f.key === k)!.label}: that value cannot be used.`)
    set[k] = value
  }
  const drop = Array.isArray(body.drop) ? body.drop.filter(isCardField) : []
  if (!Object.keys(set).length && !drop.length) return fail(msg('Nothing to save.'))

  const basis = typeof set.nationality === 'string' ? passportBasis(set.nationality) : null
  const { error } = await db.rpc('answer_request_card', {
    p_tenant_id: auth.tenant_id, p_case_id: body.request, p_set: set, p_drop: drop, p_by: auth.user.id,
    p_passport: basis === 'eu' ? 'euro_passport' : basis === 'non_eu' ? 'other_passport' : null,
  })
  if (error) {
    if (error.message.includes('request_not_found')) return fail(msg('This request has changed. Open the chat again.'), 409)
    console.error('Request card not saved:', error.message)
    return fail(msg('Could not save the trip details'), 500)
  }
  return NextResponse.json({ success: true })
}
