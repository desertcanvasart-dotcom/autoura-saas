import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { DEFAULT_TERMS, PAY_TYPES, cleanTerm, type PayTerm, type PayType } from '@/lib/supplier-payments'

// /api/supplier-payments/terms — the company's payment terms per type of
// service (migration 541). GET: managers; PUT { terms: {type: term} }: admins.

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { data, error } = await adminDb().from('tenants').select('supplier_pay_terms').eq('id', auth.tenant_id).maybeSingle()
  if (error) return NextResponse.json({ success: false, error: msg('The terms could not be read.') }, { status: 500 })
  const saved = ((data as { supplier_pay_terms?: Record<string, unknown> } | null)?.supplier_pay_terms) ?? {}
  const terms = Object.fromEntries(PAY_TYPES.map(t => [t, cleanTerm(saved[t]) ?? DEFAULT_TERMS[t]])) as Record<PayType, PayTerm>
  return NextResponse.json({ success: true, data: { terms, canEdit: !roleDenied(auth.role, 'admin') } })
}

export async function PUT(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const body = await request.json().catch(() => null) as { terms?: Record<string, unknown> } | null
  const terms: Record<string, PayTerm> = {}
  for (const t of PAY_TYPES) {
    const clean = cleanTerm(body?.terms?.[t])
    if (!clean) return NextResponse.json({ success: false, error: msg('Check the terms: each needs a rule and a number of days.') }, { status: 400 })
    terms[t] = clean
  }
  const { error } = await adminDb().from('tenants').update({ supplier_pay_terms: terms }).eq('id', auth.tenant_id)
  if (error) return NextResponse.json({ success: false, error: msg('The terms could not be saved.') }, { status: 500 })
  return NextResponse.json({ success: true, data: { terms } })
}
