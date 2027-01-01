// app/api/rates/airport-services/route.ts
import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAuthenticatedClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { validateRatePayload } from '@/lib/rate-validation'
import { cleanPricingBasisFields } from '@/lib/pricing/pricing-basis'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'

export async function GET() {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied

    // Use authenticated client - RLS automatically filters by tenant
    let supabase
    try {
      supabase = await createAuthenticatedClient()
    } catch (authError) {
      console.error('Auth error creating client:', authError)
      return NextResponse.json(
        { success: false, error: msg('Authentication required') },
        { status: 401 }
      )
    }

    // Every page: PostgREST stops a plain select at 1000 rows without an
    // error, so rows past that could not be found to edit or deactivate.
    // `id` last keeps the paging stable between pages.
    const { data, error } = await fetchAllPages((from, to) =>
      supabase
        .from('airport_staff_rates')
        .select('*')
        .order('airport_code')
        .order('service_type')
        .order('id')
        .range(from, to),
    )

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    // Require authentication and get tenant info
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

    // Per group / per person / per unit (migration 393).
    const basis = cleanPricingBasisFields(body)
    if (!basis.ok) {
      return NextResponse.json({ success: false, error: basis.error }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('airport_staff_rates')
      // The form sends '' when no supplier is picked; a uuid column refuses
      // '' ("invalid input syntax for type uuid"), so "no supplier" is null —
      // as every other rate page already saves it.
      .insert([{ ...body, supplier_id: body.supplier_id || null, ...basis.fields, tenant_id }])
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
