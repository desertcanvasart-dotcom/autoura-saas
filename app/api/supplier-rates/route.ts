// API Route: /api/supplier-rates
// Unified endpoint to fetch rates linked to a specific supplier
// Used by Suppliers page "Rates" tab

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { costsDenied } from '@/lib/api-role-gate'

// Map supplier type to rate table(s)
// vehicle_rates, seasonal_rates and assistant_rates were listed here too, but
// no migration creates them: their queries failed and were skipped — read
// with the admin client and no tenant filter had they existed.
const SUPPLIER_RATE_TABLES: Record<string, string[]> = {
  transport_company: ['transportation_rates'],
  transport: ['transportation_rates'],
  driver: ['transportation_rates'],
  hotel: ['accommodation_rates'],
  guide: ['guide_rates'],
  cruise: ['nile_cruises'],
  activity_provider: ['activity_rates'],
  attraction: ['activity_rates'],
  restaurant: ['meal_rates'],
  tour_operator: ['train_rates', 'sleeping_train_rates'],
  // Airlines, rail, and airport / hotel assistants showed no rates: their
  // tables carry supplier_id (flight_rates since 113, the staff tables since
  // 339) but were never listed here (documents audit, round 12).
  airline: ['flight_rates'],
  train_operator: ['train_rates', 'sleeping_train_rates'],
  ground_handler: ['airport_staff_rates', 'hotel_staff_rates'],
  airport_assistant: ['airport_staff_rates'],
  hotel_assistant: ['hotel_staff_rates'],
}

// Tables whose rows are tenant-owned (tenant_id NOT NULL)
const TENANT_SCOPED_TABLES = new Set([
  'transportation_rates', 'accommodation_rates', 'guide_rates',
  'nile_cruises', 'activity_rates', 'meal_rates',
])

// Tables with shared/global catalog rows (tenant_id nullable). The round-12
// additions live here too: their tenant_id may be empty, and this admin
// client must still scope them to the caller's tenant.
const SHARED_CATALOG_TABLES = new Set([
  'train_rates', 'sleeping_train_rates',
  'flight_rates', 'airport_staff_rates', 'hotel_staff_rates',
])

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      )
    }
    const hidden = costsDenied(authResult.role)
    if (hidden) return hidden

    const supabaseAdmin = createAdminClient()
    const searchParams = request.nextUrl.searchParams
    const supplierId = searchParams.get('supplier_id')
    const supplierType = searchParams.get('supplier_type')

    if (!supplierId) {
      return NextResponse.json({ 
        success: false, 
        error: 'supplier_id is required' 
      }, { status: 400 })
    }

    // If supplier_type provided, use it to determine tables
    // Otherwise, fetch all possible rate tables
    let rateTables = supplierType 
      ? SUPPLIER_RATE_TABLES[supplierType] || []
      : Object.values(SUPPLIER_RATE_TABLES).flat()

    // Remove duplicates
    rateTables = [...new Set(rateTables)]

    const allRates: Record<string, any[]> = {}

    // Fetch rates from each table
    for (const table of rateTables) {
      try {
        // Fail closed: this admin client bypasses row security, so a table
        // not known to carry this company's tenant_id is never read — a table
        // added to the map without a filter read every company's rates.
        if (!TENANT_SCOPED_TABLES.has(table) && !SHARED_CATALOG_TABLES.has(table)) continue

        const query = (supabaseAdmin as any)
          .from(table)
          .select('*')
          .eq('supplier_id', supplierId)
          .eq('tenant_id', authResult.tenant_id)

        const { data, error } = await query
          .order('created_at', { ascending: false })

        if (!error && data && data.length > 0) {
          allRates[table] = data
        }
      } catch (e) {
        // Table might not have supplier_id yet, skip

      }
    }

    // Flatten for simple response or keep grouped
    const flattenedRates = Object.entries(allRates).flatMap(([table, rates]) => 
      rates.map(rate => ({ ...rate, _rate_type: table }))
    )

    return NextResponse.json({ 
      success: true, 
      data: flattenedRates,
      grouped: allRates,
      count: flattenedRates.length
    })
  } catch (error: any) {
    console.error('Error fetching supplier rates:', error)
    return NextResponse.json({ 
      success: false, 
      error: error.message 
    }, { status: 500 })
  }
}