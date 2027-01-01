import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { clearPreferredSiblings } from '@/lib/rates/preferred'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { mealRateLists, touchesMeals } from '@/lib/meals/meal-rate-meals'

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

    const { data, error } = await supabase
      .from('meal_rates')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      console.error('GET meal_rate error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('GET meal_rate catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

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

    const updateData: Record<string, any> = {}
Object.assign(updateData, rateCurrencyWriteField(body))

    if (body.service_code !== undefined) updateData.service_code = body.service_code
    if (body.restaurant_name !== undefined) updateData.restaurant_name = body.restaurant_name
    // One price for every meal it covers (467). The form sends the whole list
    // (`meal_types`); a body that names only `meal_type` keeps the further
    // meals the row already has unless it says otherwise.
    if (touchesMeals(body)) {
      if (Array.isArray(body.meal_types) || 'other_meal_types' in body) {
        const meals = mealRateLists(body)
        updateData.meal_type = meals.meal_type
        updateData.other_meal_types = meals.other_meal_types
      } else {
        updateData.meal_type = body.meal_type || null
        if (!updateData.meal_type) updateData.other_meal_types = []
      }
    }
    if (body.cuisine_type !== undefined) updateData.cuisine_type = body.cuisine_type || null
    if (body.restaurant_type !== undefined) updateData.restaurant_type = body.restaurant_type || null
    if (body.city !== undefined) updateData.city = body.city || null
    if (body.base_rate_eur !== undefined) updateData.base_rate_eur = parseFloat(body.base_rate_eur) || 0
    if (body.base_rate_non_eur !== undefined) updateData.base_rate_non_eur = parseFloat(body.base_rate_non_eur) || 0
    if (body.season !== undefined) updateData.season = body.season || null
    if (body.rate_valid_from !== undefined) updateData.rate_valid_from = body.rate_valid_from || null
    if (body.rate_valid_to !== undefined) updateData.rate_valid_to = body.rate_valid_to || null
    if (body.supplier_id !== undefined) updateData.supplier_id = body.supplier_id || null
    if (body.supplier_name !== undefined) updateData.supplier_name = body.supplier_name || null
    // 'standard', never NULL — see the POST route: a NULL tier is unpriceable.
    if (body.tier !== undefined) updateData.tier = body.tier || 'standard'
    if (body.meal_category !== undefined) updateData.meal_category = body.meal_category || null
    if (body.dietary_options !== undefined) updateData.dietary_options = body.dietary_options || []
    if (body.per_person_rate !== undefined) updateData.per_person_rate = body.per_person_rate
    if (body.minimum_pax !== undefined) updateData.minimum_pax = body.minimum_pax ? parseInt(body.minimum_pax) : null
    if (body.notes !== undefined) updateData.notes = body.notes || null
    if (body.is_preferred !== undefined) updateData.is_preferred = body.is_preferred === true
    if (body.is_active !== undefined) updateData.is_active = body.is_active

    // One preferred restaurant per tier + meal (migration 354): flagging this
    // one clears its siblings first, so the form can never trip the index.
    if (updateData.is_preferred === true) {
      const { data: current } = await supabase.from('meal_rates').select('tier, meal_type, other_meal_types').eq('id', id).eq('tenant_id', authResult.tenant_id).maybeSingle()
      const scopeRow = { ...(current || {}), ...updateData }
      const cleared = await clearPreferredSiblings(supabase, 'meal_rates', authResult.tenant_id!, scopeRow, id)
      if (cleared.error) return NextResponse.json({ success: false, error: cleared.error }, { status: 500 })
    }

    const { data, error } = await supabase
      .from('meal_rates')
      .update(updateData)
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
      .select('*')
      .single()

    if (error) {
      console.error('PUT meal_rate error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('PUT meal_rate catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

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

    const { error } = await supabase
      .from('meal_rates')
      .delete()
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)

    if (error) {
      console.error('DELETE meal_rate error:', error)
      
      // Check for foreign key constraint violation
      if (error.code === '23503' || error.message.includes('foreign key constraint')) {
        return NextResponse.json({ 
          success: false, 
          error: msg('This meal rate cannot be deleted because it is being used in one or more tour itineraries. Please remove it from those tours first, or deactivate the rate instead of deleting it.')
        }, { status: 409 }) // 409 Conflict
      }
      
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('DELETE meal_rate catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}