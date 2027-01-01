import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { childRulesError, cleanChildRules } from '@/lib/pricing/child-price'
import type { Json } from '@/types/database.types'
import { cleanMarkupByType, markupByTypeError, MARKUP_MAX, type MarkupByType } from '@/lib/pricing/markup'

// ============================================
// /api/settings/pricing — the company's pricing defaults (migration 456)
// ============================================
// Cost calculation mode, default service tier and markup on supplier cost,
// used for every new quote and itinerary (each can still override them), and
// whether the public rate leaves flights out (migration 502). Types of
// service may have a markup of their own (migration 511), and children pay
// the company's own shares of the adult price (migration 512).
// Everyone who works reads them; only owners and admins change them.

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id } = auth
  const { data, error } = await supabase
    .from('tenants')
    // The quote currency rides along for the Quote Builder's fresh grid.
    .select('default_cost_mode, default_tier, default_margin_percent, markup_by_type, child_rules, default_quote_currency, public_rate_excludes_flights')
    .eq('id', tenant_id)
    .single()
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data })
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const { supabase, tenant_id } = auth

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ success: false, error: msg('Nothing to save') }, { status: 400 })

  const patch: { default_cost_mode?: string; default_tier?: string | null; default_margin_percent?: number | null; markup_by_type?: MarkupByType | null; child_rules?: Json | null; public_rate_excludes_flights?: boolean } = {}
  if ('default_cost_mode' in body) {
    if (body.default_cost_mode !== 'auto' && body.default_cost_mode !== 'manual') {
      return NextResponse.json({ success: false, error: msg('Cost calculation is auto or manual') }, { status: 400 })
    }
    patch.default_cost_mode = body.default_cost_mode
  }
  if ('default_tier' in body) {
    const t = body.default_tier
    if (t !== null && (typeof t !== 'string' || t.trim() === '' || t.length > 64)) {
      return NextResponse.json({ success: false, error: msg('Choose a service tier') }, { status: 400 })
    }
    patch.default_tier = t === null ? null : t.trim()
  }
  if ('default_margin_percent' in body) {
    const m = body.default_margin_percent
    if (m !== null && (typeof m !== 'number' || !Number.isFinite(m) || m < 0 || m > MARKUP_MAX)) {
      return NextResponse.json({ success: false, error: `The markup must be between 0 and ${MARKUP_MAX}%` }, { status: 400 })
    }
    patch.default_margin_percent = m === null ? null : Math.round(m * 100) / 100
  }

  if ('markup_by_type' in body) {
    const problem = markupByTypeError(body.markup_by_type)
    if (problem) return NextResponse.json({ success: false, error: problem }, { status: 400 })
    patch.markup_by_type = cleanMarkupByType(body.markup_by_type)
  }

  if ('child_rules' in body) {
    const problem = childRulesError(body.child_rules)
    if (problem) return NextResponse.json({ success: false, error: problem }, { status: 400 })
    patch.child_rules = cleanChildRules(body.child_rules) as Json | null
  }

  if ('public_rate_excludes_flights' in body) {
    if (typeof body.public_rate_excludes_flights !== 'boolean') {
      return NextResponse.json({ success: false, error: msg('Flights in the public price: included or not') }, { status: 400 })
    }
    patch.public_rate_excludes_flights = body.public_rate_excludes_flights
  }

  const { data, error } = await supabase
    .from('tenants')
    .update(patch)
    .eq('id', tenant_id)
    .select('default_cost_mode, default_tier, default_margin_percent, markup_by_type, child_rules, public_rate_excludes_flights')
    .single()
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true, data })
}
