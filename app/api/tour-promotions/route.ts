// ============================================
// GET/POST /api/tour-promotions — Settings → Sales and discounts
// ============================================
// docs/plans/TOUR-DISCOUNTS-ASSESSMENT.md, stages 1 and 4. A coupon is a sale
// with a code (it may be for all tours). A sale is a draft until a
// manager or an admin starts it. Before its first day it can still be changed;
// once customers may have seen it, it can only be stopped. Quotes already made
// keep the end date they were promised.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { getTenantRunCurrency } from '@/lib/rates/run-currency'
import { resolveMarginPercent } from '@/lib/pricing/resolve-margin'
import { tenantToday } from '@/lib/tenant-today'
import { PROMOTION_COLUMNS, toPromotion } from '@/lib/promotions/server'
import { promotionState, readPromotionInput } from '@/lib/promotions/sale'

const bad = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })
const failed = (what: string, err: unknown) => {
  console.error(`tour-promotions ${what}:`, (err as { message?: string })?.message ?? err)
  return bad(msg('Something went wrong. Please try again.'), 500)
}

export async function GET() {
  const { supabase, tenant_id, role, error } = await requireAuth()
  if (error || !supabase || !tenant_id) return bad(msg('Authentication failed'), 401)
  const denied = roleDenied(role, 'manage')
  if (denied) return denied
  try {
    const [sales, tours, company, currency, today, uses] = await Promise.all([
      supabase.from('tour_promotions').select(`${PROMOTION_COLUMNS}, tour_promotion_tours ( tour_template_id )`)
        .eq('tenant_id', tenant_id).order('starts_on', { ascending: false }).order('created_at', { ascending: false }),
      fetchAllPages((from, to) => supabase.from('tour_templates').select('id, template_code, template_name, tour_type, duration_days, is_active')
        .eq('tenant_id', tenant_id).order('template_name').order('id').range(from, to)),
      supabase.from('tenants').select('default_margin_percent').eq('id', tenant_id).maybeSingle(),
      getTenantRunCurrency(supabase, tenant_id),
      tenantToday(supabase as never, tenant_id),
      fetchAllPages((from, to) => supabase.from('tour_promotion_uses').select('promotion_id, booking_id')
        .eq('tenant_id', tenant_id).order('booking_id').range(from, to)),
    ])
    if (sales.error || tours.error || company.error || uses.error) throw sales.error ?? tours.error ?? company.error ?? uses.error
    const used = new Map<string, number>()
    for (const u of uses.data ?? []) used.set(u.promotion_id, (used.get(u.promotion_id) ?? 0) + 1)
    return NextResponse.json({
      success: true,
      today,
      currency,
      markup: resolveMarginPercent({ tenantDefault: company.data?.default_margin_percent }).marginPercent,
      sales: (sales.data ?? []).map(({ tour_promotion_tours, ...row }) => {
        const sale = toPromotion(row)
        return { ...sale, state: promotionState(sale, today), tours: tour_promotion_tours.map(t => t.tour_template_id), uses: used.get(sale.id) ?? 0 }
      }),
      tours: (tours.data ?? []).map(t => ({
        id: t.id, code: t.template_code, name: t.template_name, dayTour: t.tour_type === 'day_tour' || t.duration_days === 1, draft: t.is_active === false,
      })),
    })
  } catch (err) {
    return failed('GET', err)
  }
}

export async function POST(request: NextRequest) {
  const { supabase, tenant_id, role, user, error } = await requireAuth()
  if (error || !supabase || !tenant_id || !user) return bad(msg('Authentication failed'), 401)
  const denied = roleDenied(role, 'manage')
  if (denied) return denied
  const body = await request.json().catch(() => ({})) as Record<string, unknown>
  // Only the server writes these tables (518); every statement names the company.
  const admin = createAdminClient()
  try {
    const id = typeof body.id === 'string' && body.id ? body.id : null
    const today = await tenantToday(admin as never, tenant_id)
    const { data: row, error: readError } = id
      ? await admin.from('tour_promotions').select(`${PROMOTION_COLUMNS}, tour_promotion_tours ( tour_template_id )`).eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
      : { data: null, error: null }
    if (readError) throw readError
    if (id && !row) return bad(msg('This sale is no longer there. Reload the page.'), 404)
    const state = row ? promotionState(toPromotion(row), today) : null
    const notSeenYet = state === 'draft' || state === 'scheduled'

    switch (body.action) {
      case 'save': {
        if (state && !notSeenYet) return bad(msg('This sale has started, so it cannot be changed. Stop it and make a new one.'), 409)
        const read = readPromotionInput(body)
        if ('error' in read) return bad(read.error)
        const tours = read.input.all_tours ? [] : [...new Set(Array.isArray(body.tours) ? body.tours.filter((t): t is string => typeof t === 'string') : [])]
        if (state === 'scheduled' && ((tours.length === 0 && !read.input.all_tours) || read.input.ends_on < today)) return bad(msg('This sale is set to start: it needs at least one tour and a last day that is not past.'))
        const { data: saved, error } = await admin.rpc('save_tour_promotion', {
          p_tenant_id: tenant_id, p_id: id, p_user: user.id, p_sale: read.input as never, p_tours: tours,
        })
        if (error?.code === '23505') return bad(`Code ${read.input.code} is taken: another coupon has it. Choose another, like ${read.input.code}2.`, 409)
        if (error) throw error
        return NextResponse.json({ success: true, id: saved })
      }
      case 'start': {
        if (!row || state !== 'draft') return bad(msg('Only a draft can be started.'), 409)
        if (row.tour_promotion_tours.length === 0 && !row.all_tours) return bad(msg('Choose at least one tour first.'))
        if (row.ends_on < today) return bad(msg('The last day of this sale is past. Change its dates first.'))
        const { error } = await admin.from('tour_promotions')
          .update({ started_at: new Date().toISOString(), started_by: user.id, updated_at: new Date().toISOString() })
          .eq('id', row.id).eq('tenant_id', tenant_id).is('started_at', null)
        if (error) throw error
        return NextResponse.json({ success: true })
      }
      case 'stop': {
        if (!row || (state !== 'live' && state !== 'scheduled')) return bad(msg('This sale is not on.'), 409)
        const { error } = await admin.from('tour_promotions')
          .update({ stopped_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', row.id).eq('tenant_id', tenant_id)
        if (error) throw error
        return NextResponse.json({ success: true })
      }
      case 'delete': {
        if (!row || !notSeenYet) return bad(msg('A sale that has started stays in the list.'), 409)
        const { error } = await admin.from('tour_promotions').delete().eq('id', row.id).eq('tenant_id', tenant_id)
        if (error) throw error
        return NextResponse.json({ success: true })
      }
      default:
        return bad(msg('Unknown action'))
    }
  } catch (err) {
    return failed('POST', err)
  }
}
