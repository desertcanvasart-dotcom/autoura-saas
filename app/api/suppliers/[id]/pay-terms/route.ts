import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { cleanTerm } from '@/lib/supplier-payments'

// PUT /api/suppliers/[id]/pay-terms — { term: {rule, days, deposit} | null }:
// this supplier's own payment term (null: the company's for its type).

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => null) as { term?: unknown } | null
  const term = body?.term === null ? null : cleanTerm(body?.term)
  if (body?.term !== null && !term) return NextResponse.json({ success: false, error: msg('Check the term: a rule and a number of days.') }, { status: 400 })
  const { data, error } = await adminDb().from('suppliers').update({ pay_terms: term }).eq('id', id).eq('tenant_id', auth.tenant_id).select('id, pay_terms').maybeSingle()
  if (error) return NextResponse.json({ success: false, error: msg('The term could not be saved.') }, { status: 500 })
  if (!data) return NextResponse.json({ success: false, error: msg('Supplier not found') }, { status: 404 })
  return NextResponse.json({ success: true, data })
}
