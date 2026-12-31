// POST /api/supplier-invoices/[id]/pay — requires approved status
import { msg } from '@/lib/i18n/core'
import { gateRole } from '@/lib/api-role-gate'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import type { SupabaseClient } from '@supabase/supabase-js'

async function payMatchedExpenses(
  supabase: SupabaseClient,
  invoiceId: string,
  payment: { payment_date: string; payment_method: string | null; payment_reference: string | null },
): Promise<{ count: number; error: string | null }> {
  const { data: links, error: linkErr } = await supabase
    .from('supplier_invoice_expenses')
    .select('expense_id')
    .eq('supplier_invoice_id', invoiceId)
  if (linkErr) {
    console.error('[supplier-invoices/pay] matched expenses:', linkErr.message)
    return { count: 0, error: linkErr.message }
  }
  const ids = (links || []).map((l: { expense_id: string }) => l.expense_id)
  if (ids.length === 0) return { count: 0, error: null }

  const { data: paid, error } = await supabase
    .from('expenses')
    .update({ status: 'paid', ...payment, updated_at: new Date().toISOString() })
    .in('id', ids)
    .in('status', ['pending', 'approved'])
    .select('id')
  if (error) {
    console.error('[supplier-invoices/pay] marking expenses paid:', error.message)
    return { count: 0, error: error.message }
  }
  return { count: paid?.length ?? 0, error: null }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Viewers read nothing here and change nothing; deletes and the
  // finance-only areas are for managers and admins (lib/api-role-gate).
  const roleGate = await gateRole('manage')
  if (roleGate) return roleGate

  try {
    const auth = await requireAuth()
    if (auth.error || !auth.supabase) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
    }
    const { supabase } = auth
    const { id } = await params
    const body = await request.json().catch(() => ({}))

    // Conditional UPDATE: the .eq('status', 'approved') runs at the DB level
    // alongside the WHERE on id, so two concurrent pay calls can't both
    // succeed. The prior code did SELECT-then-UPDATE which let two requests
    // both pass the read-side check and both write paid_at, with the second
    // overwriting the first.
    const { data, error: uErr } = await supabase
      .from('supplier_invoices')
      .update({
        status: 'paid',
        paid_at: new Date().toISOString(),
        payment_method: body.payment_method || null,
        payment_reference: body.payment_reference || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('status', 'approved')
      .select()
      .maybeSingle()
    if (uErr) return NextResponse.json({ success: false, error: msg('Failed to mark paid') }, { status: 500 })

    if (!data) {
      // Distinguish "not found" from "wrong state" so the caller knows
      // whether to retry, refresh, or surface an error.
      const { data: probe } = await supabase
        .from('supplier_invoices')
        .select('status')
        .eq('id', id)
        .maybeSingle()
      if (!probe) {
        return NextResponse.json({ success: false, error: msg('Supplier invoice not found') }, { status: 404 })
      }
      return NextResponse.json(
        { success: false, error: `Invoice must be approved before it can be paid. Current status: ${probe.status}` },
        { status: 409 }
      )
    }

    // The invoice is the supplier's bill; the matched expenses are the costs
    // it covers, and every report (Payables, P&L, cash flow) reads expenses.
    // Paying only the invoice left those costs pending — still "owed" in
    // Payables, never counted as money out — so they are paid with it.
    // Only pending/approved ones: a rejected expense stays rejected, and one
    // already paid keeps its own payment details.
    const expensesResult = await payMatchedExpenses(supabase, id, {
      payment_date: (data.paid_at as string).slice(0, 10),
      payment_method: data.payment_method ?? null,
      payment_reference: data.payment_reference || (data.supplier_invoice_number ? `Supplier invoice ${data.supplier_invoice_number}` : null),
    })

    // Said, not logged only: the bill is paid but its expenses would stay
    // "owed" in Payables, inviting a second payment.
    return NextResponse.json({
      success: true,
      data,
      expenses_paid: expensesResult.count,
      ...(expensesResult.error ? { warning: msg('The invoice is marked paid, but its matched expenses could not be marked paid — mark them paid in Expenses so Payables does not list them.') } : {}),
    })
  } catch (e: any) {
    console.error('pay error:', e?.message)
    return NextResponse.json({ success: false, error: msg('Internal server error') }, { status: 500 })
  }
}
