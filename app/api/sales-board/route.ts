import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { roleAllows } from '@/lib/api-role-gate'
import { loadFxContext, convertMoneyRows } from '@/lib/fx-report'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { contactsOf, readCases, recentSteps } from '@/lib/sales/read'
import { toCard } from '@/lib/sales/board'
import { quietSince } from '@/lib/sales/quiet'

// GET /api/sales-board?scope=open|completed|closed&days=30|90|365|all
// The cards of the sales board (migration 507). Open cases load first; the
// finished and closed ones only when asked for.

const DAYS: Record<string, number> = { '30': 30, '90': 90, '365': 365 }

export async function GET(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card, currency } = ctx
  const params = request.nextUrl.searchParams
  const asked = params.get('scope')
  const scope = asked === 'completed' || asked === 'closed' ? asked : 'open'
  const days = DAYS[params.get('days') ?? '']

  const [{ data, error }, recent] = await Promise.all([
    readCases(auth.supabase, auth.tenant_id, scope, card.today, days ? new Date(card.now.getTime() - days * 864e5) : undefined),
    scope === 'open' ? recentSteps(auth.supabase, auth.tenant_id, card.now).catch((e: Error) => e) : null,
  ])
  if (error || recent instanceof Error) {
    console.error('Sales board failed:', error?.message ?? (recent as Error).message)
    return fail(msg('Could not load the sales board'), 500)
  }
  // Only the search and Block need these: without them the board still opens.
  const contacts = await contactsOf(auth.supabase, auth.tenant_id, data.map(c => c.client_id)).catch((e: Error) => {
    console.error('Sales board: contacts failed:', e.message)
    return null
  })
  const cards = data.map(c => ({
    ...toCard(c, card), quietSince: recent && quietSince(c, recent, card.now), ...contacts?.get(c.client_id),
  }))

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
  if (!isUuid(body?.client_id)) return fail(msg('Choose a client.'))

  const { data: id, error } = await adminDb().rpc('open_sales_case', {
    p_tenant_id: auth.tenant_id, p_client_id: body.client_id, p_kind: 'request', p_source: 'direct',
    p_at: card.now.toISOString(), p_by: auth.user.id,
  })
  if (error) {
    console.error('New sales request failed:', error.message)
    return fail(msg('Could not add the request'), 500)
  }
  if (!id) return fail(msg('This client is blocked, or is not one of yours.'), 404)
  return NextResponse.json({ success: true, data: { id } })
}
