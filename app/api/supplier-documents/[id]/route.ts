import { msg } from '@/lib/i18n/core'
import { requireAuth } from '@/lib/supabase-server'
import { editableSupplierDocumentFields } from '@/lib/documents/supplier-document-fields'
import { NextRequest, NextResponse } from 'next/server'
import { gateRole } from '@/lib/api-role-gate'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const { id } = await params

  try {
    const { data, error } = await supabase
      .from('supplier_documents')
      .select(`
        *,
        itinerary:itineraries(id, itinerary_code, trip_name, client_name)
      `)
      .eq('id', id)
      .single()

    if (error) {
      console.error('Error fetching document:', error)
      return NextResponse.json({ success: false, error: msg('Document not found') }, { status: 404 })
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({ success: false, error: msg('Server error') }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const { id } = await params

  try {
    const roleGate = await gateRole('staff')
    if (roleGate) return roleGate
    const body = await request.json()


    // Only real, editable columns (lib/documents/supplier-document-fields):
    // an unknown field used to fail the whole update.
    const updateData = editableSupplierDocumentFields(body)

    // Auto-set timestamps based on status changes
    if (updateData.status === 'sent' && !updateData.sent_at) {
      updateData.sent_at = new Date().toISOString()
    }
    if (updateData.status === 'confirmed' && !updateData.confirmed_at) {
      updateData.confirmed_at = new Date().toISOString()
    }
    if (updateData.status === 'completed' && !updateData.completed_at) {
      updateData.completed_at = new Date().toISOString()
    }

    // Set updated_at
    updateData.updated_at = new Date().toISOString()

    const { data, error } = await supabase
      .from('supplier_documents')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      console.error('Error updating document:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }


    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('Error in PUT:', error)
    return NextResponse.json({ success: false, error: msg('Server error') }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
  const { id } = await params

  try {
    const roleGate = await gateRole('manage')
    if (roleGate) return roleGate
    const { error } = await supabase
      .from('supplier_documents')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error deleting document:', error)
      return NextResponse.json({ success: false, error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({ success: false, error: msg('Server error') }, { status: 500 })
  }
}