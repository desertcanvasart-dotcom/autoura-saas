import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { clearPreferredSiblings } from '@/lib/rates/preferred'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { validateRatePayload } from '@/lib/rate-validation'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { mealRateLists } from '@/lib/meals/meal-rate-meals'

export async function GET(request: NextRequest) {
  try {
    // ✅ SECURITY: Require authentication - protects pricing data
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const searchParams = request.nextUrl.searchParams
    const supplierId = searchParams.get('supplier_id')
    const city = searchParams.get('city')
    const mealType = searchParams.get('meal_type')
    const cuisineType = searchParams.get('cuisine_type')
    const tier = searchParams.get('tier')
    const activeOnly = searchParams.get('active_only') === 'true'

    // Every page: PostgREST stops a plain select at 1000 rows without an
    // error, so rows past that could not be found to edit or deactivate.
    // `id` last keeps the paging stable between pages.
    const { data, error } = await fetchAllPages((from, to) => {
      let query = supabase
        .from('meal_rates')
        .select('*')
        .order('restaurant_name')

      if (supplierId) query = query.eq('supplier_id', supplierId)
      if (city) query = query.eq('city', city)
      // A price serves the meal when it is its first meal or one of the
      // further meals it covers (migration 467).
      if (mealType) query = query.or(`meal_type.eq."${mealType.replace(/"/g, '')}",other_meal_types.cs.{"${mealType.replace(/"/g, '')}"}`)
      if (cuisineType) query = query.eq('cuisine_type', cuisineType)
      if (tier) query = query.eq('tier', tier)
      if (activeOnly) query = query.eq('is_active', true)
      return query.order('id').range(from, to)
    })

    if (error) {
      console.error('GET meal_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: data || [] })
  } catch (error: any) {
    console.error('GET meal_rates catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    // ✅ SECURITY: Require authentication - protects pricing data
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    // Rates and suppliers are the managers' area (the sidebar's Suppliers &
    // Rates group); RLS checks only the tenant, so the role is checked here.
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const body = await request.json()

    const rateCheck = validateRatePayload(body)
    if (!rateCheck.ok) {
      return NextResponse.json(
        { success: false, error: msg('Invalid rate values'), violations: rateCheck.errors },
        { status: 400 }
      )
    }

    // One price for every meal it covers (467): the first meal and the rest.
    const meals = mealRateLists(body)

    const newRate = {
      ...rateCurrencyWriteField(body),
      tenant_id,
      service_code: body.service_code || `MEAL-${Date.now().toString(36).toUpperCase()}`,
      restaurant_name: body.restaurant_name,
      meal_type: meals.meal_type,
      other_meal_types: meals.other_meal_types,
      cuisine_type: body.cuisine_type || null,
      restaurant_type: body.restaurant_type || null,
      city: body.city || null,
      base_rate_eur: parseFloat(body.base_rate_eur) || 0,
      base_rate_non_eur: parseFloat(body.base_rate_non_eur) || 0,
      season: body.season || null,
      rate_valid_from: body.rate_valid_from || null,
      rate_valid_to: body.rate_valid_to || null,
      supplier_id: body.supplier_id || null,
      supplier_name: body.supplier_name || null,
      // 'standard', never NULL: the engine matches meals with a strict
      // .eq('tier', …), so a NULL-tier row is permanently unpriceable — a
      // silent hole no other rates API can produce (A-item 20).
      tier: body.tier || 'standard',
      meal_category: body.meal_category || null,
      dietary_options: body.dietary_options || [],
      per_person_rate: body.per_person_rate !== false,
      minimum_pax: body.minimum_pax ? parseInt(body.minimum_pax) : null,
      notes: body.notes || null,
      is_preferred: body.is_preferred === true,
      is_active: body.is_active !== false
    }

    // One preferred restaurant per tier + meal (migration 354) — every meal
    // this price covers (467).
    if (newRate.is_preferred) {
      const cleared = await clearPreferredSiblings(supabase, 'meal_rates', authResult.tenant_id!, newRate, '00000000-0000-0000-0000-000000000000')
      if (cleared.error) return NextResponse.json({ success: false, error: cleared.error }, { status: 500 })
    }

    const { data, error } = await supabase
      .from('meal_rates')
      .insert(newRate)
      .select('*')
      .single()

    if (error) {
      console.error('POST meal_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('POST meal_rates catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}