import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { roleAllows } from '@/lib/api-role-gate'
import { loadFxContext, convertMoneyRows } from '@/lib/fx-report'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { toCard } from '@/lib/sales/board'
import type { CaseFacts } from '@/lib/sales/stage'

// GET /api/sales-board?scope=open|completed|closed&days=30|90|365|all
// The cards of the sales board (migration 507). Open cases load first; the
// finished and closed ones only when asked for.

const DAYS: Record<string, number> = { '30': 30, '90': 90, '365': 365 }

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card, currency } = ctx
  const params = request.nextUrl.searchParams
  const scope = ['completed', 'closed'].includes(params.get('scope') ?? '') ? params.get('scope')! : 'open'
  const days = DAYS[params.get('days') ?? '']

  const { data, error } = await fetchAllPages<CaseFacts, { message: string }>((a, b) =>
    auth.supabase
      .rpc('sales_board_cards', {
        p_tenant_id: auth.tenant_id, p_scope: scope, p_today: card.today,
        ...(days ? { p_from: new Date(card.now.getTime() - days * 864e5).toISOString() } : {}),
      })
      .order('opened_at', { ascending: false })
      .order('id')
      .range(a, b) as never)
  if (error) {
    console.error('Sales board failed:', error.message)
    return fail('Could not load the sales board', 500)
  }
  const cards = data.map(c => toCard(c, card))

  // Column totals are for managers and admins (owner, 2026-12-07); everyone
  // sees the value on each card.
  const seesTotals = roleAllows(auth.role, 'manage')
  if (seesTotals) {
    const priced = cards.flatMap(c => (c.value ? [{ id: c.id, amount: c.value.amount, currency: c.value.currency }] : []))
    const fx = await loadFxContext(auth.supabase, { currencies: priced.map(p => p.currency), reportingCurrency: currency })
    const converted = new Map(
      convertMoneyRows(fx, priced, { currency: p => p.currency, date: () => card.today, fields: ['amount'], kind: 'revenue' })
        .rows.map(r => [r.id, r.amount]),
    )
    for (const c of cards) c.reportValue = converted.get(c.id) ?? null
  }

  return NextResponse.json({
    success: true,
    data: { cards, seesTotals, currency, workingHours: card.hours, timeZone: card.timeZone },
  })
}

// POST /api/sales-board { client_id }: "New request" for someone we know.
// Their request without a booking if there is one, else a new one.
export async function POST(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const body = await request.json().catch(() => null) as { client_id?: unknown } | null
  if (!isUuid(body?.client_id)) return fail('Choose a client.')

  const { data: id, error } = await adminDb().rpc('open_sales_case', {
    p_tenant_id: auth.tenant_id, p_client_id: body.client_id, p_kind: 'request', p_source: 'direct',
    p_at: card.now.toISOString(), p_by: auth.user.id,
  })
  if (error) {
    console.error('New sales request failed:', error.message)
    return fail('Could not add the request', 500)
  }
  if (!id) return fail('This client is blocked, or is not one of yours.', 404)
  return NextResponse.json({ success: true, data: { id } })
}
