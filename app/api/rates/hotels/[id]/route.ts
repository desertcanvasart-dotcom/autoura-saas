import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { resolveRateProperty } from '@/lib/suppliers/resolve-property'
import { checkHotelZone, syncHotelZone } from '@/lib/rates/hotel-zone'
import { sanitizeSeasons, legacyColumnMirror, ratePeriodCapError } from '@/lib/rates/rate-seasons'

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
      .from('accommodation_rates')
      .select(`
        *,
        supplier:suppliers(id, name, city, contact_phone, contact_email)
      `)
      .eq('id', id)
      .single()

    if (error) {
      console.error('GET accommodation_rates by id error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('GET accommodation_rates by id catch error:', error)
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

    // The period limit, enforced here as well as in the editor and the
    // CSV: one too many saved through the API could never be shown or corrected.
    if ('seasons' in body) {
      const capError = ratePeriodCapError(body.seasons)
      if (capError) {
        return NextResponse.json({ success: false, error: capError }, { status: 400 })
      }
    }
    const parsedSeasons = 'seasons' in body ? sanitizeSeasons(body.seasons, 'accommodation') : undefined
    const seasonsPatch: Record<string, unknown> = parsedSeasons === undefined
      ? {}
      : { seasons: parsedSeasons, ...legacyColumnMirror(parsedSeasons, 'accommodation') }
    // The hotel's area within its city (migration 470): one of the city's
    // zones, required when the city has any (owner, 2026-11-16).
    const zoneChoice = await checkHotelZone(supabase, authResult.tenant_id!, body.city, body.zone)
    if (!zoneChoice.ok) return NextResponse.json({ success: false, error: zoneChoice.error }, { status: 400 })
    const hotelProp = await resolveRateProperty(supabase, {
      tenantId: authResult.tenant_id!,
      propertyType: 'hotel',
      supplierId: body.supplier_id || null,
      name: body.property_name,
      propertyId: body.property_id,
    })


    const updateData = {
      // Dated rate periods (C3.2). Only named when the client sent them, so a
      // database without migration 305 never sees the column; the first period
      // is mirrored onto the base columns for date-less readers.
      ...rateCurrencyWriteField(body),
      // Basic info
      service_code: body.service_code,
      property_name: hotelProp.name || body.property_name,
      ...(hotelProp.property_id ? { property_id: hotelProp.property_id } : {}),
      property_type: body.property_type || 'hotel',
      city: body.city || null,
      zone: zoneChoice.zone,
      board_basis: body.board_basis || 'bb',
      tier: body.tier || 'standard',
      supplier_id: body.supplier_id || null,
      supplier_name: body.supplier_name || null,

      // Hotel contacts
      contact_name: body.contact_name || null,
      contact_email: body.contact_email || null,
      contact_phone: body.contact_phone || null,
      reservations_email: body.reservations_email || null,
      reservations_phone: body.reservations_phone || null,

      // Low Season dates
      low_season_from: body.low_season_from || null,
      low_season_to: body.low_season_to || null,

      // Low Season rates - EUR
      single_rate_eur: parseFloat(body.single_rate_eur) || 0,
      double_rate_eur: parseFloat(body.double_rate_eur) || 0,
      triple_rate_eur: parseFloat(body.triple_rate_eur) || 0,
      suite_rate_eur: parseFloat(body.suite_rate_eur) || 0,

      // Low Season rates - Non-EUR
      single_rate_non_eur: parseFloat(body.single_rate_non_eur) || 0,
      double_rate_non_eur: parseFloat(body.double_rate_non_eur) || 0,
      triple_rate_non_eur: parseFloat(body.triple_rate_non_eur) || 0,
      suite_rate_non_eur: parseFloat(body.suite_rate_non_eur) || 0,

      // High Season dates
      high_season_from: body.high_season_from || null,
      high_season_to: body.high_season_to || null,

      // High Season rates - EUR
      high_season_single_eur: parseFloat(body.high_season_single_eur) || 0,
      high_season_double_eur: parseFloat(body.high_season_double_eur) || 0,
      high_season_triple_eur: parseFloat(body.high_season_triple_eur) || 0,
      high_season_suite_eur: parseFloat(body.high_season_suite_eur) || 0,

      // High Season rates - Non-EUR
      high_season_single_non_eur: parseFloat(body.high_season_single_non_eur) || 0,
      high_season_double_non_eur: parseFloat(body.high_season_double_non_eur) || 0,
      high_season_triple_non_eur: parseFloat(body.high_season_triple_non_eur) || 0,
      high_season_suite_non_eur: parseFloat(body.high_season_suite_non_eur) || 0,

      // Peak Season dates (Period 1)
      peak_season_from: body.peak_season_from || null,
      peak_season_to: body.peak_season_to || null,

      // Peak Season dates (Period 2 - optional)
      peak_season_2_from: body.peak_season_2_from || null,
      peak_season_2_to: body.peak_season_2_to || null,

      // Peak Season rates - EUR
      peak_season_single_eur: parseFloat(body.peak_season_single_eur) || 0,
      peak_season_double_eur: parseFloat(body.peak_season_double_eur) || 0,
      peak_season_triple_eur: parseFloat(body.peak_season_triple_eur) || 0,
      peak_season_suite_eur: parseFloat(body.peak_season_suite_eur) || 0,

      // Peak Season rates - Non-EUR
      peak_season_single_non_eur: parseFloat(body.peak_season_single_non_eur) || 0,
      peak_season_double_non_eur: parseFloat(body.peak_season_double_non_eur) || 0,
      peak_season_triple_non_eur: parseFloat(body.peak_season_triple_non_eur) || 0,
      peak_season_suite_non_eur: parseFloat(body.peak_season_suite_non_eur) || 0,

      // Rate validity
      rate_valid_from: body.rate_valid_from || null,
      rate_valid_to: body.rate_valid_to || null,

      // Other
      notes: body.notes || null,
      // Room supplements (sea view, half board …) as the form lists them. The
      // column existed and the form had an editor, but this list left it out,
      // so every supplement was dropped on save. Only when the body sends them.
      ...(Array.isArray(body.supplements)
        ? { supplements: body.supplements.filter((x: unknown) => x && typeof x === 'object' && typeof (x as { type?: unknown }).type === 'string') }
        : {}),
      is_active: body.is_active !== false,
      updated_at: new Date().toISOString(),
      // LAST, so it wins: a rate IS its dated periods, and the first period is
      // mirrored onto the base columns for readers that have no travel date. It
      // used to sit at the top, where the form's own base fields overwrote it.
      ...seasonsPatch,
    }

    const { data, error } = await supabase
      .from('accommodation_rates')
      .update(updateData)
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)
      .select('*')
      .single()

    if (error) {
      console.error('PUT accommodation_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    if (data) await syncHotelZone(supabase, { tenantId: authResult.tenant_id!, rowId: data.id, propertyId: data.property_id, city: data.city, zone: zoneChoice.zone })
    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('PUT accommodation_rates catch error:', error)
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
      .from('accommodation_rates')
      .delete()
      .eq('id', id)
      .eq('tenant_id', authResult.tenant_id)

    if (error) {
      console.error('DELETE accommodation_rates error:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, message: 'Hotel deleted successfully' })
  } catch (error: any) {
    console.error('DELETE accommodation_rates catch error:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
