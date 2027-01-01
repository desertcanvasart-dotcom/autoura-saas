import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import type { TablesInsert } from '@/types/database.types'
import { sanitizeTiers } from '@/lib/rates/activity-tiers'
import type { Json } from '@/types/database.types'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'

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
    const category = searchParams.get('category')
    const pricingType = searchParams.get('pricing_type')
    const activeOnly = searchParams.get('active_only') === 'true'

    // Every page: PostgREST stops a plain select at 1000 rows without an
    // error, so rows past that could not be found to edit or deactivate.
    // `id` last keeps the paging stable between pages.
    const { data, error } = await fetchAllPages((from, to) => {
      let query = supabase
        .from('activity_rates')
        .select('*')
        .order('activity_name')

      if (supplierId) query = query.eq('supplier_id', supplierId)
      if (city) query = query.eq('city', city)
      if (category) query = query.eq('activity_category', category)
      if (pricingType) query = query.eq('pricing_type', pricingType)
      if (activeOnly) query = query.eq('is_active', true)
      return query.order('id').range(from, to)
    })

    if (error) {
      console.error('GET activity_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: data || [] })
  } catch (error: any) {
    console.error('GET activity_rates catch error:', error)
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

    const newRate: TablesInsert<'activity_rates'> = {
      ...rateCurrencyWriteField(body),
      tenant_id,
      service_code: body.service_code || `ACT-${Date.now().toString(36).toUpperCase()}`,
      activity_name: body.activity_name,
      activity_category: body.activity_category || null,
      activity_type: body.activity_type || null,
      duration: body.duration || null,
      city: body.city || null,
      base_rate_eur: parseFloat(body.base_rate_eur) || 0,
      base_rate_non_eur: parseFloat(body.base_rate_non_eur) || 0,
      // Add-on pricing fields
      pricing_type: body.pricing_type || 'per_person',
      // Group-size bands (C3.3). Named only when the client sent the key,
      // so a database without migration 306 never sees the column.
      ...('tiers' in body ? { tiers: sanitizeTiers(body.tiers) as unknown as Json } : {}),
      unit_label: body.unit_label || null,
      min_capacity: parseInt(body.min_capacity) || 1,
      max_capacity: parseInt(body.max_capacity) || 99,
      // Other fields
      season: body.season || null,
      rate_valid_from: body.rate_valid_from || null,
      rate_valid_to: body.rate_valid_to || null,
      supplier_id: body.supplier_id || null,
      supplier_name: body.supplier_name || null,
      notes: body.notes || null,
      is_active: body.is_active !== false
    }

    const { data, error } = await supabase
      .from('activity_rates')
      .insert(newRate)
      .select('*')
      .single()

    if (error) {
      console.error('POST activity_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('POST activity_rates catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}