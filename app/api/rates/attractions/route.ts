// ============================================
// ATTRACTIONS API
// File: app/api/rates/attractions/route.ts
// 
// Handles CRUD operations for attraction/entrance fee rates
// Uses entrance_fees table
// ============================================

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { officialUrlWriteField } from '@/lib/rates/official-url'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { validateRatePayload } from '@/lib/rate-validation'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'

// GET - Fetch all attractions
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
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied
    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(request.url)
    const city = searchParams.get('city')
    const category = searchParams.get('category')
    const activeOnly = searchParams.get('active_only') === 'true'
    const addonsOnly = searchParams.get('addons_only') === 'true'
    
    // Every page: PostgREST stops a plain select at 1000 rows without an
    // error, so rows past that could not be found to edit or deactivate.
    // `id` last keeps the paging stable between pages.
    const { data, error } = await fetchAllPages((from, to) => {
      let query = supabase
        .from('entrance_fees')
        .select('*')
        .order('attraction_name', { ascending: true })
    
      if (city) {
        query = query.eq('city', city)
      }
    
      if (category) {
        query = query.eq('category', category)
      }
    
      if (activeOnly) {
        query = query.eq('is_active', true)
      }
    
      if (addonsOnly) {
        query = query.eq('is_addon', true)
      }
      return query.order('id').range(from, to)
    })
    
    if (error) {
      console.error('[Attractions API] Error fetching:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
    
    // Transform field names for frontend compatibility
    const transformedData = data?.map((item: any) => ({
      id: item.id,
      service_code: item.service_code || `ENT-${item.id?.substring(0, 6).toUpperCase()}`,
      attraction_name: item.attraction_name,
      city: item.city,
      fee_type: item.fee_type || 'standard',
      eur_rate: item.eur_rate,
      non_eur_rate: item.non_eur_rate,
      student_discount_percentage: item.student_discount_percentage,
      child_discount_percent: item.child_discount_percent,
      season: item.season,
      rate_valid_from: item.rate_valid_from,
      rate_valid_to: item.rate_valid_to,
      category: item.category,
      notes: item.notes,
      is_active: item.is_active !== false, // Default to true if not set
      is_addon: item.is_addon || false,
      // A site the customer can pay to ADD (migration 321) — separate from is_addon.
      is_sellable_extra: (item as Record<string, unknown>).is_sellable_extra === true,
      addon_note: item.addon_note,
      supplier_id: item.supplier_id,
      // The currency the amounts are stored in (migration 295). PR #235 wired
      // the WRITE side of this route but not this hand-built read shape, so
      // an EGP row rendered as EUR and the edit form reopened on the default.
      rate_currency: item.rate_currency ?? null,
      official_url: item.official_url ?? null,
      created_at: item.created_at,
      updated_at: item.updated_at
    })) || []
    
    return NextResponse.json({ 
      success: true, 
      data: transformedData,
      count: transformedData.length
    })
    
  } catch (error: any) {
    console.error('[Attractions API] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// POST - Create new attraction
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
    
    const {
      service_code,
      attraction_name,
      city,
      fee_type,
      eur_rate,
      non_eur_rate,
      student_discount_percentage,
      child_discount_percent,
      season,
      rate_valid_from,
      rate_valid_to,
      category,
      notes,
      is_active,
      is_addon,
      addon_note,
      supplier_id
    } = body
    
    const official = officialUrlWriteField(body)
    if (!official.ok) return NextResponse.json({ success: false, error: official.error }, { status: 400 })

    // Validate required fields
    if (!attraction_name || !city) {
      return NextResponse.json({ 
        success: false, 
        error: msg('Attraction name and city are required') 
      }, { status: 400 })
    }
    
    const { data, error } = await supabase
      .from('entrance_fees')
      .insert({
        // The row belongs to the caller's workspace. Every other rate route
        // stamps this; this one never did, and since migration 259 the
        // insert policy on entrance_fees is `tenant_id = get_user_tenant_id()`,
        // so a NULL tenant_id was rejected by RLS on every manual add.
        tenant_id,
        ...rateCurrencyWriteField(body),
        ...official.fields,
        service_code: service_code || `ENT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        attraction_name,
        city,
        fee_type: fee_type || 'standard',
        // `?? null`, not `|| 0`. This is where "unpriced" used to become
        // "free": saving an attraction before entering a price stored 0, and
        // every consumer read 0 as a real price. Since migration 278 the
        // column is nullable with no default, so an omitted rate stays NULL
        // and the pricing engine reports it as a hole. A deliberate 0 (an
        // attraction with no entry ticket) still survives, because `??` only
        // falls through on null/undefined.
        eur_rate: eur_rate ?? null,
        non_eur_rate: non_eur_rate ?? null,
        student_discount_percentage: student_discount_percentage || null,
        child_discount_percent: child_discount_percent || null,
        season: season || 'all_year',
        rate_valid_from,
        rate_valid_to,
        category,
        notes,
        is_active: is_active !== false,
        is_addon: is_addon || false,
        addon_note: addon_note || null,
        supplier_id: supplier_id || null
      })
      .select()
      .single()
    
    if (error) {
      console.error('[Attractions API] Error creating:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({ 
      success: true, 
      data,
      message: 'Attraction created successfully'
    })
    
  } catch (error: any) {
    console.error('[Attractions API] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}