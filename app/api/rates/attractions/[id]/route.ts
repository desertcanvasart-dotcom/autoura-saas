// ============================================
// INDIVIDUAL ATTRACTION API
// File: app/api/rates/attractions/[id]/route.ts
// 
// Handles GET, PUT, DELETE for single attraction
// Uses entrance_fees table
// ============================================

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { officialUrlWriteField } from '@/lib/rates/official-url'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'

// GET - Fetch single attraction
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params
    
    const { data, error } = await supabase
      .from('entrance_fees')
      .select('*')
      .eq('id', id)
      .single()
    
    if (error) {
      console.error('[Attraction API] Error fetching:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
    
    if (!data) {
      return NextResponse.json({ success: false, error: msg('Attraction not found') }, { status: 404 })
    }
    
    // Transform for frontend
    const transformed = {
      id: data.id,
      service_code: data.service_code,
      attraction_name: data.attraction_name,
      city: data.city,
      fee_type: data.fee_type,
      eur_rate: data.eur_rate,
      non_eur_rate: data.non_eur_rate,
      student_discount_percentage: data.student_discount_percentage,
      child_discount_percent: data.child_discount_percent,
      season: data.season,
      rate_valid_from: data.rate_valid_from,
      rate_valid_to: data.rate_valid_to,
      category: data.category,
      notes: data.notes,
      is_active: data.is_active !== false,
      is_addon: data.is_addon || false,
      is_sellable_extra: (data as Record<string, unknown>).is_sellable_extra === true,
      addon_note: data.addon_note,
      supplier_id: data.supplier_id,
      rate_currency: data.rate_currency ?? null,
      official_url: data.official_url ?? null,
      created_at: data.created_at,
      updated_at: data.updated_at
    }
    
    return NextResponse.json({ success: true, data: transformed })
    
  } catch (error: any) {
    console.error('[Attraction API] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// PUT - Update attraction
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const { id } = await params
    const body = await request.json()
    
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

    // Build update object - only include fields that are provided
    const updateData: Record<string, any> = {
      ...rateCurrencyWriteField(body),
      ...official.fields,
      updated_at: new Date().toISOString()
    }
    
    if (service_code !== undefined) updateData.service_code = service_code
    if (attraction_name !== undefined) updateData.attraction_name = attraction_name
    if (city !== undefined) updateData.city = city
    if (fee_type !== undefined) updateData.fee_type = fee_type
    if (eur_rate !== undefined) updateData.eur_rate = eur_rate
    if (non_eur_rate !== undefined) updateData.non_eur_rate = non_eur_rate
    if (student_discount_percentage !== undefined) updateData.student_discount_percentage = student_discount_percentage
    if (child_discount_percent !== undefined) updateData.child_discount_percent = child_discount_percent
    if (season !== undefined) updateData.season = season
    if (rate_valid_from !== undefined) updateData.rate_valid_from = rate_valid_from
    if (rate_valid_to !== undefined) updateData.rate_valid_to = rate_valid_to
    if (category !== undefined) updateData.category = category
    if (notes !== undefined) updateData.notes = notes
    if (is_active !== undefined) updateData.is_active = is_active
    if (is_addon !== undefined) updateData.is_addon = is_addon
    if (body.is_sellable_extra !== undefined) updateData.is_sellable_extra = body.is_sellable_extra === true
    if (addon_note !== undefined) updateData.addon_note = addon_note
    if (supplier_id !== undefined) updateData.supplier_id = supplier_id || null
    
    const { data, error } = await supabase
      .from('entrance_fees')
      .update(updateData)
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
      .select()
      .single()
    
    if (error) {
      console.error('[Attraction API] Error updating:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({ 
      success: true, 
      data,
      message: 'Attraction updated successfully'
    })
    
  } catch (error: any) {
    console.error('[Attraction API] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

// DELETE - Delete attraction
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

    const { id } = await params
    
    // First check if attraction exists
    const { data: existing } = await supabase
      .from('entrance_fees')
      .select('id, attraction_name')
      .eq('id', id)
      .single()
    
    if (!existing) {
      return NextResponse.json({ success: false, error: msg('Attraction not found') }, { status: 404 })
    }
    
    // Check if attraction is used in any itinerary services. A line keeps no
    // rate id, so its NAME is matched — exactly, whatever the case. A substring
    // match refused "Karnak Temple" because some trip had "Karnak Temple Sound
    // & Light", and a name with % or _ matched unrelated lines.
    const exactName = String(existing.attraction_name ?? '').replace(/[\\%_]/g, ch => `\\${ch}`)
    const { data: usedIn } = await supabase
      .from('itinerary_services')
      .select('id')
      .ilike('service_name', exactName)
      .limit(1)
    
    if (usedIn && usedIn.length > 0) {
      return NextResponse.json({ 
        success: false, 
        error: msg('Cannot delete: This attraction is used in existing itineraries. Consider deactivating it instead.') 
      }, { status: 400 })
    }
    
    const { error } = await supabase
      .from('entrance_fees')
      .delete()
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
    
    if (error) {
      console.error('[Attraction API] Error deleting:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Attraction deleted successfully'
    })
    
  } catch (error: any) {
    console.error('[Attraction API] Error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}