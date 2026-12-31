import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAuthenticatedClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import type { TablesInsert } from '@/types/database.types'
import { supplierTypeKeysForBehaviors } from '@/lib/vocabulary-server'
import { nextSupplierCodes } from '@/lib/suppliers/supplier-code'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { filterSupplierFields } from '@/lib/suppliers/supplier-fields'


export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const type = searchParams.get('type')
    const status = searchParams.get('status')

    // Use authenticated client - RLS automatically filters by tenant_id
    const supabase = await createAuthenticatedClient()

    // Verify authentication
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({
        success: false,
        error: msg('Not authenticated')
      }, { status: 401 })
    }

    let query = supabase
      .from('suppliers')
      .select('*')
      .order('name', { ascending: true })

    // Support comma-separated types (e.g., type=transport_company,transport,driver).
    // A type here is a BEHAVIOUR as much as a key: the tenant's own supplier
    // types that behave as `hotel` (Settings → Your vocabulary) are hotels to
    // the hotel rates page.
    if (type) {
      const types = type.split(',').map(t => t.trim()).filter(Boolean)
      // A supplier fills SEVERAL roles (340): match any of its types.
      const keys = await supplierTypeKeysForBehaviors(supabase, types)
      if (keys.length > 0) query = query.overlaps('types', keys)
    }

    if (status) {
      query = query.eq('status', status)
    }

    // ?city= — the suppliers in a place: based there, or owning an active
    // property there (a hotel group's Luxor hotel, a cruise line's ship).
    // City names only (letters, digits, spaces, . ' -): no LIKE wildcards or
    // PostgREST filter syntax reaches the query.
    const city = searchParams.get('city')?.replace(/[^\p{L}\p{N} .'-]/gu, '').trim()
    if (city) {
      const { data: props, error: propErr } = await supabase
        .from('supplier_properties')
        .select('supplier_id')
        .ilike('city', city)
        .eq('is_active', true)
      if (propErr) console.error('Error fetching supplier properties by city:', propErr.message)
      const ids = [...new Set((props || []).map((p: { supplier_id: string }) => p.supplier_id))]
      // …or one that also works there, or travels everywhere (461 —
      // lib/suppliers/supplier-cities.ts is the same rule in code).
      const covers = [`city.ilike."${city}"`, `other_cities.cs.{"${city}"}`, 'works_all_cities.eq.true']
      if (ids.length) covers.push(`id.in.(${ids.join(',')})`)
      query = query.or(covers.join(','))
    }

    // The is_property / parent_supplier_id filters are gone with the columns
    // (the supplier-IS-a-property model retired by migration 311); a
    // supplier's assets now live in supplier_properties.

    const { data, error } = await query

    if (error) {
      console.error('Error fetching suppliers:', error)
      return NextResponse.json({ error: msg('Failed to fetch suppliers') }, { status: 500 })
    }

    return NextResponse.json({ success: true, data: data || [] })
  } catch (error) {
    console.error('Error in suppliers GET:', error)
    return NextResponse.json({ error: msg('Internal server error') }, { status: 500 })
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

    // Where the agency runs its trips (Settings → Organization), or none. Every
    // supplier was stored as Egypt — the form has no country field — and every
    // supplier document printed "…, Cairo, Egypt" whoever the agency was.
    const { data: tenantRow } = await supabase.from('tenants').select('operating_country').eq('id', tenant_id).maybeSingle()
    const operatingCountry = (tenantRow as { operating_country?: string | null } | null)?.operating_country?.trim() || null

    // One or more roles (340): `types` is the list, `type` the primary.
    const types: string[] = Array.isArray(body.types) && body.types.length
      ? body.types.map(String).filter(Boolean)
      : body.type ? [String(body.type)] : []
    if (!body.name || types.length === 0) {
      return NextResponse.json(
        { error: msg('Name and at least one type are required') },
        { status: 400 }
      )
    }
    body.types = types
    body.type = types[0]

    // Filter to only valid fields and set defaults
    const newSupplier: TablesInsert<'suppliers'> = {
      tenant_id, // ✅ Explicit tenant_id
      ...filterSupplierFields(body),
      types,
      // company_name is NOT NULL in the DB; mirror the legacy name column
      company_name: body.name,
      country: body.country || operatingCountry,
      status: body.status || 'active'
    }

    // Every supplier has a code (the key a rate sheet names it by): the next
    // free SUP-#### of this agency. A clash with one made a moment earlier
    // (the unique index, migration 409) takes the code after it.
    let { data, error } = { data: null as unknown, error: null as { message: string; code?: string } | null }
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: codes } = await fetchAllPages((from, to) => supabase
        .from('suppliers')
        .select('supplier_code')
        .eq('tenant_id', tenant_id)
        .not('supplier_code', 'is', null)
        .order('id', { ascending: true })
        .range(from, to))
      const [code] = nextSupplierCodes((codes ?? []).map(c => c.supplier_code), 1)
      ;({ data, error } = await supabase
        .from('suppliers')
        .insert([{ ...newSupplier, supplier_code: code }])
        .select()
        .single())
      if (!error || error.code !== '23505' || !/supplier_code/.test(error.message)) break
    }

    if (error) {
      console.error('Error creating supplier:', error)
      return NextResponse.json({ error: msg('Failed to create supplier') }, { status: 500 })
    }

    return NextResponse.json({ success: true, data }, { status: 201 })
  } catch (error) {
    console.error('Error in suppliers POST:', error)
    return NextResponse.json({ error: msg('Internal server error') }, { status: 500 })
  }
}