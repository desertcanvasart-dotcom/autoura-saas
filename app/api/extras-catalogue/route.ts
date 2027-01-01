// ============================================
// /api/extras-catalogue — the extras that are not attractions
// ============================================
// Airport fast-track, extra luggage, a late check-out: things the office sells
// that no rate table models. Org-scoped, unlike the shared entrance_fees
// catalogue, because these are one agency's commercial offers.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { extraInputError } from '@/lib/extras-catalogue-input'

export const dynamic = 'force-dynamic'

const COLS =
  'id, tenant_id, name, description, category, supplier_cost, supplier_id, selling_price, unit, is_active, created_at, updated_at'

const WRITABLE = [
  'name', 'description', 'category', 'supplier_cost', 'supplier_id',
  'selling_price', 'unit', 'is_active',
] as const

/** A blank number field means "not priced", never 0 — the unpriced-rates rule. */
function numberOrNull(v: unknown): number | null {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

function pickWritable(body: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const k of WRITABLE) {
    if (!(k in body)) continue
    out[k] = k === 'supplier_cost' || k === 'selling_price' ? numberOrNull(body[k]) : body[k]
  }
  return out
}

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = authResult
    if (!supabase || !tenant_id) {
      return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    }

    let query = supabase
      .from('extras_catalogue')
      .select(COLS)
      .eq('tenant_id', tenant_id)
      .order('category', { ascending: true, nullsFirst: false })
      .order('name')
    if (request.nextUrl.searchParams.get('active_only') === 'true') {
      query = query.eq('is_active', true)
    }

    const { data, error } = await query
    if (error) throw error
    return NextResponse.json({ success: true, data: data || [] })
  } catch (error) {
    console.error('GET extras-catalogue:', error)
    return NextResponse.json({ success: false, error: msg('Failed to load extras') }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const denied = roleDenied(authResult.role, 'manage')
    if (denied) return denied
    const { supabase, tenant_id } = authResult
    if (!supabase || !tenant_id) {
      return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    }

    const body = await request.json()
    const record = pickWritable(body)
    const name = String(record.name ?? '').trim()
    if (!name) {
      return NextResponse.json({ success: false, error: msg('Name is required') }, { status: 400 })
    }
    const inputError = extraInputError(record)
    if (inputError) return NextResponse.json({ success: false, error: inputError }, { status: 400 })

    const { data, error } = await supabase
      .from('extras_catalogue')
      .insert({ ...record, name, tenant_id })
      .select(COLS)
      .single()
    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ success: false, error: `An extra named "${name}" already exists` }, { status: 409 })
      }
      throw error
    }
    return NextResponse.json({ success: true, data }, { status: 201 })
  } catch (error) {
    console.error('POST extras-catalogue:', error)
    return NextResponse.json({ success: false, error: msg('Failed to create the extra') }, { status: 500 })
  }
}
