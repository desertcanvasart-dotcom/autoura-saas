import { msg } from '@/lib/i18n/core'
import { orIlikeContains } from '@/lib/postgrest-search'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { insertNumbered } from '@/lib/documents/numberer'
import { NextRequest, NextResponse } from 'next/server'
import { gateRole } from '@/lib/api-role-gate'

export async function GET(request: NextRequest) {
  // Authenticate and get tenant context
  const authResult = await requireAuth()
  if (authResult.error !== null) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status }
    )
  }

  const { supabase } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }
  const { searchParams } = new URL(request.url)

  // Filter parameters
  const type = searchParams.get('type')
  const status = searchParams.get('status')
  const itineraryId = searchParams.get('itineraryId')
  const supplierId = searchParams.get('supplierId')
  const search = searchParams.get('search')
  const startDate = searchParams.get('startDate')
  const endDate = searchParams.get('endDate')

  let query = supabase
    .from('supplier_documents')
    .select(`
      *,
      itinerary:itineraries(id, itinerary_code, trip_name, client_name),
      supplier:suppliers(id, name, type)
    `)
    .order('created_at', { ascending: false })
  
  // Apply filters
  if (type) {
    query = query.eq('document_type', type)
  }
  
  if (status) {
    query = query.eq('status', status)
  }
  
  if (itineraryId) {
    query = query.eq('itinerary_id', itineraryId)
  }
  
  if (supplierId) {
    query = query.eq('supplier_id', supplierId)
  }
  
  if (search) {
    query = query.or(`document_number.ilike.${orIlikeContains(search)},supplier_name.ilike.${orIlikeContains(search)},client_name.ilike.${orIlikeContains(search)},city.ilike.${orIlikeContains(search)}`)
  }
  
  if (startDate) {
    query = query.gte('service_date', startDate)
  }
  
  if (endDate) {
    query = query.lte('service_date', endDate)
  }
  
  const { data, error } = await query
  
  if (error) {
    console.error('Error fetching supplier documents:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  
  // Calculate summary stats
  const stats = {
    total: data?.length || 0,
    draft: data?.filter(d => d.status === 'draft').length || 0,
    sent: data?.filter(d => d.status === 'sent').length || 0,
    confirmed: data?.filter(d => d.status === 'confirmed').length || 0,
    completed: data?.filter(d => d.status === 'completed').length || 0,
    by_type: {
      hotel_voucher: data?.filter(d => d.document_type === 'hotel_voucher').length || 0,
      service_order: data?.filter(d => d.document_type === 'service_order').length || 0,
      transport_voucher: data?.filter(d => d.document_type === 'transport_voucher').length || 0,
      activity_voucher: data?.filter(d => d.document_type === 'activity_voucher').length || 0,
      guide_assignment: data?.filter(d => d.document_type === 'guide_assignment').length || 0,
      cruise_voucher: data?.filter(d => d.document_type === 'cruise_voucher').length || 0
    }
  }
  
  return NextResponse.json({
    success: true,
    data,
    stats
  })
}

const SUPPLIER_DOCUMENT_FIELDS = [
  'document_type', 'document_number', 'itinerary_id', 'supplier_id', 'supplier_name',
  'supplier_contact_name', 'supplier_contact_email', 'supplier_contact_phone', 'supplier_address',
  'client_name', 'client_nationality', 'num_adults', 'num_children', 'city', 'service_date',
  'check_in', 'check_out', 'pickup_time', 'pickup_location', 'dropoff_location', 'driver_name',
  'vehicle_type', 'services', 'currency', 'total_cost', 'payment_terms', 'special_requests',
  'internal_notes',
] as const

export async function POST(request: NextRequest) {
  // Authenticate and get tenant context
  const authResult = await requireAuth()
  if (authResult.error !== null) {
    return NextResponse.json(
      { success: false, error: authResult.error },
      { status: authResult.status }
    )
  }

  const { supabase, tenant_id } = authResult
    if (!supabase) {
      return NextResponse.json(
        { success: false, error: msg('Authentication failed') },
        { status: 401 }
      )
    }

  try {
    const roleGate = await gateRole('staff')
    if (roleGate) return roleGate
    const raw = await request.json()

    // Only the fields a new document is made of: the whole body used to be
    // inserted, so a caller could set status, sent_at or confirmed_at — a
    // document "confirmed" by a supplier who never saw it.
    const body: typeof raw = {}
    for (const k of SUPPLIER_DOCUMENT_FIELDS) if (raw && k in raw) body[k] = raw[k]
    body.tenant_id = tenant_id

    // The supplier and trip must be this company's (the RLS client sees only
    // its own; a foreign id was stored anyway when the lookup came back empty).
    if (body.supplier_id) {
      const { data: own } = await supabase.from('suppliers').select('id').eq('id', String(body.supplier_id)).maybeSingle()
      if (!own) return NextResponse.json({ success: false, error: msg('Supplier not found') }, { status: 404 })
    }
    if (body.itinerary_id) {
      const { data: own } = await supabase.from('itineraries').select('id').eq('id', String(body.itinerary_id)).maybeSingle()
      if (!own) return NextResponse.json({ success: false, error: msg('Itinerary not found') }, { status: 404 })
    }

    // If supplier_id provided, fetch supplier details
    if (body.supplier_id && !body.supplier_name) {
      const { data: supplier } = await supabase
        .from('suppliers')
        .select('name, contact_name, contact_email, contact_phone, address, city, country')
        .eq('id', body.supplier_id)
        .single()

      if (supplier) {
        body.supplier_name = supplier.name
        body.supplier_contact_name = body.supplier_contact_name || supplier.contact_name
        body.supplier_contact_email = body.supplier_contact_email || supplier.contact_email
        body.supplier_contact_phone = body.supplier_contact_phone || supplier.contact_phone
        body.supplier_address = body.supplier_address || [supplier.address, supplier.city, supplier.country].filter(Boolean).join(', ')
      }
    }

    // If itinerary_id provided, fetch client details
    if (body.itinerary_id && !body.client_name) {
      const { data: itinerary } = await supabase
        .from('itineraries')
        .select('client_name, num_adults, num_children')
        .eq('id', body.itinerary_id)
        .single()

      if (itinerary) {
        body.client_name = itinerary.client_name
        body.num_adults = body.num_adults || itinerary.num_adults
        body.num_children = body.num_children || itinerary.num_children
      }
    }

    // A number the caller chose is used as is. Otherwise number it against
    // every tenant's numbers (the column is UNIQUE across the table; the
    // caller's RLS client sees only its own), retrying on a clash.
    const insert = (rows: typeof body[]) => supabase.from('supplier_documents').insert(rows).select().single()
    const { data, error } = body.document_number
      ? await insert([body])
      : await insertNumbered([body], createAdminClient(), insert)

    if (error) {
      console.error('Error creating supplier document:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      data
    })

  } catch (error) {
    console.error('Error in POST supplier-documents:', error)
    return NextResponse.json({ error: msg('Invalid request') }, { status: 400 })
  }
}