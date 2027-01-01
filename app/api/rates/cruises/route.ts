import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { rateCurrencyWriteField } from '@/lib/rates/rate-currency'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { resolveRateProperty } from '@/lib/suppliers/resolve-property'
import { validateRatePayload } from '@/lib/rate-validation'
import { sanitizeSeasons, legacyColumnMirror, ratePeriodCapError } from '@/lib/rates/rate-seasons'
import { cruiseLengthsToStore } from '@/lib/rates/cruise-ppd'
import { sanitizeSailingDays } from '@/lib/rates/cruise-sailing'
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
    const shipName = searchParams.get('ship_name')
    const route = searchParams.get('route')
    const activeOnly = searchParams.get('active_only') === 'true'

    // Every page: PostgREST stops a plain select at 1000 rows without an
    // error, so rows past that could not be found to edit or deactivate.
    // `id` last keeps the paging stable between pages.
    const { data, error } = await fetchAllPages((from, to) => {
      let query = supabase
        .from('nile_cruises')
        .select(`
          *,
          supplier:supplier_id (id, name, city, contact_phone, contact_email, star_rating)
        `)
        .order('ship_name')
        .order('cabin_type')

      if (supplierId) query = query.eq('supplier_id', supplierId)
      if (shipName) query = query.ilike('ship_name', `%${shipName}%`)
      // Column is route_name; `route` does not exist, so any request carrying
      // the route filter 400'd on a nonexistent column.
      if (route) query = query.eq('route_name', route)
      if (activeOnly) query = query.eq('is_active', true)
      return query.order('id').range(from, to)
    })

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('Error fetching cruises:', error)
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
    const { supabase } = authResult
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

    // Include supplier_id in insert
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

    // Supplier-HAS-properties (Phase 1): link the rate to its ship, creating
    // the property under the supplier when it does not exist yet. The
    // property's canonical name wins over the payload spelling.
    const ship = await resolveRateProperty(supabase, {
      tenantId: authResult.tenant_id!,
      propertyType: 'ship',
      supplierId: body.supplier_id || null,
      name: body.ship_name,
      propertyId: body.property_id,
    })

    const newCruise = {
      // Dated rate periods (C3.2). Only named when the client sent them, so a
      // database without migration 305 never sees the column; the first period
      // is mirrored onto the base columns for date-less readers.
      ...rateCurrencyWriteField(body),
      ...body,
      // The lengths sent, or NULL — never the column default, which used to make
      // a cruise saved without a length a four-night one (migration 378).
      duration_nights: cruiseLengthsToStore(body.duration_nights) ?? null,
      // Weekday keys the sailing departs on, cleaned (migration 382); empty =
      // no fixed day. Sanitized so a stray value never trips the CHECK.
      sailing_days: sanitizeSailingDays(body.sailing_days),
      supplier_id: body.supplier_id || null,
      // Omitted when null so a database that has not run the migration yet
      // (an install mid-upgrade) still saves the rate.
      ...(ship.property_id ? { property_id: ship.property_id } : {}),
      ...(ship.name ? { ship_name: ship.name } : {}),
      // LAST, so it wins: a rate IS its dated periods, and the first period is
      // mirrored onto the base columns for readers that have no travel date. It
      // used to sit at the top, where the form's own base fields overwrote it.
      ...seasonsPatch,
    }

    const { data, error } = await supabase
      .from('nile_cruises')
      .insert([newCruise])
      .select(`*, supplier:supplier_id (id, name)`)
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (error: any) {
    console.error('Error creating cruise:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}