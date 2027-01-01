import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { clearPreferredSiblings } from '@/lib/rates/preferred'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { resolveRateProperty } from '@/lib/suppliers/resolve-property'
import { sanitizeSeasons, legacyColumnMirror, ratePeriodCapError } from '@/lib/rates/rate-seasons'
import { cruiseLengthsToStore } from '@/lib/rates/cruise-ppd'
import { sanitizeSailingDays } from '@/lib/rates/cruise-sailing'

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
      .from('nile_cruises')
      .select(`
        *,
        supplier:supplier_id (id, name, city, contact_phone, contact_email, star_rating)
      `)
      .eq('id', id)
      .single()

    if (error) {
      console.error('GET nile_cruises by id error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('GET nile_cruises by id catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ✅ SECURITY: Require authentication - prevents unauthorized rate modification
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

    // The period cap, enforced here as well as in the editor and the
    // CSV: a seventh saved through the API could never be shown or corrected.
    if ('seasons' in body) {
      const capError = ratePeriodCapError(body.seasons)
      if (capError) {
        return NextResponse.json({ success: false, error: capError }, { status: 400 })
      }
    }
    const parsedSeasons = 'seasons' in body ? sanitizeSeasons(body.seasons, 'cruise') : undefined
    const seasonsPatch: Record<string, unknown> = parsedSeasons === undefined
      ? {}
      : { seasons: parsedSeasons, ...legacyColumnMirror(parsedSeasons, 'cruise') }
    const ship = await resolveRateProperty(supabase, {
      tenantId: authResult.tenant_id!,
      propertyType: 'ship',
      supplierId: body.supplier_id || null,
      name: body.ship_name,
      propertyId: body.property_id,
    })
    if (ship.name) body.ship_name = ship.name


    const updateData = {
      // Dated rate periods (C3.2). Only named when the client sent them, so a
      // database without migration 305 never sees the column; the first period
      // is mirrored onto the base columns for date-less readers.
      ...rateCurrencyWriteField(body),
      // Basic info
      cruise_code: body.cruise_code,
      ship_name: body.ship_name,
      ship_category: body.ship_category || 'deluxe',
      route_name: body.route_name,
      embark_city: body.embark_city || null,
      disembark_city: body.disembark_city || null,
      // What was sent, or left as it is. This wrote `[4]` when the body had no
      // length — an edit from anywhere but the form turned any ship into a
      // four-night one.
      duration_nights: cruiseLengthsToStore(body.duration_nights),
      cabin_type: body.cabin_type || 'standard',
      // Weekday keys the sailing departs on, cleaned (migration 382).
      sailing_days: sanitizeSailingDays(body.sailing_days),

      // Tier and preferences
      tier: body.tier || 'standard',
      is_preferred: body.is_preferred || false,
      is_active: body.is_active !== false,

      // Supplier + its ship (find-or-created; canonical spelling wins)
      supplier_id: body.supplier_id || null,
      ...(ship.property_id ? { property_id: ship.property_id } : {}),

      // Legacy rates (calculated from PPD)
      rate_single_eur: parseFloat(body.rate_single_eur) || 0,
      rate_double_eur: parseFloat(body.rate_double_eur) || 0,
      rate_triple_eur: body.rate_triple_eur ? parseFloat(body.rate_triple_eur) : null,

      // PPD Model - Low Season
      ppd_eur: parseFloat(body.ppd_eur) || 0,
      ppd_non_eur: parseFloat(body.ppd_non_eur) || 0,
      single_supplement_eur: parseFloat(body.single_supplement_eur) || 0,
      single_supplement_non_eur: parseFloat(body.single_supplement_non_eur) || 0,
      triple_reduction_eur: parseFloat(body.triple_reduction_eur) || 0,
      triple_reduction_non_eur: parseFloat(body.triple_reduction_non_eur) || 0,
      low_season_start: body.low_season_start || null,
      low_season_end: body.low_season_end || null,

      // PPD Model - High Season
      high_season_ppd_eur: parseFloat(body.high_season_ppd_eur) || 0,
      high_season_ppd_non_eur: parseFloat(body.high_season_ppd_non_eur) || 0,
      high_season_single_supplement_eur: parseFloat(body.high_season_single_supplement_eur) || 0,
      high_season_single_supplement_non_eur: parseFloat(body.high_season_single_supplement_non_eur) || 0,
      high_season_triple_reduction_eur: parseFloat(body.high_season_triple_reduction_eur) || 0,
      high_season_triple_reduction_non_eur: parseFloat(body.high_season_triple_reduction_non_eur) || 0,
      high_season_start: body.high_season_start || null,
      high_season_end: body.high_season_end || null,

      // PPD Model - Peak Season
      peak_season_ppd_eur: parseFloat(body.peak_season_ppd_eur) || 0,
      peak_season_ppd_non_eur: parseFloat(body.peak_season_ppd_non_eur) || 0,
      peak_season_single_supplement_eur: parseFloat(body.peak_season_single_supplement_eur) || 0,
      peak_season_single_supplement_non_eur: parseFloat(body.peak_season_single_supplement_non_eur) || 0,
      peak_season_triple_reduction_eur: parseFloat(body.peak_season_triple_reduction_eur) || 0,
      peak_season_triple_reduction_non_eur: parseFloat(body.peak_season_triple_reduction_non_eur) || 0,
      peak_season_1_start: body.peak_season_1_start || null,
      peak_season_1_end: body.peak_season_1_end || null,
      peak_season_2_start: body.peak_season_2_start || null,
      peak_season_2_end: body.peak_season_2_end || null,

      // Rate validity
      rate_valid_from: body.rate_valid_from || null,
      rate_valid_to: body.rate_valid_to || null,

      // Other
      meals_included: body.meals_included || 'full_board',
      sightseeing_included: body.sightseeing_included || false,
      description: body.description || null,
      notes: body.notes || null,
      // Only when sent: the cruise form has no supplements field, and every save
      // wrote [] over what the row had.
      ...(Array.isArray(body.supplements) ? { supplements: body.supplements } : {}),

      updated_at: new Date().toISOString(),
      // LAST, so it wins: a rate IS its dated periods, and the first period is
      // mirrored onto the base columns for readers that have no travel date. It
      // used to sit at the top, where the form's own base fields overwrote it.
      ...seasonsPatch,
    }

    // One preferred ship per tier (migration 354): flagging this one clears
    // its siblings first, so the form can never trip the index.
    if (updateData.is_preferred) {
      const cleared = await clearPreferredSiblings(supabase, 'nile_cruises', authResult.tenant_id!, updateData, id)
      if (cleared.error) return NextResponse.json({ success: false, error: cleared.error }, { status: 500 })
    }

    const { data, error } = await supabase
      .from('nile_cruises')
      .update(updateData)
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
      .select(`*, supplier:supplier_id (id, name)`)
      .single()

    if (error) {
      console.error('PUT nile_cruises error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('PUT nile_cruises catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // ✅ SECURITY: Require authentication - prevents unauthorized rate deletion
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
      .from('nile_cruises')
      .delete()
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)

    if (error) {
      console.error('DELETE nile_cruises error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Cruise deleted successfully' })
  } catch (error: any) {
    console.error('DELETE nile_cruises catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
