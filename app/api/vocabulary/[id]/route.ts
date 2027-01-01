// ============================================
// /api/vocabulary/[id] — one entry
// ============================================
// GET    — what still uses the entry (vehicle types: transport rates and
//          B2B packages), so the settings screen can warn before a delete
// PATCH  — { label?, description?, behavior?, meta?, is_active?, rank? }
// DELETE — remove the entry (a kind never drops below its minimum; a vehicle
//          rows still use needs ?confirm_in_use=1)
//
// Admin-only; the row is fetched with the caller's RLS client first, so an
// entry outside the caller's tenant is simply not found.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import {
  isVocabularyKind,
  validateVocabularyItem,
  vehicleInUseWarning,
} from '@/lib/vocabulary'
import { wouldBreakMinimum, VOCABULARY_KIND_INFO } from '@/lib/vocabulary-info'
import { vehicleTypeUsage, vocabularyKeyUsage } from '@/lib/vocabulary-server'
import { COLS, WRITE_ROLES, WRITE_DENIED } from '../route'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { supabase } = auth
    if (!supabase) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

    const { id } = await params
    const { data: current } = await supabase.from('tenant_vocabularies').select('id, tenant_id, kind, key, label').eq('id', id).maybeSingle()
    if (!current || !isVocabularyKind(current.kind)) return NextResponse.json({ success: false, error: msg('Entry not found') }, { status: 404 })

    const usage = current.kind === 'vehicle_type' && current.tenant_id
      ? await vehicleTypeUsage(supabase, current.tenant_id, current.key)
      : null
    return NextResponse.json({ success: true, data: { usage, warning: usage ? vehicleInUseWarning(current.label, usage) : null } })
  } catch (error) {
    console.error('GET vocabulary usage error:', error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : msg('Internal server error') }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { supabase, role } = auth
    if (!supabase) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    if (!WRITE_ROLES.includes(role || '')) return NextResponse.json({ success: false, error: WRITE_DENIED }, { status: 403 })

    const { id } = await params
    const { data: current } = await supabase.from('tenant_vocabularies').select(COLS).eq('id', id).maybeSingle()
    if (!current || !isVocabularyKind(current.kind)) return NextResponse.json({ success: false, error: msg('Entry not found') }, { status: 404 })

    const body = await request.json().catch(() => ({})) as Record<string, unknown>
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    if ('label' in body) patch.label = String(body.label ?? '').trim()
    if ('description' in body) patch.description = String(body.description ?? '').trim() || null
    if ('behavior' in body) patch.behavior = body.behavior ? String(body.behavior) : null
    if ('meta' in body) patch.meta = (body.meta && typeof body.meta === 'object' && !Array.isArray(body.meta)) ? body.meta : {}
    if ('rank' in body) patch.rank = Number(body.rank) || 0
    if ('is_active' in body) patch.is_active = Boolean(body.is_active)

    const merged = {
      kind: current.kind,
      key: current.key,
      label: (patch.label as string | undefined) ?? current.label,
      behavior: ('behavior' in patch ? patch.behavior : current.behavior) as string | null,
      meta: ('meta' in patch ? patch.meta : current.meta) as Record<string, unknown>,
    }
    const verdict = validateVocabularyItem(merged)
    if (!verdict.ok) return NextResponse.json({ success: false, error: verdict.error }, { status: 400 })

    // A new label another entry of the list already has is refused.
    if (typeof patch.label === 'string' && patch.label.toLowerCase() !== String(current.label ?? '').trim().toLowerCase()) {
      const { data: same } = await supabase.from('tenant_vocabularies').select('id, label').eq('kind', current.kind).neq('id', id)
      if ((same ?? []).some(e => String(e.label ?? '').trim().toLowerCase() === (patch.label as string).toLowerCase())) {
        return NextResponse.json({ success: false, error: `"${patch.label}" is already in this list` }, { status: 409 })
      }
    }

    if (patch.is_active === false && current.is_active) {
      const { data: siblings } = await supabase.from('tenant_vocabularies').select('id, is_active').eq('kind', current.kind)
      if (wouldBreakMinimum(current.kind, siblings ?? [], id)) {
        return NextResponse.json({ success: false, error: `${VOCABULARY_KIND_INFO[current.kind].title} need at least ${VOCABULARY_KIND_INFO[current.kind].minItems} active` }, { status: 409 })
      }
    }

    const { data, error } = await supabase.from('tenant_vocabularies').update(patch).eq('id', id).select(COLS).maybeSingle()
    if (error) throw error
    if (!data) return NextResponse.json({ success: false, error: msg('Entry not found') }, { status: 404 })
    return NextResponse.json({ success: true, data })
  } catch (error) {
    console.error('PATCH vocabulary error:', error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : msg('Internal server error') }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { supabase, role } = auth
    if (!supabase) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    if (!WRITE_ROLES.includes(role || '')) return NextResponse.json({ success: false, error: WRITE_DENIED }, { status: 403 })

    const { id } = await params
    const { data: current } = await supabase.from('tenant_vocabularies').select('id, tenant_id, kind, key, label').eq('id', id).maybeSingle()
    if (!current || !isVocabularyKind(current.kind)) return NextResponse.json({ success: false, error: msg('Entry not found') }, { status: 404 })

    // A vehicle rates still use: deleting it orphans them (they keep a key
    // the list no longer holds), so only on an explicit go-ahead.
    if (current.kind === 'vehicle_type' && current.tenant_id && new URL(request.url).searchParams.get('confirm_in_use') !== '1') {
      const usage = await vehicleTypeUsage(supabase, current.tenant_id, current.key)
      const warning = vehicleInUseWarning(current.label, usage)
      if (warning) return NextResponse.json({ success: false, error: warning, usage }, { status: 409 })
    }

    // A tier or supplier type still in use: hide it instead, or delete on an
    // explicit go-ahead (only vehicles were checked).
    if ((current.kind === 'tier' || current.kind === 'supplier_type') && current.tenant_id && new URL(request.url).searchParams.get('confirm_in_use') !== '1') {
      const used = await vocabularyKeyUsage(supabase, current.tenant_id, current.kind, current.key)
      if (used.length) {
        return NextResponse.json({
          success: false,
          error: `"${current.label}" is still used by ${used.join(', ')}. Deleting it leaves them with a word your list no longer has. Hide it instead, or re-file them first.`,
          usage: used,
        }, { status: 409 })
      }
    }

    const { data: siblings } = await supabase.from('tenant_vocabularies').select('id, is_active').eq('kind', current.kind)
    if (wouldBreakMinimum(current.kind, siblings ?? [], id)) {
      return NextResponse.json({ success: false, error: `${VOCABULARY_KIND_INFO[current.kind].title} need at least ${VOCABULARY_KIND_INFO[current.kind].minItems} active — hide or add another first` }, { status: 409 })
    }

    const { error } = await supabase.from('tenant_vocabularies').delete().eq('id', id)
    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('DELETE vocabulary error:', error)
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : msg('Internal server error') }, { status: 500 })
  }
}
